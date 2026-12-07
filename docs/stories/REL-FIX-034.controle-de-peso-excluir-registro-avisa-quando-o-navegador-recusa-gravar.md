# REL-FIX-034 — Controle de peso: excluir um registro avisa quando o navegador recusa gravar (B-75)

**Status:** Done (2026-12-07; mesclada pelo PR #95, merge `7734062`; gate do `@qa` CONCERNS nas duas iterações, não bloqueante, adiamentos aceitos pelo `@po` para a B-85; CI do PR: run `47916826469` (`pull_request`, cabeça `e4a9e8d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1684 testes, `src/lib/**` 94.67%, 94.11% e 94.78% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de comportamento pequena na ferramenta pública `/ferramentas/controle-de-peso` (SDC); muda código de aplicação (um acréscimo em `web/src/lib/peso-controller.ts` e o `handleDeletar` do componente) · **Data:** 2026-12-07
**Origem:** item **B-75** de `docs/plano-conclusao-2026-12.md:133`, achado do `@po` na validação da `REL-FIX-027` (`docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md`, linhas "B-75 (nova, achado do `@po`)" e "Linha nova B-75"; gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,1 d; **0,15 d mais 0,05 d da iteração 2** (D5 do `@po`, que confirma a proposta do `@sm`: a função nova em `src/lib` e o teste estrutural do componente somam um arquivo de teste a mais do que o plano previa).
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
5. **AC5 (o componente usa a função e mostra o aviso):** o teste estrutural do componente prova que `handleDeletar` não contém `try`, chama `deletarPesoComAviso(id)`, e no ramo de falha chama `setErroStorage(resultado.aviso)` e retorna antes de `setConfirmDeletar(null)` e de `carregarRegistros()` (D2 do `@po`); a condição do `if` do ramo de falha é exatamente `resultado.aviso` (não `!resultado.removido`); `deletarPeso` deixa de ser importado pelo componente (sem import sobrando; quem prende isso é o teste deste AC: no `lint`, `no-unused-vars` é só aviso e `npm run lint` sai 0 com o import sobrando, DOC-RF34-01).
6. **AC6 (guardrail sem edição e sem exceção):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` passa **sem nenhuma alteração** (`git diff` do arquivo vazio) e sem exceção nova; o AC13 (`:1097-1111`) segue vendo **uma** só chamada condicional de `setErroStorage` no componente e **exatamente cinco** `new RegistroPesoError` e um só `new Error('Formato de histórico inválido')` em `peso-controller.ts` (`:1105-1109`): as duas funções novas não instanciam `RegistroPesoError` nem `Error`, só reconhecem a classe por `instanceof`.
7. **AC7 (diff restrito: cálculo, validação, textos e homologação intactos):** o diff em `web/src` é só: o acréscimo das duas funções em `peso-controller.ts` (nenhuma linha existente alterada, `git diff` só com `+`), e no componente o import e as linhas de `handleDeletar`. `handleSalvar`, `handleLimpar`, `validar`, os textos exibidos, o JSX e `docs/clinical/` ficam sem diff; a linha "Liberada" de `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16` não muda; `peso-controller-erros.test.ts` e `clinical-homologation-gates.test.ts` passam sem edição.
8. **AC8 (sem log e sem PII):** nenhum `console.*` novo (a busca `console.` nos dois arquivos de `src` continua sem ocorrência, como hoje); nenhum texto novo interpola id, nome ou texto do erro.
9. **AC9 (qualidade):** `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK."; as duas funções novas com 100% de linhas, branches e funções no `lcov` (`src/lib/peso-controller.ts` não tem piso próprio; entra no `src/lib/**`).
10. **AC10 (sem caractere invisível):** nenhum dos arquivos tocados (a story, `peso-controller.ts`, `ControlePesoTool.tsx` e os testes novos) tem caractere invisível literal (a expressão `INVISIBLE` de `erros-nos-componentes.test.ts:1131`, aplicada por varredura do `@dev`; **eu varri** `ControlePesoTool.tsx`, `peso-controller.ts` e `peso-controller-erros.test.ts` na base: nenhum).
11. **AC11 (vermelho antes, verde depois):** o `@dev` mostra os testes novos **falhando** contra a base `e7370a4` (as funções não existem; AC1 a AC5) e passando depois.
12. **AC12 (iteração 2: o botão Confirmar chama o tratador e nada mais):** um teste novo em `web/tests/unit/controle-peso-exclusao-componente.test.ts`, por AST de `ControlePesoTool.tsx`, prova: (a) no JSX devolvido por `ControlePesoTool` há **uma** expressão condicional cuja condição, sem espaços, é `confirmDeletar===r.id`, e no ramo verdadeiro dela há **um** `<button>` cujo texto é `Confirmar`; (b) os atributos desse botão são, na ordem, exatamente `onClick` e `className` (sem `disabled` nem outro); (c) o `onClick` dele, sem espaços, é exatamente `()=>handleDeletar(r.id)` (função de seta com corpo de expressão: nada antes nem depois da chamada, logo nem `setConfirmDeletar(null)` antes, Q09, nem `carregarRegistros()` depois, Q17); (d) o identificador `handleDeletar` aparece **duas** vezes no arquivo, a declaração e essa chamada (Q10, Q21); (e) nenhuma chamada a `carregarRegistros` dentro do JSX devolvido pelo componente.
13. **AC13 (iteração 2: o aviso é desenhado sem depender da confirmação):** o mesmo arquivo de teste prova: (a) há **um** elemento JSX com `role="alert"` no JSX devolvido pelo componente (Q26); (b) ele é o operando direito de um `&&` cujo operando esquerdo, sem espaços, é exatamente `erroStorage` (Q19, Q19b, Q22); (c) a expressão JSX que contém esse `&&` é filha direta do elemento raiz devolvido pelo componente (o `<div className="space-y-6">`), sem outra condição acima dela; (d) dentro do bloco há **uma** expressão JSX que é exatamente `erroStorage` (o texto do aviso aparece, Q23).
14. **AC14 (iteração 2: vermelho por mutante, sem tocar `web/src`):** o código de hoje já está certo, então o vermelho é por mutante: o `@dev` aplica Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25 e Q26 (tabela de mutantes), um por vez, numa **cópia** fora da árvore, mostra os testes do AC12 ou do AC13 falhando em cada um e o original passando. Na iteração 2, `git diff` de `web/src` é vazio; nenhum teste existente é removido, pulado nem afrouxado (só acréscimo de testes); `erros-nos-componentes.test.ts` sem diff; `lint`, `typecheck`, `npm test` verdes e "Piso de cobertura: OK."; AC10 continua valendo para os arquivos tocados.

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
| M13 | o componente voltar a importar/chamar `deletarPeso` direto | AC5 (o `lint` só avisa) |
| M14 | `console.error(error)` no `catch` | AC8 |
| M15 | editar o guardrail ou `peso-controller-erros.test.ts` para passar | AC6, AC7 |
| M16 | mudar uma linha existente de `peso-controller.ts` (texto, limite, validação) | AC7 |
| M17 | a função nova cria o erro (`new RegistroPesoError(...)`) em vez de só reconhecê-lo (sexta instância no módulo) | AC6 (AC13 da `REL-FIX-027` conta cinco) |
| M18 | o componente decide a falha por `!resultado.removido` em vez de `resultado.aviso` (com id inexistente ou leitura bloqueada, chama `setErroStorage(null)`, apaga o aviso de leitura e prende a confirmação aberta) | AC5 |
| Q09 | (iteração 2) o botão Confirmar chama `setConfirmDeletar(null)` antes de `handleDeletar(r.id)` (fecha a confirmação na falha, contra a D2) | AC12 (c) |
| Q10 | (iteração 2) o botão Confirmar deixa de chamar `handleDeletar` (por exemplo, `onClick={() => setConfirmDeletar(null)}`): nada acontece e nenhum aviso | AC12 (c), (d) |
| Q17 | (iteração 2) o botão Confirmar chama `carregarRegistros()` depois de `handleDeletar(r.id)` (a releitura zera o aviso no mesmo clique) | AC12 (c), (e) |
| Q19 | (iteração 2) o aviso só com a confirmação fechada: `{erroStorage && !confirmDeletar && (` | AC13 (b) |
| Q19b | (iteração 2) a mesma condição na outra ordem: `{!confirmDeletar && erroStorage && (` | AC13 (b) |
| Q21 | (iteração 2) o botão Cancelar da confirmação passa a chamar `handleDeletar(r.id)` | AC12 (d) |
| Q22 | (iteração 2) o aviso condicionado também à lista: `{registros.length > 0 && erroStorage && (` | AC13 (b) |
| Q23 | (iteração 2) o bloco do aviso troca `{erroStorage}` por um texto fixo (o título aparece, o motivo não) | AC13 (d) |
| Q25 | (iteração 2) o botão Confirmar ganha `disabled={Boolean(erroStorage)}` (não dá para tentar de novo depois da falha) | AC12 (b) |
| Q26 | (iteração 2) `role="alert"` trocado por `role="status"` no bloco do aviso | AC13 (a) |

## Tarefas

1. [x] `@dev`: ler `web/AGENTS.md` e confirmar que nada do Next muda aqui (só `'use client'` e `useState` já usados).
2. [x] Teste primeiro (vermelho): arquivo novo `web/tests/unit/peso-controller-exclusao.test.ts` com o dublê de `localStorage` (copiar o padrão de `peso-controller-erros.test.ts:19-52` para dentro do arquivo novo; não editar o existente): AC1 a AC4.
3. [x] Teste primeiro (vermelho): arquivo novo `web/tests/unit/controle-peso-exclusao-componente.test.ts` com a leitura por AST do `handleDeletar` (AC5, M9 a M13) e a varredura de invisíveis (AC10). Mostrar o vermelho contra `e7370a4` (AC11).
4. [x] Acrescentar `avisoDeFalhaDoHistorico` e `deletarPesoComAviso` ao fim da seção "API Pública" de `peso-controller.ts`, sem tocar linha existente.
5. [x] Trocar `deletarPeso` por `deletarPesoComAviso` no import e em `handleDeletar` (`ControlePesoTool.tsx:7`, `:266-270`); nada mais no componente.
6. [x] Rodar `erros-nos-componentes.test.ts` (AC6), `lint`, `typecheck`, `npm test` e conferir "Piso de cobertura: OK." e `git diff` restrito (AC7).
7. [x] Marcar os checkboxes e preencher a File List real. O `@qa` mata M1 a M18 em cópia fora da árvore e fecha o gate.
8. [x] Iteração 2 (`@dev`): acrescentar a `web/tests/unit/controle-peso-exclusao-componente.test.ts` os testes do AC12 e do AC13, sem alterar nem remover os testes que já existem nesse arquivo; nada em `web/src`.
9. [x] Iteração 2: aplicar Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25 e Q26 um por vez numa cópia fora da árvore e registrar o vermelho de cada um e o verde do original (AC14).
10. [x] Iteração 2: rodar `lint`, `typecheck`, `npm test` (com "Piso de cobertura: OK.") e conferir `git diff` vazio em `web/src` e em `erros-nos-componentes.test.ts`; atualizar Dev Agent Record, File List e Change Log; Status para Ready for Review.
11. [ ] Iteração 2 (`@qa`): refazer os mutantes da tabela marcados "(iteração 2)" e atualizar o gate.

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
| `web/tests/unit/controle-peso-exclusao-componente.test.ts` (novo) | (`@dev`) AC5, AC10; na iteração 2, só acréscimo dos testes do AC12 e do AC13 |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-75 e linha nova B-85 (D2 e D3 do `@po`) |
| `docs/qa/gates/REL-FIX-034-*.yml` (novo) | (`@qa`) gate da story |

Sem diff esperado: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, `web/tests/unit/peso-controller-erros.test.ts`, `docs/clinical/`, `.aiox-core/`, `supabase/`.

## Texto proposto para o plano

**Linha B-75 quando implementada** (6 colunas, 7 barras; `<...>` a preencher pelo orquestrador depois do merge):

| B-75 | **Concluída em <data>** (story `REL-FIX-034` Done, GO 9/10 do `@po`; mesclada pelo PR <n>, `<sha>`; CI do PR, run `<id>`: <jobs>; `npm test` N/N, piso de cobertura OK. Gate do `@qa` <veredito>). Controle de peso (`web/src/components/ferramentas/ControlePesoTool.tsx`, `handleDeletar`): excluir um registro com o navegador recusando gravar agora mostra, no mesmo aviso de armazenamento que o salvar já usa, "O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.", a confirmação da linha continua aberta para tentar de novo e o histórico gravado não muda; o tratamento mora em `deletarPesoComAviso` (`web/src/lib/peso-controller.ts`), porque o `catch` literal no componente quebraria o AC13 do guardrail `erros-nos-componentes.test.ts`, que passou sem edição; cálculo, validação, textos e homologação "Liberada" intactos. Na iteração 2 (achado TEST-RF34-01 do gate), testes por AST prendem o botão Confirmar (chama só o tratador) e o aviso (desenhado sem depender da confirmação). Não visto em navegador (modo privado do Safari e afins ficam para o dono); `handleLimpar`, a visibilidade do aviso e a falha repetida ficam na B-85. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-65 | 0,2 d | Teste que falha antes e passa depois: com `localStorage.setItem` que lança, excluir mostra o texto acima e o histórico gravado não muda; botão Confirmar e aviso presos por teste; guardrail `erros-nos-componentes.test.ts` verde sem edição; `lint`, `typecheck` e `test` verdes |

**Linha nova B-85** (D2 e D3 do `@po`; texto do `closure_proposals.b_85` do gate, aceito pelo `@po` na decisão sobre o gate, já com o TEST-RF34-02; 6 colunas, 7 barras):

| B-85 | Controle de peso, seguimento do aviso de armazenamento (origem: levantamento, validação e gate da `REL-FIX-034`). (1) `web/src/components/ferramentas/ControlePesoTool.tsx:276-280`, `handleLimpar`: `limparHistorico` (`web/src/lib/peso-controller.ts:194-198`) chama `localStorage.removeItem` sem `try`; se o navegador recusar a remoção, lança `DOMException` crua e "Limpar tudo" falha sem aviso (executado só na parte pura; não visto em navegador nem confirmado que `removeItem` falhe com a lista visível); tratar com texto próprio para apagar (decisão do `@po` daquela story), numa forma que mantenha o AC13 do guardrail `erros-nos-componentes.test.ts` (que conta exatamente cinco `new RegistroPesoError` no módulo) ou que justifique ajustá-lo; o `handleLimpar` hoje não tem teste nenhum (TEST-RF34-02: tirar `setConfirmLimpar(false)` ou inverter a ordem passa na suíte). (2) O aviso (`role="alert"`, acima do gráfico e da tabela) pode ficar fora da vista de quem enxerga quando excluir ou limpar falham numa lista longa, e uma segunda falha com o mesmo texto não redesenha nem reanuncia o aviso (por leitura). Sem mudar cálculo, validação nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-75 | 0,15 d | Teste que falha antes e passa depois: com `removeItem` que lança, "Limpar tudo" mostra o aviso e o histórico gravado não muda; forma do `handleLimpar` presa por teste; o aviso fica à vista quando excluir ou limpar falham longe do topo, conferido em navegador; guardrail `erros-nos-componentes.test.ts` verde; `lint`, `typecheck` e `test` verdes |

Sem linha B-NN: o TEST-RF34-01 entra na iteração 2, e a proposta `b_nn_trava_do_jsx` do gate não vai para o plano.

**Gate que recebe o bloco de fechamento:** `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (o da `REL-FIX-027`, de onde o item nasceu); a `REL-FIX-034` tem gate próprio do `@qa` (`docs/qa/gates/REL-FIX-034-*.yml`) e o fechamento do B-75 é registrado nos dois.

## Dev Agent Record (`@dev`, Dex, 2026-12-07, `local/b75`, base `e7370a4`)

**Modo:** YOLO. Desenho D1 (A) e D2 do `@po`, sem desvio de escopo. `web/AGENTS.md` lido: nada do Next muda (o componente já é `'use client'` e só usa `useState`).

### Commits

| Hash | Mensagem |
|---|---|
| `75d8b1f` | `test(peso): exclusão de registro avisa quando a gravação falha [B-75]` (vermelho) |
| `abbfadd` | `fix(peso): excluir registro avisa quando o navegador recusa gravar [B-75]` (verde) |
| `4a3b0c7` | `test(peso): reforço contra mutante vivo P9, exclusão sem window [B-75]` |
| (este) | `docs(story): REL-FIX-034 implementada, aguardando gate do @qa [B-75]` |

### Contagens (executadas nesta árvore)

| | Antes (`6b82d66`) | Depois (`4a3b0c7`) |
|---|---|---|
| `npm test`: arquivos | 110 | 112 |
| `npm test`: testes | 1665/1665 | 1678/1678 (+13: 8 em `peso-controller-exclusao`, 5 em `controle-peso-exclusao-componente`) |
| Cobertura `src/lib/**` (linhas / branches / funções) | 94.62% / 94.07% / 94.62% | 94.67% / 94.11% / 94.78% (pisos 93 / 92 / 92) |
| Cobertura `src/app/api/**` | 93.92% / 91.65% / 95.12% | igual (pisos 91 / 84 / 94) |
| "Piso de cobertura: OK." | sim | sim |
| `peso-controller.ts` (linhas / branches / funções) | 89.88% / 85.00% / 77.78% | 92.93% / 90.20% / 85.71% |
| Testes que leem o componente ou o módulo | 79/79 (`clinical-homologation-gates` 4, `production-safety` 26, `guardrails/erros-nos-componentes` 16, `guardrails/field-e-graficos` 8, `iter005-contraste-ferramentas` 8, `peso-controller-erros` 6, `iter005-contraste-texto` 11) | os mesmos 79/79, mais os 13 novos |

As duas funções novas: 100% de linhas, branches e funções no `lcov` (`avisoDeFalhaDoHistorico` 10 chamadas, `deletarPesoComAviso` 8; os 5 `BRDA` das linhas 264-280 com contagem maior que zero). As linhas sem cobertura do módulo (`limparHistorico`, `downloadCSV`, `contarRegistros` e o `typeof window` de `lerStorage`) já estavam assim antes.

### Vermelho e verde (AC11)

- **Vermelho** (`75d8b1f`, código da base): 12 testes, **10 falham** (os 7 de AC1 a AC4, porque as funções não existem; os 2 de AC5 e o de AC6 estrutural) e **2 passam** (AC8 e AC10, caracterização do que já é verdade na base).
- **Verde** (`abbfadd`): 12/12; com o reforço (`4a3b0c7`), 13/13.

### Mutantes (um por vez, script fora da árvore; arquivo restaurado com `git checkout --` depois de cada um; árvore limpa no fim)

Testes rodados para cada mutante: os 2 novos, `guardrails/erros-nos-componentes`, `peso-controller-erros` e `clinical-homologation-gates`.

| # | Mutante aplicado | Resultado | Morto por |
|---|---|---|---|
| M1 | `deletarPesoComAviso` sem `try/catch` | morto | AC1/AC2, AC4 (falha seguida de sucesso), AC6 estrutural |
| M2 | `error instanceof Error ? error.message` | morto | AC3 (reserva), AC6 estrutural |
| M3 | reserva trocada por outro texto; e por `''` (dois mutantes) | mortos | AC3 |
| M4 | `disponível` → `disponivel` no texto de gravação | morto | AC1/AC2, AC4; `peso-controller-erros` |
| M5 | `removeItem` do histórico no `catch` | morto | AC1/AC2, AC4 |
| M6 | `removido: true` no ramo de falha | morto | AC1/AC2, AC4 |
| M7 | aviso não nulo no sucesso; e aviso com id inexistente (dois mutantes) | mortos | AC4 |
| M8 | `aviso: obterErroStorage()` (devolve o texto de leitura como aviso) | morto | AC4 (`getItem` que lança) |
| M9 | o ramo não chama `setErroStorage` | morto | AC5 |
| M10 | `setConfirmDeletar(null)` antes do `return` | morto | AC5 |
| M11 | `carregarRegistros()` no ramo de falha | morto | AC5 |
| M12 | `try/catch` de volta no `handleDeletar` | morto | AC5; guardrail AC13 da `REL-FIX-027` |
| M13 | import e chamada de `deletarPeso` direto | morto | AC5 (os dois testes) |
| M14 | `console.error(error)` no `catch` | morto | AC8 |
| M15 | linha acrescentada ao guardrail e a `peso-controller-erros.test.ts` | morto | conferência de diff (`git diff --quiet` sai 1); não é teste, é a verificação do AC6/AC7 |
| M16 | `MAX_REGISTROS` 500 → 501; e `deletarPeso` engolindo a falha (`try { escreverStorage } catch { return false }`) | mortos | `peso-controller-erros` (limite); AC1/AC2 e AC4 (o segundo). Também a conferência `git diff -U0` sem linha `-` |
| M17 | `new RegistroPesoError(...)` dentro de `deletarPesoComAviso` | morto | guardrail AC13 (sexta instância); AC6 estrutural |
| M18 | condição `!resultado.removido` | morto | AC5 |
| P1 | reconhecer por `name === 'RegistroPesoError'` em vez de `instanceof` | morto | AC3 (objeto com o mesmo `name`), AC6 estrutural |
| P2 | ramo sem `return` (cai no fechar e recarregar) | morto | AC5 |
| P3 | relançar erro que não seja `RegistroPesoError` | morto | AC6 estrutural (sem `throw`). Por comportamento seria inalcançável hoje: `deletarPeso` só lança `RegistroPesoError` |
| P4 | condição `resultado.aviso !== null` | morto | AC5 (forma exata) |
| P5 | aviso a partir de `obterErroStorage()` em vez do erro recebido | morto | AC3 (os dois), AC6 estrutural |
| P6 | `removido: true` sempre que não lança | morto | AC4 (id inexistente, leitura bloqueada) |
| P7 | `setErroStorage(obterErroStorage())` no ramo | morto | AC5 |
| P8 | import de `deletarPeso` sobrando ao lado do novo | morto | AC5 (import); o `lint` também acusaria |
| P9 | sem `window`, devolver `removido: true` | **vivo** no primeiro passe; reforço `4a3b0c7` (teste "sem window") o mata | AC4 (reforço) |

Total: M1 a M18 (21 mutantes contando as variantes de M3, M7 e M16) e 9 próprios; **todos mortos** depois do reforço; nenhum equivalente aceito. Tarefa 7: a parte do `@dev` (checkboxes e File List) está feita; a rodada de mutantes do `@qa` e o gate ficam com o `@qa`.

### Gate local (da raiz do worktree, depois de `4a3b0c7`)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: 1678/1678, 112 arquivos; "Piso de cobertura: OK." (números acima).
- `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".
- AC6/AC7: `git diff e7370a4` sem diff em `erros-nos-componentes.test.ts`, `peso-controller-erros.test.ts` e `docs/clinical/` (linha 16 segue "Liberada (armazenamento local do navegador)"); em `peso-controller.ts`, zero linhas removidas (só acréscimo, 26 linhas ao fim da "API Pública"); no componente, só o import (`:7`) e o `handleDeletar`. Sem diff em `supabase/`, `.github/`, `.aiox-core/`.
- AC8: `console.` ausente nos dois arquivos de `src` (contagem 0, também presa por teste).
- AC10: varredura com a expressão `INVISIBLE` do guardrail nos cinco arquivos da story (teste do AC10, que roda no `npm test`): nenhum.

### Desvios e decisões do `@dev`

- **Expectativa corrigida entre vermelho e verde:** o texto esperado do ramo do aviso no teste estrutural tinha `;` entre as instruções; o projeto escreve sem `;`, e a forma comparada é a mesma. Ajuste no commit verde (`abbfadd`, registrado na mensagem). Nenhum teste foi afrouxado.
- **Escape da expressão `INVISIBLE`:** a ferramenta de edição gravou a expressão com caracteres literais (o arquivo nem compilava); a linha foi regravada por script, copiada da linha ASCII do guardrail, e conferida (o próprio teste do AC10 confere que a expressão reconhece U+200B e U+FEFF e não acusa acentuação comum).
- **Testes além do mínimo dos ACs** (todos dentro de AC3, AC4, AC6 e AC8): `DOMException`, `null` e objeto com o mesmo `name` no AC3; o caso "sem `window`" no AC4 (reforço contra P9); teste estrutural do AC6 (funções novas exportadas, sem `new` nem `throw`, `instanceof RegistroPesoError` único); teste do AC8 (`console.` ausente).
- `deletarPesoComAviso` chama `deletarPeso` dentro do `try` (reaproveita a regra existente; o teste do AC6 prende isso).

### Não conferido

- **Navegador:** nada foi visto em tela (confirmação que fica aberta, aviso aparecendo, leitura pelo leitor de tela do `role="alert"`, rolagem numa lista longa). A prova do componente é por fonte (L1 da `REL-FIX-027`).
- Modo privado do Safari e navegadores que bloqueiam `localStorage`: qual operação lança em cada um.
- CI do GitHub e E2E: não rodados (sem E2E novo, D4).
- Outras branches que toquem os mesmos arquivos: não comparadas.
- CodeRabbit: não rodado (o CLI do projeto roda em WSL, indisponível neste ambiente).

## Dev Agent Record, iteração 2 (`@dev`, Dex, 2026-12-07, `local/b75`, cabeça de partida `9e06b70`)

Escopo: TEST-RF34-01 (AC12 a AC14, tarefas 8 a 10). Só testes acrescentados em `web/tests/unit/controle-peso-exclusao-componente.test.ts`; `git diff 9e06b70` vazio em `web/src`, `web/tests/unit/guardrails/`, `supabase/`, `.github/`, `.aiox-core/` e `docs/clinical/`; `git diff -U0 9e06b70` do arquivo de teste sem nenhuma linha `-` (os testes anteriores à iteração 2 ficaram intactos).

### Commits

| Hash | Mensagem |
|---|---|
| `9c37405` | `test(peso): travas do JSX da exclusão de registro (iteração 2) [B-75]` (AC12 e AC13) |
| `747b76c` | `test(peso): reforço das travas do JSX contra mutantes vivos D5 e D6 (iteração 2) [B-75]` |
| (este) | `docs(story): REL-FIX-034 iteração 2 implementada, aguardando gate do @qa [B-75]` |

### Contagens

| | Antes (`9e06b70`) | Depois (`747b76c`) |
|---|---|---|
| `npm test` | 1678/1678, 112 arquivos | 1681/1681, 112 arquivos (+3) |
| `controle-peso-exclusao-componente.test.ts` | 5 | 8 (AC12, AC13 e o reforço do AC13) |
| Cobertura `src/lib/**` (linhas / branches / funções) | 94.67% / 94.11% / 94.78% | igual |
| Cobertura `src/app/api/**` | 93.92% / 91.65% / 95.12% | igual |
| "Piso de cobertura: OK." | sim | sim |

### Testes novos

- **AC12** (`REL-FIX-034 AC12: o botão Confirmar da exclusão chama handleDeletar(r.id) e nada mais`): (a) uma condicional `confirmDeletar===r.id` com um só `<button>` de texto `Confirmar` no ramo verdadeiro; (b) atributos, na ordem, `onClick` e `className`; (c) `onClick` exatamente `()=>handleDeletar(r.id)`; (d) `handleDeletar` duas vezes no arquivo (declaração e essa chamada); (e) nenhuma chamada a `carregarRegistros` no JSX devolvido.
- **AC13** (`REL-FIX-034 AC13: o aviso role="alert" é desenhado só por erroStorage, fora da confirmação`): (a) um só elemento `role="alert"`; (b) operando direito de um `&&` cujo esquerdo é exatamente `erroStorage`; (c) a expressão JSX é filha direta do `<div className="space-y-6">` devolvido; (d) uma expressão JSX exatamente `erroStorage` dentro do bloco.
- **Reforço do AC13** (`REL-FIX-034 AC13 (reforço): o bloco do aviso não tem atributo que o esconda`): sem atributo espalhado, sem `hidden`, `style`, `aria-hidden` nem `inert`; `className` em texto fixo, sem `hidden`, `invisible`, `sr-only` nem `opacity-0`. Atributos que não escondem (`ref`, `tabIndex`, `id`, que a B-85 pode precisar) continuam livres.

### Vermelho por mutante (AC14)

Cópia por `git archive HEAD` fora da árvore (`dev-b75/it2-copia/` na pasta temporária da sessão), `web/node_modules` por link para o do repositório principal; um mutante por vez no `ControlePesoTool.tsx` da cópia, original restaurado depois de cada um (conferido igual no fim). Para cada mutante rodaram 9 arquivos: os 2 da story, `guardrails/erros-nos-componentes`, `peso-controller-erros`, `clinical-homologation-gates`, `production-safety`, `guardrails/field-e-graficos`, `iter005-contraste-ferramentas` e `iter005-contraste-texto`. **Original: os 9 verdes.**

| # | Mutante | Resultado | Morto por |
|---|---|---|---|
| Q09 | Confirmar: `setConfirmDeletar(null)` antes de `handleDeletar(r.id)` | morto | AC12 (c) |
| Q10 | Confirmar: `onClick={() => setConfirmDeletar(null)}` | morto | AC12 (c) |
| Q17 | Confirmar: `carregarRegistros()` depois de `handleDeletar(r.id)` | morto | AC12 (c) |
| Q19 | `{erroStorage && !confirmDeletar && (` | morto | AC13 (b) |
| Q19b | `{!confirmDeletar && erroStorage && (` | morto | AC13 (b) |
| Q21 | Cancelar chama `handleDeletar(r.id)` | morto | AC12 (d) |
| Q22 | `{registros.length > 0 && erroStorage && (` | morto | AC13 (b) |
| Q23 | `{erroStorage}` trocado por texto fixo | morto | AC13 (d) |
| Q25 | Confirmar com `disabled={Boolean(erroStorage)}` | morto | AC12 (b) |
| Q26 | `role="status"` no lugar de `role="alert"` | morto | AC13 (a) e o reforço |
| D1 | o aviso embrulhado em `{confirmDeletar === null && <div>…</div>}` (aninhamento) | morto | AC13 (c) |
| D2 | rótulos Confirmar e Cancelar trocados entre os botões | morto | AC12 (c) |
| D3 | atributo espalhado `{...{ disabled: … }}` no Confirmar | morto | AC12 (b) |
| D4 | condição da linha `confirmDeletar === r.id && !erroStorage` | morto | AC12 (a) |
| D5 | `hidden={Boolean(confirmDeletar)}` no bloco do aviso | **vivo** no primeiro passe; morto pelo reforço `747b76c` | reforço do AC13 |
| D6 | `className` condicional à confirmação (`'hidden'`) no bloco do aviso | **vivo** no primeiro passe; morto pelo reforço | reforço do AC13 |
| D7 | `{confirmDeletar ? null : erroStorage}` no texto do aviso | morto | AC13 (d) |
| D8 | `handleDeletar(confirmDeletar ?? r.id)` | morto | AC12 (c) |
| D9 | classe `hidden` fixa no bloco do aviso | morto | reforço do AC13 |
| D10 | `aria-hidden={Boolean(confirmDeletar)}` no bloco do aviso | morto | reforço do AC13 |
| D11 | `style={{ display: confirmDeletar ? 'none' : undefined }}` no bloco do aviso | morto | reforço do AC13 |

Total: 10 da story e 11 próprios, todos mortos depois do reforço; nenhum equivalente aceito.

### Mudanças legítimas (os testes novos não deveriam reprovar sem necessidade)

| # | Mudança | Resultado |
|---|---|---|
| L1 | outro título do aviso e outras classes do botão Confirmar | passa |
| L2 | elemento novo acima do aviso | passa |
| L5 | reformatação do `onClick` (espaços e quebras) | passa |
| L6 | `tabIndex={-1}` no bloco do aviso (foco, B-85) | passa |
| L3 | `type="button"` no Confirmar | **reprova (limite)**: o AC12 (b) exige exatamente `onClick` e `className`; quem acrescentar `type` ajusta o teste junto |
| L4 | `role={'alert'}` em expressão em vez de texto | **reprova (limite)**: o teste lê o literal `role="alert"` |

Limites também por desenho: extrair o botão ou o aviso para outro componente reprova (a leitura é do JSX devolvido por `ControlePesoTool`); a prova segue por fonte, não por tela (L1 da `REL-FIX-027`).

### Gate local (da raiz do worktree, em `747b76c`)

`npm run lint` 0; `npm run typecheck` 0; `npm test` 1681/1681 (112 arquivos), "Piso de cobertura: OK.", `src/lib/**` 94.67/94.11/94.78 e `src/app/api/**` 93.92/91.65/95.12; `npm run check:migrations` "Migration integrity PASS: 45 active file(s)". AC10: o teste de invisíveis (no mesmo arquivo) passa com a story e o arquivo de teste desta iteração.

### Desvios

- **Três commits em vez de dois:** o reforço contra D5 e D6 (mutantes próprios vivos) entrou em commit separado, `747b76c`.
- **Duas linhas do próprio teste da iteração 2 trocadas no reforço:** `assert.equal(direito, alerta, …)` e `assert.equal(expressao.parent, raiz, …)` viraram `assert.ok(<a> === <b>, …)`. Motivo: no mutante D1, o `AssertionError` tentava montar o diff de dois nós do TypeScript e o processo morria por falta de memória (sem mensagem). A comparação é a mesma (identidade); nenhum teste anterior à iteração 2 mudou (`git diff -U0 9e06b70` sem linha `-`).
- O reforço do AC13 vai além do texto do AC13 (proíbe atributos e classes que escondem o bloco); fica dentro do objetivo do AC13 ("o aviso é desenhado sem depender da confirmação").

### Não conferido

- Navegador e leitor de tela: nada visto em tela; os testes provam a forma do JSX, não o que aparece.
- CI do PR (COND-RF34-01) e o rebase sobre `dfdd7ca` (COND-RF34-02): não feitos nesta iteração (fora da missão do `@dev`).
- `tsc` e `eslint` sobre cada mutante: não rodados (só os testes); o gate de `lint` e `typecheck` foi rodado no código real.
- CodeRabbit: não rodado (WSL indisponível).

## File List (real, `@dev`)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/peso-controller.ts` | acréscimo de `avisoDeFalhaDoHistorico` e `deletarPesoComAviso` ao fim da "API Pública"; nenhuma linha existente alterada |
| `web/src/components/ferramentas/ControlePesoTool.tsx` | import (`deletarPeso` → `deletarPesoComAviso`) e `handleDeletar` |
| `web/tests/unit/peso-controller-exclusao.test.ts` (novo) | AC1 a AC4 (8 testes) |
| `web/tests/unit/controle-peso-exclusao-componente.test.ts` (novo) | AC5, AC6 estrutural, AC8, AC10 (5 testes); iteração 2, só acréscimo: AC12, AC13 e o reforço do AC13 (8 testes no total) |
| `docs/stories/REL-FIX-034.controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.md` | Status, checkboxes, Dev Agent Record, File List, Change Log |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-75: problema em linguagem simples e no código (arquivo:linha de `e7370a4`), reprodução por execução das funções puras com `localStorage` falso e por leitura do componente, levantamento das chamadas que gravam (`handleLimpar` com a mesma falta de `try`), achado de que o `catch` literal do plano quebra o AC13 do guardrail (executado em cópia), desenho recomendado (função em `src/lib`), ACs, mutantes M1 a M16, tarefas, decisões D1 a D5. | `@sm` |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Status Draft → Ready. Divergência do `catch` literal confirmada por execução (15/16 no guardrail; (A) e (F) 16/16); `deletarPeso` e `limparHistorico` conferidos com `localStorage` falso; texto conferido letra a letra. D1 (A), D2 confirmação aberta e visibilidade como residual, D3 fora, D4 sem Playwright, D5 0,15 d. AC5 e AC6 ajustados, mutantes M17 e M18, riscos 2 e 6, Fora de escopo, File List, linha B-75 com GO 9/10 e linha B-85 reescrita (limpar e visibilidade do aviso). | `@po` |
| 2026-12-07 | 0.3 | Implementação (D1 A, D2): testes vermelhos (`75d8b1f`), funções em `peso-controller.ts` e `handleDeletar` (`abbfadd`), reforço contra o mutante P9 (`4a3b0c7`); M1 a M18 e 9 próprios mortos; `lint`, `typecheck`, `npm test` 1678/1678 com piso OK e `check:migrations` verdes; Dev Agent Record e File List real. Status Ready → Ready for Review. | `@dev` |
| 2026-12-07 | 0.4 | Decisão do `@po` sobre o gate CONCERNS (iteração 2): Q09, Q10, Q17 e Q19 reproduzidos vivos em cópia; TEST-RF34-01 entra agora (AC12 a AC14, mutantes Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25 e Q26, tarefas 8 a 11, só teste); TEST-RF34-02 para a B-85; DOC-RF34-01 corrigido no AC5 e no M13; INFO-RF34-01 e 02 sem ação; linha B-75 com 0,2 d, B-85 com o texto do gate, sem B-NN; pergunta ao dono reescrita. Status Ready for Review → Ready. | `@po` |
| 2026-12-07 | 0.5 | Iteração 2 (`@dev`): testes do AC12 e do AC13 (`9c37405`) e reforço contra os mutantes próprios D5 e D6 (`747b76c`), só acréscimo em `controle-peso-exclusao-componente.test.ts`, nada em `web/src`; Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25, Q26 e 11 mutantes próprios mortos numa cópia; `lint`, `typecheck`, `npm test` 1681/1681 com piso OK e `check:migrations` verdes; Dev Agent Record da iteração 2 e File List. Status Ready → Ready for Review. | `@dev` |
| 2026-12-07 | 0.6 | Decisão do `@po` sobre a reabertura do gate (iteração 2): adiamento de TEST-RF34-03, TEST-RF34-04 e INFO-RF34-03 para a B-85 aceito, sem iteração 3; R03b conferido vivo em cópia; `b_75_implementada` vale como está; `b_85` com o critério de visibilidade condicionado à resposta do dono. Status segue Ready for Review. | `@po` |
| 2026-12-07 | 1.0 | PR #95 mesclado (`7734062`); CI do PR: run `47916826469` (`pull_request`, cabeça `e4a9e8d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1684 testes, `src/lib/**` 94.67%, 94.11% e 94.78% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47918284512` (`push`, `7734062`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1684 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-75 Concluída; linha nova B-85); anotação de fechamento no gate da REL-FIX-027. Status: Done | orquestrador (@devops) |

## QA Results

### Revisão: 2026-12-07 · Quinn (`@qa`) · `local/b75`, base `6b82d66`, cabeça `8fe1175`

**Gate: CONCERNS → `docs/qa/gates/REL-FIX-034-controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.yml`** (não bloqueante para o PR).

- **Escopo:** `git diff 6b82d66..HEAD` só com os cinco arquivos da File List; `peso-controller.ts` sem nenhuma linha removida; no componente, só o import e o `handleDeletar`; guardrail `erros-nos-componentes.test.ts`, `peso-controller-erros.test.ts`, `docs/clinical/`, `supabase/`, `.github/` e `.aiox-core/` sem diff. Nenhum caractere invisível ou de controle (varredura com `python3 -I`); o teste do AC10 falha quando se planta U+200B, U+FEFF ou U+00A0 numa cópia (quatro arquivos).
- **Invariante 5:** cálculo, validação, textos clínicos e homologação "Liberada" intactos; `clinical-homologation-gates` verde sem edição.
- **Comportamento (execução das funções reais, `localStorage` falso):** `setItem` que lança `QuotaExceededError`, `SecurityError`, `Error`, `null`, `undefined`, texto ou objeto com o mesmo `name` devolve sempre `{ removido: false, aviso: <texto de gravação letra a letra> }`, sem lançar e com o gravado idêntico; sucesso, último registro, id inexistente, `getItem` que lança, sem `localStorage`, sem `window` e histórico corrompido sem aviso falso. Nenhum caso alcançável de falha sem aviso nem de sucesso com aviso.
- **Vermelho/verde refeitos:** `75d8b1f` 10 de 12 falham (AC8 e AC10 passam, caracterização); cabeça 13/13.
- **Mutantes:** 58 (25 de M1 a M18 com variantes, 9 do `@dev`, 24 próprios): 50 mortos, 2 equivalentes (Q12, Q13), 6 vivos com achado.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1678/1678 (112 arquivos), `src/lib/**` 94.67/94.11/94.78, `src/app/api/**` 93.92/91.65/95.12, "Piso de cobertura: OK."; as duas funções novas 100% de linhas, branches e funções; `check:migrations` PASS (45).
- **Achados:** TEST-RF34-01 (medium): o teste estrutural prende só o corpo do `handleDeletar`; o botão Confirmar deixar de chamar o tratador, recarregar no mesmo clique ou o aviso ser escondido com a confirmação aberta passam na suíte, e o usuário ficaria sem aviso (o código de hoje está certo). TEST-RF34-02 (low): `handleLimpar` sem teste (B-85). DOC-RF34-01 (low): o lint só avisa sobre import sobrando, não falha. INFO-RF34-01 e 02.
- **Desvios do `@dev`:** os quatro aceitos; P3 inalcançável por comportamento, confirmado, sem achado.
- **Condições:** COND-RF34-01 (CI do PR verde), COND-RF34-02 (rebase sobre `dfdd7ca` ou posterior e gate local refeito), COND-RF34-03 (navegador com o dono, não bloqueante).
- **Não executado:** navegador, leitor de tela, Safari privado, CI, E2E, CodeRabbit (WSL).
- [AUTO-DECISION] Status mantido em Ready for Review (a missão proíbe marcar Done; o orquestrador faz isso depois do merge).

### Revisão, iteração 2: 2026-12-07 · Quinn (`@qa`) · base `2a9c3ab`, cabeça `5b71528`

**Gate: CONCERNS → `docs/qa/gates/REL-FIX-034-controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.yml`** (não bloqueante para o PR; sem iteração 3: as pendências novas vão para a B-85).

- **Escopo:** `git diff 2a9c3ab..HEAD` só com o teste do componente (sem linha removida) e a story; `web/src` idêntico ao da iteração 1 (mesmo sha256 do diff); guardrail sem diff; nenhum caractere invisível.
- **Achados da iteração 1:** TEST-RF34-01 fechado (Q09, Q10, Q17 e Q19 morrem pelo AC12 e pelo AC13); TEST-RF34-02 adiado para a B-85 (conferido no texto); DOC-RF34-01 fechado (AC5 e M13 corrigidos); INFO-RF34-01 e 02 aceitos.
- **Mutantes:** os 10 da story (Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25, Q26) mortos; amostra de 7 dos D do `@dev` (D1, D3, D5, D6, D8, D10, D11) mortos; 15 próprios: 4 mortos, 11 vivos.
- **Achados novos:** TEST-RF34-03 (medium, B-85): um efeito que apaga o aviso logo depois de aparecer passa nas travas, inclusive por um só token (`erroStorage` nas dependências do `useEffect` que chama `carregarRegistros`). TEST-RF34-04 (low, B-85): burlas por indireção (estado derivado, setter embrulhado, `return` antecipado aninhado, CSS, atributo em filho do aviso, Confirmar desabilitado pelo grupo). INFO-RF34-03: mover o aviso para o fim da página passa (posição fora do contrato); `type="button"`, `role` como expressão e extração de componente falham fechado, registrados no texto da B-85. Remédio proposto: um spec de navegador na B-85 com `setItem` que lança.
- **Desvios do `@dev`:** os três aceitos (commit a mais; `assert.ok` continua por identidade e falha sem estourar, conferido no D1; reforço dentro do objetivo do AC13).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1681/1681 (112 arquivos), `src/lib/**` 94.67/94.11/94.78, `src/app/api/**` 93.92/91.65/95.12, "Piso de cobertura: OK.", `check:migrations` PASS (45).
- **Condições:** COND-RF34-01 a 03 seguem abertas (CI do PR; rebase sobre `dfdd7ca` com gate refeito; navegador com o dono, não bloqueante).
- **Não executado:** navegador, leitor de tela, Safari privado, CI, E2E, CodeRabbit (WSL); D2, D4, D7 e D9 do `@dev`.
- [AUTO-DECISION] Status mantido em Ready for Review; tarefa 11 não marcada (checkboxes são do `@dev`; o gate registra que ela foi feita).

## Decisão do `@po` sobre o gate (iteração 2)

**Pax (`@po`), 2026-12-07, `local/b75` em `2a9c3ab`.** Gate CONCERNS do `@qa` lido inteiro (achados, `closure_proposals`, `perguntas_ao_dono`) e a seção "QA Results". Status Ready for Review → **Ready**: o `@dev` retoma pela iteração 2 (tarefas 8 a 10), só teste e story.

### O que o `@po` conferiu por execução

Cópia por `git archive HEAD` (cabeça `2a9c3ab`) fora da árvore, `web/node_modules` por link, um mutante por vez no `ControlePesoTool.tsx` da cópia e o original restaurado no fim (igual byte a byte ao do worktree):

- **Q09, Q10, Q17 e Q19 sobrevivem, confirmado.** Nos quatro, os 9 arquivos de teste que o `@qa` usou (os 2 novos, `guardrails/erros-nos-componentes`, `peso-controller-erros`, `clinical-homologation-gates`, `production-safety`, `guardrails/field-e-graficos`, `iter005-contraste-ferramentas`, `iter005-contraste-texto`) dão 92/92 verdes; `eslint` do componente sai 0 nos quatro; `tsc --noEmit` sai 0 em Q10 e Q19 (Q09 e Q17 não rodados no `tsc`).
- **A trava proposta funciona (protótipo, não é o teste do `@dev`):** um teste por AST com as regras do AC12 e do AC13 passa no código de hoje e reprova cada um de Q09, Q10, Q17, Q19, Q19b, Q21, Q22, Q23, Q25 e Q26, um por vez. Isso prova que os ACs são satisfazíveis sem mudar `web/src`.

### Decisões, achado por achado

- **TEST-RF34-01 (medium): iteração 2 agora.** A story existe para o usuário não ficar sem aviso, e três dos mutantes vivos (Q10, Q17, Q19) o deixam sem aviso, passando pela suíte, pelo `lint` e pelo `typecheck`. O custo é só de teste (cerca de 0,05 d), sem tocar `web/src`, e adiar deixaria a correção sem trava justamente no caminho do clique até a tela. Q09 (low, contra a D2) entra junto porque a mesma regra o mata (o `onClick` exato). Viram AC12, AC13 e AC14, os mutantes da tabela marcados "(iteração 2)" (os quatro do gate e seis do `@po`: Q19b, Q21, Q22, Q23, Q25, Q26) e as tarefas 8 a 11. A proposta `b_nn_trava_do_jsx` do gate **não** vai para o plano.
- **TEST-RF34-02 (low): adiar para a B-85.** O `handleLimpar` é fora do escopo desta story (AC7 exige que fique sem diff, e está), a lacuna não é regressão dela, e a B-85 já vai mexer nesse tratador; o texto da B-85 em "Texto proposto para o plano" é o do `closure_proposals.b_85` do gate, que já inclui o teste da forma do `handleLimpar`.
- **DOC-RF34-01 (low): corrigido agora, só no texto.** O AC5 passa a dizer que quem prende o import sobrando é o teste do AC5 (o `lint` só avisa e sai 0); o M13 passa a ser morto por "AC5 (o `lint` só avisa)". O que o AC5 exige não mudou. A linha B-75 do plano não diz que o `lint` reprova import sobrando.
- **INFO-RF34-01: sem ação.** `RegistroPesoError` com mensagem vazia é inalcançável hoje (as cinco instâncias do módulo têm texto fixo não vazio, e o AC13 da `REL-FIX-027` prende as cinco). Se um dia a classe aceitar texto de fora, quem fizer isso trata a mensagem vazia; não vira linha.
- **INFO-RF34-02: sem ação.** A comparação exata da forma do `handleDeletar` falha fechada com um `;` a mais; não abre burla.

### Para onde vai o que foi adiado

- **B-85** (linha nova, texto pronto em "Texto proposto para o plano", 6 colunas e 7 barras): `handleLimpar` sem aviso e sem teste (TEST-RF34-02), visibilidade do aviso numa lista longa e falha repetida sem reanúncio. Nenhuma linha B-NN.
- **Linha B-75:** estimativa 0,2 d (0,15 d mais 0,05 d da iteração 2) e menção às travas do JSX; os marcadores `` `npm test` N/N, piso de cobertura OK `` e `<veredito>` ficam para o `@qa` e o orquestrador.

### Pergunta ao dono (mantida, reescrita em linguagem simples)

> Na ferramenta de controle de peso, quando o navegador não deixa apagar um registro (por exemplo, memória do navegador cheia), aparece um aviso amarelo no alto da página, acima do gráfico, e o registro continua na lista com o botão "Confirmar" para tentar de novo. Se a lista for comprida e a pessoa estiver lá embaixo, ela pode não ver o aviso sem subir a tela. Pode ficar assim por enquanto, ou prefere que a página leve a pessoa até o aviso (ou mostre o aviso ao lado do registro) já agora?

**Padrão até a resposta:** fica como está (D2): aviso no alto, `role="alert"` para leitor de tela, confirmação aberta; a melhoria fica na B-85. Se o dono pedir "já agora", vira story própria (muda o JSX e só se prova em navegador), não entra nesta iteração.

### Não conferido pelo `@po` nesta decisão

`npm test` inteiro, `lint` e `typecheck` da raiz, navegador, CI; `tsc` em Q09 e Q17; Q22 só na forma da tabela (condição extra à esquerda), não com o bloco movido para dentro da tabela (a regra (c) do AC13 cobre esse caso por construção, sem execução).

## Decisão do `@po` sobre o gate (iteração 2, reabertura)

**Pax (`@po`), 2026-12-07, `local/b75` em `55c4229`.** Gate da iteração 2: CONCERNS, sem pedido de iteração 3. TEST-RF34-01 e DOC-RF34-01 fechados; TEST-RF34-02 na B-85.

- **Decisão: aceito o adiamento de TEST-RF34-03, TEST-RF34-04 e INFO-RF34-03 para a B-85; sem iteração 3.** Motivos: (i) o código de hoje está certo e o defeito da B-75 está corrigido e preso por teste de unidade e pelas travas do JSX; (ii) o TEST-RF34-03 é uma regressão futura hipotética, não um defeito presente; (iii) a prova certa é a de navegador, que a D4 já tinha deixado para a B-85, e mais regras por AST fecham uma forma e abrem outra (o próprio TEST-RF34-04 mostra isso); (iv) a B-85 vai mexer nesse mesmo JSX.
- **Conferido por execução** (cópia `git archive HEAD` de `55c4229`, fora da árvore): o mutante R03b do TEST-RF34-03 (`[carregarRegistros, erroStorage]` nas dependências do `useEffect` de `ControlePesoTool.tsx:213-216`) **passa mesmo**: 95/95 nos 9 arquivos de teste do `@qa`, `eslint` do componente 0 e `tsc --noEmit` 0. Que o aviso some na tela é leitura do `@qa`, não visto em navegador. R03a e as burlas do TEST-RF34-04 não foram refeitas pelo `@po`.
- **`b_75_implementada` do gate: vale como está.** 6 colunas e 7 barras, 0,2 d, depende de B-65, marcadores do `@qa` preenchidos (`npm test` 1681/1681, piso de cobertura OK, CONCERNS nas duas iterações), sem dizer que o `lint` reprova import sobrando.
- **`b_85` do gate: vale com uma mudança só no critério de pronto.** "o aviso fica visível e à vista mesmo longe do topo" presume a resposta do dono à pergunta da visibilidade; se ele responder que pode ficar como está, o critério ficaria impossível. Passa a: "o aviso fica visível (e, se o dono escolher levar a pessoa até ele na pergunta deixada pela `REL-FIX-034`, à vista mesmo longe do topo)". O resto (parte 3 nova, 0,2 d, depende de B-75, `handleLimpar:276-280` conferido na cabeça) fica igual. Linha inteira corrigida, 6 colunas e 7 barras:

| B-85 | Controle de peso, seguimento do aviso de armazenamento (origem: levantamento, validação e gate da `REL-FIX-034`). (1) `web/src/components/ferramentas/ControlePesoTool.tsx:276-280`, `handleLimpar`: `limparHistorico` (`web/src/lib/peso-controller.ts:194-198`) chama `localStorage.removeItem` sem `try`; se o navegador recusar a remoção, lança `DOMException` crua e "Limpar tudo" falha sem aviso (executado só na parte pura; não visto em navegador nem confirmado que `removeItem` falhe com a lista visível); tratar com texto próprio para apagar (decisão do `@po` daquela story), numa forma que mantenha o AC13 do guardrail `erros-nos-componentes.test.ts` (que conta exatamente cinco `new RegistroPesoError` no módulo) ou que justifique ajustá-lo; o `handleLimpar` hoje não tem teste nenhum (TEST-RF34-02: tirar `setConfirmLimpar(false)` ou inverter a ordem passa na suíte). (2) O aviso (`role="alert"`, acima do gráfico e da tabela) pode ficar fora da vista de quem enxerga quando excluir ou limpar falham numa lista longa, e uma segunda falha com o mesmo texto não redesenha nem reanuncia o aviso (por leitura). (3) Pendências de teste do gate da `REL-FIX-034`: o que apaga o aviso depois que ele aparece não é preso (TEST-RF34-03, medium: por exemplo `erroStorage` nas dependências do `useEffect` que chama `carregarRegistros`, um só token) e burlas por indireção passam nas travas por AST (TEST-RF34-04, low: estado derivado, setter embrulhado, retorno antecipado aninhado, CSS, atributo em filho do aviso, Confirmar desabilitado pelo grupo); um spec de navegador em `web/tests/e2e/` com `Storage.prototype.setItem` lançando mata todos por comportamento. As travas da `REL-FIX-034` reprovam `type="button"` no Confirmar, `role` como expressão e a extração do botão ou do aviso para outro componente: quem mexer nesse JSX ajusta o teste junto, sem afrouxar. Sem mudar cálculo, validação nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-75 | 0,2 d | Teste que falha antes e passa depois: com `removeItem` que lança, "Limpar tudo" mostra o aviso e o histórico gravado não muda; forma do `handleLimpar` presa por teste; spec de navegador com `setItem` que lança: depois de Confirmar, o aviso fica visível (e, se o dono escolher levar a pessoa até ele na pergunta deixada pela `REL-FIX-034`, à vista mesmo longe do topo), o registro continua e o Confirmar segue clicável (mata os mutantes R03a, R03b, R05a, R05b e R06 a R11 do gate da `REL-FIX-034`); guardrail `erros-nos-componentes.test.ts` verde; `lint`, `typecheck` e `test` verdes |

- Status continua **Ready for Review**; a story vai a PR como está.
