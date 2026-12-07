# REL-FIX-034 — Controle de peso: excluir um registro avisa quando o navegador recusa gravar (B-75)

**Status:** Ready (2026-12-07; GO 9/10 do `@po`; era Draft)
**Tipo:** correção de comportamento pequena na ferramenta pública `/ferramentas/controle-de-peso` (SDC); muda código de aplicação (um acréscimo em `web/src/lib/peso-controller.ts` e o `handleDeletar` do componente) · **Data:** 2026-12-07
**Origem:** item **B-75** de `docs/plano-conclusao-2026-12.md:133`, achado do `@po` na validação da `REL-FIX-027` (`docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md`, linhas "B-75 (nova, achado do `@po`)" e "Linha nova B-75"; gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,1 d; **0,15 d** (D5 do `@po`, que confirma a proposta do `@sm`: a função nova em `src/lib` e o teste estrutural do componente somam um arquivo de teste a mais do que o plano previa).
**Dependência:** B-65 (`REL-FIX-027`, Done, mesclada). Árvore do levantamento: `main` em `e7370a4`. Sem banco, sem migration, sem rota, sem E2E novo.
**Como foi conferido:** tudo abaixo por **leitura** nesta árvore, mais **execução** de trechos avulsos de Node fora da árvore (`sm-b75/` na pasta temporária da sessão, com `localStorage` falso) sobre os módulos reais, sem editá-los; o desenho foi experimentado numa **cópia** da árvore (`git archive`), também fora dela. **Nada foi visto em navegador.** `npm test` completo, lint e typecheck não foram rodados nesta árvore (só os arquivos citados).

## Problema

### Em linguagem simples

Na ferramenta de controle de peso, o tutor registra os pesos do animal e eles ficam guardados **no próprio navegador** (não vão para servidor nenhum). Para apagar um registro, ele clica na lixeira e depois em **Confirmar**. Se, nesse momento, o navegador recusar gravar (disco sem espaço, armazenamento bloqueado, algumas configurações de privacidade), o apagamento **não acontece e nada avisa**: o registro continua na lista, a pergunta "Confirmar / Cancelar" continua na tela e nenhuma mensagem aparece. A pessoa pode achar que o botão quebrou ou que apagou. Para **salvar** um peso, o mesmo problema já mostra um aviso claro; a exclusão ficou de fora.

### No código (conferido em `e7370a4`)

- `web/src/components/ferramentas/ControlePesoTool.tsx:266-270`, `handleDeletar`: `deletarPeso(id)` (`:267`), `setConfirmDeletar(null)` (`:268`), `carregarRegistros()` (`:269`). **Sem `try`.**
- `web/src/lib/peso-controller.ts:183-189`, `deletarPeso`: lê (`:184`), filtra (`:185`), devolve `false` se o id não existe (`:186`), senão chama `escreverStorage(filtrado)` (`:187`).
- `web/src/lib/peso-controller.ts:104-114`, `escreverStorage`: se `localStorage.setItem` lança (`:107`), grava o texto em `ultimoErroStorage` (`:110-111`) e **lança** `RegistroPesoError` (`:112`). A classe está em `:44-49`. O texto é: "O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente." (**igual ao do pedido, letra a letra**; igual ao `TEXTO_GRAVACAO` de `web/tests/unit/peso-controller-erros.test.ts:16`).
- Efeito na tela, **por leitura** (não visto em navegador): a exceção sai de `deletarPeso` e interrompe o `handleDeletar` antes de `setConfirmDeletar(null)` (`:268`) e de `carregarRegistros()` (`:269`). Logo: a confirmação da linha (`confirmDeletar === r.id`, `:612-626`) continua aberta; `registros` não muda (a lista é a mesma); `erroStorage` não muda (só `carregarRegistros`, `:208-211`, e o `catch` do salvar, `:257-263`, o alteram). A exceção sobe como erro não tratado de evento do React; a pessoa não vê nada.
- O aviso que o salvar já mostra: `:257-263`, `setErroStorage(error instanceof RegistroPesoError ? error.message : 'Não foi possível salvar o histórico neste navegador.')`; o estado é `:200`; é desenhado em `:496-504`, um bloco `role="alert"` com o título "O histórico local precisa de atenção" e o texto, **acima** do gráfico e da tabela, fora das linhas (a confirmação de exclusão fica **dentro** da linha, `:612-626`).

### Reprodução por execução (parte pura) e por leitura (componente)

Script avulso (`sm-b75/repro.test.ts` na pasta temporária da sessão, fora da árvore) com `localStorage` falso, histórico inicial de 2 registros sintéticos, chamando as funções reais de `peso-controller.ts`:

| Situação | `deletarPeso` / `limparHistorico` | Gravado muda? | `obterErroStorage()` depois |
|---|---|---|---|
| `setItem` lança, id existente | **lança** `RegistroPesoError` (`name` igual, texto acima) | não (igual ao inicial) | o texto de gravação |
| armazenamento normal, id existente | devolve `true`, sem exceção | sim (id removido) | `null` |
| `getItem` lança (armazenamento bloqueado) | devolve `false`, **sem exceção** | não | "O histórico local não pôde ser lido. …" (`:98-99`) |
| `setItem` lança, id inexistente | devolve `false`, sem exceção | não | `null` |
| `removeItem` lança, `limparHistorico()` | **lança `DOMException` crua** (não é `RegistroPesoError`) | não | (o de leitura do caso anterior; resíduo do script, ver nota) |

Nota: a última linha mostra o valor residual de `ultimoErroStorage` do caso anterior no mesmo processo; só importa que `limparHistorico` não trata nada (`:194-198`). Conclusão do que foi **executado**: a falha de gravação na exclusão **lança `RegistroPesoError` e o armazenamento fica como estava**; basta o componente capturar.

**Por leitura (não visto em navegador):** com `setItem` falhando, o tutor clica na lixeira (abre a confirmação), clica em Confirmar, e nada muda na tela. Se o navegador bloqueia **leitura** (`getItem` lança), a exclusão já "funciona" sem exceção: `deletarPeso` devolve `false`, o `handleDeletar` fecha a confirmação e `carregarRegistros` mostra o aviso de leitura. Esse caminho **não** é o defeito.

### Outros tratadores do mesmo componente com a mesma falha

Cada chamada do componente que lê ou grava o armazenamento (`grep` de `salvarPeso|listarPesos|deletarPeso|limparHistorico|downloadCSV|localStorage` em `ControlePesoTool.tsx`; **não há** tratador de editar, de trocar de animal nem de importar):

| Chamada | Onde | Grava? | Tem `try`? |
|---|---|---|---|
| `listarPesos()` | `:209` (`carregarRegistros`) | não; `lerStorage` já engole erro e guarda o aviso (`peso-controller.ts:97-101`) | não precisa |
| `salvarPeso(...)` | `:244` (`handleSalvar`) | sim | **sim** (`:243-263`) |
| `deletarPeso(id)` | `:267` (`handleDeletar`) | sim | **não: este item** |
| `limparHistorico()` | `:273` (`handleLimpar`) | `removeItem` | **não** |
| `downloadCSV(registros)` | `:314` | não toca o armazenamento (cria arquivo) | fora do assunto |

`handleLimpar` tem a mesma forma de falha silenciosa, **mas é mais rara e de outro tipo**: `limparHistorico` chama `localStorage.removeItem` sem `try` (`peso-controller.ts:195-197`) e, se lançar, lança uma `DOMException` crua (executado). `removeItem` não esbarra em cota; para falhar com a lista visível (a leitura funcionou), o navegador teria de recusar só a remoção. **Não vi esse caso em navegador nem sei se acontece.** Ver D3.

## Valor

O tutor que não consegue apagar um peso fica sabendo **por que** (armazenamento do navegador), em vez de achar que o botão quebrou. É a mesma mensagem e o mesmo bloco de aviso que o salvar já usa. Nenhum cálculo, validação, texto clínico ou estado de homologação muda.

## Comportamento esperado (proposta do `@sm`; decisões na seção própria)

### Desenho recomendado (D1)

O plano pede "mostrar o aviso que o salvar já mostra" com o `catch` literal. **Esse literal não passa no guardrail sem editá-lo** (achado desta story, executado numa cópia da árvore): o teste `web/tests/unit/guardrails/erros-nos-componentes.test.ts:1097-1111` (AC13 da `REL-FIX-027`) exige que o componente tenha **exatamente uma** chamada `setErroStorage(error instanceof RegistroPesoError ? error.message : '…')` (`:1100-1103`). Um segundo `catch` igual no `handleDeletar` faz o teste falhar (`deepEqual` com duas chamadas em vez de uma), com os outros 15 verdes. O verificador geral de erros aceita o segundo `catch`; é só esse teste de forma que quebra.

**Forma recomendada (A):** o `try/catch` mora numa função nova em `web/src/lib/peso-controller.ts` (fora do alcance do guardrail, L7, e testável por unidade); o componente fica sem `catch`:

```ts
// peso-controller.ts (acréscimo; nenhuma linha existente muda)
export function deletarPesoComAviso(id: string): { removido: boolean; aviso: string | null }
// componente
const resultado = deletarPesoComAviso(id)
if (resultado.aviso) { setErroStorage(resultado.aviso); return }
setConfirmDeletar(null)
carregarRegistros()
```

- O `aviso` é `error.message` quando o erro é `RegistroPesoError` e o texto fixo `Não foi possível salvar o histórico neste navegador.` em qualquer outro caso (o mesmo do salvar, `:261`). A decisão do texto fica numa função pura exportada (`avisoDeFalhaDoHistorico(error: unknown): string`), testável com um erro qualquer.
- Experimentado numa cópia: com esse desenho o guardrail fica **16/16 verde, sem edição e sem exceção** (o componente não tem `catch` novo, e o AC13 continua vendo uma só chamada condicional).
- **Alternativa (F):** `catch` no componente guardando antes numa variável (`const aviso = error instanceof RegistroPesoError ? error.message : '…'; setErroStorage(aviso)`). Também passa 16/16 na cópia, mas só porque o filtro do AC13 olha o argumento direto; **depende de uma lacuna do teste de forma** e fica sem teste de unidade (só estrutural). Não recomendada.
- **Recusada (B):** o `catch` literal do plano; exigiria editar o guardrail, o que o pedido proíbe.

### Janela de confirmação quando falha (D2)

Recomendação: **fica aberta** (o `return` acontece antes de `setConfirmDeletar(null)`), igual ao salvar, que mantém o formulário aberto quando falha (`:252-256` só rodam no sucesso). Assim a pessoa pode tentar de novo depois de liberar espaço. Risco real: o aviso é desenhado **acima da lista** (`:496-504`), e a confirmação está dentro da linha; numa lista longa o aviso pode ficar fora da vista (o `role="alert"` o anuncia a leitores de tela, mas quem enxerga pode não ver). Rolagem ou foco automático para o aviso **não** fazem parte desta story (Fora de escopo). **Decidido pelo `@po` (D2):** fica aberta; a visibilidade do aviso é residual declarado e vai para a linha B-85.

### Como testar sem navegador

- O harness de render (`web/tests/unit/support/render/render.ts`) usa `renderToStaticMarkup`: só o **primeiro** render, sem clique nem estado (`web/tests/unit/reposicao-eletrolitica-interface.test.ts:1-10` declara o mesmo limite). Não há `jsdom` nem biblioteca de teste de interação em `web/package.json`. Logo, o clique em Confirmar **não** é executável em teste de unidade.
- Dois níveis: (1) **unidade** sobre `deletarPesoComAviso` e `avisoDeFalhaDoHistorico` com `localStorage` falso, no padrão de `web/tests/unit/peso-controller-erros.test.ts:19-52` (dublê em memória com `setItem` que lança); (2) **teste estrutural** do componente por AST (arquivo novo em `web/tests/unit/`, não em `guardrails/`; `typescript` é dependência de desenvolvimento, `web/package.json:77`): o `handleDeletar` chama `deletarPesoComAviso`, sem `try`, e o ramo do aviso chama `setErroStorage(resultado.aviso)` e retorna **antes** de `setConfirmDeletar(null)` e de `carregarRegistros()`. O limite é o da `REL-FIX-027` (L1): prova por fonte, não por tela.

## Critérios de Aceitação

1. **AC1 (falha de gravação, o texto):** com um `localStorage` falso cujo `setItem` lança e um histórico de 2 registros, `deletarPesoComAviso(<id existente>)` **não lança** e devolve `{ removido: false, aviso: 'O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.' }`, comparado **letra a letra** com um texto escrito à mão no teste; o texto não contém o texto do erro do navegador (sentinela `SENTINELA_INTERNA` e `QuotaExceededError` ausentes).
2. **AC2 (o histórico gravado não muda):** no mesmo teste, a string guardada em `vetdorim:peso-historico` é **idêntica** à inicial depois da chamada.
3. **AC3 (reserva):** `avisoDeFalhaDoHistorico(new Error('SENTINELA_INTERNA'))`, `avisoDeFalhaDoHistorico('texto')` e `avisoDeFalhaDoHistorico(undefined)` devolvem `Não foi possível salvar o histórico neste navegador.`; `avisoDeFalhaDoHistorico(new RegistroPesoError('X'))` devolve `X`.
4. **AC4 (armazenamento normal igual a hoje):** com `setItem` normal, `deletarPesoComAviso(<id existente>)` devolve `{ removido: true, aviso: null }` e o gravado perde só esse id; com id inexistente devolve `{ removido: false, aviso: null }` e nada é regravado; depois de uma falha seguida de uma exclusão bem-sucedida, `obterErroStorage()` volta a `null`. Com `getItem` que lança (armazenamento bloqueado), devolve `{ removido: false, aviso: null }` sem lançar e `obterErroStorage()` traz o texto de leitura (comportamento de hoje, preservado).
5. **AC5 (o componente usa a função e mostra o aviso):** o teste estrutural do componente prova que `handleDeletar` não contém `try`, chama `deletarPesoComAviso(id)`, e no ramo de falha chama `setErroStorage(resultado.aviso)` e retorna antes de `setConfirmDeletar(null)` e de `carregarRegistros()` (D2 do `@po`); a condição do `if` do ramo de falha é exatamente `resultado.aviso` (não `!resultado.removido`); `deletarPeso` deixa de ser importado pelo componente (sem import sobrando, o `lint` falha se sobrar).
6. **AC6 (guardrail sem edição e sem exceção):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` passa **sem nenhuma alteração** (`git diff` do arquivo vazio) e sem exceção nova; o AC13 (`:1097-1111`) segue vendo **uma** só chamada condicional de `setErroStorage` no componente e **exatamente cinco** `new RegistroPesoError` e um só `new Error('Formato de histórico inválido')` em `peso-controller.ts` (`:1105-1109`): as duas funções novas não instanciam `RegistroPesoError` nem `Error`, só reconhecem a classe por `instanceof`.
7. **AC7 (diff restrito: cálculo, validação, textos e homologação intactos):** o diff em `web/src` é só: o acréscimo das duas funções em `peso-controller.ts` (nenhuma linha existente alterada, `git diff` só com `+`), e no componente o import e as linhas de `handleDeletar`. `handleSalvar`, `handleLimpar`, `validar`, os textos exibidos, o JSX e `docs/clinical/` ficam sem diff; a linha "Liberada" de `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16` não muda; `peso-controller-erros.test.ts` e `clinical-homologation-gates.test.ts` passam sem edição.
8. **AC8 (sem log e sem PII):** nenhum `console.*` novo (a busca `console.` nos dois arquivos de `src` continua sem ocorrência, como hoje); nenhum texto novo interpola id, nome ou texto do erro.
9. **AC9 (qualidade):** `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK."; as duas funções novas com 100% de linhas, branches e funções no `lcov` (`src/lib/peso-controller.ts` não tem piso próprio; entra no `src/lib/**`).
10. **AC10 (sem caractere invisível):** nenhum dos arquivos tocados (a story, `peso-controller.ts`, `ControlePesoTool.tsx` e os testes novos) tem caractere invisível literal (a expressão `INVISIBLE` de `erros-nos-componentes.test.ts:1131`, aplicada por varredura do `@dev`; **eu varri** `ControlePesoTool.tsx`, `peso-controller.ts` e `peso-controller-erros.test.ts` na base: nenhum).
11. **AC11 (vermelho antes, verde depois):** o `@dev` mostra os testes novos **falhando** contra a base `e7370a4` (as funções não existem; AC1 a AC5) e passando depois.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante | Morto por |
|---|---|---|
| M1 | tirar o `try/catch` de `deletarPesoComAviso` (a exceção sobe) | AC1 |
| M2 | devolver `error.message` para qualquer erro (vaza o texto do navegador) | AC3 |
| M3 | trocar a reserva por outro texto, ou por `''` | AC3 |
| M4 | texto de gravação diferente de uma letra (o escrito à mão no teste manda) | AC1 |
| M5 | regravar o histórico mesmo com a falha (gravar parcial/limpar) | AC2 |
| M6 | `removido: true` no ramo de falha | AC1 |
| M7 | devolver `aviso` não nulo no sucesso ou com id inexistente | AC4 |
| M8 | engolir o erro de leitura (`getItem` lançando) e devolver aviso de gravação | AC4 |
| M9 | o componente ignora `resultado.aviso` (não chama `setErroStorage`) | AC5 |
| M10 | o componente fecha a confirmação (`setConfirmDeletar(null)`) antes do `return` da falha (D2) | AC5 |
| M11 | o componente chama `carregarRegistros()` no ramo de falha (zeraria o aviso, pois a leitura limpa `ultimoErroStorage`) | AC5 |
| M12 | `try/catch` voltar para o componente (`handleDeletar` com `catch`) | AC5, AC6 |
| M13 | o componente voltar a importar/chamar `deletarPeso` direto | AC5, lint |
| M14 | `console.error(error)` no `catch` | AC8 |
| M15 | editar o guardrail ou `peso-controller-erros.test.ts` para passar | AC6, AC7 |
| M16 | mudar uma linha existente de `peso-controller.ts` (texto, limite, validação) | AC7 |
| M17 | a função nova cria o erro (`new RegistroPesoError(...)`) em vez de só reconhecê-lo (sexta instância no módulo) | AC6 (AC13 da `REL-FIX-027` conta cinco) |
| M18 | o componente decide a falha por `!resultado.removido` em vez de `resultado.aviso` (com id inexistente ou leitura bloqueada, chama `setErroStorage(null)`, apaga o aviso de leitura e prende a confirmação aberta) | AC5 |

## Tarefas

1. [ ] `@dev`: ler `web/AGENTS.md` e confirmar que nada do Next muda aqui (só `'use client'` e `useState` já usados).
2. [ ] Teste primeiro (vermelho): arquivo novo `web/tests/unit/peso-controller-exclusao.test.ts` com o dublê de `localStorage` (copiar o padrão de `peso-controller-erros.test.ts:19-52` para dentro do arquivo novo; não editar o existente): AC1 a AC4.
3. [ ] Teste primeiro (vermelho): arquivo novo `web/tests/unit/controle-peso-exclusao-componente.test.ts` com a leitura por AST do `handleDeletar` (AC5, M9 a M13) e a varredura de invisíveis (AC10). Mostrar o vermelho contra `e7370a4` (AC11).
4. [ ] Acrescentar `avisoDeFalhaDoHistorico` e `deletarPesoComAviso` ao fim da seção "API Pública" de `peso-controller.ts`, sem tocar linha existente.
5. [ ] Trocar `deletarPeso` por `deletarPesoComAviso` no import e em `handleDeletar` (`ControlePesoTool.tsx:7`, `:266-270`); nada mais no componente.
6. [ ] Rodar `erros-nos-componentes.test.ts` (AC6), `lint`, `typecheck`, `npm test` e conferir "Piso de cobertura: OK." e `git diff` restrito (AC7).
7. [ ] Marcar os checkboxes e preencher a File List real. O `@qa` mata M1 a M18 em cópia fora da árvore e fecha o gate.

## Riscos

1. **O plano pede uma forma que o guardrail recusa** (achado desta story): o `catch` literal no componente quebra o AC13 da `REL-FIX-027`. A recomendação (A) evita editar o guardrail; se o `@po` preferir o literal, é preciso uma story que ajuste o AC13 (fora do pedido de "sem edição"). Ver D1.
2. **O aviso pode ficar fora da vista** numa lista longa (`:496-504` acima da tabela); a confirmação aberta não sinaliza o erro. Residual declarado pelo `@po` (D2): o bloco já tem `role="alert"` (`:497`) e só é inserido quando `erroStorage` deixa de ser nulo, então o leitor de tela o anuncia ao aparecer; quem enxerga, numa lista longa, pode não vê-lo. Foco/rolagem vão para a linha B-85.
3. **Prova do componente é por fonte**, não por tela (L1 da `REL-FIX-027`): o teste estrutural confere a forma do `handleDeletar`, não o comportamento no navegador. Mitigação: os mutantes M9 a M13 e a verificação do dono (Não conferido).
4. **Texto duplicado:** a reserva `Não foi possível salvar o histórico neste navegador.` passa a existir em dois lugares (`ControlePesoTool.tsx:261`, intocado, e o `peso-controller.ts` novo). Mudar só um deixa os dois avisos diferentes. Aceito para manter o salvar sem diff; o teste do AC3 prende o novo.
5. **Estado antigo do aviso:** o aviso de gravação some quando uma leitura posterior dá certo (`lerStorage` zera `ultimoErroStorage`, `peso-controller.ts:88`, `:95`; a próxima `carregarRegistros` o apaga da tela). Comportamento já existente do salvar; não muda.
6. **Falha repetida com o mesmo texto:** se a pessoa clica Confirmar de novo e a gravação falha outra vez, `setErroStorage` recebe o mesmo texto, o React não redesenha e nada novo é anunciado (por leitura; não visto). Residual declarado pelo `@po`; entra no escopo da B-85.

## Fora de escopo

- `handleLimpar` / `limparHistorico` (D3 do `@po`: linha B-85); edição, importação ou troca de animal (não existem no componente).
- Rolagem ou foco automático para o aviso e o reanúncio de uma falha repetida (D2 do `@po`: linha B-85); mudar a posição ou o título do bloco `role="alert"`.
- Qualquer mudança de cálculo, validação, texto clínico, `ClinicalReviewNotice`, `noindex` ou do estado de homologação do controle de peso.
- Editar `erros-nos-componentes.test.ts`, `peso-controller-erros.test.ts`, o plano, os gates, `docs/clinical/` e `.aiox-core/`.
- E2E novo (ver D4).

## Não conferido

- **Navegador:** nenhum comportamento na tela (confirmação que continua aberta, aviso aparecendo, rolagem) foi visto; tudo é leitura do componente e execução das funções puras.
- **Modo privado do Safari e navegadores que bloqueiam `localStorage`:** não sei, em cada navegador, **qual** operação lança (`setItem`, `getItem`, `removeItem` ou o próprio acesso a `localStorage`). O desenho cobre `setItem` (o caso do plano) e já se comporta como hoje quando a leitura falha; o resto é do dono.
- **Que `removeItem` realmente falhe** com a lista visível (D3).
- Se há outra branch aberta que toque `ControlePesoTool.tsx` ou `peso-controller.ts` (não comparei branches).
- **Pelo `@po`:** `npm test` inteiro, cobertura das funções novas, `lint`/`typecheck` da raiz, navegador e CI; o desenho (A) foi rodado só numa cópia, nos testes citados em "Validação do `@po`". Se o React anuncia de novo o `role="alert"` numa segunda falha (risco 6) é leitura, não execução.
- O número de testes e a cobertura do `npm test` completo nesta árvore (só rodei `peso-controller-erros.test.ts`, 9/9 verdes junto de `clin009-virgula-peso-ira.test.ts`, e o guardrail na cópia).

## Invariantes respeitados

1. **Invariante 5 (calculadoras não homologadas ficam contidas):** o controle de peso está **"Liberada (armazenamento local do navegador)"** em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`; não é calculadora contida por `ClinicalReviewNotice`. Esta story não muda cálculo, validação, texto clínico nem esse estado (AC7), e não reativa nada.
2. **Invariante 7:** sem PII em log, evento ou relatório; nenhum `console.*` novo; textos fixos (AC8). Os dados dos testes são sintéticos.
3. Invariantes 1 a 4 e 6: nenhuma migration, nenhuma rota, nenhum cliente de serviço, nenhum cron, nada em produção; tudo no navegador do usuário.
4. Constituição: Artigo III (story antes do código), IV (nada inventado: o que não foi visto está em "Não conferido"), V (qualidade: AC9).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Forma do tratamento.** **Recomendação (A):** `deletarPesoComAviso` e `avisoDeFalhaDoHistorico` em `peso-controller.ts`, componente sem `catch`; guardrail 16/16 sem edição; testável por unidade. **(F):** `catch` no componente com variável intermediária; passa o guardrail por lacuna do teste de forma, sem teste de unidade. **(B):** o `catch` literal do plano; exige editar o AC13 do guardrail (custo: uma story de teste; conflita com "sem edição").
- **D2 — Janela de confirmação quando falha.** **Recomendação:** fica **aberta** (permite tentar de novo; igual ao salvar). **Alternativa:** fecha (a linha volta à lixeira; menos estado, mas a pessoa perde o ponto de repetir). Custo da troca: uma linha e o AC5/M10.
- **D3 — `handleLimpar` (`limparHistorico`, `removeItem` sem `try`).** **Recomendação:** **deixar fora** e abrir a linha **B-85** (baixa prioridade): é raro e não confirmado; exige texto novo (a reserva "salvar" não descreve apagar) e `RegistroPesoError` em `limparHistorico`, uma decisão de texto do `@po`. Custo se entrar agora: cerca de +0,1 d (função, texto, 5 testes, 4 mutantes). **Alternativa:** incluir nesta story.
- **D4 — Prova de interação.** **Recomendação:** só unidade e teste estrutural (esta story). **Alternativa:** um spec Playwright em `web/tests/e2e/` que sobrescreve `Storage.prototype.setItem`, clica em Confirmar e confere o alerta; custo cerca de +0,15 d e tempo no job "E2E Public"; não exigido pelo plano.
- **D5 — Estimativa.** O plano diz 0,1 d; recomendo **0,15 d** (D1 A: função nova em `src/lib` e dois arquivos de teste).

## Validação do `@po` (Pax, 2026-12-07, `local/b75` em `f760543`, base `e7370a4`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D5 fechadas em "Decisões do `@po`"; AC5, AC6, mutantes (M17 e M18 novos), tarefa 7, riscos, Fora de escopo, File List e o texto do plano já trazem o que foi decidido. Nenhuma decisão em aberto para o `@dev`.

**O que o `@po` executou (fora da árvore, cópia por `git archive HEAD` com `web/node_modules` por link, na pasta temporária da sessão):**

- **Divergência central, confirmada.** Na cópia, o `catch` literal da linha B-75 dentro do `handleDeletar` (`setErroStorage(error instanceof RegistroPesoError ? error.message : 'Não foi possível salvar o histórico neste navegador.')`): `erros-nos-componentes.test.ts` com **15 verdes e 1 falha**, a falha é o `REL-FIX-027 AC13` (o `deepEqual` de `:1101-1103` vê duas chamadas condicionais). A variante (F), com o texto guardado antes numa variável: **16/16**, só porque o filtro de `:1100` olha o argumento direto. O desenho (A) aplicado na cópia (as duas funções acrescentadas ao fim da "API Pública" de `peso-controller.ts`, o import trocado e o `handleDeletar` com `if (resultado.aviso) { setErroStorage(resultado.aviso); return }`): **16/16**, sem edição do guardrail; `eslint` dos dois arquivos sem erro nem aviso; `tsc --noEmit` do `web/` sem erro; `peso-controller-erros.test.ts` e `clinical-homologation-gates.test.ts` 10/10; os outros testes que leem o componente ou o módulo (`production-safety`, `guardrails/field-e-graficos`, `iter005-contraste-ferramentas`, `iter005-contraste-texto`) 53/53.
- **`deletarPeso` com `setItem` que lança, confirmado** (sonda com `localStorage` falso sobre o módulo da base): lança `RegistroPesoError` (`instanceof` e `name`), `message` igual ao texto de gravação, a string guardada em `vetdorim:peso-historico` idêntica à inicial, `obterErroStorage()` com o mesmo texto.
- **`limparHistorico` com `removeItem` que lança, confirmado:** lança `DOMException`, que não é `RegistroPesoError`; o gravado não muda.
- **Desenho (A) na cópia, pela mesma sonda:** falha de gravação devolve `{ removido: false, aviso: <texto de gravação> }` sem lançar e sem mudar o gravado; sucesso devolve `{ removido: true, aviso: null }` e `obterErroStorage()` volta a `null`; id inexistente `{ removido: false, aviso: null }`; `getItem` que lança `{ removido: false, aviso: null }` com o texto de leitura em `obterErroStorage()`; `avisoDeFalhaDoHistorico` devolve a reserva para `Error` comum e `undefined`, e `X` para `new RegistroPesoError('X')`. Isso prova que AC1 a AC4 são alcançáveis; não substitui os testes do `@dev`.
- **Texto, letra a letra:** `O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.` aparece igual (comparação de strings na sonda) em `peso-controller.ts` da base, na linha B-75 do plano (`docs/plano-conclusao-2026-12.md:133`) e no AC1 desta story; a reserva `Não foi possível salvar o histórico neste navegador.` igual em `ControlePesoTool.tsx:261` e no AC3.
- **Achado novo do `@po`:** o mesmo AC13 também conta **exatamente cinco** `new RegistroPesoError` em `peso-controller.ts` (`:1105-1107`). Uma função nova que crie o erro em vez de só reconhecê-lo quebra o guardrail; virou parte do AC6 e o mutante M17. Também pesa na D3: tratar `limparHistorico` com `RegistroPesoError` agora quebraria essa contagem.
- **Por leitura:** o bloco do aviso tem `role="alert"` (`ControlePesoTool.tsx:497`) e só existe quando `erroStorage` não é nulo (`:496`); Invariante 5: a ferramenta segue "Liberada (armazenamento local do navegador)" em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`, e o desenho não toca cálculo, validação, texto clínico nem homologação.

**Não rodados pelo `@po`:** `npm test` inteiro, cobertura, `lint`/`typecheck` da raiz (só os do `web/` na cópia, acima), navegador, Playwright, CI.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Excluir um peso avisa quando o navegador recusa gravar |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código, com arquivo:linha conferidos; reprodução executada confere com a sonda do `@po` |
| 3 | Critérios de aceite testáveis | 1 | Textos à mão, sentinelas, vermelho antes. Ajustados: AC5 prende a condição `resultado.aviso` (M18); AC6 prende a contagem de cinco `new RegistroPesoError` (M17) |
| 4 | Escopo dentro e fora | 1 | Dentro e fora listados; `handleLimpar` e a visibilidade do aviso decididos para a B-85 |
| 5 | Dependências | 1 | B-65 mesclada; nenhuma migration, rota ou banco |
| 6 | Estimativa | 1 | 0,15 d (D5) |
| 7 | Valor | 0,5 | O aviso certo passa a existir; mas, numa lista longa, quem enxerga pode não vê-lo (residual declarado, D2) |
| 8 | Riscos | 0,5 | Bons, mas faltavam a contagem de cinco do AC13 e a falha repetida sem reanúncio; acrescentados (risco 6, AC6) |
| 9 | Critério de pronto | 1 | AC9 a AC11, M1 a M18 |
| 10 | Alinhamento com plano e código | 1 | A divergência com a linha B-75 (forma literal) está correta e foi confirmada por execução; texto do plano ajustado abaixo |

## Decisões do `@po` (2026-12-07)

- **D1 — (A), `deletarPesoComAviso` e `avisoDeFalhaDoHistorico` em `peso-controller.ts`; componente sem `catch`.** Motivos: (i) passa o guardrail sem editá-lo, e o AC13 continua exato (uma chamada condicional no componente, cinco `new RegistroPesoError` no módulo); (ii) a decisão do texto fica numa função pura em `src/lib`, testável por unidade e dentro da cobertura, o que o componente não permite (o harness não clica); (iii) a forma no componente fica trivial e é presa pelo teste estrutural (AC5). Rejeitadas: (B) ajustar o AC13 para aceitar duas ocorrências não afrouxaria muito o que ele protege, mas editar um guardrail da `REL-FIX-027` só se justifica quando não há forma limpa sem edição, e aqui há; (F) passa só por lacuna do teste de forma e fica sem teste de unidade. Custo aceito: o componente passa a ter duas formas para a mesma falha (o `catch` do `handleSalvar` e a função da exclusão) e a reserva escrita em dois lugares (risco 4). Unificar o `handleSalvar` na função nova exigiria ajustar o AC13 (passaria a ver zero chamadas condicionais): fora desta story, sem linha própria (custo baixo, nenhum defeito).
- **D2 — A confirmação fica aberta quando a exclusão falha** (`return` antes de `setConfirmDeletar(null)`, como o salvar mantém o formulário). Fechar não daria mais sinal e tiraria o ponto de repetir. **Visibilidade do aviso: residual declarado, não exigido nesta story.** Por quê: o bloco já tem `role="alert"` e é inserido só quando aparece o erro, então o leitor de tela o anuncia; o risco real é de quem enxerga numa lista longa, e corrigir (rolagem ou foco com `ref`/`tabIndex`) muda o JSX, que esta story mantém intocado, e só se prova em navegador (o harness é `renderToStaticMarkup`), o que dobraria o item. O estado é seguro (nada se perde: o registro continua e a pessoa pode repetir). Vai para a linha **B-85**, junto da falha repetida sem reanúncio (risco 6).
- **D3 — `handleLimpar` fica fora; linha nova B-85.** Executado: `limparHistorico` com `removeItem` que lança devolve `DOMException` crua. Entrar agora exige texto novo para apagar (a reserva "salvar" não descreve o caso) e, se for com `RegistroPesoError` no módulo, quebra a contagem de cinco do AC13 (achado do `@po`), ou seja, também uma decisão de forma; não há prova de que `removeItem` falhe com a lista visível. Mesmo componente e mesmo aviso da D2: uma linha só.
- **D4 — Só unidade e teste estrutural, sem Playwright.** O plano pede teste que falha antes e passa depois, e a parte que decide (texto e "não lança") é pura; o teste estrutural prende a forma do `handleDeletar`. Um spec de navegador só se paga junto da visibilidade do aviso (B-85), que é onde ele provaria algo que a unidade não prova.
- **D5 — 0,15 d.** O plano diz 0,1 d; a função em `src/lib` e o arquivo de teste estrutural somam o excedente.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-034.controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.md` | esta story (`@sm`); checkboxes e File List real pelo `@dev` |
| `web/src/lib/peso-controller.ts` | (`@dev`) acréscimo de `avisoDeFalhaDoHistorico` e `deletarPesoComAviso`, sem alterar linha existente |
| `web/src/components/ferramentas/ControlePesoTool.tsx` | (`@dev`) import (`:7`) e `handleDeletar` (`:266-270`) |
| `web/tests/unit/peso-controller-exclusao.test.ts` (novo) | (`@dev`) AC1 a AC4 |
| `web/tests/unit/controle-peso-exclusao-componente.test.ts` (novo) | (`@dev`) AC5, AC10 |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-75 e linha nova B-85 (D2 e D3 do `@po`) |
| `docs/qa/gates/REL-FIX-034-*.yml` (novo) | (`@qa`) gate da story |

Sem diff esperado: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, `web/tests/unit/peso-controller-erros.test.ts`, `docs/clinical/`, `.aiox-core/`, `supabase/`.

## Texto proposto para o plano

**Linha B-75 quando implementada** (6 colunas, 7 barras; `<...>` a preencher pelo orquestrador depois do merge):

| B-75 | **Concluída em <data>** (story `REL-FIX-034` Done, GO 9/10 do `@po`; mesclada pelo PR <n>, `<sha>`; CI do PR, run `<id>`: <jobs>; `npm test` N/N, piso de cobertura OK. Gate do `@qa` <veredito>). Controle de peso (`web/src/components/ferramentas/ControlePesoTool.tsx`, `handleDeletar`): excluir um registro com o navegador recusando gravar agora mostra, no mesmo aviso de armazenamento que o salvar já usa, "O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.", e o histórico gravado não muda; o tratamento mora em `deletarPesoComAviso` (`web/src/lib/peso-controller.ts`), porque o `catch` literal no componente quebraria o AC13 do guardrail `erros-nos-componentes.test.ts`, que passou sem edição; cálculo, validação, textos e homologação "Liberada" intactos. Não visto em navegador (modo privado do Safari e afins ficam para o dono). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d | Teste que falha antes e passa depois: com `localStorage.setItem` que lança, excluir mostra o texto acima e o histórico gravado não muda; guardrail `erros-nos-componentes.test.ts` verde sem edição; `lint`, `typecheck` e `test` verdes |

**Linha nova B-85** (D2 e D3 do `@po`; 6 colunas, 7 barras):

| B-85 | Controle de peso, seguimento do aviso de armazenamento (origem: levantamento e validação da `REL-FIX-034`). (1) `web/src/components/ferramentas/ControlePesoTool.tsx:272-276`, `handleLimpar`: `limparHistorico` (`web/src/lib/peso-controller.ts:194-198`) chama `localStorage.removeItem` sem `try`; se o navegador recusar a remoção, lança `DOMException` crua e "Limpar tudo" falha sem aviso (executado só na parte pura; não visto em navegador nem confirmado que `removeItem` falhe com a lista visível); tratar com texto próprio para apagar (decisão do `@po` daquela story), numa forma que mantenha o AC13 do guardrail `erros-nos-componentes.test.ts` (que conta exatamente cinco `new RegistroPesoError` no módulo) ou que justifique ajustá-lo. (2) O aviso (`role="alert"`, acima do gráfico e da tabela) pode ficar fora da vista quando excluir ou limpar falham numa lista longa, e uma segunda falha com o mesmo texto não redesenha nem reanuncia o aviso (por leitura). Sem mudar cálculo, validação nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-75 | 0,15 d | Teste que falha antes e passa depois: com `removeItem` que lança, "Limpar tudo" mostra o aviso e o histórico gravado não muda; o aviso fica à vista quando excluir ou limpar falham longe do topo, conferido em navegador; guardrail `erros-nos-componentes.test.ts` verde; `lint`, `typecheck` e `test` verdes |

**Gate que recebe o bloco de fechamento:** `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (o da `REL-FIX-027`, de onde o item nasceu); a `REL-FIX-034` tem gate próprio do `@qa` (`docs/qa/gates/REL-FIX-034-*.yml`) e o fechamento do B-75 é registrado nos dois.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-75: problema em linguagem simples e no código (arquivo:linha de `e7370a4`), reprodução por execução das funções puras com `localStorage` falso e por leitura do componente, levantamento das chamadas que gravam (`handleLimpar` com a mesma falta de `try`), achado de que o `catch` literal do plano quebra o AC13 do guardrail (executado em cópia), desenho recomendado (função em `src/lib`), ACs, mutantes M1 a M16, tarefas, decisões D1 a D5. | `@sm` |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Status Draft → Ready. Divergência do `catch` literal confirmada por execução (15/16 no guardrail; (A) e (F) 16/16); `deletarPeso` e `limparHistorico` conferidos com `localStorage` falso; texto conferido letra a letra. D1 (A), D2 confirmação aberta e visibilidade como residual, D3 fora, D4 sem Playwright, D5 0,15 d. AC5 e AC6 ajustados, mutantes M17 e M18, riscos 2 e 6, Fora de escopo, File List, linha B-75 com GO 9/10 e linha B-85 reescrita (limpar e visibilidade do aviso). | `@po` |
