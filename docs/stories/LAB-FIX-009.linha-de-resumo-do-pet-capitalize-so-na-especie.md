# LAB-FIX-009 — Linha de resumo do pet: `capitalize` só na espécie ("3 anos e 5 meses", raça como foi gravada)

**Status:** Done (2026-12-06; mesclada pelo PR #70, merge `bc6a318`; gate do `@qa` PASS; CI do PR: run `47695747614` (`pull_request`, cabeça `271a524`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. **AC10(b) aberto com o dono:** as páginas reais do `/lab` não foram vistas, só o trecho com o CSS do projeto.)
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-06 · **Validação:** GO 8/10 (@po, 2026-12-06; ver "Validação do @po")
**Origem:** item **B-21** de `docs/plano-conclusao-2026-12.md:81` ("Linha de resumo do pet com `capitalize` (`web/src/app/lab/tutores/[id]/page.tsx:199` e `web/src/app/lab/pacientes/[petId]/page.tsx:234`): o navegador desenha a idade como "3 Anos E 5 Meses" (e a raça com todas as iniciais maiúsculas). Aplicar o `capitalize` só à espécie. Mudança de marcação; precisa de conferência visual"; critério do plano: "Guardrail de fonte que prende `capitalize` só à espécie; captura de tela das duas páginas no claro e no escuro"). Registrado pelo @po na validação da `LAB-FIX-004` (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md:89`, `:164`, `:171`; gate `docs/qa/gates/LAB-FIX-004-idade-do-pet-na-ficha-do-tutor.yml:55`).
**Executor:** @dev (marcação, função e teste) · **Conferência visual:** @ux-design-expert e @qa · **Gate:** @qa · **Estimativa:** P, 0,5 dia (decisão D7 do @po: 0,25 d de código e teste e 0,25 d da evidência do trecho em página descartável; o plano dizia 0,25 d). Sem banco, sem API, sem migration. E2E: não (D8).

## Problema

Nas duas telas do `/lab` que escrevem o resumo do pet numa linha (`espécie · raça · idade · peso`), o `<p>` inteiro tem a classe `capitalize`. A classe põe maiúscula na inicial de **cada palavra** do parágrafo, não só da primeira. Depois da `LAB-FIX-004`, a idade passou a sair como texto composto ("3 anos e 5 meses") e o navegador a desenha **"3 Anos E 5 Meses"**; a raça digitada pelo usuário também tem cada palavra com inicial maiúscula (por exemplo "pastor alemão" aparece como "Pastor Alemão", e uma sigla gravada em caixa mista é alterada só na tela). O texto gravado e o texto devolvido pelas funções estão certos; o defeito é só a classe de CSS.

## Valor

A linha de resumo é lida a cada abertura de ficha. "Anos E Meses" parece erro e a raça aparece diferente do que foi cadastrado. O plano pede a correção mínima: `capitalize` só onde faz sentido, que é a espécie (gravada em minúsculas).

## Levantamento (por leitura, árvore `c3adb28`, 2026-12-06)

### 1. As duas linhas de resumo

**Ficha do tutor, cartão do pet** (`web/src/app/lab/tutores/[id]/page.tsx`):

- `:199-201`: `<p className="text-xs text-slate-400 dark:text-science-400 capitalize">{formatResumoPet({ especie: pet.especie, raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}</p>`.
- Conteúdo: **espécie, raça, idade**, nesta ordem, separados por " · ". O **peso não está nesta linha**: sai no `<p>` seguinte, `:202-204` (`{formatPesoKg(pet.peso_atual)} kg`, sem `capitalize`). Não há sexo na linha (o `select` da lista não traz sexo: `.select(.id, nome, especie, raca, idade_anos, idade_meses, status_paciente, peso_atual.)`, conferido no guardrail `paciente-form-idade-exibicao.test.ts` (guardrail do `select`, após `:162`)).
- `formatResumoPet` (`web/src/lib/forms/paciente-form.ts:66-72`) devolve **uma única cadeia**: `` `${especie}${raca ? ` · ${raca}` : ''}${idade ? ` · ${idade}` : ''}` ``. Por isso hoje a página não consegue marcar só a espécie: o `capitalize` tem de estar no `<p>` que contém a cadeia toda.
- `formatIdadePaciente` (`paciente-form.ts:45-59`) devolve "4 meses", "1 ano e 1 mês", "3 anos e 5 meses" ou `null`.

**Cabeçalho da página do paciente** (`web/src/app/lab/pacientes/[petId]/page.tsx`):

- `:233-237`: `<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5 capitalize">` com, em quatro linhas de JSX, `{pet.especie}{pet.raca ? ` · ${pet.raca}` : ''}`, `{idadeStr ? ` · ${idadeStr}` : ''}` e `{pet.peso_atual ? ` · ${formatPesoKg(pet.peso_atual)} kg` : ''}`.
- Conteúdo: **espécie, raça, idade, peso**. Aqui o peso **está** na linha e também recebe `capitalize` (efeito nulo: "4,25 kg" só tem uma palavra com letra, e o "kg" **ganharia "Kg"**: conferir na captura; ver Q3).
- `idadeStr` vem de `:203`: `formatIdadePaciente(pet.idade_anos, pet.idade_meses)`; é usado também em `:419-422` (campo "Idade" de "Dados clínicos", sem `capitalize`).
- As linhas do plano andaram: `:234` do plano é hoje `:233` (o `<p>`) e `:234-236` (o conteúdo).

### 2. De onde vem cada valor e como fica hoje com `capitalize`

| Valor | Origem | Exemplo gravado (sintético) | Hoje na tela |
|---|---|---|---|
| Espécie | coluna `pets.especie`, **enum minúsculo sem acento**; a API só aceita `canino, felino, equino, bovino, suino, ave, roedor, reptil, outro` (`web/src/app/api/pets/route.ts:25` e `web/src/app/api/pets/[id]/route.ts:29`); o formulário grava o `value` da lista (`web/src/app/lab/pacientes/novo/PacienteForm.tsx:22`: `{ value: 'canino', label: 'Canino (Cão)' }`) | `canino` | "Canino" (o `capitalize` faz o papel de rótulo) |
| Raça | texto livre, `optionalText(body.raca, 'Raca', 120)` (`route.ts:69`), gravada como digitada | `pastor alemão` | "Pastor Alemão" (e qualquer caixa digitada vira inicial maiúscula em cada palavra; letras já maiúsculas ficam) |
| Idade | `formatIdadePaciente` sobre `idade_anos` e `idade_meses` (inteiros, 0-40 e 0-11) | `3 anos e 5 meses` | "3 Anos E 5 Meses" |
| Peso (só no cabeçalho do paciente) | `formatPesoKg(pet.peso_atual)` + " kg" | `4,25 kg` | "4,25 Kg" (a conferir na captura) |

Não há sexo, castração nem outro campo na linha, em nenhuma das duas telas.

### 3. Existe rótulo de espécie que dispense o `capitalize`?

**Não achei.** `ESPECIE_EMOJI` existe em duas cópias (`tutores/[id]/page.tsx:29` e `pacientes/[petId]/page.tsx:65`), mas só mapeia para emoji. A lista com rótulos ("Canino (Cão)") é local do formulário de cadastro (`PacienteForm.tsx:22`). `grep -rniE "SPECIES_LABEL|ESPECIE_LABEL|labelEspecie"` em `web/src` só acha `SPECIES_LABEL = 'Espécie'` em `IRISStagingModel.tsx:41`, que é o rótulo do campo de uma ferramenta pública, não uma função de rótulo da espécie. Logo, **manter `capitalize` na espécie** é o menor desvio e preserva o texto atual ("Canino"). Criar um mapa de rótulos (com "Cão", acento) mudaria o texto e é decisão de produto, fora desta story (Q2).

### 4. Outros usos de `capitalize` (`grep -rn capitalize web/src`)

Só estes quatro, em `web/src/app/lab`; nenhum em `web/src/components`:

| Onde | O que desenha | Entra no escopo? |
|---|---|---|
| `tutores/[id]/page.tsx:199` | linha de resumo do cartão (espécie, raça, idade) | **Sim** |
| `pacientes/[petId]/page.tsx:233` | linha de resumo do cabeçalho (espécie, raça, idade, peso) | **Sim** |
| `pacientes/[petId]/page.tsx:411` | `<dd>` "Espécie" de "Dados clínicos": só `{pet.especie}` | Não: já é só a espécie, está certo |
| `pacientes/page.tsx:185` | `<td>` da espécie na lista de pacientes: só `{pet.especie}` | Não: já é só a espécie |
| `pacientes/page.tsx:190` | selo de status: `{pet.status_paciente}` com `capitalize` | **Observação:** valor do enum de status pode ter sublinhado (`em_tratamento` aparece "Em_tratamento" no selo; **não conferi o enum completo nem a tela**). Fora do escopo; ver Q4 |

O campo "Raça" de "Dados clínicos" (`pacientes/[petId]/page.tsx:413+`) **não** usa `capitalize`: hoje a mesma raça aparece com iniciais maiúsculas no cabeçalho e como foi gravada em "Dados clínicos". A story elimina essa divergência.

### 5. O guardrail existente trava a mudança

`web/tests/unit/paciente-form-idade-exibicao.test.ts:150-152` (`LINHA_DO_CARTAO`) **exige** `<p className="...capitalize...">{formatResumoPet({...})}</p>` e `:154-162` o usa. A mudança de marcação obriga a **reescrever esse guardrail** (é o "guardrail que prende `capitalize` só à espécie" do plano). Os testes de `formatResumoPet` com texto literal (`:114-137`, sete linhas mais um) seguem valendo se a função continuar devolvendo a mesma cadeia.

### 6. Como marcar só a espécie sem mudar o resto

Proposta (decisão do @po em Q1): **`<span className="capitalize">{pet.especie}</span>` imediatamente seguido do restante como texto**, no mesmo `<p>`:

- Cabeçalho do paciente: `<span className="capitalize">{pet.especie}</span>` e as três expressões seguintes ficam **como estão** (mesmo texto, mesmos separadores " · ", sem espaço novo entre elementos; o JSX não insere espaço entre `</span>` e `{...}` quando estão na mesma linha, ou separados por quebra de linha sem texto).
- Cartão do tutor: como `formatResumoPet` devolve a cadeia toda, o resto (` · raça · idade`) precisa sair de função separada (sugestão: `formatResumoPetDetalhes({ raca, idade })`, que devolve a cauda com os separadores, e `formatResumoPet` passa a ser `especie + formatResumoPetDetalhes(...)`, **mantendo a saída atual e os testes literais**). Isso põe `web/src/lib/forms/paciente-form.ts` no escopo (ver Q1 e AC7).
- Leitor de tela: o `<span>` em linha não cria pausa nem papel; o texto lido continua "canino · SRD · 3 anos e 5 meses" (o `capitalize` é CSS e não muda o texto acessível). Sem atributo novo, sem `aria-*`.

### 7. Evidência visual: o que dá para fazer neste ambiente

- As duas páginas ficam atrás de login e dados reais de clínica (`/lab`). **Não há stack Supabase local** e não há credenciais no ambiente do agente (nenhuma variável `E2E_*` nem `SUPABASE*` definida; a invariante 6 do projeto proíbe credencial de produção para agentes).
- O único E2E que abre essas páginas é `web/tests/e2e/lab-crud.spec.ts` (`/lab/tutores/${id}` e `/lab/pacientes/${id}`, linhas `:54` e `:127`), que **só roda com `E2E_VET_EMAIL` e `E2E_VET_PASSWORD`** (`:7`, `test.skip` sem eles) e com a stack real; no CI isso depende da A-09 (E2E autenticado hospedado, ainda pendente do dono). **Não é utilizável aqui.** [Correção do @po, D8: no CI o `lab-crud.spec.ts` também está no job "E2E Authenticated (local)" (`.github/workflows/ci.yml:470-583`, stack Supabase local e efêmera, sem segredo), dormente até a variável de repositório `E2E_AUTH_LOCAL_ENABLED` valer `true`; além disso, o spec abre as duas páginas mas **não confere a linha de resumo** (só telefone e cidade na ficha do tutor, `:55-57`; nome, raça, peso, idade e status do bloco "Dados clínicos" na do paciente, `:128-133`, com `getByText` exato, que lê o texto do DOM e não a caixa desenhada).]
- Não há teste de comparação visual no repositório (`toHaveScreenshot`/`toMatchSnapshot` não existem; `docs/stories/REL-FIX-002...md:115`) e a `ITER-005` registra que não há baseline de captura (`docs/stories/ITER-005.acessibilidade-e-ux.md:327`). Precedentes de captura: `LAB-ING-002` (`docs/stories/LAB-ING-002.entrada-por-foto.md:286`: screenshots e scripts fora do repositório, em diretório de rascunho da sessão) e `SITE-001` (`docs/qa/evidencias/SITE-001/`, dentro do repositório, mas só com páginas públicas sem dado pessoal).
- **Alternativa honesta (a descrever, não feita nesta story de rascunho):** página descartável **fora do repositório** que reproduz **o `<p>` exato** das duas páginas (mesmas classes e mesmo texto, valores fictícios), compilada com o CSS do projeto (`web/src/app/globals.css`: tokens `slate-*`, `science-*` e `--text-muted` por tema, variante `dark` por classe `.dark`, `globals.css:3-4`), aberta no Chrome do ambiente (`/usr/bin/google-chrome`, Playwright 1.61.1 de `web/node_modules`, `channel: 'chrome'`, como na `REL-FIX-006`) com e sem `.dark` no `<html>`; `@tailwindcss/oxide` está em `web/node_modules`, mas **não conferi** se o CLI do Tailwind está disponível (a lista de `node_modules/@tailwindcss` mostra `node`, `oxide`, `oxide-linux-x64-gnu` e `postcss`). Essa evidência prova **o desenho do trecho** com os mesmos tokens, **não** a página real (sem fundo do cartão, sem `LabShell`, sem os dados reais).
- **Fica para o dono, em produção ou preview autenticado:** abrir uma ficha de tutor e uma ficha de paciente de teste, no claro e no escuro, e conferir a linha (AC10). As capturas do dono não vão para o repositório.
- **Onde ficam as capturas do dev:** só em diretório de rascunho fora do repositório; **não entram no commit**. Se o @po quiser anexar alguma, só a da página descartável (valores fictícios, sem `LabShell`), nunca capturas de página real.

## Critérios de aceite

Revisados pelo @po (ver "Validação do @po", D1 a D9). Os números de linha citados são da árvore `74123b2` e servem só de localização; nenhum teste depende deles.

1. **AC1 (cartão do tutor, D1).** Dado `web/src/app/lab/tutores/[id]/page.tsx`, quando a linha de resumo do cartão é escrita, então o `<p>` fica `<p className="text-xs text-slate-400 dark:text-science-400">` (mesmas classes de hoje, sem `capitalize`) e o conteúdo é `<span className="capitalize">{pet.especie}</span>` imediatamente seguido de `{formatResumoPetDetalhes({ raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}`, sem texto literal entre os dois (só quebra de linha e recuo, que o JSX descarta; nunca espaço na mesma linha). O import da página troca `formatResumoPet` por `formatResumoPetDetalhes`; a página não chama mais `formatResumoPet`. O `<p>` do peso do cartão (logo abaixo, `{formatPesoKg(pet.peso_atual)} kg`) não é tocado.
2. **AC2 (cabeçalho do paciente).** Dado `web/src/app/lab/pacientes/[petId]/page.tsx`, quando o `<p>` do cabeçalho é escrito, então ele fica `<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5">` (sem `capitalize`), `{pet.especie}` passa a `<span className="capitalize">{pet.especie}</span>` e as três expressões seguintes (`{pet.raca ? ...}`, `{idadeStr ? ...}`, `{pet.peso_atual ? ...}`) ficam byte a byte como hoje, sem texto literal novo entre elas nem entre `</span>` e a primeira. Nenhum outro trecho da página muda.
3. **AC3 (função da cauda, D1).** Dado `web/src/lib/forms/paciente-form.ts`, então existe `export function formatResumoPetDetalhes({ raca, idade }: { raca: string | null; idade: string | null }): string`, pura, que devolve ``${raca ? ` · ${raca}` : ''}${idade ? ` · ${idade}` : ''}`` (cadeia vazia quando não há raça nem idade; quando não é vazia, começa com " · "); e `formatResumoPet` mantém a assinatura e passa a devolver ``${especie}${formatResumoPetDetalhes({ raca, idade })}``, de modo que a regra do separador fica num lugar só. Os comentários de documentação das duas funções dizem isso. Nenhuma outra função do arquivo muda.
4. **AC4 (texto concatenado idêntico ao de hoje, D2).** (a) Os 8 testes literais de `formatResumoPet` que já existem em `web/tests/unit/paciente-form-idade-exibicao.test.ts` (as 7 linhas de `LINHAS_DO_CARTAO` e o teste "a idade entra como texto, sem filtro próprio") ficam sem nenhuma alteração e verdes. (b) Teste novo: para cada uma das 7 linhas de `LINHAS_DO_CARTAO`, `especie + formatResumoPetDetalhes({ raca, idade: formatIdadePaciente(anos, meses) })` é estritamente igual ao **mesmo** esperado literal da linha (o que o cartão escreve no DOM, `<span>` mais a cauda, é o texto de hoje caractere a caractere). (c) Casos literais da função nova, esperados escritos à mão: (`'SRD'`, `'3 anos e 5 meses'`) → `' · SRD · 3 anos e 5 meses'`; (`'pastor alemão'`, `null`) → `' · pastor alemão'`; (`''`, `'1 ano'`) → `' · 1 ano'`; (`null`, `null`) → `''`. (d) No cabeçalho, a igualdade de texto é garantida pelo AC6 (as três expressões são exigidas literalmente, sem texto entre elas).
5. **AC5 (o que aparece na tela, D3 e D4).** Com `capitalize` só na espécie, o texto desenhado (o `innerText` do Chrome, que aplica `text-transform`) de cada linha é o texto do DOM com **só a primeira letra da espécie** em maiúscula: idade como `formatIdadePaciente` devolve ("3 anos e 5 meses", sem "Anos", "E", "Meses"), raça exatamente como gravada (qualquer caixa; raça vazia ou nula continua sem aparecer, com o separador de hoje) e, no cabeçalho, peso com "kg" minúsculo. Provado pelo AC10(a) no trecho; nas páginas reais, pelo AC10(b).
6. **AC6 (guardrail de fonte, D5).** No mesmo arquivo de teste, por leitura de fonte das duas páginas e **sem depender de número de linha**: (a) cartão: o `<p>` do AC1 casa por expressão regular com as classes exatas, `<span className="capitalize">{pet.especie}</span>`, entre `</span>` e `{` nada ou só quebra de linha seguida de espaços (`(?:\n\s*)?`), e a chamada exata de `formatResumoPetDetalhes`; (b) cabeçalho: o `<p>` do AC2 casa com as classes exatas, o `<span>` da espécie e as três expressões de hoje escritas literalmente, separadas só por `(?:\n\s*)?`; (c) regra geral nas duas páginas: **toda** ocorrência de `\bcapitalize\b` está num `className="..."` literal cujo elemento tem como conteúdo exatamente `{pet.especie}` (o número de ocorrências de `capitalize` no arquivo é igual ao número de casamentos desse padrão; hoje o cartão tem 1 e o cabeçalho 2, contando o `<dd>` "Espécie" de "Dados clínicos", e depois da mudança continuam 1 e 2), o que proíbe `capitalize` no `<p>`, em volta da raça, da idade ou do peso e em `className={...}` de modelo. (d) Na árvore **antes** da mudança, (a), (b) e (c) falham; **depois**, passam. Mutações mínimas que o @dev registra (cada uma tem de reprovar e ser desfeita): M1 recolocar `capitalize` no `<p>` do cartão; M2 recolocar no `<p>` do cabeçalho; M3 envolver a raça do cabeçalho num `<span className="capitalize">`; M4 espaço literal entre `</span>` e `{formatResumoPetDetalhes(` na mesma linha; M5 tirar o `<span>` da espécie no cabeçalho (espécie sem `capitalize`); M6 trocar " · " por " - " em `formatResumoPetDetalhes`.
7. **AC7 (escopo do diff).** Dado `git diff --name-only <base>...HEAD`, então aparecem só: `web/src/app/lab/tutores/[id]/page.tsx`, `web/src/app/lab/pacientes/[petId]/page.tsx`, `web/src/lib/forms/paciente-form.ts`, `web/tests/unit/paciente-form-idade-exibicao.test.ts` e esta story. Nenhum arquivo de `supabase/`, de `web/src/app/api/`, `docs/STATUS.md` nem o plano.
8. **AC8 (sem mudança de rota, dados, autorização nem regra clínica).** Dado o diff, então não há alteração de `select`, de `authorizeClinicAccess`, de rota, de RLS, de migration, de `formatIdadePaciente`, de `formatPesoKg`, de `readPesoPaciente`, de faixa de idade nem de `ESPECIE_EMOJI`/`STATUS_LABELS`.
9. **AC9 (gate).** `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes na raiz; o @dev informa o total de testes antes e depois. Referência do @po: `node --test tests/unit/paciente-form-idade-exibicao.test.ts` em `74123b2` dá 37 testes, 37 passam; depois da mudança o arquivo tem mais testes (AC4 b e c, AC6) e nenhum dos 37 de hoje some, exceto o guardrail do cartão reescrito no lugar (D5).
10. **AC10 (evidência visual do trecho, D6).** (a) **@dev (conferida pelo @qa), no ambiente do agente:** página HTML descartável **fora do repositório** (diretório de rascunho da sessão), com CSS gerado do `web/src/app/globals.css` do projeto pelas ferramentas já instaladas em `web/node_modules` (por exemplo `@tailwindcss/postcss` com `postcss`, ou o CSS que `next build` emitir; nunca CDN), contendo os dois `<p>` **copiados literalmente** das páginas, antes (com `capitalize` no `<p>`) e depois (com o `<span>`), dentro de `div.flex-1.min-w-0` em duas larguras (280 px e 640 px), aberta no Chrome do ambiente (Playwright de `web/node_modules`, `channel: 'chrome'`), com e sem a classe `dark` no `<html>`. Casos mínimos, todos fictícios. Cartão (`text-xs`): C1 `canino`, `pastor alemão`, 3 anos e 5 meses; C2 `felino`, sem raça, 1 ano e 1 mês; C3 `canino`, `SRD`, sem idade; C4 `canino`, sem raça e sem idade; C5 `outro`, `srd`, 4 meses. Cabeçalho (`text-sm mt-0.5`): H1 `canino`, `golden retriever`, 3 anos e 5 meses, 4,25 kg; H2 `suino`, sem raça, 2 anos, sem peso; H3 `felino`, `SRD`, sem idade, 13,1 kg. Registro exigido, no relatório do @dev e na story (texto, não imagem): para cada caso, largura e tema, o `textContent` e o `innerText` do `<p>` antes e depois e a altura do `<p>` antes e depois. Vale como evidência se: o `textContent` é igual antes e depois em todos os casos; o `innerText` depois é o `textContent` com só a primeira letra da espécie em maiúscula (por exemplo "Canino · pastor alemão · 3 anos e 5 meses", "Canino · golden retriever · 3 anos e 5 meses · 4,25 kg"); o `innerText` antes mostra o defeito ("3 Anos E 5 Meses", "Kg"); a altura é igual antes e depois em cada largura (se não for, o @dev explica e o @qa decide); as classes de cor não mudam. Capturas: 8 imagens (antes e depois × claro e escuro × duas larguras, todos os casos em cada imagem), **fora do repositório**, com os caminhos citados no relatório; a grade das nove espécies do enum é recomendada pela UX e opcional. O relatório diz o que **não** foi provado: página real, `LabShell`, fontes carregadas por `next/font` (a página descartável cai na fonte de reserva), fundo real do cartão, dados reais, leitor de tela, aparelho móvel. (b) **Pendência do dono, fora do gate:** abrir em produção (ou preview autenticado) uma ficha de tutor e uma ficha de paciente de um cadastro de teste com idade composta, raça e peso, no claro e no escuro, no celular e no desktop, e conferir a linha; raça de cadastros antigos aparecer em minúsculas, se foi gravada assim, é esperado. As capturas do dono não vão para o repositório. (c) Nenhuma captura de página real é declarada como feita pelo @dev ou pelo @qa; nenhum dado pessoal em captura, log ou relatório.
11. **AC11 (sem PII).** Exemplos, testes e capturas usam só valores fictícios neutros ("canino", "SRD", "pastor alemão", "golden retriever", "3 anos e 5 meses", "4,25 kg").

## Parecer de UX (@ux-design-expert)

Parecer por leitura de código na árvore `8b76806` (2026-12-06). Nenhuma página foi aberta e nenhuma captura foi feita. `docs/ux/` só tem `especificacao-contraste-e-field.md`, que não trata desta linha de resumo (fala de contraste e de campos de formulário); nada nela contradiz a proposta.

1. **Raça como foi digitada: sim, é o comportamento certo.** Motivos: (a) o bloco "Dados clínicos" já mostra a raça sem `capitalize` (`web/src/app/lab/pacientes/[petId]/page.tsx:416`) e a lista de pacientes também (`web/src/app/lab/pacientes/page.tsx:181`), então hoje o cabeçalho é a única tela que diverge do cadastro; (b) `capitalize` não normaliza, só sobe a inicial de cada palavra: "srd" vira "Srd" (sigla errada), "golden retriever" vira "Golden Retriever" e "SRD" fica igual, ou seja, o resultado depende da caixa digitada de qualquer jeito; (c) o texto que a pessoa digitou é o que ela reconhece. "srd" em minúsculas na tela é feio, mas é fiel e corrigível no cadastro; normalizar raça (lista de raças, regra de caixa na entrada) é outra story.
2. **Espécie: nesta story, manter `capitalize` só na espécie ("Canino").** É o mínimo e preserva o texto de hoje. Registro para **outra story** (rótulo de espécie compartilhado): o enum é sem acento (`suino`, `reptil`; `web/src/app/lab/pacientes/novo/PacienteForm.tsx:26` e `:29`), então o `capitalize` desenha "Suino" e "Reptil", enquanto o formulário mostra "Suíno (Porco)" e "Réptil". O certo a médio prazo é um mapa único `value → rótulo` (extraído da lista do formulário, `PacienteForm.tsx:22-30`) usado nas quatro telas que hoje dependem do `capitalize` (`tutores/[id]/page.tsx:199`, `pacientes/[petId]/page.tsx:233` e `:411`, `pacientes/page.tsx:185`). Se vira "Canino" ou "Cão" é decisão de produto dessa outra story; minha recomendação é "Cão"/"Gato" para o público da clínica, mantendo o termo técnico só onde já aparece entre parênteses.
3. **"kg" minúsculo é o correto.** O símbolo do quilograma no SI (e na grafia adotada no Brasil pelo Inmetro) é "kg", em minúsculas, sem ponto e sem plural, separado do número por espaço: "4,2 kg". "Kg" é erro de grafia. A mudança corrige isso de graça no cabeçalho (`pacientes/[petId]/page.tsx:236`) e iguala ao cartão do tutor (`tutores/[id]/page.tsx:203`) e a "Dados clínicos" (`pacientes/[petId]/page.tsx:428`), ambos já sem `capitalize`. Observação fora do escopo: o espaço é comum, então numa tela estreita o "kg" pode cair sozinho na linha seguinte; um espaço não separável resolveria, mas muda o texto (AC5) e fica para outra story se o dono quiser.
4. **Marcação: sem efeito colateral relevante; cuidados para o @dev.** Conferido no código: nenhum dos dois `<p>` tem `truncate`, `line-clamp`, `flex` nem `whitespace-*` (`tutores/[id]/page.tsx:199`, `pacientes/[petId]/page.tsx:233`); ambos estão dentro de `div.flex-1.min-w-0` (`tutores/[id]/page.tsx:192`, `pacientes/[petId]/page.tsx:226`), e o `<p>` em si é bloco comum, então um `<span>` em linha não muda quebra nem espaçamento. Os separadores " · " estão dentro das cadeias, não em elementos próprios. Cuidados: (a) no cabeçalho, trocar só `{pet.especie}` por `<span className="capitalize">{pet.especie}</span>` na mesma linha (`:234`), sem acrescentar texto literal entre `</span>` e `{pet.raca ? ...}`; as quebras de linha do JSX entre expressões não geram espaço; (b) no cartão, a cauda que vier depois do `<span>` deve começar com " · " (espaço incluído na cadeia, como hoje), nunca com espaço literal no JSX; (c) não usar `inline-block` nem `flex` no `<span>` (mudaria a quebra); (d) sem `aria-*`: o `text-transform` é só visual, o nome acessível continua "canino · SRD · 3 anos e 5 meses", e um `<span>` sem papel não cria pausa na leitura. Não testei em leitor de tela.
5. **Selo de status da lista: defeito real.** O `CHECK` do banco aceita `ativo, em_tratamento, alta, inativo, obito` (`supabase/migrations/20260531000000_full_schema_setup.sql:97`; não achei migration posterior que troque esse `CHECK`). `pacientes/page.tsx:190-191` desenha o valor cru com `capitalize`: sai "Em_tratamento" e "Obito" (sem acento). O rótulo certo já existe em `STATUS_LABELS` (`pacientes/[petId]/page.tsx:71-77`: "Em tratamento", "Óbito") e há outro uso em `tutores/[id]/TutorPetActions.tsx:78`. Não conferi na tela. Linha proposta para o plano: "**B-nn.** Selo de status da lista de pacientes (`web/src/app/lab/pacientes/page.tsx:190-191`) mostra o valor do enum com `capitalize` ('Em_tratamento', 'Obito'). Usar o rótulo de `STATUS_LABELS` (hoje em `pacientes/[petId]/page.tsx:71`), movido para módulo compartilhado e reaproveitado em `TutorPetActions.tsx`; tirar o `capitalize`. Critério: guardrail de fonte que proíbe `{pet.status_paciente}` cru no selo e teste do mapa cobrindo os cinco valores do `CHECK`." Tamanho P.
6. **`aria-label={pet.especie}` do emoji (`tutores/[id]/page.tsx:189`): registro, não defeito.** Sintetizador de voz não lê caixa, então "canino" e "Canino" soam iguais. Duas observações para a story do rótulo de espécie (item 2): a espécie é anunciada duas vezes no cartão (emoji e linha de resumo), e "suino"/"reptil" sem acento podem ser lidos com a sílaba tônica errada. O emoji do cabeçalho do paciente (`pacientes/[petId]/page.tsx:223-225`) não tem `aria-hidden` nem `aria-label`, então o leitor anuncia o nome Unicode do emoji (em geral, em inglês ou no idioma do leitor); também fica como registro para essa mesma story, e o mais simples seria `aria-hidden`, porque a espécie já está no texto ao lado.
7. **Evidência visual na página descartável: o que precisa mostrar para valer.** Requisitos: o `<p>` copiado **literalmente** das duas páginas (mesmas classes, inclusive `text-xs`/`text-sm`, `mt-0.5` e as cores claro/escuro) dentro de um `div.flex-1.min-w-0` com largura fixa de cartão (sugestão: 280 px, para forçar quebra) e outra larga; CSS gerado a partir do `globals.css` do projeto, não CDN do Tailwind; claro e escuro (classe `.dark` no `<html>`); **antes** (com `capitalize` no `<p>`) e **depois**, lado a lado. Casos mínimos, com valores fictícios: idade "3 anos e 5 meses", "1 ano e 1 mês", só meses ("4 meses"), só anos ("2 anos") e sem idade; raça minúscula ("golden retriever"), sigla ("SRD"), sigla minúscula ("srd") e ausente; peso "4,25 kg" no cabeçalho; espécie: as nove do enum numa grade simples (barato e mostra "Suino"/"Reptil", item 2), e no mínimo `canino`, `felino`, `suino` e `outro` se o tempo apertar. Vale se mostrar: só a inicial da espécie maiúscula; "anos", "e", "meses" e "kg" minúsculos; raça igual ao digitado; mesmos separadores, sem espaço novo nem a menos; quebra de linha igual entre antes e depois na largura estreita; contraste igual (as classes de cor não mudam). **Fica obrigatoriamente com o dono, na página real (AC10b):** o cartão dentro da ficha do tutor e o cabeçalho do paciente com `LabShell`, fontes e fundos reais, claro e escuro, num celular e num desktop, com um cadastro de teste que tenha idade composta, raça e peso; confirmar também que a raça de cadastros antigos aparece como foi gravada (pode haver registros em minúsculas que antes pareciam "bonitos" pelo `capitalize`, o que é esperado e não é regressão).

## Perguntas abertas para o @po

Respondidas na "Validação do @po": Q1 → D1; Q2 → D3; Q3, Q4 e Q6 → D4; Q5 → D6.

- **Q1. Como o cartão do tutor marca só a espécie?** O cartão usa `formatResumoPet`, que devolve a cadeia toda; para pôr um `<span>` só na espécie é preciso separar a cauda. Recomendação do @sm: criar `formatResumoPetDetalhes({ raca, idade })` em `paciente-form.ts` (devolve ` · raça · idade` ou `''`) e fazer `formatResumoPet` chamá-la, mantendo a saída e os testes literais (AC5). Isso **amplia o escopo do plano** (que fala de duas páginas) para um terceiro arquivo de produção. Alternativa sem tocar `paciente-form.ts`: montar o `<span>` e a cauda na própria página, o que duplica a regra do separador e deixa `formatResumoPet` sem uso (então removê-la e seus testes, pior). Decida.
- **Q2. Raça "como foi digitada" é o desejado?** Raça é texto livre (até 120 caracteres, `api/pets/route.ts:69`). Sem `capitalize`, "pastor alemão" aparece em minúsculas e a mesma raça já aparece como gravada em "Dados clínicos" (`pacientes/[petId]/page.tsx:413+`). Recomendação: **sim** (fiel ao cadastro, igual à outra tela, e o plano diz "aplicar o `capitalize` só à espécie"). Normalizar a raça na entrada ou ao exibir (sentença, lista de raças) seria outra story. E a espécie: manter `capitalize` ("Canino") em vez de criar mapa de rótulos com "Cão"?
- **Q3. O peso do cabeçalho do paciente.** Hoje o `capitalize` do `<p>` também alcança "kg" (possível "Kg"; **conferir na captura**). Com a mudança, o peso sai sem `capitalize` ("4,25 kg"), que é o texto de `formatPesoKg` e o do cartão do tutor. Recomendação: aceitar como parte da mudança (AC2/AC5 já dizem isso).
- **Q4. Selo de status da lista (`pacientes/page.tsx:190`).** Só observação (fora do escopo, `capitalize` no valor do enum de status, possível "Em_tratamento"). Quer abrir linha nova no plano depois de conferir o enum e a tela, ou deixar?
- **Q5. Evidência visual (AC10).** Aceita a página descartável como evidência do @dev/@qa, com a conferência das páginas reais ficando como pendência do dono (junto da A-09)? Isso tem o mesmo desenho da pendência do AC10 da `LAB-FIX-005`. Se o @po não quiser a pendência, a story não pode fechar com "captura das duas páginas" e o critério do plano precisa ser reescrito.
- **Q6. Atributo `aria-label` do emoji do cartão** (`tutores/[id]/page.tsx:189`, `aria-label={pet.especie}`, lê "canino" em minúsculas): fora do escopo, só registro; mantém.

## Definição de pronto

- AC1 a AC9 e AC11 cumpridos; AC10(a) feito e registrado por texto e capturas fora do repositório; AC10(b) registrado como pendência do dono, fora do gate.
- Guardrail do AC6 falha na árvore antiga e passa na nova; M1 a M6 reprovam (o @dev mostra as saídas).
- `lint`, `typecheck`, `test` e `check:migrations` verdes; story com File List e checkboxes atualizados.
- Gate do @qa registrado.

## Dependências

- `LAB-FIX-004` (Done): `formatIdadePaciente`, `formatResumoPet` e o guardrail que esta story reescreve.
- Q1 e Q5 decididas pelo @po (D1, D6).
- Dono: AC10(b), em produção ou preview autenticado; não bloqueia o gate.
- Sem dependência de migration, de banco nem de outra story do plano.

## Tarefas

- [x] T1. (@dev) Escrever primeiro os testes novos em `web/tests/unit/paciente-form-idade-exibicao.test.ts` (AC4 b e c, AC6 a, b e c, com `LINHA_DO_CARTAO` reescrito conforme a D5) e rodar contra a árvore atual: os guardrails do AC6 e os testes de `formatResumoPetDetalhes` devem falhar (registrar a saída).
- [x] T2. (@dev) `web/src/lib/forms/paciente-form.ts`: `formatResumoPetDetalhes` e `formatResumoPet` delegando (AC3); os 8 testes literais de hoje continuam verdes sem alteração (AC4 a).
- [x] T3. (@dev) `pacientes/[petId]/page.tsx`: `<span className="capitalize">{pet.especie}</span>` e `capitalize` fora do `<p>` (AC2).
- [x] T4. (@dev) `tutores/[id]/page.tsx`: `<p>` sem `capitalize`, `<span>` da espécie e `{formatResumoPetDetalhes(...)}`; import trocado (AC1).
- [x] T5. (@dev) Rodar os testes (passam); mutações M1 a M6 do AC6, uma por vez, cada uma reprova e é desfeita; registrar.
- [x] T6. (@dev) `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; `git diff --name-only` conferido contra o AC7.
- [x] T7. (@dev) Página descartável fora do repositório e registro do AC10(a) (texto e 8 capturas); relatar o que foi e o que não foi provado.
- [x] T8. (@qa) Gate: confere T1, T5 e o registro do AC10(a); AC10(b) registrado como pendência do dono.

## Testes

- Unitário de leitura de fonte (AC6): regex por página com as classes exatas do `<p>`, o `<span className="capitalize">{pet.especie}</span>` e as expressões seguintes, tolerante só a quebra de linha com recuo; regra geral: todo `capitalize` das duas páginas está num `className="..."` cujo conteúdo é exatamente `{pet.especie}`. Sem número de linha.
- Unitário da saída: os 8 testes literais de `formatResumoPet` intactos; concatenação `especie + formatResumoPetDetalhes(...)` sobre as 7 linhas de `LINHAS_DO_CARTAO`, com os mesmos esperados; 4 casos literais de `formatResumoPetDetalhes`.
- Sem E2E novo (D8) e sem teste de comparação visual (não existe no repositório).

## Riscos

- Guardrail por regex sobre JSX é frágil a reformatação; mitigação: regex tolerante só a quebra de linha com recuo e as mutações M1 a M6.
- Espaço literal entre `</span>` e `{...}` na mesma linha mudaria o texto (" canino  · ..."); pego pelo AC6 e pela M4.
- O `<span>` mudando a quebra de linha ou o espaçamento: improvável (elemento em linha, sem espaço novo); o AC10(a) mede a altura antes e depois no trecho; na página real, só o dono (AC10 b).
- Terceiro arquivo de produção (`paciente-form.ts`), aceito na D1.

## Fora de escopo

- Mapa de rótulos de espécie ("Cão", "Gato"), normalização de raça, lista de raças.
- Selo de status e `aria-label` do emoji (Q4, Q6): linhas B-46 e B-47 propostas pelo @po.
- Qualquer mudança em `formatIdadePaciente`, `formatPesoKg`, texto de idade gravado no laudo (`LAB-FIX-008`) ou Lab Free (`LAB-FIX-007`).
- Pipeline de captura de tela automatizada (não existe; fora do plano).

## Limites de verificação (declarados)

- Tudo acima é **leitura de código** em `c3adb28`; **nenhuma página foi aberta** e nenhum teste foi rodado nesta etapa.
- Não conferi o enum completo de `status_paciente`. [@po: conferido o `CHECK`, `full_schema_setup.sql:97`, cinco valores.]
- Não conferi se o CLI do Tailwind está disponível para a página descartável (AC10a); se não estiver, o @dev declara a alternativa usada.
- Não sei como o "Kg" aparece hoje no navegador (Q3): é inferência pelo comportamento da classe, a confirmar na captura "antes". [@po: confirmado no Chrome com estilo em linha, "4,25 Kg"; ver "Validação do @po".]

## Dev Notes

- Arquivos: `web/src/app/lab/tutores/[id]/page.tsx`, `web/src/app/lab/pacientes/[petId]/page.tsx`, `web/src/lib/forms/paciente-form.ts` (D1) e `web/tests/unit/paciente-form-idade-exibicao.test.ts`.
- `docs/STATUS.md` e `docs/plano-conclusao-2026-12.md` são atualizados pelo orquestrador depois do gate (não pelo @dev).
- Next 16: `web/AGENTS.md`; nenhuma API do Next muda aqui.

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO, 8/10.** Status Draft → Ready. Worktree `wt-b21`, branch `local/b21`, base `74123b2`. Leitura de código e duas execuções locais sem tocar o repositório: o arquivo de teste atual (`node --test tests/unit/paciente-form-idade-exibicao.test.ts`: 37 testes, 37 passam) e uma conferência do `text-transform` no Chrome do ambiente com estilo em linha (não Tailwind, não a página real), cuja saída está no rascunho da sessão (`po-b21/cap-check.out.txt`, fora do repositório).

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Uma classe de CSS, duas linhas |
| 2 | Descrição completa | 1 | Linhas das duas páginas, origem de cada valor e usos de `capitalize` conferidos (abaixo) |
| 3 | Critérios de aceite testáveis | 0,5 | O rascunho deixava o AC7 condicional, o AC6 preso a `:411` e o AC10 sem critério de aceitação da evidência; corrigidos (AC1 a AC10 reescritos) |
| 4 | Escopo dentro e fora | 1 | Fechado em quatro arquivos e a story (D1, AC7); selo de status e rótulo de espécie fora, com linhas novas no plano (D4) |
| 5 | Dependências | 1 | `LAB-FIX-004` Done; pendência do dono (AC10b) fora do gate |
| 6 | Estimativa | 0,5 | 0,25 d não cobre a função nova, o guardrail com seis mutações e a página descartável; 0,5 d (D7) |
| 7 | Valor claro | 1 | "3 Anos E 5 Meses" e "Kg" confirmados no Chrome com o mesmo texto (abaixo) |
| 8 | Riscos | 1 | Fragilidade do regex e quebra de linha declaradas; acrescentado o risco de espaço literal no JSX (M4) |
| 9 | Critério de pronto | 1 | Falha antes e passa depois exigida; o que é evidência do trecho e o que é do dono ficou separado |
| 10 | Alinhamento com plano e código | 1 | Fatos confirmados; uma afirmação sobre E2E corrigida (D8); critério do plano reescrito (D6) |

Total 9, menos 1 por conservadorismo (a evidência visual não alcança a página real e o critério do plano teve de ser reescrito): **8**.

### Fatos conferidos por leitura (árvore `74123b2`)

- **Cartão do tutor** (`web/src/app/lab/tutores/[id]/page.tsx`): `<p className="text-xs text-slate-400 dark:text-science-400 capitalize">` em `:199`, conteúdo `{formatResumoPet({ especie: pet.especie, raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}` em `:200`. Peso num `<p>` à parte, `:202-204`, sem `capitalize`. Import em `:10`: `formatIdadePaciente, formatPesoKg, formatResumoPet`.
- **Cabeçalho do paciente** (`web/src/app/lab/pacientes/[petId]/page.tsx`): `<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5 capitalize">` em `:233`; `{pet.especie}{pet.raca ? ...}` em `:234`, `{idadeStr ? ...}` em `:235`, `{pet.peso_atual ? ` · ${formatPesoKg(pet.peso_atual)} kg` : ''}` em `:236`. As quebras de linha entre as expressões não geram espaço (texto só de espaço com quebra de linha é descartado pelo JSX). `idadeStr` em `:203`. "Dados clínicos": espécie com `capitalize` em `:411`; raça (`:416`), idade (`:422`) e peso (`:428`) sem `capitalize`.
- **Funções** (`web/src/lib/forms/paciente-form.ts`): `formatIdadePaciente` (`:51-59`) devolve "N ano(s)", "N mês/meses" juntos por " e ", ou `null`; `formatResumoPet` (`:66-72`) devolve uma cadeia só, ``${especie}${raca ? ` · ${raca}` : ''}${idade ? ` · ${idade}` : ''}``; `formatPesoKg` (`:41-43`) devolve só o número ("4,25"), o " kg" é escrito nas páginas.
- **Testes** (`web/tests/unit/paciente-form-idade-exibicao.test.ts`): os literais de `formatResumoPet` são 7 linhas de `LINHAS_DO_CARTAO` (`:115-132`) e um teste com duas asserções (`:134-137`), 8 testes no total. `LINHA_DO_CARTAO` (`:151-152`) exige `capitalize` no `<p>`; o teste que o usa (`:154-163`) também exige o import de `formatResumoPet`, uma chamada de `formatResumoPet(`, uma de `formatIdadePaciente(`, nenhum `idadeTexto` e nenhuma condição sobre `pet.idade_anos`/`pet.idade_meses`.
- **Usos de `capitalize` em `web/src`**: só os cinco do levantamento (`tutores/[id]/page.tsx:199`; `pacientes/[petId]/page.tsx:233` e `:411`; `pacientes/page.tsx:185` e `:190`).
- **No Chrome do ambiente** (estilo `text-transform: capitalize` em linha, mesmo texto fictício): antes, `innerText` = "Canino · SRD Renal · 3 Anos E 5 Meses · 4,25 Kg"; com o `<span>` só na espécie, "Canino · SRD renal · 3 anos e 5 meses · 4,25 kg"; `textContent` idêntico nos dois. Confirma o "Kg" (Q3) e que o texto do DOM não muda. **Não** é captura nem conferência das páginas.
- **Outros testes que leem as páginas** (não citam a linha de resumo, conferido): `web/tests/unit/guardrails/ui-e-textos.test.ts` (as duas), `guardrails/rotas-e-autorizacao.test.ts`, `guardrails/sql-e-migrations.test.ts` e `lab-laudo-ilegivel-aviso.test.ts` (página do paciente). Importam `paciente-form.ts` diretamente: `paciente-form-idade-exibicao.test.ts`, `paciente-form-idade.test.ts`, `paciente-form-peso.test.ts`.
- **E2E**: nenhum spec dos grupos "public" e "cross-browser" (os que rodam no CI hoje) abre as duas páginas; `auth.spec.ts` e `mobile-layout.spec.ts` só vão a `/lab` (raiz ou redirecionamento de anônimo). Só `lab-crud.spec.ts` abre as duas (`:54`, `:127`), nos grupos "authenticated-local" e "authenticated-remote" (`web/tests/e2e-groups.json`), e não confere a linha de resumo (D8).
- **Selo de status**: `pacientes/page.tsx:190-191` desenha `{pet.status_paciente}` cru com `capitalize`; o `CHECK` aceita `ativo, em_tratamento, alta, inativo, obito` (`supabase/migrations/20260531000000_full_schema_setup.sql:97`). Há **duas cópias** de `STATUS_LABELS` ("Em tratamento", "Óbito"): `pacientes/[petId]/page.tsx:71-77` e `tutores/[id]/TutorPetActions.tsx:31` (a UX citou a segunda como "uso em `:78`"; é uma cópia definida em `:31`, usada em `:78`).
- **Espécie**: a API aceita 9 valores sem acento (`web/src/app/api/pets/route.ts:25`); os rótulos com acento existem só no formulário (`PacienteForm.tsx:21-31`: "Suíno (Porco)", "Réptil"). Nenhum mapa de rótulo compartilhado.

### Decisões

- **D1 (Q1, desenho).** Função nova `formatResumoPetDetalhes({ raca, idade })` em `web/src/lib/forms/paciente-form.ts`, que devolve só a cauda (" · raça · idade" ou `''`); `formatResumoPet` passa a ser `especie + formatResumoPetDetalhes(...)`, mesma assinatura e mesma saída. É a variante mínima da opção (i): devolver um objeto com espécie e cauda não acrescenta nada, porque a espécie sai crua de `pet.especie`. Recusadas: chamar `formatResumoPet({ especie: '', ... })` na página (dá o mesmo texto, mas depende de um efeito colateral da cadeia vazia e quebra se alguém der rótulo à espécie vazia), cortar a cadeia com `slice(pet.especie.length)` (mesma fragilidade) e montar a cauda na página (copia a regra do separador). Arquivo de produção a mais no escopo: `paciente-form.ts`, porque é onde a regra do separador já mora e onde os testes literais a prendem. `formatResumoPet` fica sem chamada de produção, mas continua como contrato do texto concatenado e mantém os 8 testes literais; não há verificador de exportação sem uso no projeto (nem `knip` nem `ts-prune` no `package.json`). A página do paciente **não** passa a usar a função nova (o peso não está nela e seria mudança maior que a pedida).
- **D2 (texto idêntico).** O texto do DOM (o que o leitor de tela lê e o que os testes literais conferem) fica idêntico ao de hoje, caractere a caractere, nas duas páginas: no cartão, pelos 8 testes literais intactos mais o teste de concatenação sobre as mesmas 7 linhas (AC4); no cabeçalho, pelas três expressões exigidas literalmente e sem texto entre elas (AC6 b). Sem `aria-*` novo.
- **D3 (Q2, raça).** Confirmada a raça como gravada, com a UX: é o que "Dados clínicos" (`:416`) e a lista de pacientes (`pacientes/page.tsx:181`) já mostram, e `capitalize` não normaliza ("srd" vira "Srd"). Espécie continua com `capitalize` ("Canino"); rótulo próprio fica para a linha B-47.
- **D4 (Q3, Q4 e Q6).** Q3: "kg" minúsculo confirmado (grafia do símbolo do SI; o Chrome desenha hoje "Kg", conferido acima); o cabeçalho passa a igualar o cartão e "Dados clínicos". Q4: selo de status e rótulo único de espécie ficam **fora** desta story, com as linhas B-46 e B-47 propostas abaixo (B-45 já reservada pela `REL-FIX-013`). Q6: `aria-label={pet.especie}` do emoji do cartão (`tutores/[id]/page.tsx:189`) fica como está; o emoji sem `aria-hidden` do cabeçalho (`pacientes/[petId]/page.tsx:223-225`) e a leitura de "suino"/"reptil" entram na B-47.
- **D5 (guardrail).** O guardrail antigo muda **só** nisto: o regex `LINHA_DO_CARTAO` passa a exigir o `<p>` sem `capitalize` com o `<span>` da espécie e a chamada de `formatResumoPetDetalhes`; a asserção do import passa de `formatResumoPet` para `formatResumoPetDetalhes`; "uma chamada de `formatResumoPet(`" passa a "nenhuma chamada de `formatResumoPet(`" e "uma chamada de `formatResumoPetDetalhes(`"; nome do teste e mensagens acompanham. **Ficam sem mudança**: "uma chamada de `formatIdadePaciente(`", "sem `idadeTexto`" e "sem condição sobre `pet.idade_anos`/`pet.idade_meses`" (as proteções QA-6 e QA-8 da `LAB-FIX-004`), e todos os outros testes do arquivo. Acrescentam-se o guardrail do cabeçalho e a regra geral de `capitalize` (AC6 c), sem número de linha.
- **D6 (Q5, evidência visual).** Aceita a página descartável como evidência **do trecho** (marcação mais CSS do projeto), com critério verificável por texto (`innerText`, `textContent` e altura) além das capturas (AC10 a), e a conferência das páginas reais como pendência do dono, fora do gate (AC10 b). Não se aceita "captura das duas páginas" como feita, porque não é. O critério da linha B-21 do plano é reescrito (abaixo).
- **D7 (estimativa).** 0,5 d em vez de 0,25 d: função nova com testes, guardrail com seis mutações e a página descartável com 8 casos.
- **D8 (E2E e regra de merge).** Sem E2E novo. Correção ao levantamento: o `lab-crud.spec.ts` abre as duas páginas e roda no CI também no job "E2E Authenticated (local)" (`.github/workflows/ci.yml:470`), sem segredo, mas dormente até `E2E_AUTH_LOCAL_ENABLED = true`; o job hospedado depende da A-09. O spec não confere a linha de resumo, e o `getByText` exato que ele usa lê o texto do DOM, que não muda. **Não conferi** o valor das variáveis do repositório no GitHub. Regra de merge deste item (regra do dono, `docs/STATUS.md:55`): contam como tocados pelo PR (i) `web/tests/unit/paciente-form-idade-exibicao.test.ts`; (ii) os testes unitários que leem ou importam os três arquivos de produção: `guardrails/ui-e-textos.test.ts`, `guardrails/rotas-e-autorizacao.test.ts`, `guardrails/sql-e-migrations.test.ts`, `lab-laudo-ilegivel-aviso.test.ts`, `paciente-form-idade.test.ts` e `paciente-form-peso.test.ts`; (iii) `web/tests/e2e/lab-crud.spec.ts`, se algum job autenticado rodar. Os testes unitários não têm repetição automática (`web/scripts/run-unit-tests.mjs`), então qualquer falha neles bloqueia de todo jeito; a repetição só existe no Playwright (`retries: 2` no CI, `web/playwright.config.ts:41`). Repetição em spec de "public" ou "cross-browser" segue a regra do dono (mesclar, registrar, avisar); falha ou repetição no `lab-crud.spec.ts` bloqueia.
- **D9 (sem PII).** Exemplos fictícios e neutros; nenhuma captura de página real no repositório.

### ACs alterados

- AC1 e AC2: classes exatas do `<p>` sem `capitalize`, marcação do `<span>` e proibição de texto literal entre os elementos.
- AC3 (novo): função `formatResumoPetDetalhes` e `formatResumoPet` delegando (D1). Os antigos AC3 e AC4 (idade e raça) foram fundidos no AC5, com a prova apontada.
- AC4 (novo): texto concatenado idêntico, com casos literais (D2).
- AC6: regex sem número de linha, regra geral de `capitalize` só em `{pet.especie}`, falha antes e passa depois, mutações M1 a M6 (D5).
- AC7: escopo fechado em quatro arquivos e a story (sem condição).
- AC8: acrescentados `readPesoPaciente`, `ESPECIE_EMOJI` e `STATUS_LABELS`.
- AC9: linha de base de 37 testes no arquivo.
- AC10: casos mínimos, registro por texto, critério de aceitação, local das capturas, limites declarados e pendência do dono separada (D6).

### Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`)

**B-21 (substitui a linha atual):**

| B-21 | Linha de resumo do pet com `capitalize` no `<p>` inteiro (`web/src/app/lab/tutores/[id]/page.tsx:199` e `web/src/app/lab/pacientes/[petId]/page.tsx:233`): o navegador desenha "3 Anos E 5 Meses", a raça com todas as iniciais maiúsculas e, no cabeçalho do paciente, "Kg". Story `LAB-FIX-009` (GO 8/10, Ready): `capitalize` só num `<span>` com a espécie nas duas páginas; no cartão, a cauda sai de `formatResumoPetDetalhes` (nova, em `web/src/lib/forms/paciente-form.ts`), e `formatResumoPet` passa a delegar a ela, com a mesma saída. Texto do DOM idêntico ao de hoje. Mudança de marcação (registrado pelo `@po` na validação da `LAB-FIX-004`) | `@sm` `@po` `@ux-design-expert` `@dev` `@qa` | LAB-FIX-004 | 0,5 d | Guardrail de fonte, sem número de linha, que falha antes e passa depois e prende `capitalize` só a `{pet.especie}` nas duas páginas; os 8 testes literais de `formatResumoPet` intactos e teste de concatenação sobre os mesmos casos; mutações M1 a M6 mortas; evidência visual **do trecho** (os dois `<p>` copiados das páginas, CSS gerado do `globals.css`, Chrome, claro e escuro, antes e depois, 280 px e 640 px, valores fictícios, capturas fora do repositório), **não das páginas reais**; conferência das duas páginas reais no claro e no escuro fica com o dono (produção ou preview autenticado), fora do gate; `lint`, `typecheck` e `test` verdes |

**Linhas novas:**

| B-46 | Selo de status da lista de pacientes (`web/src/app/lab/pacientes/page.tsx:190-191`) mostra o valor do `CHECK` com `capitalize`: "Em_tratamento" e "Obito" (sem acento; `CHECK` em `supabase/migrations/20260531000000_full_schema_setup.sql:97`). Usar o rótulo de `STATUS_LABELS`, hoje copiado em `web/src/app/lab/pacientes/[petId]/page.tsx:71-77` e `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:31`, movido para um módulo compartilhado e usado nos três lugares; tirar o `capitalize` do selo (origem: parecer de UX e D4 da `LAB-FIX-009`; não conferido na tela) | `@sm` `@po` `@ux-design-expert` `@dev` `@qa` | — | 0,25 d | Teste do mapa com os cinco valores do `CHECK` e esperado escrito à mão; guardrail de fonte que proíbe `{pet.status_paciente}` cru no selo e uma segunda definição de `STATUS_LABELS`; `lint`, `typecheck` e `test` verdes |
| B-47 | Rótulo único de espécie no `/lab`: o enum é sem acento (`web/src/app/api/pets/route.ts:25`) e quatro lugares dependem do `capitalize` (`tutores/[id]/page.tsx`, linha de resumo; `pacientes/[petId]/page.tsx`, linha de resumo e "Dados clínicos"; `pacientes/page.tsx:185`), o que desenha "Suino" e "Reptil", enquanto o formulário mostra "Suíno (Porco)" e "Réptil" (`web/src/app/lab/pacientes/novo/PacienteForm.tsx:21-31`). Mapa único valor → rótulo, extraído da lista do formulário; decisão de produto entre "Canino" e "Cão"/"Gato" (a UX recomenda "Cão"/"Gato"). No mesmo item: o emoji do cabeçalho do paciente (`pacientes/[petId]/page.tsx:223-225`) sem `aria-hidden` e o `aria-label={pet.especie}` do emoji do cartão (`tutores/[id]/page.tsx:189`), que repete a espécie e lê "suino"/"reptil" sem acento (origem: parecer de UX e D4 da `LAB-FIX-009`) | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-21 | 0,5 d | Decisão de rótulo escrita; teste do mapa com os nove valores do enum e esperado escrito à mão; guardrail de fonte sem `capitalize` sobre a espécie; `lint`, `typecheck` e `test` verdes |

### O que o @po não conferiu

- Páginas reais (login, sem stack Supabase local no ambiente) e qualquer captura com Tailwind; a conferência do Chrome foi com estilo em linha.
- O valor das variáveis `E2E_AUTH_LOCAL_ENABLED` e `E2E_HOSTED_ENABLED` no GitHub.
- Se a geração do CSS pelo `@tailwindcss/postcss` instalado funciona fora do Next (o pacote e o `postcss` existem em `web/node_modules`; não há CLI do Tailwind).
- O selo de status na tela (B-46) e leitor de tela.

## Dev Agent Record

**Agente:** @dev (Dex) · **Data:** 2026-12-06 · **Modo:** YOLO, TDD · **Worktree:** `wt-b21`, branch `local/b21`, base `b2065f8`.

### Commits

| Commit | O que é |
|---|---|
| `e0695ef` | `test(lab)`: testes novos e guardrail reescrito (vermelhos na árvore antiga) |
| `91c78b3` | `fix(lab)`: `formatResumoPetDetalhes`, `formatResumoPet` delegando, `<span className="capitalize">` nas duas páginas |
| (este) | `docs(story)`: registro do @dev, Status InReview |

### Falha antes da correção (T1, AC6 d)

- **Arquivo de teste novo contra a árvore antiga** (`e0695ef`, `node --test tests/unit/paciente-form-idade-exibicao.test.ts`): o arquivo inteiro falha ao carregar, `SyntaxError: The requested module '../../src/lib/forms/paciente-form.ts' does not provide an export named 'formatResumoPetDetalhes'` (`# tests 1`, `# fail 1`). É o motivo certo para os testes da função (AC4 b e c): ela não existe.
- **Guardrails contra as páginas antigas, teste a teste.** Como a falha de carga esconde os guardrails, foram rodados de dois jeitos, com o mesmo resultado (`# tests 51`, `# pass 47`, `# fail 4`): (i) cópia do arquivo de teste fora do repositório, com a função substituída por uma cópia do texto do AC3 e as páginas da árvore antiga; (ii) no repositório, depois de implementar só `paciente-form.ts` e antes de mexer nas páginas. Falham exatamente os quatro guardrails, pelo motivo certo:
  - `guardrail: a linha do cartão da ficha do tutor é a espécie num <span> e formatResumoPetDetalhes, ...` → `import de formatResumoPetDetalhes` (a página ainda importa e chama `formatResumoPet`, com `capitalize` no `<p>`);
  - `guardrail: a linha do cabeçalho do paciente tem capitalize só na espécie` → `linha do cabeçalho: <p className="text-sm text-slate-500 dark:text-science-200 mt-0.5"><span className="capitalize">{pet.especie}</span>...`;
  - `guardrail: na ficha do tutor, capitalize só em elemento com {pet.especie} (1)` → `todo capitalize está num elemento cujo conteúdo é só {pet.especie}`, `1 !== 0`;
  - `guardrail: na página do paciente, capitalize só em elemento com {pet.especie} (2)` → mesma mensagem, `2 !== 1` (o `<dd>` "Espécie" casa; o `<p>` não).
- **Depois da correção** (`91c78b3`): `# tests 51`, `# pass 51`, `# fail 0`. Os 8 testes literais de `formatResumoPet` não foram alterados (AC4 a).

### Mutações (T5, AC6)

Cada uma aplicada sozinha sobre `91c78b3`, arquivo de teste rodado, mutação desfeita (`git status` limpo ao fim). Todas mortas.

| Mutação | Arquivo | Resultado | Testes que reprovam |
|---|---|---|---|
| M1 `capitalize` de volta no `<p>` do cartão | `tutores/[id]/page.tsx` | morta (2 de 51) | guardrail do cartão; regra geral na ficha do tutor |
| M2 `capitalize` de volta no `<p>` do cabeçalho | `pacientes/[petId]/page.tsx` | morta (2 de 51) | guardrail do cabeçalho; regra geral na página do paciente |
| M3 raça do cabeçalho num `<span className="capitalize">` | `pacientes/[petId]/page.tsx` | morta (2 de 51) | guardrail do cabeçalho; regra geral na página do paciente |
| M4 espaço literal entre `</span>` e `{formatResumoPetDetalhes(` na mesma linha | `tutores/[id]/page.tsx` | morta (1 de 51) | guardrail do cartão |
| M5 `<span>` da espécie tirado no cabeçalho | `pacientes/[petId]/page.tsx` | morta (2 de 51) | guardrail do cabeçalho; regra geral (contagem 1, esperado 2) |
| M6 " · " trocado por " - " em `formatResumoPetDetalhes` | `paciente-form.ts` | morta (16 de 51) | 6 dos 7 literais de `LINHAS_DO_CARTAO`, o teste "a idade entra como texto", 6 das 7 concatenações e 3 dos 4 casos literais da cauda (os que não têm separador, como "cão" e `''`, passam, como esperado) |

### Gate (T6, AC9)

Na raiz do worktree, em `91c78b3`:

| Comando | Resultado |
|---|---|
| `npm run lint` | verde (`eslint src/ scripts/ tests/`, sem saída de erro) |
| `npm run typecheck` | verde (`tsc --noEmit`) |
| `npm test` | verde: **1140 testes, 1140 passam**, 0 falham; piso de cobertura OK. Antes, em `b2065f8`: 1126, 1126 passam. Diferença +14 = 7 concatenações (AC4 b) + 4 casos da cauda (AC4 c) + guardrail do cabeçalho + 2 da regra geral (AC6 b e c); o guardrail do cartão foi reescrito no lugar (D5) |
| `npm run check:migrations` | verde: `Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).` |
| arquivo da story (`node --test tests/unit/paciente-form-idade-exibicao.test.ts`) | 37 → 51, nenhum dos 37 sumiu |

`git diff --name-only b2065f8...HEAD`: as duas páginas, `web/src/lib/forms/paciente-form.ts`, `web/tests/unit/paciente-form-idade-exibicao.test.ts` e esta story (AC7). No diff de `web/src` não há `select`, `authorizeClinicAccess`, rota, migration, nem mudança em `formatIdadePaciente`, `formatPesoKg`, `readPesoPaciente`, `ESPECIE_EMOJI` ou `STATUS_LABELS`; nenhum `aria-*` nem `inline-block` novo (AC8). Conferência adicional: o JSX das duas linhas transpilado pelo TypeScript de `web/node_modules` não gera filho de texto só de espaço entre o `<span>` e as expressões.

### Medições (T7, AC10 a)

**Como foi montado.** Tudo fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b21/` (scripts `gera-pagina.mjs`, `gera-css.mjs`, `mede.mjs`).

- **Trechos:** os quatro `<p>` foram recortados mecanicamente do código (`git show b2065f8:` para o antes, `HEAD` para o depois), sem edição (`trechos-copiados.txt`), compilados como estão pelo TypeScript e renderizados com o React de `web/node_modules`. O antes do cartão chama o `formatResumoPet` da árvore `b2065f8` (cópia do arquivo de então); o depois chama o `formatResumoPetDetalhes` novo. Cada `<p>` fica dentro de `div.flex-1.min-w-0` de 280 px ou 640 px.
- **CSS:** gerado de `web/src/app/globals.css` por `postcss` 8.5.26 com `@tailwindcss/postcss` 4.3.0 (os de `web/node_modules`, mesmo plugin de `web/postcss.config.mjs`), com `@source` apontando para a página descartável; sem CDN. O CSS gerado contém `.text-xs`, `.text-sm`, `.mt-0\.5`, `.text-slate-400`/`-500` (via `--text-muted`), `dark:text-science-200`/`-400` (variante `.dark` do `globals.css`) e `.capitalize`.
- **Navegador:** Chromium headless shell 158.0.8127.88 por `executablePath` (Playwright 1.61.1 de `web/node_modules`), e a mesma medição repetida no Chrome do ambiente com `channel: 'chrome'` (versão relatada 158.0.8127.88): as medições por texto saíram **idênticas** nos dois. Claro e escuro pela classe `dark` no `<html>`.

**Resultado** (8 casos × 2 larguras × 2 temas = 32 comparações; registro completo, uma linha por caso, largura e tema, em `medidas.txt`, `medidas-chrome.txt` e `medidas.json`). `textContent` e `innerText` não variam com largura nem tema (conferido por script); altura não varia com o tema. Casos fora do critério: **0 de 32**.

| Caso | `textContent` (antes = depois) | `innerText` antes | `innerText` depois | Altura 280 px (antes / depois) | Altura 640 px (antes / depois) |
|---|---|---|---|---|---|
| C1 | `canino · pastor alemão · 3 anos e 5 meses` | `Canino · Pastor Alemão · 3 Anos E 5 Meses` | `Canino · pastor alemão · 3 anos e 5 meses` | 16 / 16 | 16 / 16 |
| C2 | `felino · 1 ano e 1 mês` | `Felino · 1 Ano E 1 Mês` | `Felino · 1 ano e 1 mês` | 16 / 16 | 16 / 16 |
| C3 | `canino · SRD` | `Canino · SRD` | `Canino · SRD` | 16 / 16 | 16 / 16 |
| C4 | `canino` | `Canino` | `Canino` | 16 / 16 | 16 / 16 |
| C5 | `outro · srd · 4 meses` | `Outro · Srd · 4 Meses` | `Outro · srd · 4 meses` | 16 / 16 | 16 / 16 |
| H1 | `canino · golden retriever · 3 anos e 5 meses · 4,25 kg` | `Canino · Golden Retriever · 3 Anos E 5 Meses · 4,25 Kg` | `Canino · golden retriever · 3 anos e 5 meses · 4,25 kg` | 40 / 40 | 20 / 20 |
| H2 | `suino · 2 anos` | `Suino · 2 Anos` | `Suino · 2 anos` | 20 / 20 | 20 / 20 |
| H3 | `felino · SRD · 13,1 kg` | `Felino · SRD · 13,1 Kg` | `Felino · SRD · 13,1 kg` | 20 / 20 | 20 / 20 |

- Cores calculadas, iguais antes e depois em todos os casos: claro, cartão e cabeçalho `rgb(83, 100, 125)` (`--text-muted` #53647D); escuro, cartão `rgb(122, 155, 200)` (science-400) e cabeçalho `rgb(212, 226, 245)` (science-200).
- `text-transform` calculado: antes, `capitalize` no `<p>`; depois, `none` no `<p>` e `capitalize` no `<span>`, que é `display: inline`.
- H1 a 280 px quebra em duas linhas (40 px) antes e depois; o "kg" fica na segunda linha nos dois (ver captura).
- Grade opcional das nove espécies (cabeçalho, depois, 640 px): "Canino", "Felino", "Equino", "Bovino", "Suino", "Ave", "Roedor", "Reptil", "Outro", todas com " · 2 anos · 4,25 kg" em minúsculas, 20 px (confirma "Suino"/"Reptil" sem acento, assunto da B-47).
- **Capturas** (fora do repositório, não entram no commit), em `/tmp/claude-0/s/414586641564/scratchpad/dev-b21/`: `captura-{antes,depois}-{claro,escuro}-{280,640}.png` (as 8 pedidas, todos os casos em cada uma), as mesmas 8 com sufixo `-chrome`, e `captura-especies-depois-{claro,escuro}-640.png` (mais as `-chrome`).

**O que esta evidência não prova:** a página real (as duas ficam atrás de login; nenhuma foi aberta), o `LabShell`, as fontes de `next/font` (a página descartável não as carrega: a fonte calculada foi "Times New Roman", a de reserva do navegador, então alturas e quebras com Inter podem ser outras, embora iguais entre antes e depois), o fundo real do cartão, dados reais, leitor de tela e aparelho móvel. Isso fica com o dono no AC10(b).

### Rastreio por AC

| AC | Situação | Evidência |
|---|---|---|
| AC1 | feito | `tutores/[id]/page.tsx`: `<p>` sem `capitalize`, `<span>` + `formatResumoPetDetalhes(...)` em linhas separadas, import trocado; guardrail do cartão verde |
| AC2 | feito | `pacientes/[petId]/page.tsx`: `<p>` sem `capitalize`, `<span>` na mesma linha, três expressões intactas; guardrail do cabeçalho verde |
| AC3 | feito | `paciente-form.ts`: `formatResumoPetDetalhes` e `formatResumoPet` delegando, comentários atualizados |
| AC4 | feito | 8 literais intactos e verdes; 7 concatenações; 4 casos da cauda |
| AC5 | feito no trecho | tabela acima (AC10 a); páginas reais pendentes do dono (AC10 b) |
| AC6 | feito | (a), (b), (c) falham antes e passam depois; M1 a M6 mortas |
| AC7 | feito | `git diff --name-only` acima |
| AC8 | feito | conferência do diff acima |
| AC9 | feito | gate acima |
| AC10 (a) | feito pelo @dev, **a conferir pelo @qa** | Medições acima |
| AC10 (b) | **pendente do dono**, fora do gate | não executável aqui |
| AC10 (c) | cumprido | nenhuma captura de página real declarada; só valores fictícios |
| AC11 | cumprido | valores fictícios da própria story |

### Decisões e desvios

- [AUTO-DECISION] Contagem exata na regra geral (1 no cartão, 2 no paciente) além da igualdade entre ocorrências e casamentos → incluída (razão: o AC6 c diz que "continuam 1 e 2"; também mata M5 pela regra geral).
- [AUTO-DECISION] Função nova importada por nome no teste (forma final), em vez de import por namespace só para o vermelho ficar teste a teste → a falha de carga do vermelho foi registrada e os guardrails foram mostrados teste a teste pelos dois caminhos descritos acima.
- Desvio de forma, não de conteúdo, no AC10(a): o AC fala do Chrome com `channel: 'chrome'`; a orientação do orquestrador foi o Chromium headless shell por `executablePath`. Rodei os dois e as medições coincidem.
- Fixei os casos fictícios de idade e peso sem idade/peso como `null`; H2 usa `idade_meses: 0` para "2 anos".

### Não executado

- Páginas reais, `LabShell`, `next/font`, leitor de tela, celular (AC10 b, dono).
- CI e jobs E2E (nenhum E2E novo, D8); `lab-crud.spec.ts` não rodado (exige credenciais e stack).
- Gate do @qa (T8). CodeRabbit não foi executado pelo @dev.

## File List

| Arquivo | Ação |
|---|---|
| `web/src/lib/forms/paciente-form.ts` | modificado: `formatResumoPetDetalhes` nova; `formatResumoPet` delega |
| `web/src/app/lab/tutores/[id]/page.tsx` | modificado: `<p>` sem `capitalize`, `<span>` da espécie, cauda por `formatResumoPetDetalhes`, import |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | modificado: `<p>` sem `capitalize`, `<span>` da espécie |
| `web/tests/unit/paciente-form-idade-exibicao.test.ts` | modificado: guardrail do cartão reescrito (D5); testes novos (AC4 b e c, AC6 b e c) |
| `docs/stories/LAB-FIX-009.linha-de-resumo-do-pet-capitalize-so-na-especie.md` | modificado: registro do @dev |

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-21: levantamento por leitura das duas páginas, AC1 a AC11, perguntas Q1 a Q6 para o @po, evidência visual proposta com limites declarados | @sm (River) |
| 2026-12-06 | 0.2 | Parecer de UX (Q2 a Q6 e evidência visual): raça como gravada, `capitalize` só na espécie, "kg" minúsculo, marcação sem efeito colateral, selo de status como defeito real (linha proposta para o plano), requisitos da página descartável | @ux-design-expert (Uma) |
| 2026-12-06 | 0.3 | Validação do @po: GO 8/10, Status Ready. D1 a D9: `formatResumoPetDetalhes` em `paciente-form.ts` com `formatResumoPet` delegando; texto do DOM idêntico; raça como gravada e "kg" minúsculo; selo de status e rótulo de espécie fora (B-46, B-47); guardrail sem número de linha com M1 a M6; evidência do trecho em página descartável e páginas reais com o dono; estimativa 0,5 d; correção sobre o `lab-crud.spec.ts` no CI e regra de merge. ACs reescritos; texto proposto para o plano | @po (Pax) |
| 2026-12-06 | 0.4 | Implementação (TDD): testes vermelhos em `e0695ef`, correção em `91c78b3`; M1 a M6 mortas; gate verde (1126 → 1140 testes); AC10(a) registrado por texto e capturas fora do repositório (CSS gerado do `globals.css` por `@tailwindcss/postcss`, Chromium e Chrome); AC10(b) pendente do dono. Status InReview | @dev (Dex) |
| 2026-12-06 | 1.0 | Gate do @qa PASS. PR #70 mesclado (`bc6a318`); CI do PR: run `47695747614` (`pull_request`, cabeça `271a524`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. run `47696566906` (`push`, `main` em `bc6a318`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; Vercel "Deployment has completed" Plano atualizado (B-21 Concluída, B-46 e B-47 criadas). AC10(b) segue com o dono. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-06

### Reviewed By: Quinn (@qa)

**Decisão: PASS**, com duas condições registradas fora do gate (AC10(b) do dono e CI da branch). Base `b2065f8`, cabeça `ddb9d3e`, branch `local/b21`. Tudo refeito pelo @qa de forma independente; mutações e páginas descartáveis fora do repositório (`qa-b21/`); o worktree ficou limpo.

**Executado**

- **Diff.** `git diff --name-only b2065f8`: só os cinco arquivos do AC7; nada em `supabase/`, `docs/STATUS.md` nem no plano. Produção lida linha a linha: sai o `capitalize` dos dois `<p>`, entra `<span className="capitalize">{pet.especie}</span>`; no cartão, import e chamada passam a `formatResumoPetDetalhes` com os mesmos argumentos; `formatResumoPet` delega. Nenhuma consulta, filtro por `clinic_id`, `requireLabClinicContext`, rota, log, `aria-*`, separador ou classe de cor no diff.
- **Testes (D5).** Removidos do arquivo de teste só o import, o regex e as asserções antigas do guardrail do cartão; os 8 literais de `formatResumoPet` e as proteções QA-6/QA-8 intactos. Arquivo na base: 37/37 (executado); na cabeça: 51/51; só o guardrail do cartão some, reescrito no lugar.
- **Antes e depois.** Páginas de `b2065f8` com o `paciente-form.ts` novo: 47 de 51, falham exatamente os 4 guardrails, pelo motivo certo (`capitalize` no `<p>`, cartão ainda em `formatResumoPet`). Restauradas: 51/51.
- **Equivalência do texto.** Grade própria de 6720 entradas (14 espécies, incluindo `''` e com acento; 15 raças, incluindo `null`, `undefined`, `''`, só espaços, " · " dentro e 300 caracteres; 32 idades): **0 diferenças** entre o `formatResumoPet` antigo, o novo, espécie + `formatResumoPetDetalhes` e o texto que o JSX põe no DOM. JSX transpilado: nenhum filho de texto entre o `<span>` e as expressões.
- **Mutações do @qa (31).** 26 mortas (capitalize no `<div>` pai, `className={...}`, `uppercase`/`first-letter:uppercase` no `<p>`, `style` com `textTransform`, `<span>` envolvendo a cauda ou a raça, outra expressão no `<span>`, espaço ou `{' '}` depois do `</span>`, volta de `formatResumoPet`, cauda sem separador inicial ou com `trimStart`, `aria-hidden`, `inline-block`, `<b>`, `<dd>` sem `capitalize`, condição sobre a espécie). 5 vivas: 3 equivalentes (quebra de linha com recuo; mesma linha sem espaço; `formatResumoPet` com cópia da regra) e 2 fora do alcance por desenho (`uppercase` ou `first-letter:uppercase` no `<div>` pai).
- **AC10(a).** Os 4 trechos de `dev-b21/trechos-copiados.txt` aparecem literalmente no `git show` de cada lado; scripts do @dev lidos. Medição própria (recorte, CSS de `globals.css` por `@tailwindcss/postcss`, Chromium headless shell): 8 casos × 2 larguras × 2 temas, **32 de 32 dentro do critério**, valores iguais aos do @dev. Capturas abertas: antes "3 Anos E 5 Meses", "Pastor Alemão", "Kg"; depois só a espécie com inicial maiúscula.
- **Acessibilidade.** `textContent` e `ariaSnapshot` do `<p>` idênticos antes e depois nos 32 pares; nenhum `aria-*` ou `role` no `<p>`; `<span>` é o primeiro filho.
- **Gate da raiz.** `lint` 0, `typecheck` 0, `npm test` 1140/1140 (piso OK), `check:migrations` PASS (45 arquivos).

**O que a evidência visual não prova:** página real, `LabShell`, fontes de `next/font` (a página caiu em Times New Roman), fundo real, dados reais, leitor de tela, celular. É a AC10(b), do dono.

**Achados (nenhum bloqueia)**

- INFO-LF9-01 (info, @po): o guardrail não vê `uppercase`/`first-letter:uppercase` em ancestral; fora do escopo do AC6.
- INFO-LF9-02 (info, @dev): a delegação de `formatResumoPet` não tem guardrail; comportamento idêntico.
- INFO-LF9-03 (info): 2 mutações vivas equivalentes de espaço no JSX.
- INFO-LF9-04 (info, @po): a linha de import do arquivo de teste mudou, por necessidade, embora a D5 não a cite.
- COND-LF9-01 (dono): AC10(b), páginas reais no claro e no escuro, celular e desktop.
- COND-LF9-02 (@devops): CI da branch e regra de merge da D8.

**Não executado:** `npm test` completo na base (1126 é do @dev), vermelho por export inexistente, M1 a M6 uma a uma, Chrome com `channel: 'chrome'`, páginas reais, build, `check:predeploy`, E2E, CI, CodeRabbit.

- `[AUTO-DECISION]` Status, ACs, checkboxes e Change Log não alterados → só a seção QA Results é da alçada do @qa nesta missão (reason: restrição explícita; PASS permite Done, o orquestrador faz a transição).

### Gate Status

Gate: PASS → docs/qa/gates/LAB-FIX-009-linha-de-resumo-do-pet-capitalize-so-na-especie.yml
