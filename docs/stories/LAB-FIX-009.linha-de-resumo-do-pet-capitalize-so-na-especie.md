# LAB-FIX-009 — Linha de resumo do pet: `capitalize` só na espécie ("3 anos e 5 meses", raça como foi gravada)

**Status:** Draft
**Tipo:** correção de defeito de exibição (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (@po)
**Origem:** item **B-21** de `docs/plano-conclusao-2026-12.md:81` ("Linha de resumo do pet com `capitalize` (`web/src/app/lab/tutores/[id]/page.tsx:199` e `web/src/app/lab/pacientes/[petId]/page.tsx:234`): o navegador desenha a idade como "3 Anos E 5 Meses" (e a raça com todas as iniciais maiúsculas). Aplicar o `capitalize` só à espécie. Mudança de marcação; precisa de conferência visual"; critério do plano: "Guardrail de fonte que prende `capitalize` só à espécie; captura de tela das duas páginas no claro e no escuro"). Registrado pelo @po na validação da `LAB-FIX-004` (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md:89`, `:164`, `:171`; gate `docs/qa/gates/LAB-FIX-004-idade-do-pet-na-ficha-do-tutor.yml:55`).
**Executor:** @dev (marcação e teste) · **Conferência visual:** @ux-design-expert e @qa · **Gate:** @qa · **Estimativa:** P, 0,25 dia (a do plano; ver Q5 sobre o ajuste da evidência visual). Sem banco, sem API, sem migration. E2E: não.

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
- O único E2E que abre essas páginas é `web/tests/e2e/lab-crud.spec.ts` (`/lab/tutores/${id}` e `/lab/pacientes/${id}`, linhas `:54` e `:127`), que **só roda com `E2E_VET_EMAIL` e `E2E_VET_PASSWORD`** (`:7`, `test.skip` sem eles) e com a stack real; no CI isso depende da A-09 (E2E autenticado hospedado, ainda pendente do dono). **Não é utilizável aqui.**
- Não há teste de comparação visual no repositório (`toHaveScreenshot`/`toMatchSnapshot` não existem; `docs/stories/REL-FIX-002...md:115`) e a `ITER-005` registra que não há baseline de captura (`docs/stories/ITER-005.acessibilidade-e-ux.md:327`). Precedentes de captura: `LAB-ING-002` (`docs/stories/LAB-ING-002.entrada-por-foto.md:286`: screenshots e scripts fora do repositório, em diretório de rascunho da sessão) e `SITE-001` (`docs/qa/evidencias/SITE-001/`, dentro do repositório, mas só com páginas públicas sem dado pessoal).
- **Alternativa honesta (a descrever, não feita nesta story de rascunho):** página descartável **fora do repositório** que reproduz **o `<p>` exato** das duas páginas (mesmas classes e mesmo texto, valores fictícios), compilada com o CSS do projeto (`web/src/app/globals.css`: tokens `slate-*`, `science-*` e `--text-muted` por tema, variante `dark` por classe `.dark`, `globals.css:3-4`), aberta no Chrome do ambiente (`/usr/bin/google-chrome`, Playwright 1.61.1 de `web/node_modules`, `channel: 'chrome'`, como na `REL-FIX-006`) com e sem `.dark` no `<html>`; `@tailwindcss/oxide` está em `web/node_modules`, mas **não conferi** se o CLI do Tailwind está disponível (a lista de `node_modules/@tailwindcss` mostra `node`, `oxide`, `oxide-linux-x64-gnu` e `postcss`). Essa evidência prova **o desenho do trecho** com os mesmos tokens, **não** a página real (sem fundo do cartão, sem `LabShell`, sem os dados reais).
- **Fica para o dono, em produção ou preview autenticado:** abrir uma ficha de tutor e uma ficha de paciente de teste, no claro e no escuro, e conferir a linha (AC10). As capturas do dono não vão para o repositório.
- **Onde ficam as capturas do dev:** só em diretório de rascunho fora do repositório; **não entram no commit**. Se o @po quiser anexar alguma, só a da página descartável (valores fictícios, sem `LabShell`), nunca capturas de página real.

## Critérios de aceite

1. **AC1 (cartão do tutor).** Dado `tutores/[id]/page.tsx`, quando a linha de resumo do cartão é escrita, então só a espécie está dentro de um elemento com `capitalize`; o `<p>` da linha **não** tem `capitalize`; raça e idade saem em texto sem a classe.
2. **AC2 (cabeçalho do paciente).** Dado `pacientes/[petId]/page.tsx`, quando o `<p>` do cabeçalho é escrito, então só `{pet.especie}` está dentro de um elemento com `capitalize`; o `<p>` não tem `capitalize`; raça, idade e peso saem em texto sem a classe.
3. **AC3 (idade como a função devolve).** Dado `idade_anos = 3` e `idade_meses = 5`, quando a linha é desenhada, então o texto exibido da idade é "3 anos e 5 meses" (mesma cadeia de `formatIdadePaciente`), sem inicial maiúscula em "anos", "e" e "meses".
4. **AC4 (raça como gravada).** Dado `raca` gravada como "pastor alemão" (ou qualquer caixa), quando a linha é desenhada, então o texto exibido é a cadeia gravada, sem `capitalize` aplicado; raça vazia ou nula continua sem aparecer, com o mesmo separador de hoje.
5. **AC5 (nada mais muda na linha).** Dado o texto atual da linha (separador " · ", ordem espécie, raça, idade e, no cabeçalho, peso com `formatPesoKg` e " kg"), quando a mudança é aplicada, então texto, separadores, espaçamento e as demais classes do `<p>` (`text-xs`/`text-sm`, cores claro e escuro, `mt-0.5`) ficam idênticos; o peso do cartão (`tutores/[id]/page.tsx:202-204`) não é tocado. A saída de `formatResumoPet` para os oito casos literais de `paciente-form-idade-exibicao.test.ts:114-137` não muda.
6. **AC6 (guardrail de fonte, falha antes e passa depois).** Dado o teste de leitura de fonte em `web/tests/unit/paciente-form-idade-exibicao.test.ts` (reescrevendo `LINHA_DO_CARTAO` e acrescentando o equivalente da página do paciente), quando roda contra a árvore **antes** da mudança, então falha; **depois**, passa. Ele exige: (a) em cada página, a classe `capitalize` na linha de resumo só em volta da espécie; (b) o `<p>` da linha sem `capitalize`; (c) nenhum outro `capitalize` novo nessas duas páginas além dos já existentes em `pacientes/[petId]/page.tsx:411` (espécie do "Dados clínicos"). Mutação: recolocar `capitalize` no `<p>` de cada página faz o teste falhar (o @dev registra as mutações; ver Tarefas).
7. **AC7 (escopo do diff).** Dado `git diff --name-only <base>...HEAD`, então só aparecem as duas páginas, o teste `paciente-form-idade-exibicao.test.ts`, esta story e, **se o @po aprovar a opção da Q1**, `web/src/lib/forms/paciente-form.ts`. Nenhum arquivo de `supabase/`, de `api/`, de `docs/STATUS.md` ou do plano.
8. **AC8 (sem mudança de rota, dados, autorização nem regra clínica).** Dado o diff, então não há alteração de `select`, de `authorizeClinicAccess`, de rota, de RLS, de migration, de `formatIdadePaciente`, de `formatPesoKg` nem de faixa de idade.
9. **AC9 (gate).** `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes na raiz; o @dev informa os números (total de testes e o quanto cresceu).
10. **AC10 (evidência visual).** Conforme "7. Evidência visual": (a) **no ambiente do agente**, captura, no claro e no escuro, do `<p>` das duas linhas numa **página descartável fora do repositório**, com valores fictícios, mostrando "Canino · pastor alemão · 3 anos e 5 meses" e a variante sem raça e sem idade; relatada **como evidência do trecho, não da página real**; (b) **pendência do dono (A-09 ou preview autenticado):** conferir as duas páginas reais, no claro e no escuro, com um cadastro de teste; (c) as capturas ficam **fora do repositório**; nenhum dado pessoal em captura, log ou relatório.
11. **AC11 (sem PII).** Exemplos, testes e capturas usam só valores fictícios neutros ("canino", "SRD", "pastor alemão", "3 anos e 5 meses").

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

- **Q1. Como o cartão do tutor marca só a espécie?** O cartão usa `formatResumoPet`, que devolve a cadeia toda; para pôr um `<span>` só na espécie é preciso separar a cauda. Recomendação do @sm: criar `formatResumoPetDetalhes({ raca, idade })` em `paciente-form.ts` (devolve ` · raça · idade` ou `''`) e fazer `formatResumoPet` chamá-la, mantendo a saída e os testes literais (AC5). Isso **amplia o escopo do plano** (que fala de duas páginas) para um terceiro arquivo de produção. Alternativa sem tocar `paciente-form.ts`: montar o `<span>` e a cauda na própria página, o que duplica a regra do separador e deixa `formatResumoPet` sem uso (então removê-la e seus testes, pior). Decida.
- **Q2. Raça "como foi digitada" é o desejado?** Raça é texto livre (até 120 caracteres, `api/pets/route.ts:69`). Sem `capitalize`, "pastor alemão" aparece em minúsculas e a mesma raça já aparece como gravada em "Dados clínicos" (`pacientes/[petId]/page.tsx:413+`). Recomendação: **sim** (fiel ao cadastro, igual à outra tela, e o plano diz "aplicar o `capitalize` só à espécie"). Normalizar a raça na entrada ou ao exibir (sentença, lista de raças) seria outra story. E a espécie: manter `capitalize` ("Canino") em vez de criar mapa de rótulos com "Cão"?
- **Q3. O peso do cabeçalho do paciente.** Hoje o `capitalize` do `<p>` também alcança "kg" (possível "Kg"; **conferir na captura**). Com a mudança, o peso sai sem `capitalize` ("4,25 kg"), que é o texto de `formatPesoKg` e o do cartão do tutor. Recomendação: aceitar como parte da mudança (AC2/AC5 já dizem isso).
- **Q4. Selo de status da lista (`pacientes/page.tsx:190`).** Só observação (fora do escopo, `capitalize` no valor do enum de status, possível "Em_tratamento"). Quer abrir linha nova no plano depois de conferir o enum e a tela, ou deixar?
- **Q5. Evidência visual (AC10).** Aceita a página descartável como evidência do @dev/@qa, com a conferência das páginas reais ficando como pendência do dono (junto da A-09)? Isso tem o mesmo desenho da pendência do AC10 da `LAB-FIX-005`. Se o @po não quiser a pendência, a story não pode fechar com "captura das duas páginas" e o critério do plano precisa ser reescrito.
- **Q6. Atributo `aria-label` do emoji do cartão** (`tutores/[id]/page.tsx:189`, `aria-label={pet.especie}`, lê "canino" em minúsculas): fora do escopo, só registro; mantém.

## Definição de pronto

- AC1 a AC9 e AC11 cumpridos; AC10(a) feito, AC10(b) registrado como pendência do dono.
- Guardrail do AC6 falha na árvore antiga e passa na nova (o @dev mostra os dois resultados).
- `lint`, `typecheck`, `test` e `check:migrations` verdes; story com File List e checkboxes atualizados.
- Gate do @qa registrado.

## Dependências

- `LAB-FIX-004` (Done): `formatIdadePaciente`, `formatResumoPet` e o guardrail que esta story reescreve.
- Decisão do @po sobre Q1 e Q5 antes do @dev começar.
- Dono: AC10(b), com a A-09 ou um preview autenticado.
- Sem dependência de migration, de banco nem de outra story do plano.

## Tarefas

- [ ] T1. (@dev) Escrever primeiro o guardrail do AC6 em `web/tests/unit/paciente-form-idade-exibicao.test.ts` e rodar contra a árvore atual: deve falhar (registrar a saída).
- [ ] T2. (@dev) `pacientes/[petId]/page.tsx:233-237`: `<span className="capitalize">{pet.especie}</span>` e retirar `capitalize` do `<p>` (AC2, AC5).
- [ ] T3. (@dev) `tutores/[id]/page.tsx:199-201`: espécie no `<span className="capitalize">` e cauda como texto (AC1), conforme a decisão da Q1; se for `formatResumoPetDetalhes`, mantê-la pura e coberta pelos casos literais existentes (AC5).
- [ ] T4. (@dev) Rodar o guardrail (passa), mutar recolocando `capitalize` no `<p>` de cada página (deve falhar) e restaurar.
- [ ] T5. (@dev) `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; `git diff --name-only` conferido contra o AC7.
- [ ] T6. (@dev ou @ux-design-expert) Página descartável fora do repositório, capturas claro e escuro (AC10a); relatar o que foi e o que não foi provado.
- [ ] T7. (@qa) Gate; AC10(b) registrado como pendência do dono.

## Testes

- Unitário de leitura de fonte (AC6): regex por página para o `<span className="capitalize">{pet.especie}</span>`, ausência de `capitalize` no `<p>` da linha, contagem de `capitalize` nas duas páginas (cartão: 0 fora do `<span>` da espécie; paciente: `:411` mais o `<span>` da linha).
- Unitário da saída: os oito casos literais de `formatResumoPet` seguem passando; se houver `formatResumoPetDetalhes`, casos literais próprios (com e sem raça, com e sem idade).
- Sem E2E (D-E2E: o `lab-crud` exige stack real) e sem teste de comparação visual (não existe no repositório).

## Riscos

- Guardrail por regex sobre JSX é frágil a reformatação; mitigação: regex tolerante a quebras de linha e uma mutação por página (T4).
- O `<span>` mudando a quebra de linha ou o espaçamento: improvável (elemento em linha, sem espaço novo), mas **só a captura prova**; por isso AC5 e AC10.
- A divergência de escopo da Q1 (terceiro arquivo de produção).

## Fora de escopo

- Mapa de rótulos de espécie ("Cão", "Gato"), normalização de raça, lista de raças.
- Selo de status e `aria-label` do emoji (Q4, Q6).
- Qualquer mudança em `formatIdadePaciente`, `formatPesoKg`, texto de idade gravado no laudo (`LAB-FIX-008`) ou Lab Free (`LAB-FIX-007`).
- Pipeline de captura de tela automatizada (não existe; fora do plano).

## Limites de verificação (declarados)

- Tudo acima é **leitura de código** em `c3adb28`; **nenhuma página foi aberta** e nenhum teste foi rodado nesta etapa.
- Não conferi o enum completo de `status_paciente`.
- Não conferi se o CLI do Tailwind está disponível para a página descartável (AC10a); se não estiver, o @dev declara a alternativa usada.
- Não sei como o "Kg" aparece hoje no navegador (Q3): é inferência pelo comportamento da classe, a confirmar na captura "antes".

## Dev Notes

- Arquivos: `web/src/app/lab/tutores/[id]/page.tsx`, `web/src/app/lab/pacientes/[petId]/page.tsx`, `web/tests/unit/paciente-form-idade-exibicao.test.ts` e, se a Q1 aprovar, `web/src/lib/forms/paciente-form.ts`.
- `docs/STATUS.md` e `docs/plano-conclusao-2026-12.md` são atualizados pelo orquestrador depois do gate (não pelo @dev).
- Next 16: `web/AGENTS.md`; nenhuma API do Next muda aqui.

## File List

(vazia; o @dev preenche)

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-21: levantamento por leitura das duas páginas, AC1 a AC11, perguntas Q1 a Q6 para o @po, evidência visual proposta com limites declarados | @sm (River) |
| 2026-12-06 | 0.2 | Parecer de UX (Q2 a Q6 e evidência visual): raça como gravada, `capitalize` só na espécie, "kg" minúsculo, marcação sem efeito colateral, selo de status como defeito real (linha proposta para o plano), requisitos da página descartável | @ux-design-expert (Uma) |
