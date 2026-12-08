# REL-FIX-037 — Controle de peso: "Limpar tudo" avisa quando o navegador recusa apagar, o aviso é anunciado a cada falha e um spec de navegador prende o comportamento (B-85)

**Status:** Done (2026-12-08; mesclada pelo PR #103, merge `ea9bc4c`; gate do `@qa` PASS; CI do PR: run `47965496696` (`pull_request`, cabeça `ca68fa8`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1913 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de comportamento pequena na ferramenta pública `/ferramentas/controle-de-peso` mais prova em navegador (SDC); muda código de aplicação (uma função nova em `web/src/lib/peso-controller.ts`, `handleLimpar`, `handleDeletar` e um atributo no bloco do aviso) e acrescenta testes (unidade, AST e Playwright) · **Data:** 2026-12-07
**Origem:** item **B-85** de `docs/plano-conclusao-2026-12.md:139` (levantamento, validação e gate da `REL-FIX-034`: `docs/stories/REL-FIX-034.controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.md` e `docs/qa/gates/REL-FIX-034-controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.yml`, achados TEST-RF34-02, TEST-RF34-03, TEST-RF34-04 e INFO-RF34-03; decisões D2 e D3 do `@po` daquela story).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,25 d** (D8 do `@po`; a linha do plano diz 0,2 d; a função nova com seus testes, o teste de forma do `handleLimpar`, seis testes de navegador e a rodada de mutantes em navegador somam um pouco mais do que a linha previa).
**Dependência:** B-75 (`REL-FIX-034`, Done, mesclada em `7734062`). Árvore do levantamento: `main` em `377fb51`. Sem banco, sem migration, sem rota, sem texto clínico.
**Como foi conferido:** por **leitura** nesta árvore e por **execução** fora dela, numa cópia (`git archive HEAD`, com `web/node_modules` por hard link): (a) um script de Node com `localStorage` falso sobre os módulos reais; (b) um spec experimental de Playwright (`zz-b85-experimento.spec.ts`) rodado em Chrome for Testing 158 contra `next dev` e contra o build de produção da cópia; (c) a suíte inteira (`npm test`, 1807 testes) com cada mutante; (d) o desenho recomendado, aplicado numa segunda cópia. Scripts, diffs dos mutantes e logs: `/tmp/claude-0/s/933048846366/scratchpad/sm-b85/` (rascunho da sessão, não versionado). `lint` e `typecheck` rodei só nos dois arquivos de `src` do desenho (sem saída). **Nenhum navegador do dono, nenhum Safari, nenhum leitor de tela.**

## Problema

### Em linguagem simples

O controle de peso guarda os registros **no próprio navegador**. Há dois jeitos de apagar: a lixeira de uma linha (seguida de "Confirmar") e o botão **"Limpar tudo"** (seguido de "Apagar tudo"). A `REL-FIX-034` fez a lixeira avisar quando o navegador recusa gravar. O **"Limpar tudo" ficou de fora**: se o navegador recusar a remoção, **nada aparece na tela**: a pergunta "Apagar todos os N registros?" continua aberta, a lista continua cheia e a pessoa acha que o botão quebrou ou que apagou. Vi isso acontecer num Chrome de verdade (ver "Reprodução"), com um navegador que recusa a remoção.

Há mais dois detalhes no aviso que já existe: (1) ele fica **no alto da página**; numa lista comprida, quem enxerga e está lá embaixo, na linha, **pode não vê-lo** (medi: com 30 registros numa janela de 1280 por 720, o aviso fica totalmente fora da vista); (2) se a pessoa clica "Confirmar" de novo e falha de novo, o texto é o mesmo e a página **não desenha o aviso outra vez**: quem usa leitor de tela não ouve nada na segunda tentativa (medi: duas falhas, uma só inserção do alerta na página; que o leitor de tela fale ou não é leitura, não vi).

Por fim, a `REL-FIX-034` prendeu a forma do aviso por leitura do código (AST), e o `@qa` mostrou que isso deixa passar coisas que fazem o aviso sumir na tela. Um teste de navegador pega todas por comportamento. Esta story o escreve.

### No código (conferido em `377fb51`)

**Parte 1 — "Limpar tudo" sem tratamento de falha**

- `web/src/components/ferramentas/ControlePesoTool.tsx:276-280`, `handleLimpar`: `limparHistorico()` (`:277`), `setConfirmLimpar(false)` (`:278`), `carregarRegistros()` (`:279`). **Sem `try`.**
- `web/src/lib/peso-controller.ts:194-198`, `limparHistorico`: `if (typeof window !== 'undefined') { localStorage.removeItem(STORAGE_KEY) }`. **Sem `try`.** Se `removeItem` lançar, sobe a exceção crua do navegador (executado: `DOMException`, não `RegistroPesoError`; o gravado não muda).
- Efeito na tela, **executado em navegador** (cópia, `removeItem` lançando): a exceção interrompe o `handleLimpar` antes de `setConfirmLimpar(false)` e de `carregarRegistros()`; a confirmação "Apagar todos os N registros?" continua aberta, a lista não muda, `erroStorage` não muda (nenhum aviso), e a página registra um erro não tratado (`pageerror`).
- Botões: "Limpar tudo" em `:549-556` (`onClick={() => setConfirmLimpar(true)}` em `:550`); confirmação em `:559-574`, "Apagar tudo" com `onClick={handleLimpar}` em `:566-568`.
- O `handleLimpar` **não tem teste nenhum**. Executado: tirar `setConfirmLimpar(false)` (Q07a), inverter a ordem (Q07b) ou tirar `carregarRegistros()` (Q07c) deixa a suíte inteira verde (1807/1807 nos três). É o TEST-RF34-02.

**Parte 2 — o aviso fora da vista e a segunda falha com o mesmo texto**

- O aviso: `ControlePesoTool.tsx:500-508`, `{erroStorage && (<div role="alert" …>…<p className="mt-1 leading-relaxed">{erroStorage}</p>…</div>)}`, **acima** do gráfico e da tabela. A confirmação de exclusão fica dentro da linha (`:617-629`, botão "Confirmar" em `:618-623`).
- `erroStorage` é um `useState<string | null>` (`:200`). `setErroStorage(<mesmo texto>)` numa segunda falha **não muda o estado**; o React não redesenha e o `role="alert"` não é inserido outra vez. Executado: duas falhas seguidas, **uma** inserção do alerta (MutationObserver).
- Executado: com 30 registros e a janela padrão do projeto "chromium" (Desktop Chrome, 1280 por 720), depois de "Confirmar" na última linha o aviso fica com `viewport ratio 0`.

**Parte 3 — pendências de teste do gate da `REL-FIX-034`**

- TEST-RF34-03 (medium): nada prende o que apaga o aviso **depois** que ele aparece: por exemplo `erroStorage` nas dependências do `useEffect` que chama `carregarRegistros` (`:213-216`, um só token; R03b), ou um efeito que zera o aviso num `setTimeout` (R03a).
- TEST-RF34-04 (low): burlas por indireção passam nas travas por AST (R05a, R05b, R06 a R11).
- INFO-RF34-03: R01 (mover o bloco do aviso para o fim da página) passa nas travas; a posição não é contrato.

### Reprodução por execução

**Parte pura** (`sm-b85/repro-limpar.test.ts`, 3 testes, dados sintéticos, módulo real `peso-controller.ts`):

| Situação | Resultado | Gravado muda? | `obterErroStorage()` |
|---|---|---|---|
| `removeItem` lança, `limparHistorico()` | **lança `DOMException`** (`name` `SecurityError`; não é `RegistroPesoError`) | não (igual ao inicial) | `null` |
| `removeItem` normal | apaga a chave, não lança | sim (chave removida) | n/d |
| `setItem` lança, `limparHistorico()` | apaga normalmente (só `removeItem` importa) | sim | n/d |

**Navegador** (`sm-b85/zz-b85-experimento.spec.ts`, Chrome for Testing 158, projeto "chromium", 30 registros sintéticos; `Storage.prototype.setItem` ou `removeItem` sobrescrito para lançar **depois** do carregamento da página). Resultado no código de `377fb51`:

| Teste do experimento | Resultado na base | Leitura |
|---|---|---|
| E1 excluir com `setItem` que lança: aviso com o texto de gravação, persiste, a linha continua, "Confirmar" clicável, gravado igual | **passa** | o código da `REL-FIX-034` está certo; o vermelho é por mutante |
| E2 aviso à vista depois de "Confirmar" na última de 30 linhas | **falha** (`viewport ratio 0`) | o aviso fica fora da vista (parte 2) |
| E3 duas falhas seguidas reanunciam (duas inserções do alerta) | **falha** (1 inserção) | parte 2 |
| E4 "Limpar tudo" com `removeItem` que lança: aviso, 30 linhas, gravado igual | **falha**: `pageerror` 1, 0 alertas do histórico, 30 linhas, confirmação "Apagar tudo" ainda aberta | parte 1, silencioso, reproduzido em navegador |
| E5 (relógio falso) o aviso persiste depois de 10 s simulados | passa | método do spec (ver D7) |

**Mutantes sobre o código de `377fb51`** (cada um numa cópia; `npm test` inteiro e o E1 do experimento; diffs em `sm-b85/mut-*.diff`). Os diffs de R03a a R11 do `@qa` **não estão no repositório** (o rascunho do `@qa` não foi guardado); **reconstruí cada um pela descrição do gate** (`TEST-RF34-03`, `TEST-RF34-04`). Podem diferir em detalhe dos do `@qa`.

| Mutante | Descrição (reconstruída) | `npm test` | Spec de navegador (E1) |
|---|---|---|---|
| Q07a | `handleLimpar` sem `setConfirmLimpar(false)` | **vivo** (1807/1807) | n/d (E1 não limpa) |
| Q07b | `setConfirmLimpar(false)` antes de `limparHistorico()` | **vivo** | n/d |
| Q07c | `handleLimpar` sem `carregarRegistros()` | **vivo** | n/d |
| R03a | efeito novo que zera `erroStorage` em 50 ms | **vivo** | morto |
| R03b | `[carregarRegistros, erroStorage]` nas dependências do efeito | **vivo** | morto |
| R05a | grupo do "Confirmar" vira `<fieldset disabled>` com `erroStorage` | **vivo** | morto (`toBeEnabled`) |
| R05b | `pointer-events-none` no grupo com `erroStorage` | **vivo** | morto (clique repetido com 3 s) |
| R06 | `return` aninhado em `if (confirmDeletar)` antes do `setErroStorage` | **morto** pelo AC5 da `REL-FIX-034` (a minha forma difere da do `@qa`, que o gate deu como viva) | morto |
| R07 | `erroStorage` derivado: `confirmDeletar ? null : estado` | **vivo** | morto |
| R08 | `setErroStorage` embrulhado que descarta com a confirmação aberta | **vivo** | morto |
| R09 | `<style>` que esconde `[role="alert"]` com a confirmação aberta | **vivo** | morto |
| R10 | `hidden` no `<div>` filho do aviso | **vivo** | morto **só pela medida da caixa do texto**, não por `toBeVisible` |
| R11 | `sr-only` condicional no parágrafo do texto | **vivo** | morto **só pela medida da caixa do texto**, não por `toBeVisible` |
| R03c (novo) | efeito que zera `erroStorage` em **2 s** | n/d | **vivo com espera fixa de 750 ms; morto com relógio falso** (`page.clock`, E5) |
| R01 | bloco do aviso movido para antes do aviso de privacidade | **vivo** | **vivo** (só o teste "à vista" o mata, e esse é condicional ao dono) |

Duas conclusões que mudam o desenho do spec: (1) o critério da linha ("o aviso fica visível") **não basta**: R10 e R11 passam em `toBeVisible` do bloco (o bloco está visível, o texto não); o spec precisa conferir a **caixa do texto do motivo** (largura e altura); (2) espera fixa deixa passar um efeito que apaga o aviso depois dela; o **relógio falso** (`page.clock.install()` e `runFor`) o mata.

**Desenho recomendado, aplicado numa segunda cópia** (`sm-b85/copia2`): função nova `limparHistoricoComAviso`, `handleLimpar` no formato do `handleDeletar`, contador `falhasDoHistorico` usado como `key` do bloco do aviso. Resultado: `tsc --noEmit` e `eslint` dos dois arquivos sem saída; `npm test` **1806 de 1807** (a única falha é o AC5 da `REL-FIX-034`, `controle-peso-exclusao-componente.test.ts`, esperada: o `handleDeletar` ganhou uma linha); `erros-nos-componentes.test.ts` **16/16 sem edição** (AC13 da `REL-FIX-027` vê uma só chamada condicional e cinco `new RegistroPesoError`); no navegador E1, E3 (duas inserções), E4 e E5 passam; E2 segue falhando (o aviso continua no alto). Com uma variante de rolagem (`ref` no bloco e `scrollIntoView({ block: 'nearest' })` num efeito de `falhasDoHistorico`), E2 passa, e **medi um custo**: depois da rolagem o botão "Confirmar" **sai da vista** (30 linhas, 1280 por 720). Ver a pergunta ao dono.

**Alternativa C do `handleLimpar` (catch no componente), executada:** um `catch` sem variável que chama `setErroStorage('<texto fixo>')` e retorna, no `handleLimpar`: `erros-nos-componentes.test.ts` e `controle-peso-exclusao-componente.test.ts` **24/24 sem edição** (o AC13 da `REL-FIX-027` só filtra chamadas cujo argumento é uma condicional). Ou seja, **o guardrail não obriga a ajustar nada** para tratar o "Limpar tudo"; a linha B-85 previa "ou que justifique ajustá-lo", e a justificativa não é necessária.

## Valor

O tutor que não consegue apagar tudo fica sabendo **por que** (armazenamento do navegador), em vez de achar que o botão quebrou. A falha repetida passa a ser anunciada de novo. O comportamento que a `REL-FIX-034` entregou por leitura do código passa a ser **provado em navegador**, e as travas por AST que o `@qa` achou burláveis ganham um teste que as pega por comportamento. Nenhum cálculo, validação, texto clínico ou estado de homologação muda.

## Comportamento esperado (proposta do `@sm`; decisões na seção própria)

### Desenho recomendado (A), que **não depende da resposta do dono**

1. **`limparHistoricoComAviso`** em `web/src/lib/peso-controller.ts`, acrescentada ao fim do arquivo, sem alterar nenhuma linha existente (inclusive `limparHistorico`, que continua lançando):

```ts
export const AVISO_FALHA_AO_APAGAR =
  'O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.'
export function limparHistoricoComAviso(): { limpo: boolean; aviso: string | null }
// try { limparHistorico(); return { limpo: true, aviso: null } } catch { return { limpo: false, aviso: AVISO_FALHA_AO_APAGAR } }
```

   Não instancia `RegistroPesoError` nem `Error` (o AC13 da `REL-FIX-027` conta exatamente cinco no módulo) e não repassa o erro do navegador. O texto é **proposta** (D2): a reserva do salvar ("salvar o histórico") não descreve apagar, e a parte "espaço disponível" do texto de gravação não se aplica à remoção.
2. **`handleLimpar`** no mesmo formato do `handleDeletar` da `REL-FIX-034`: chama `limparHistoricoComAviso()`; se `resultado.aviso`, mostra o aviso, conta a falha e **retorna antes** de `setConfirmLimpar(false)` e de `carregarRegistros()` (a confirmação fica aberta, como a da lixeira, D3); senão fecha e recarrega.
3. **Falha repetida reanunciada (D4):** um contador `falhasDoHistorico` (`useState(0)`), incrementado por `setFalhasDoHistorico((n) => n + 1)` no ramo de falha dos **dois** tratadores (`handleDeletar` e `handleLimpar`), usado como `key={falhasDoHistorico}` no bloco `role="alert"`. A cada falha o bloco é inserido de novo na página. Sem mudar posição, título, classes nem o texto.
4. **Aviso à vista: comportamento padrão = como está** (sem rolagem nem foco), igual ao padrão que o `@po` fixou na `REL-FIX-034` (D2). O spec prova que o aviso **está visível e legível**, não que está dentro da janela. A rolagem só entra se o dono responder "levar até o aviso" (pergunta 1; AC11, condicional).

### Alternativas consideradas

**Para o `limparHistorico` (D1):**

- **(A) recomendada:** função nova com `try/catch` em `src/lib`, componente sem `catch`. Testável por unidade (o harness de render não clica), dentro da cobertura de `src/lib/**`, no mesmo formato da `REL-FIX-034` (D1 do `@po`). Guardrail 16/16 sem edição.
- **(B)** `limparHistorico` passa a lançar `RegistroPesoError` (sexta instância) e o componente reconhece com `instanceof`: exige **editar o AC13 da `REL-FIX-027`** (de cinco para seis) e o chamador do salvar muda de forma; custo maior, ganho nenhum.
- **(C)** `catch` sem variável no `handleLimpar` com texto fixo: executado, passa os dois guardrails sem edição. Mas o texto fica no componente e o `catch` só se prova por AST e navegador, sem teste de unidade e sem cobertura da decisão do texto; é a forma que a `REL-FIX-034` recusou para o excluir (D1, "F").

**Para o spec de navegador (D6):**

- **(a) recomendada:** acrescentar os testes a `web/tests/e2e/weight-history-safety.spec.ts`, que **já está** no grupo `public` (job "E2E Public", projeto `chromium`), já é o spec do controle de peso e já é citado em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`. Nenhum arquivo de manifesto muda.
- **(b)** arquivo novo (por exemplo `weight-history-storage-failure.spec.ts`): isola, mas exige acrescentar o arquivo a `web/tests/e2e-groups.json` e à lista de `web/tests/unit/e2e-groups.test.ts` (o teste acusa spec sem grupo); duas edições a mais.
- **Espera:** relógio falso (`page.clock`), não `waitForTimeout` (D7; executado: R03c passa na espera de 750 ms e morre no relógio).
- **Navegadores:** só o projeto `chromium` do grupo `public`. Firefox e WebKit não rodam esse grupo; o que lança em cada navegador fica no "Não conferido".

**Para o aviso fora da vista (pergunta 1 e AC11):**

- **Padrão (sem resposta do dono): como está.**
- **Rolagem até o aviso** (`ref` mais `scrollIntoView({ block: 'nearest' })` num efeito de `falhasDoHistorico`; executado, E2 passa): o aviso entra na vista, **mas o botão "Confirmar" sai** (medido). Quem quer tentar de novo precisa descer.
- **Aviso junto do registro** (um bloco `role="alert"` dentro da linha): resolve os dois, mas muda o JSX que as travas da `REL-FIX-034` prendem (AC13: um só `role="alert"`, filho direto da raiz) e duplicaria o aviso do salvar; é story própria.
- **Foco no aviso** (`tabIndex={-1}` e `focus()`): tira o foco do "Confirmar" (quem usa teclado perde o lugar); não recomendo.

## Critérios de Aceitação

Textos entre aspas, **letra a letra**. O "texto de gravação" é: `O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.` O "texto de apagar" (proposta, D2) é: `O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.` O título do aviso, que não muda: `O histórico local precisa de atenção`.

1. **AC1 (falha de remoção, o texto):** num arquivo novo `web/tests/unit/peso-controller-limpar.test.ts`, com um `localStorage` falso cujo `removeItem` lança (`DOMException` com a sentinela `SENTINELA_INTERNA`) e cujo `getItem` e `setItem` funcionam, com histórico de 2 registros, `limparHistoricoComAviso()` **não lança** e devolve `{ limpo: false, aviso: <texto de apagar> }`, comparado com um texto **escrito à mão no teste**; o aviso não contém `SENTINELA_INTERNA` nem o nome do erro; a string guardada em `vetdorim:peso-historico` é **idêntica** à inicial; `setItem` **não foi chamado** (nenhuma regravação como saída alternativa). **No mesmo teste** (`@po`, mutante P7), depois da falha, com `removeItem` voltando a funcionar, uma segunda chamada devolve `{ limpo: true, aviso: null }` e a chave deixa de existir: a falha não "gruda" e a prova não depende da ordem dos testes.
2. **AC2 (armazenamento normal igual a hoje):** com `removeItem` normal, `limparHistoricoComAviso()` devolve `{ limpo: true, aviso: null }` e a chave deixa de existir; com a chave já ausente, o mesmo; sem `window` (render no servidor), devolve `{ limpo: true, aviso: null }` sem tocar em nada, como `limparHistorico` faz hoje.
3. **AC3 (guardrail sem edição e sem exceção):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` passa **sem nenhuma alteração** (`git diff` vazio) e sem exceção nova; o AC13 da `REL-FIX-027` segue vendo **uma** só chamada condicional de `setErroStorage` no componente e **exatamente cinco** `new RegistroPesoError` e um só `new Error('Formato de histórico inválido')` em `peso-controller.ts`: a função nova não instancia nenhum dos dois.
4. **AC4 (forma do `handleLimpar`, TEST-RF34-02):** arquivo novo `web/tests/unit/controle-peso-limpar-componente.test.ts`, por AST de `ControlePesoTool.tsx` (padrão do AC5 da `REL-FIX-034`): `handleLimpar` não tem `try` nem `catch`; seus comandos, sem espaços e na ordem, são exatamente `constresultado=limparHistoricoComAviso()`, o `if` cuja condição é exatamente `resultado.aviso` e cujo bloco é, na ordem, `setErroStorage(resultado.aviso)`, `setFalhasDoHistorico((n)=>n+1)`, `return`, depois `setConfirmLimpar(false)` e `carregarRegistros()`; o componente **importa** `limparHistoricoComAviso`, **não importa nem chama** `limparHistorico` (o `lint` só avisa de import sobrando, DOC-RF34-01) e `handleLimpar` aparece **duas** vezes no arquivo (a declaração e o `onClick` do "Apagar tudo"). **Acréscimo do `@po` (mutante P4):** o `<button>` cujo texto direto é "Apagar tudo" é um só, tem exatamente os atributos `onClick` e `className`, nessa ordem (sem `disabled`), e o `onClick` é exatamente `{handleLimpar}` (sem seta que feche a confirmação ou recarregue no mesmo clique).
5. **AC5 (o `handleDeletar` conta a falha):** o teste do AC5 da `REL-FIX-034` (`web/tests/unit/controle-peso-exclusao-componente.test.ts`) é ajustado **só no primeiro teste** (`REL-FIX-034 AC5: handleDeletar chama deletarPesoComAviso…`) e **só em quatro linhas**, todas para exigir o contador e nenhuma para aceitar mais formas (D9 do `@po`, que corrige o "uma linha" do `@sm`): (a) na lista de `body.statements`, o texto esperado do `if` passa a `'if(resultado.aviso){setErroStorage(resultado.aviso)setFalhasDoHistorico((n)=>n+1)return}'`; (b) na lista de `ramo.thenStatement.statements`, acrescenta-se `'setFalhasDoHistorico((n)=>n+1)'` entre `'setErroStorage(resultado.aviso)'` e `'return'`; (c) e (d) os dois índices do `return` (`statements[1]` em `isReturnStatement` e em `.expression === undefined`) passam a `statements[2]`. Nenhuma outra linha desse arquivo muda (o `git diff` dele tem exatamente 4 linhas `-` e 4 `+`); a ordem, a condição exata `resultado.aviso`, o "sem `try`/`catch`", o "sem `else`" e as verificações de `setConfirmDeletar` e `carregarRegistros` fora do ramo ficam como estão; os outros sete testes do arquivo passam sem edição. Esta é a **única** edição de teste existente.
6. **AC6 (o aviso é inserido de novo a cada falha):** o mesmo arquivo do AC4 prova por AST que o bloco `role="alert"` tem o atributo `key={falhasDoHistorico}`, que `falhasDoHistorico` vem de `useState(0)` e que `setFalhasDoHistorico` é chamado **exatamente duas vezes** no arquivo (ramo de falha de `handleDeletar` e de `handleLimpar`), sempre como `(n)=>n+1`. Os testes AC12, AC13 e o reforço da `REL-FIX-034` seguem passando sem edição (`key` não esconde nada).
7. **AC7 (navegador: excluir com falha de gravação, TEST-RF34-03 e 04):** em `weight-history-safety.spec.ts`, com `page.clock.install()` antes de `goto`, 30 registros sintéticos semeados por `addInitScript`, e `Storage.prototype.setItem` sobrescrito para lançar **depois** de a lista aparecer: clicar na lixeira da última linha e em "Confirmar" mostra o alerta com o título e o **texto de gravação**; depois de `page.clock.runFor(10000)` o alerta **continua visível** e o parágrafo do motivo tem caixa com **largura maior que 50 px e altura maior que 10 px**; as 30 linhas continuam (29 lixeiras e o grupo "Confirmar remoção" aberto); "Confirmar" `toBeEnabled` e **um segundo clique** nele (prazo de 3 s) termina sem erro, com o alerta ainda visível (e legível depois de outro `runFor(10000)`); a string gravada é **idêntica** à inicial; **nenhum `pageerror`**. **Tentar de novo (`@po`, D3):** com `setItem` restaurado ao original, um terceiro clique em "Confirmar" apaga a linha (29 lixeiras, grupo fechado), o alerta do histórico some e o gravado passa a ter 29 registros.
8. **AC8 (navegador: "Limpar tudo" com falha de remoção, TEST-RF34-02):** o mesmo preparo, com `Storage.prototype.removeItem` sobrescrito: "Limpar tudo" e "Apagar tudo" mostram o alerta com o **texto de apagar**; **nenhum `pageerror`** foi emitido (lista de erros da página vazia); a confirmação "Apagar todos os 30 registros? Esta ação não pode ser desfeita." continua visível com o botão "Apagar tudo" clicável; as 30 linhas continuam; a string gravada é idêntica; depois de `runFor(10000)` o alerta continua visível e legível (mesma medida da caixa); "Apagar tudo" `toBeEnabled` e **um segundo clique** (prazo de 3 s) mantém o alerta visível e legível e o gravado idêntico. **Tentar de novo (`@po`, D3, mata P7):** com `removeItem` restaurado ao original, um terceiro clique em "Apagar tudo" deixa **zero** lixeiras, o alerta do histórico some, a chave deixa de existir e a lista de `pageerror` continua vazia.
9. **AC9 (navegador: os caminhos que dão certo não mudam):** com o armazenamento normal, excluir uma linha deixa 29 e fecha a confirmação, sem alerta do histórico; "Limpar tudo" e "Apagar tudo" deixam **zero** lixeiras, a chave some do `localStorage` e não há alerta do histórico.
10. **AC10 (navegador: a segunda falha é anunciada de novo):** com um `MutationObserver` instalado depois do carregamento, que conta as inserções de um elemento `role="alert"` **cujo texto contém o título do aviso** (o anunciador de rotas do Next também é `role="alert"`; não contar), duas falhas seguidas do mesmo "Confirmar" (excluir) dão **2** inserções; duas falhas seguidas do mesmo "Apagar tudo" (limpar) dão **2**; a contagem é esperada com `expect.poll` e, depois de `page.clock.runFor(1000)`, continua **2** (não 3: nenhum redesenho extra). (Que o leitor de tela anuncie é leitura, não prova; ver "Não conferido".)
11. **AC11 (condicional: só se o dono responder "levar até o aviso", pergunta 1; **fora do escopo do `@dev` até a resposta**):** depois de "Confirmar" (ou "Apagar tudo") com falha, com 30 registros e a janela padrão, `expect(aviso).toBeInViewport()`. Implementação já experimentada: `ref` no bloco e `scrollIntoView({ block: 'nearest' })` num efeito que depende de `falhasDoHistorico`. Sem resposta, este critério **não vale** e o spec não o contém.
12. **AC12 (vermelho por mutante, sem confiar no verde):** o `@dev` aplica, **um por vez, numa cópia fora da árvore** (`git archive`), cada mutante da tabela "Mutantes" marcado "navegador" e mostra o spec falhando em cada um e o original passando; para os mutantes de unidade e de forma, mostra `npm test` falhando em cada um. O spec **roda aqui** (ver "Reprodução"); se o `@dev` não conseguir rodá-lo, a story **não** fecha por leitura: volta ao `@po`.
13. **AC13 (diff restrito: cálculo, validação, textos e homologação intactos):** em `web/src`, o diff é só: o acréscimo da constante e da função em `peso-controller.ts` (nenhuma linha existente alterada, `git diff -U0` só com `+`), e no componente o import, o estado `falhasDoHistorico`, a linha nova do `handleDeletar`, o `handleLimpar` e o `key` do bloco do aviso. `handleSalvar`, `validar`, `carregarRegistros`, o efeito de carga, os textos exibidos, as classes e `docs/clinical/` ficam sem diff; `peso-controller-erros.test.ts`, `erros-nos-componentes.test.ts` e `clinical-homologation-gates.test.ts` passam sem edição; a linha "Liberada" de `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16` não muda.
14. **AC14 (sem log, sem PII, sem invisíveis):** nenhum `console.*` novo em `src`; nenhum texto novo interpola id, nome ou texto do erro; os registros dos testes são sintéticos (sem nome real); nenhum caractere invisível literal (a expressão `INVISIBLE` de `erros-nos-componentes.test.ts`, varredura do `@dev`) na story, em `peso-controller.ts`, em `ControlePesoTool.tsx`, nos dois testes novos e em `weight-history-safety.spec.ts`.
15. **AC15 (qualidade):** `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK."; a função nova com 100% de linhas, branches e funções no `lcov`; `npx playwright test tests/e2e/weight-history-safety.spec.ts --project=chromium` verde (os três testes que já existem mais os novos); `npm run check:predeploy` não é exigido nesta story, mas `e2e-groups.test.ts` passa sem edição (D6, forma (a)). No CI do PR (orquestrador/`@devops`), o job "E2E Public" (projeto `chromium`, Chromium da imagem do Playwright, não o canal `chrome` local) passa com os testes novos **sem repetição** (o CI tem `retries: 2`; uma repetição verde num teste novo é flaky e volta ao `@dev`).
16. **AC16 (vermelho antes, verde depois):** contra a base `377fb51`, o `@dev` mostra os testes novos **falhando**: AC1, AC2, AC4, AC6 (a função, o `key` e a forma não existem), AC8 e AC10 no navegador; **AC7 e AC9 passam na base** (o código da `REL-FIX-034` já está certo e a exclusão e a limpeza normais não mudam): o vermelho deles é por mutante (AC12). Depois da implementação, todos verdes.

## Mutantes que `@dev` e `@qa` devem matar

Os de navegador usam o diff reconstruído em `sm-b85/mut-*.diff` ou o do `@qa` da `REL-FIX-034`, se o `@qa` o tiver; o `@qa` pode refinar.

| # | Mutante | Morto por |
|---|---|---|
| L1 | `limparHistoricoComAviso` sem `try/catch` (a exceção sobe) | AC1 |
| L2 | `limpo: true` no ramo de falha | AC1 |
| L3 | texto de apagar diferente de uma letra (o escrito à mão manda), ou `''` | AC1 |
| L4 | `aviso` não nulo no sucesso, ou `limpo: false` no sucesso | AC2 |
| L5 | `error.message` repassado (vaza o texto do navegador) | AC1 (sentinela) |
| L6 | regravar no `catch` (`setItem(chave, '[]')` ou parcial) | AC1 (`setItem` não chamado; gravado idêntico) |
| L7 | `new RegistroPesoError(...)` ou `new Error(...)` na função nova (sexta instância) | AC3 (guardrail da `REL-FIX-027`) |
| L8 | mudar uma linha existente de `peso-controller.ts` (inclusive fazer `limparHistorico` engolir a falha) | AC13 (`git diff -U0`) |
| C1 | `handleLimpar` sem `setConfirmLimpar(false)` (Q07a) | AC4 |
| C2 | `setConfirmLimpar(false)` antes da chamada (Q07b); e **antes do `return` da falha** (fecharia a confirmação na falha) | AC4 e AC8 (a confirmação segue aberta) |
| C3 | `handleLimpar` sem `carregarRegistros()` (Q07c) | AC4 e AC9 |
| C4 | `carregarRegistros()` no ramo de falha (a leitura zera o aviso) | AC4 |
| C5 | ramo de falha sem `return` | AC4 e AC8 |
| C6 | condição `!resultado.limpo` no lugar de `resultado.aviso` | AC4 |
| C7 | componente volta a importar e chamar `limparHistorico` direto | AC4 |
| C8 | `try/catch` dentro do `handleLimpar` | AC4 |
| C9 | ramo de falha sem `setErroStorage(resultado.aviso)` | AC4 e AC8 |
| C10 | ramo de falha sem `setFalhasDoHistorico((n)=>n+1)`, em qualquer dos dois tratadores | AC4 ou AC5, e AC10 |
| C11 | tirar o `key` do bloco do aviso | AC6 e AC10 (executado na base: 1 inserção) |
| C12 | `key` fixo (por exemplo `key="aviso"`) ou contador que não muda | AC6 e AC10 |
| N1 (R03a) | efeito que zera `erroStorage` em 50 ms | AC7 (navegador) |
| N2 (R03b) | `erroStorage` nas dependências do efeito de carga | AC7 |
| N3 (R03c, novo) | efeito que zera `erroStorage` em 2 s | AC7 **com relógio falso** (espera fixa deixa passar; executado) |
| N4 (R05a) | grupo do "Confirmar" em `<fieldset disabled>` com `erroStorage` | AC7 (`toBeEnabled`) |
| N5 (R05b) | `pointer-events-none` no grupo com `erroStorage` | AC7 (segundo clique) |
| N6 (R06) | retorno antecipado aninhado que descarta o aviso | AC7 e AC4/AC5 |
| N7 (R07) | `erroStorage` derivado (`confirmDeletar ? null : estado`) | AC7 |
| N8 (R08) | `setErroStorage` embrulhado que descarta com a confirmação aberta | AC7 |
| N9 (R09) | `<style>` que esconde `[role="alert"]` | AC7 |
| N10 (R10) | `hidden` no filho do bloco do aviso | AC7 **pela medida da caixa do texto** (`toBeVisible` não pega; executado) |
| N11 (R11) | `sr-only` condicional no parágrafo do texto | AC7 **pela medida da caixa do texto** (executado) |
| N12 | os mesmos N1 a N11 aplicados ao ramo do "Limpar tudo" quando fizerem sentido (por exemplo, `pointer-events-none` no grupo do "Apagar tudo") | AC8 |
| N13 | `Storage.prototype.setItem` sobrescrito **antes** do `goto` (a semeadura quebra e o teste passa por motivo errado) | revisão do `@qa`: o preparo semeia primeiro e sobrescreve depois, conferido por `toHaveCount(30)` antes do override |
| P1 (`@po`) | `key={falhasDoHistorico}` no `<div>` filho, não no bloco `role="alert"` | AC6 e AC10 (executado: 1 inserção) |
| P2 (`@po`) | contador só no `handleLimpar` (o `handleDeletar` não conta) | AC5, AC6 e AC10 (executado) |
| P3 (`@po`) | `disabled={Boolean(erroStorage)}` no "Apagar tudo" | AC4 (acréscimo) e AC8 e AC10 (executado: só navegador antes do acréscimo) |
| P4 (`@po`) | `onClick={() => { handleLimpar(); setConfirmLimpar(false) }}` no "Apagar tudo" (a confirmação fecha na falha) | AC4 (acréscimo) e AC8 e AC10 (executado: passava no AC4 do `@sm`, que só contava duas ocorrências) |
| P5 (`@po`) | efeito que zera `erroStorage` quando `confirmLimpar` está aberto | AC8 e AC10 (executado; nenhum teste por AST o pega) |
| P6 (`@po`) | `catch` da função nova grava `'[]'` (apaga por outro caminho) | AC1 (`setItem` não chamado) e AC8 (executado) |
| P7 (`@po`) | falha "grudenta": depois de uma falha, a função devolve aviso mesmo quando a remoção dá certo | AC1 (acréscimo: segunda chamada) e AC8 (acréscimo: tentar de novo) (executado: no AC2 do `@sm` só morria pela ordem dos testes; rodando só o AC2, vivo) |
| P8 (`@po`) | `pointer-events-none` no grupo do "Apagar tudo" com `erroStorage` | AC8 e AC10 (segundo clique; executado) |
| E1 (R01) | bloco do aviso movido para o fim da página | **não é morto** pelos AC1 a AC10 (posição não é contrato); só o AC11 o mataria, e é condicional |

## Tarefas

1. [x] `@dev`: ler `web/AGENTS.md` (nada do Next muda aqui: `'use client'` e `useState` já usados; `page.clock` é do Playwright 1.61.1, já instalado) e conferir que a base é `377fb51` ou posterior.
2. [x] Teste primeiro (vermelho), unidade: `web/tests/unit/peso-controller-limpar.test.ts` (novo), com o dublê de `localStorage` copiado da função `comLocalStorage` de `peso-controller-exclusao.test.ts:19` para dentro do arquivo novo, sem editar o existente: AC1 e AC2.
3. [x] Teste primeiro (vermelho), forma: `web/tests/unit/controle-peso-limpar-componente.test.ts` (novo): AC4 e AC6, mais a varredura de invisíveis e de `console.` do AC14. Ajustar o AC5 da `REL-FIX-034` como diz o AC5 desta story (as quatro linhas, nada mais). Mostrar o vermelho contra `377fb51` (AC16).
4. [x] Teste primeiro (vermelho), navegador: acrescentar a `weight-history-safety.spec.ts` os testes dos AC7 a AC10 (preparo único em função auxiliar do próprio arquivo; sem alterar os três testes que já existem). Mostrar, na base, AC8 e AC10 vermelhos e AC7 e AC9 verdes.
5. [x] Acrescentar `AVISO_FALHA_AO_APAGAR` e `limparHistoricoComAviso` ao fim de `peso-controller.ts`, sem tocar linha existente.
6. [x] Componente: trocar `limparHistorico` por `limparHistoricoComAviso` no import e em `handleLimpar`; acrescentar o estado `falhasDoHistorico`; a linha `setFalhasDoHistorico((n) => n + 1)` no ramo de falha do `handleDeletar`; `key={falhasDoHistorico}` no bloco do aviso. Nada mais.
7. [x] Rodar `erros-nos-componentes.test.ts` (AC3), `lint`, `typecheck`, `npm test`, o spec (`--project=chromium`) e conferir o `git diff` restrito (AC13).
8. [x] Mutantes (AC12): unidade e forma em cópia (`npm test`); navegador em cópia (o spec, um mutante por vez, restaurando o arquivo), incluindo P1 a P8 do `@po` (diffs descritos na tabela; o protótipo do `@po` está em "Validação do `@po`"). Registrar no Dev Agent Record o resultado de cada um.
9. [x] Marcar os checkboxes, preencher a File List real e o Dev Agent Record; Status para Ready for Review.
10. [ ] `@qa`: refazer os mutantes da tabela (os de navegador também), rodar o spec em Chrome e fechar o gate. Atualizar a linha B-85 do plano e fechar o bloco no gate da `REL-FIX-034` pelo orquestrador depois do merge.

## Riscos

1. **O spec depende de `Storage.prototype` sobrescrito e de relógio falso.** Um preparo errado faz o teste passar por motivo errado (por exemplo, sobrescrever antes da semeadura). Mitigação: semear por `addInitScript`, esperar `toHaveCount(30)` e só então sobrescrever; o `@qa` confere (N13).
2. **Navegador de trabalho do `@dev`:** neste ambiente o Playwright 1.61.1 espera o `chromium_headless_shell-1228` e a pasta tem a revisão 1243; o que roda é o canal `chrome` (Chrome for Testing 158), que é o padrão local de `playwright.config.ts` (`channel: 'chrome'` fora do CI). Se o `@dev` definir `PLAYWRIGHT_CHANNEL` vazio, **os testes falham ao abrir o navegador** (aconteceu comigo). No CI, a imagem oficial do Playwright traz os navegadores.
3. **`key` no bloco do aviso remonta o bloco** (perde estado interno, que não existe: é só texto). Um leitor de tela pode ou não reanunciar um `role="alert"` recriado; a prova aqui é a inserção no DOM, não a fala. Se o dono ou o `@po` quiser prova de fala, é teste manual.
4. **Contador e `key` mexem no JSX que as travas da `REL-FIX-034` prendem.** O `key` não é atributo que esconda (reforço do AC13 continua verde: executado no desenho). As travas reprovam `type="button"` no "Confirmar", `role` como expressão e extração do botão ou do aviso para outro componente; quem mexer nesse JSX ajusta o teste junto, sem afrouxar.
5. **Texto novo duplica a ideia da reserva** (`Não foi possível salvar o histórico neste navegador.` em dois lugares, mais o texto de apagar): três textos de falha do histórico. Aceito; cada um é preso por teste.
6. **Dois tratadores iguais.** `handleDeletar` e `handleLimpar` ficam com a mesma forma; uma mudança em um sem o outro cria divergência. Aceito: o AST prende cada um.
7. **Rolagem tira o "Confirmar" da vista** (medido): só entra com resposta do dono, com esse custo declarado na pergunta.
8. **Falha repetida do salvar** (`handleSalvar`) tem o mesmo defeito de reanúncio e **fica de fora** (D5); registrado para não se perder.
9. **CI mais longo:** seis testes a mais no job "E2E Public" (cerca de 2 a 5 s cada, por medida local; o CI pode ser mais lento).

## Fora de escopo

- Cálculo, validação, textos clínicos, `ClinicalReviewNotice`, `noindex` e o estado de homologação "Liberada" do controle de peso.
- `handleSalvar` e o reanúncio de falha repetida do **salvar** (D5; linha **B-91** proposta, ver "Texto proposto para o plano").
- Rolagem, foco ou aviso junto da linha **antes** da resposta do dono (AC11 é condicional); mudar a posição ou o título do bloco `role="alert"`.
- Trocar a ferramenta para outra forma de armazenamento; exportar antes de limpar; desfazer.
- Mais travas por AST para as burlas de TEST-RF34-04 (o `@qa` recomendou não: "cada regra nova fecha uma forma e abre outra"); o spec as pega por comportamento.
- Rodar o spec em Firefox e WebKit (o grupo `public` só tem `chromium`; o smoke multi-navegador não toca esta tela).
- Editar `erros-nos-componentes.test.ts`, `peso-controller-erros.test.ts`, o plano, os gates, `docs/clinical/`, `.aiox-core/`, `playwright.config.ts` e `web/tests/e2e-groups.json`.

## Não conferido

- **Safari (inclusive modo privado), Firefox e navegadores com armazenamento bloqueado:** não sei, em cada um, **qual** operação lança (`setItem`, `getItem`, `removeItem` ou o próprio acesso a `localStorage`), nem se `removeItem` falha com a lista visível. Todos os meus testes em navegador **sobrescrevem** `Storage.prototype` no Chrome; mostram o que a página faz quando o método lança, não que um navegador real o faça.
- **Leitor de tela:** que o `role="alert"` recriado seja falado de novo (só vi a inserção no DOM).
- **Telas pequenas e mobile:** a medida de "fora da vista" e da posição do "Confirmar" é de 1280 por 720; não medi celular nem tablet.
- **Modo escuro e contraste do aviso:** nada muda aqui; não vi.
- **`npm run check:predeploy` e o CI** nesta árvore; **`lint` e `typecheck` do repositório inteiro** (rodei só os dois arquivos do desenho, sem saída); cobertura do desenho (a cópia tinha as funções sem teste e o piso passou assim).
- **R03a a R11 do `@qa` da `REL-FIX-034`:** os diffs originais não estão no repositório; uso os meus, reconstruídos pela descrição do gate; o meu R06 morreu no AC5 da `REL-FIX-034`, o do `@qa` não (a forma dele não ficou registrada).
- **Se outra branch aberta toca `ControlePesoTool.tsx`, `peso-controller.ts` ou `weight-history-safety.spec.ts`:** não comparei branches.
- **`accumulated-context.md`:** não existe no repositório (`find` sem resultado); a coerência com as outras stories foi feita pelas `REL-FIX-033` e `REL-FIX-034` e pelo plano.
- A primeira execução do spec existente falhou 3 de 3 por causa do meu `PLAYWRIGHT_CHANNEL` vazio (navegador não abre); com o padrão do projeto passou 3 de 3 em três execuções seguidas (build de produção e `next dev` da cópia).

## Invariantes respeitados

1. **Invariante 5 (calculadoras não homologadas ficam contidas):** o controle de peso está "Liberada (armazenamento local do navegador)" em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`; não é calculadora contida por `ClinicalReviewNotice`. Esta story não muda cálculo, validação, texto clínico nem esse estado (AC13) e não reativa nada.
2. **Invariante 7:** sem PII em log, evento ou relatório; nenhum `console.*` novo; textos fixos; registros dos testes sintéticos (AC14).
3. **Invariantes 1 a 4 e 6:** nenhuma migration, rota, cliente de serviço ou cron; tudo no navegador do usuário; nada em produção; nenhuma credencial usada (os testes de navegador falam só com o servidor local da cópia, sem Supabase).
4. **Constituição:** Artigo III (story antes do código), IV (nada inventado: o que não vi está em "Não conferido"), V (qualidade: AC15 e AC16).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-037.controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.md` | esta story (`@sm`); checkboxes e File List real pelo `@dev` |
| `web/src/lib/peso-controller.ts` | (`@dev`) acréscimo de `AVISO_FALHA_AO_APAGAR` e `limparHistoricoComAviso`, sem alterar linha existente |
| `web/src/components/ferramentas/ControlePesoTool.tsx` | (`@dev`) import, estado `falhasDoHistorico`, linha nova no `handleDeletar`, `handleLimpar`, `key` do bloco do aviso |
| `web/tests/unit/peso-controller-limpar.test.ts` (novo) | (`@dev`) AC1 e AC2 |
| `web/tests/unit/controle-peso-limpar-componente.test.ts` (novo) | (`@dev`) AC4, AC6 e a varredura do AC14 |
| `web/tests/unit/controle-peso-exclusao-componente.test.ts` | (`@dev`) só as quatro linhas do AC5 (D9 do `@po`), no primeiro teste |
| `web/tests/e2e/weight-history-safety.spec.ts` | (`@dev`) acréscimo dos testes AC7 a AC10; os três existentes ficam como estão |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-85 e, se D5 = fora, linha nova B-91 |
| `docs/qa/gates/REL-FIX-037-*.yml` (novo) | (`@qa`) gate da story |

Sem diff esperado: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, `web/tests/unit/peso-controller-erros.test.ts`, `web/tests/e2e-groups.json`, `web/tests/unit/e2e-groups.test.ts`, `web/playwright.config.ts`, `docs/clinical/`, `.aiox-core/`, `supabase/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Forma do tratamento do "Limpar tudo".** **Recomendo (A):** `limparHistoricoComAviso` em `peso-controller.ts`, componente sem `catch`. Motivo: mesmo formato que o `@po` escolheu na `REL-FIX-034` (D1), testável por unidade e coberto; guardrail 16/16 sem edição (executado). **(B)** `limparHistorico` lançando `RegistroPesoError`: exige editar o AC13 da `REL-FIX-027` (cinco para seis); sem ganho. **(C)** `catch` com texto fixo no componente: passa os guardrails sem edição (executado) mas fica sem teste de unidade.
- **D2 — O texto para apagar.** **Proposta:** `O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.` Motivo: nomeia a ação ("apagar") e não promete espaço (a remoção não esbarra em cota). Texto é decisão sua; qualquer troca só muda AC1, AC8 e a constante.
- **D3 — A confirmação do "Limpar tudo" quando falha.** **Proposta:** fica **aberta** (retorno antes de `setConfirmLimpar(false)`), como a da lixeira (D2 da `REL-FIX-034`). Motivo: permite tentar de novo; fechar não daria mais sinal. Custo da troca: uma linha e C2.
- **D4 — Reanunciar a falha repetida com contador e `key`.** **Proposta: incluir** (AC6 e AC10). Motivo: a linha B-85 pede (parte 2); custa três linhas, não muda aparência e foi provado por execução (duas inserções). Alternativa: deixar como residual e tirar AC6 e AC10 (0,03 d a menos); quem usa leitor de tela fica sem sinal na segunda tentativa.
- **D5 — `handleSalvar` com a mesma falha repetida.** **Proposta: fora** desta story (a linha fala de excluir e limpar; mexer no `catch` do salvar encosta no AC13 da `REL-FIX-027`). Se concordar, **crie a linha B-91** (texto proposto abaixo); se preferir dentro, soma 0,03 d e um mutante.
- **D6 — Onde mora o spec.** **Proposta:** em `weight-history-safety.spec.ts` (forma (a)). Motivo: já no grupo `public`, nenhum manifesto muda. Alternativa: arquivo novo, com duas edições de manifesto.
- **D7 — Relógio falso, não espera fixa.** **Proposta:** `page.clock.install()` e `runFor(10000)`. Motivo: executado, a espera fixa deixa vivo um efeito que apaga o aviso em 2 s (R03c).
- **D8 — Estimativa 0,25 d** (a linha diz 0,2 d). Motivo: dois arquivos de teste novos, o ajuste do AC5 da `REL-FIX-034`, seis testes de navegador e a rodada de mutantes em navegador. Se preferir manter 0,2 d, tire D4 e D5.
- **D9 — Editar o AC5 da `REL-FIX-034`.** **Proposta:** permitir só o acréscimo de uma linha na forma esperada do `handleDeletar` (AC5 desta story). Motivo: o contador entra no ramo de falha; o teste prende essa forma por desenho ("quem mexer nesse JSX ajusta o teste junto, sem afrouxar"). Sem isso, o `handleDeletar` não pode contar a falha.
- **D10 — Aviso à vista.** **Proposta:** sem rolagem até a resposta do dono (AC11 condicional); o critério do plano ("o aviso fica visível") vale como **visível e legível**, com a medida da caixa do texto (R10 e R11).
- **D11 — Só `chromium`.** **Proposta:** o spec roda só no projeto `chromium` do grupo `public`. Motivo: é o que o grupo roda; Firefox e WebKit estão no "Não conferido".

## Perguntas para o dono

1. **Visibilidade do aviso (reescrita da pergunta da `REL-FIX-034`, agora com um custo medido).**

   > Na ferramenta de controle de peso, quando o navegador não deixa apagar (um registro ou tudo de uma vez), aparece um aviso amarelo no alto da página, e a pergunta "Confirmar" ou "Apagar tudo" continua aberta para tentar de novo. Se a lista for comprida e a pessoa estiver lá embaixo, ela pode não ver o aviso sem subir a tela. O que prefere? (a) Deixar como está: o aviso fica no alto e o leitor de tela o anuncia. (b) Subir a tela até o aviso sozinho: o aviso aparece, mas o botão "Confirmar" sai da vista e a pessoa precisa descer para tentar de novo. (c) Mostrar o aviso ao lado do registro: resolve os dois, mas é uma mudança maior no desenho da tela, e ficaria numa story própria.

   **Padrão até a resposta: (a).** Só (b) ativa o AC11.
2. **Conferência em navegador real (não bloqueante).** Quando puder, abra o controle de peso no Safari em modo privado (e, se tiver, num navegador com cookies e dados de sites bloqueados), salve um peso, tente excluir e depois "Limpar tudo", e me diga **o que aconteceu**: apareceu o aviso? A lista mudou? Isso responde o que eu não consigo ver daqui: **qual** operação cada navegador recusa de verdade.
3. **Texto do aviso ao apagar.** O texto proposto está em D2; se quiser outro, é só dizer. (Pergunta do `@po`, não bloqueia o `@dev`: com o texto proposto, os testes já nascem.)

## Validação do `@po` (Pax, 2026-12-08, `local/b85` em `42e0969`, base `377fb51`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D11 fechadas em "Decisões do `@po`", que prevalece sobre as propostas do `@sm`. AC1, AC4, AC5, AC7, AC8, AC10 e AC15, a tabela de mutantes (P1 a P8) e as tarefas 3 e 8 já trazem o que foi decidido. Nenhuma decisão em aberto para o `@dev`; o AC11 continua condicional à pergunta 1.

**O que o `@po` executou** (cópias por `git archive HEAD` de `42e0969`, `base` e `impl`, fora da árvore, `web/node_modules` por hard link; o rascunho do `@sm` foi só referência; nada de navegador do dono):

- **Desenho (A) refeito na cópia `impl`** (constante e função ao fim de `peso-controller.ts`; import, estado `falhasDoHistorico`, linha nova no `handleDeletar`, `handleLimpar` e `key` no bloco do aviso): `eslint` dos dois arquivos de `src` e dos dois testes novos sai 0; `tsc --noEmit` do `web/` sai 0; `erros-nos-componentes.test.ts` **16/16 sem edição** (o AC13 da `REL-FIX-027` continua exato); `npm test` com os protótipos de unidade do `@po`: 1811 testes, 1808 verdes, e as 3 falhas são só do `e2e-groups.test.ts` acusando o spec experimental do `@po` sem grupo (tirado o arquivo, 21/21); "Piso de cobertura: OK."; `limparHistoricoComAviso` com 100% de linhas, branches e funções no `lcov`.
- **Protótipos dos testes** (não são os do `@dev`): unidade AC1 e AC2, AST AC4 e AC6, o AC5 da `REL-FIX-034` editado e um spec de navegador com AC7 a AC10 já com os acréscimos do `@po`. Na base `377fb51`: AC1, AC2, AC4, AC6 e o AC5 editado falham; no navegador, AC8, AC10 (excluir) e AC10 (limpar) falham e AC7 e AC9 passam (confere com o AC16). No desenho: tudo verde, inclusive os três testes que já existem em `weight-history-safety.spec.ts` (8/8, Chrome 158 local, `next dev` da cópia).
- **Reprodução do `@sm`, confirmada:** na base, "Apagar tudo" com `removeItem` que lança emite `pageerror` (`Uncaught SecurityError` no console do servidor) e nenhum alerta do histórico aparece; duas falhas do excluir dão uma só inserção do alerta.
- **D9, prova de que o acréscimo não afrouxa** (script com 11 mutantes do `handleDeletar`, cada um aplicado na base e, com o contador, no desenho): sem `return`; fechar a confirmação no ramo; recarregar no ramo; condição `!resultado.removido`; condição com `&&` a mais; sem `setErroStorage`; `return undefined`; `else` vazio; `return` antes do `setErroStorage`; `return` aninhado (R06); `try` em volta. **Todos mortos** pelo AC5 original na base **e** pelo AC5 editado no desenho; sem mutante, os dois passam. Mais quatro só do desenho, mortos pelo editado: sem o contador, contador depois do `return`, `(n)=>n` e contador fora do ramo. Achado: o acréscimo não é "uma linha", são quatro (o texto do `if`, a lista do ramo e dois índices do `return`); o AC5 desta story agora diz isso.
- **Mutantes de navegador do `@sm`, refeitos sobre o desenho:** N2 (R03b), N3 (R03c, 2 s, morto só pelo relógio falso), N10 (R10, morto pela caixa do texto) e C11 (sem `key`): todos mortos.

### Burlas e mutantes próprios do `@po` (um por vez na cópia `impl`, arquivos restaurados e conferidos por `md5sum` no fim)

| # | Burla | Unidade e AST (protótipo) | Navegador (protótipo) |
|---|---|---|---|
| P1 | `key` no `<div>` filho em vez do bloco `role="alert"` | morto (AC6) | morto (AC10 excluir e limpar) |
| P2 | contador só no `handleLimpar` | morto (AC5 editado, AC6) | morto (AC10 excluir) |
| P3 | `disabled` no "Apagar tudo" com `erroStorage` | **vivo** no AC4 do `@sm` | morto (AC8, AC10 limpar) |
| P4 | `onClick` do "Apagar tudo" que também fecha a confirmação | **vivo** no AC4 do `@sm` (só contava duas ocorrências) | morto (AC8, AC10 limpar) |
| P5 | efeito que zera o aviso com a confirmação de limpar aberta | vivo (nenhuma trava por AST o vê) | morto (AC8, AC10 limpar) |
| P6 | `catch` da função nova grava `'[]'` | morto (AC1) | morto (AC8) |
| P7 | falha "grudenta" (depois de uma falha, sempre devolve aviso) | morto pelo AC2 **só pela ordem**: rodando só o AC2, **vivo**; o AC8 do `@sm` não tentava de novo | morto só pelo acréscimo "tentar de novo" do AC8 |
| P8 | `pointer-events-none` no grupo do "Apagar tudo" | vivo (AST) | morto (AC8, AC10 limpar) |

Consequências nos ACs: AC1 ganha a segunda chamada depois da falha (P7, sem depender da ordem); AC4 ganha o `onClick` exato e os atributos do "Apagar tudo" (P3 e P4 também por AST); AC7 e AC8 ganham o "tentar de novo" com o navegador liberado e o segundo clique no "Apagar tudo"; AC10 confere que a contagem fica em 2 depois de avançar o relógio. P5 e P8 ficam só com o navegador, de propósito (mais regras por AST fecham uma forma e abrem outra, como o `@qa` disse na `REL-FIX-034`).

### Onde o spec roda no CI (D11), conferido por leitura

`web/tests/e2e-groups.json`: o grupo `public` (onde está `weight-history-safety.spec.ts`) tem `"projects": ["chromium"]`; `web/scripts/run-e2e-group.mjs` passa `--project=chromium` quando não recebe `--project`; o job "E2E Public" de `.github/workflows/ci.yml` roda `node scripts/run-e2e-group.mjs public --workers=1` contra o build de produção. Os três navegadores do CI são os jobs "E2E Smoke (chromium-tablet-smoke | firefox-smoke | webkit-smoke)", que rodam **só** `cross-browser-smoke.spec.ts` (grupo `cross-browser`; o projeto `chromium` ignora esse spec e os projetos de smoke só casam com ele, em `playwright.config.ts`). Logo, os E2E públicos **não** rodam em três navegadores; o spec novo roda uma vez, no projeto `chromium`, com o Chromium da imagem `mcr.microsoft.com/playwright:v1.61.1` (no CI `channel` fica indefinido; localmente é o canal `chrome`). D11 é coerente com isso.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | "Limpar tudo" avisa, o aviso é reanunciado e um spec prende |
| 2 | Descrição completa | 1 | Linguagem simples e código com arquivo:linha conferidos em `377fb51`; reprodução refeita pelo `@po` |
| 3 | Critérios testáveis | 0,5 | Bons e executáveis, mas com três lacunas achadas por execução (P3/P4 no AST, P7 dependente da ordem, sem "tentar de novo"); corrigidas |
| 4 | Escopo dentro e fora | 1 | Salvar fora (B-91), rolagem condicional, Firefox e WebKit fora com motivo |
| 5 | Dependências | 1 | B-75 mesclada; sem banco, rota ou migration |
| 6 | Estimativa | 1 | 0,25 d (D8) |
| 7 | Valor | 1 | O tutor sabe por que não apagou; falha repetida volta a ser anunciada |
| 8 | Riscos | 1 | Preparo do spec, canal do navegador, `key`, rolagem medida |
| 9 | Critério de pronto | 1 | AC12, AC15 (agora com "sem repetição" no CI) e AC16 |
| 10 | Alinhamento com plano e código | 0,5 | A D9 dizia "uma linha" (são quatro) e o AC5 prometia "só acrescentando"; corrigido. Critério da linha B-85 ajustado abaixo |

**Não conferido pelo `@po`:** `npm run lint` e `npm run typecheck` da raiz (rodei `eslint` dos quatro arquivos e `tsc --noEmit` do `web/` na cópia), `check:predeploy`, o spec contra o build de produção (só `next dev`), CI, Firefox, WebKit, Safari, leitor de tela, AC11 (rolagem), outras branches abertas que toquem os mesmos arquivos.

## Decisões do `@po` (2026-12-08; prevalecem sobre as propostas do `@sm`)

- **D1 — (A).** `AVISO_FALHA_AO_APAGAR` e `limparHistoricoComAviso` ao fim de `peso-controller.ts`; componente sem `catch`. Motivo: mesmo formato da D1 da `REL-FIX-034`; guardrail 16/16 sem edição e a função 100% coberta (executado). (B) exigiria editar o AC13 da `REL-FIX-027` sem necessidade; (C) passa os guardrails mas deixa o texto sem teste de unidade.
- **D2 — Texto ao apagar (padrão que não depende do dono):** `O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.` Motivo: nomeia a ação, não fala de espaço (remover não esbarra em cota), segue o molde do texto de gravação. A pergunta 3 fica registrada; se o dono pedir outro texto, muda só a constante, o AC1 e o AC8.
- **D3 — A confirmação do "Limpar tudo" fica aberta na falha**, como a da lixeira. Para isso valer alguma coisa, o AC7 e o AC8 agora provam que **tentar de novo funciona** quando o navegador libera (mata P7).
- **D4 — Incluir** o contador `falhasDoHistorico` como `key` do bloco do aviso (AC6 e AC10). Motivo: é a parte (2) da linha B-85; três linhas, nenhuma mudança visual, duas inserções provadas em navegador pelo `@po`.
- **D5 — `handleSalvar` fora;** linha nova **B-91** (texto abaixo). Motivo: a linha B-85 fala de excluir e limpar; o salvar tem a chamada condicional que o AC13 da `REL-FIX-027` conta.
- **D6 — (a):** testes novos em `weight-history-safety.spec.ts`; nenhum manifesto muda.
- **D7 — Relógio falso** (`page.clock.install()` antes do `goto` e `runFor`), sem `waitForTimeout`. Executado: o N3 (zera em 2 s) só morre assim.
- **D8 — 0,25 d.** Os acréscimos do `@po` (segunda chamada no AC1, atributos do "Apagar tudo" no AC4, "tentar de novo" no AC7 e AC8) cabem nela.
- **D9 — Autorizada, com o texto corrigido.** A edição do teste da `REL-FIX-034` são **quatro linhas** do primeiro teste (o texto esperado do `if`, a lista do ramo e os dois índices do `return`), descritas no AC5; nada mais muda no arquivo. Prova de que não afrouxa: os 11 mutantes do `handleDeletar` mortos pelo teste original na base são mortos pelo editado no desenho, e o editado ainda mata quatro formas erradas do contador (ver "Validação do `@po`"). Qualquer outra edição desse arquivo volta ao `@po`.
- **D10 — Aviso à vista: padrão "como está"** (sem rolagem nem foco), igual à D2 da `REL-FIX-034`; o critério vale como **visível e legível** (caixa do texto do motivo medida com relógio falso). A pergunta 1 fica registrada com o custo medido pelo `@sm`; só a resposta (b) ativa o AC11, que fica fora do escopo do `@dev` até lá.
- **D11 — Só `chromium`: coerente.** O spec roda no job "E2E Public", projeto `chromium` (conferido acima); os três navegadores do CI rodam só o smoke. Pôr este spec em Firefox e WebKit exigiria mexer em `e2e-groups.json` e no `playwright.config.ts`, fora do escopo; fica no "Não conferido". Acréscimo: no CI do PR os testes novos passam **sem repetição** (AC15).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO com TDD, 2026-12-08. Worktree `local/b85` rebaseada sobre `origin/main` em `54158ba` (base da story era `377fb51`; entre as duas, nenhum dos arquivos desta story mudou: `git diff 377fb51 54158ba` vazio em `ControlePesoTool.tsx`, `peso-controller.ts` e `weight-history-safety.spec.ts`). `npm test` na base rebaseada: 1871/1871, "Piso de cobertura: OK.". Rascunho (logs, script dos mutantes, cópia): `/tmp/claude-0/s/933048846366/scratchpad/dev-b85/` (não versionado).

### Commits

| Commit | O quê |
|---|---|
| `c22f2f7` | `test(...)`: testes vermelhos (AC1, AC2, AC4, AC6, AC14, as quatro linhas do AC5 da `REL-FIX-034` e AC7 a AC10 no spec) |
| `32175d4` | `fix(...)`: `AVISO_FALHA_AO_APAGAR` e `limparHistoricoComAviso` ao fim de `peso-controller.ts`; import, estado `falhasDoHistorico`, linha nova no `handleDeletar`, `handleLimpar` e `key` no bloco do aviso |
| (este) | `docs(story)`: tarefas, Dev Agent Record, File List, Status |

### Vermelho antes (AC16), contra o código da base com os testes novos

- Unidade e forma (`node --test` nos 4 arquivos do controle de peso e no guardrail): 37 testes, 11 falham: AC1 (2), AC2 (3), AC4 forma do `handleLimpar` e import, AC6 (2), o reforço do AC3 (`limparHistoricoComAviso` não existe) e o AC5 editado da `REL-FIX-034`. Passam na base, como esperado: o teste do botão "Apagar tudo" (o `onClick={handleLimpar}` já existia), o AC14 e o guardrail.
- Navegador (`weight-history-safety.spec.ts`, 8 testes): **3 falham** (AC8: o alerta com o texto de apagar não aparece; AC10 excluir: 1 inserção em vez de 2; AC10 limpar: alerta não aparece), **5 passam** (os três que já existiam, AC7 e AC9), como o AC16 prevê.

### Verde depois

- Os mesmos 37 de unidade e forma verdes (51/51 com `peso-controller-exclusao.test.ts` e `peso-controller-erros.test.ts`); spec 8/8.
- `erros-nos-componentes.test.ts` 16/16 **sem edição** (AC3). `git diff -U0` de `peso-controller.ts` só com `+` (AC13). Sem diff em `erros-nos-componentes.test.ts`, `peso-controller-erros.test.ts`, `e2e-groups.json`, `e2e-groups.test.ts`, `playwright.config.ts`, `docs/clinical/`, `.aiox-core/`, `supabase/`, `.github/`. O diff de `controle-peso-exclusao-componente.test.ts` tem exatamente 4 linhas `-` e 4 `+` (D9), idêntico ao protótipo do `@po`. Os três testes que já existiam no spec não mudaram (só um `import type { Page }` acrescentado no topo e o bloco novo no fim).

### Gate local (raiz do worktree)

| Comando | Resultado |
|---|---|
| `npm run lint` | sai 0 |
| `npm run typecheck` | sai 0 |
| `npm test` | **1884/1884**; `src/lib/**` linhas 94,92% (piso 93), branches 94,35% (92), funções 95,02% (92); `src/app/api/**` 93,92% / 91,65% / 95,12% (pisos 91/84/94); **"Piso de cobertura: OK."** |
| `lcov` de `limparHistoricoComAviso` | função chamada 5 vezes, todas as linhas cobertas, o único branch (`catch`) coberto: 100% |
| `npm run check:migrations` | `Migration integrity PASS: 45 active file(s)` |
| `PORT=3485 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 npx playwright test tests/e2e/weight-history-safety.spec.ts --project=chromium --workers=1` (em `web/`, canal `chrome` local, `next dev`) | 8/8, **6 execuções seguidas** sem falha nem repetição (26,6 s, 21,8 s, 19,2 s, 23,8 s, 20,4 s, 21,9 s) |

O grupo E2E público inteiro e o build de produção não foram rodados (só o arquivo do spec, contra `next dev`); `check:predeploy` não é exigido (AC15).

### Mutantes (AC12)

Um por vez numa cópia (`git archive HEAD` de `32175d4`, `web/node_modules` por hard link), com os 6 arquivos de unidade e forma do controle de peso (`node --test`) **e** o spec inteiro em Chrome (porta própria, servidor iniciado e encerrado pelo Playwright a cada mutante); arquivos restaurados e conferidos por `md5sum` depois de cada um. Os diffs de N1 a N11 são os do `@sm` (reconstruídos do gate da `REL-FIX-034`), refeitos sobre o desenho; P1 a P8 seguem o script do `@po`. Um mutante morto por um teste dos arquivos focados derruba também o `npm test` (que os inclui).

| # | Mutante | Unidade e forma | Navegador |
|---|---|---|---|
| L1 | sem `try/catch` na função nova | **morto** (AC1, AC3) | morto (AC8, AC10 limpar) |
| L2 | `limpo: true` na falha | **morto** (AC1) | vivo (o componente decide por `aviso`; equivalente na tela) |
| L3a | texto com uma letra diferente | **morto** (AC1) | morto (AC8) |
| L3b | texto `''` | **morto** (AC1) | morto (AC8, AC10 limpar) |
| L4a | `aviso: ''` no sucesso | **morto** (AC1, AC2) | vivo (equivalente na tela: `''` é falso) |
| L4b | `limpo: false` no sucesso | **morto** (AC1, AC2) | vivo (equivalente na tela) |
| L5 | `error.message` repassado | **morto** (AC1, AC3) | morto (AC8) |
| L6 | regrava parcial no `catch` | **morto** (AC1) | morto (AC8) |
| L7 | `new RegistroPesoError(...)` na função nova | **morto** (AC13 da `REL-FIX-027`, AC3) | vivo (equivalente na tela) |
| L8 | `limparHistorico` engole a falha (linha existente mudada) | **morto** (AC1) e AC13 por `git diff -U0` | morto (AC8, AC10 limpar) |
| C1 | sem `setConfirmLimpar(false)` | **morto** (AC4) | vivo (com a lista vazia a confirmação some junto; equivalente na tela) |
| C2a | fecha antes da chamada | **morto** (AC4) | morto (AC8, AC10 limpar) |
| C2b | fecha antes do `return` da falha | **morto** (AC4) | morto (AC8, AC10 limpar) |
| C3 | sem `carregarRegistros()` | **morto** (AC4) | morto (AC8, AC9) |
| C4 | `carregarRegistros()` no ramo de falha | **morto** (AC4) | morto (AC8, AC10 limpar) |
| C5 | ramo de falha sem `return` | **morto** (AC4) | morto (AC8, AC10 limpar) |
| C6 | condição `!resultado.limpo` | **morto** (AC4, AC6) | vivo (equivalente na tela) |
| C7 | volta a importar e chamar `limparHistorico` | **morto** (AC4, AC6) | morto (AC8, AC10 limpar) |
| C8 | `try/catch` dentro do `handleLimpar` | **morto** (AC4) | vivo (equivalente na tela) |
| C9 | sem `setErroStorage` no ramo | **morto** (AC4) | morto (AC8, AC10 limpar) |
| C10a | sem contador no `handleLimpar` | **morto** (AC4, AC6) | morto (AC10 limpar) |
| C10b = P2 | sem contador no `handleDeletar` | **morto** (AC5 editado, AC6) | morto (AC10 excluir) |
| C11 | sem `key` | **morto** (AC6) | morto (AC10 excluir e limpar) |
| C12a | `key="aviso"` | **morto** (AC6) | morto (AC10 excluir e limpar) |
| C12b | contador `(n) => n` nos dois | **morto** (AC5 editado, AC4, AC6) | morto (AC10 excluir e limpar) |
| N1 (R03a) | efeito zera o aviso em 50 ms | vivo | **morto** (AC7, AC8, AC10 limpar e o teste existente do histórico corrompido) |
| N2 (R03b) | `erroStorage` nas dependências do efeito de carga | vivo | **morto** (AC7, AC8, AC10 excluir e limpar) |
| N3 (R03c) | efeito zera em 2 s | vivo | **morto** (AC7, AC8; relógio falso) |
| N4 (R05a) | `<fieldset disabled>` no grupo do Confirmar | vivo | **morto** (AC7, AC10 excluir) |
| N5 (R05b) | `pointer-events-none` no grupo do Confirmar | vivo | **morto** (AC7, AC10 excluir) |
| N6 (R06) | `return` aninhado no `handleDeletar` | **morto** (AC5 da `REL-FIX-034`) | **morto** (AC7, AC10 excluir) |
| N7 (R07) | `erroStorage` derivado de `confirmDeletar` | vivo | **morto** (AC7, AC10 excluir) |
| N8 (R08) | setter embrulhado que descarta com a confirmação aberta | vivo | **morto** (AC7, AC10 excluir) |
| N9 (R09) | `<style>` que esconde `[role="alert"]` | vivo | **morto** (AC7, AC10 excluir) |
| N10 (R10) | `hidden` no filho do aviso | vivo | **morto** (AC7, pela caixa do texto) |
| N11 (R11) | `sr-only` condicional no motivo | vivo | **morto** (AC7, pela caixa do texto) |
| N12a | `<fieldset disabled>` no grupo do "Apagar tudo" | vivo | **morto** (AC8, AC10 limpar) |
| N12b | `return` aninhado (`if (confirmLimpar)`) no `handleLimpar` | **morto** (AC4) | **morto** (AC8, AC10 limpar) |
| N12c | `erroStorage` derivado de `confirmLimpar` | vivo | **morto** (AC8, AC10 limpar) |
| N12d | setter embrulhado com `confirmLimpar` | vivo | **morto** (AC8, AC10 limpar) |
| N12e | `<style>` com `confirmLimpar` | vivo | **morto** (AC8, AC10 limpar) |
| N12f | `hidden={confirmLimpar}` no filho do aviso | vivo | **morto** (AC8, pela caixa do texto) |
| N12g | `sr-only` com `confirmLimpar` | vivo | **morto** (AC8, pela caixa do texto) |
| N12h | efeito zera em 2 s com `confirmLimpar` aberto | vivo | **morto** (AC8; relógio falso) |
| N13 | (no spec) `Storage.prototype` sobrescrito por `addInitScript` **antes** da semeadura | n/d | **morto** (AC7, AC10 excluir: a semeadura quebra e o `toHaveCount(30)` do preparo falha; AC8 também falha). Com `removeItem` a semeadura não quebra, por isso o preparo sobrescreve depois do `toHaveCount(30)` |
| P1 | `key` no `<div>` filho | **morto** (AC6) | **morto** (AC10 excluir e limpar) |
| P3 | `disabled` no "Apagar tudo" | **morto** (AC4, atributos) | **morto** (AC8, AC10 limpar) |
| P4 | `onClick` que também fecha a confirmação | **morto** (AC4, `onClick` exato) | **morto** (AC8, AC10 limpar) |
| P5 | efeito zera o aviso com a confirmação de limpar aberta | vivo (de propósito: sem mais travas por AST, como decidido na validação) | **morto** (AC8, AC10 limpar) |
| P6 | `catch` grava `'[]'` | **morto** (AC1) | **morto** (AC8) |
| P7 | falha "grudenta" | **morto** (AC1, segunda chamada no mesmo teste; o AC2 cai junto pela ordem) | **morto** (AC8, tentar de novo) |
| P8 | `pointer-events-none` no grupo do "Apagar tudo" | vivo (de propósito) | **morto** (AC8, AC10 limpar) |
| E1 (R01) | bloco do aviso movido para o fim da página | vivo | **vivo**, como a story prevê (posição não é contrato; só o AC11, condicional, o mataria) |

**Resumo:** 52 mutantes; **51 mortos** por pelo menos um teste; **1 vivo** (E1/R01), declarado na story como não coberto pelos AC1 a AC10. Os vivos em uma das camadas são mortos na outra; os "vivo" de navegador em L2, L4a, L4b, L7, C1, C6 e C8 são equivalentes na tela (mesmo comportamento visível), e por isso a trava deles é a de unidade ou forma. Nenhum teste existente foi pulado, desabilitado ou afrouxado; a única edição de teste existente são as 4 linhas autorizadas pela D9.

### Decisões e desvios

- [AUTO-DECISION] Onde rodar os mutantes de unidade e forma → os 6 arquivos focados do controle de peso por mutante, não o `npm test` inteiro 52 vezes (razão: tempo; todo teste que mata está dentro do `npm test`, então o `npm test` cairia igual). Nenhum mutante dependeu de um teste fora desses arquivos.
- [AUTO-DECISION] Acréscimos de teste além do mínimo dos ACs, todos dentro deles: no AC2, um `localStorage` global sem `window` que conta chamadas (prova "sem tocar em nada"); no AC3, um teste de forma da função nova (exportada, sem `new`, sem `throw`, `catch` sem variável, reaproveita `limparHistorico`); no AC6, a verificação de que `key={falhasDoHistorico}` aparece uma só vez e que cada `setFalhasDoHistorico` fica dentro do `if (resultado.aviso)`; no AC7 e AC8, a contagem das 30 linhas (`div.divide-y > div`) além das lixeiras; no AC10, a espera de 1 inserção depois da primeira falha antes da segunda.
- [AUTO-DECISION] `import type { Page }` numa linha nova no topo do spec, em vez de mudar a linha de import existente (diff do arquivo só com `+`).
- Registros do spec: nomes `Paciente sintético N` (dados sintéticos, AC14). O `pageerror` guarda só o nome do erro.
- Desvio de ambiente: a base passou de `377fb51` para `54158ba` (rebase pedido no briefing); nada dos arquivos da story mudou.

### Não conferido pelo `@dev`

CI (job "E2E Public" com o Chromium da imagem e `retries: 2`), build de produção, o grupo `public` inteiro, `check:predeploy`, Firefox, WebKit, Safari, leitor de tela, AC11 (condicional à pergunta 1, fora do escopo até a resposta).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/peso-controller.ts` | acréscimo de `AVISO_FALHA_AO_APAGAR` e `limparHistoricoComAviso` ao fim (só linhas `+`) |
| `web/src/components/ferramentas/ControlePesoTool.tsx` | import `limparHistoricoComAviso` no lugar de `limparHistorico`; estado `falhasDoHistorico`; `setFalhasDoHistorico((n) => n + 1)` no ramo de falha do `handleDeletar`; `handleLimpar` no formato do `handleDeletar`; `key={falhasDoHistorico}` no bloco `role="alert"` |
| `web/tests/unit/peso-controller-limpar.test.ts` (novo) | AC1 e AC2 |
| `web/tests/unit/controle-peso-limpar-componente.test.ts` (novo) | AC4, AC6, reforço do AC3 e AC14 |
| `web/tests/unit/controle-peso-exclusao-componente.test.ts` | as 4 linhas do AC5 (D9), no primeiro teste |
| `web/tests/e2e/weight-history-safety.spec.ts` | `import type { Page }` e o bloco `REL-FIX-037` com AC7, AC8, AC9 e AC10 (excluir e limpar); os três testes existentes sem mudança |
| `docs/stories/REL-FIX-037.controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.md` | tarefas 1 a 9, Dev Agent Record, File List, Status, Change Log |


## Texto proposto para o plano

Quem altera o plano é o orquestrador. 6 colunas e 7 barras em cada linha.

**Linha B-85 corrigida** (D8: 0,25 d; critério de pronto: visível e legível com relógio falso, segunda falha reanunciada, tentar de novo, e a edição autorizada do teste da `REL-FIX-034`; o resto igual ao plano):

| B-85 | Controle de peso, seguimento do aviso de armazenamento (origem: levantamento, validação e gate da `REL-FIX-034`). (1) `web/src/components/ferramentas/ControlePesoTool.tsx:276-280`, `handleLimpar`: `limparHistorico` (`web/src/lib/peso-controller.ts:194-198`) chama `localStorage.removeItem` sem `try`; se o navegador recusar a remoção, lança `DOMException` crua e "Limpar tudo" falha sem aviso (executado só na parte pura; não visto em navegador nem confirmado que `removeItem` falhe com a lista visível); tratar com texto próprio para apagar (decisão do `@po` daquela story), numa forma que mantenha o AC13 do guardrail `erros-nos-componentes.test.ts` (que conta exatamente cinco `new RegistroPesoError` no módulo) ou que justifique ajustá-lo; o `handleLimpar` hoje não tem teste nenhum (TEST-RF34-02: tirar `setConfirmLimpar(false)` ou inverter a ordem passa na suíte). (2) O aviso (`role="alert"`, acima do gráfico e da tabela) pode ficar fora da vista de quem enxerga quando excluir ou limpar falham numa lista longa, e uma segunda falha com o mesmo texto não redesenha nem reanuncia o aviso (por leitura). (3) Pendências de teste do gate da `REL-FIX-034`: o que apaga o aviso depois que ele aparece não é preso (TEST-RF34-03, medium: por exemplo `erroStorage` nas dependências do `useEffect` que chama `carregarRegistros`, um só token) e burlas por indireção passam nas travas por AST (TEST-RF34-04, low: estado derivado, setter embrulhado, retorno antecipado aninhado, CSS, atributo em filho do aviso, Confirmar desabilitado pelo grupo); um spec de navegador em `web/tests/e2e/` com `Storage.prototype.setItem` lançando mata todos por comportamento. As travas da `REL-FIX-034` reprovam `type="button"` no Confirmar, `role` como expressão e a extração do botão ou do aviso para outro componente: quem mexer nesse JSX ajusta o teste junto, sem afrouxar. Sem mudar cálculo, validação nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-75 | 0,25 d | Teste que falha antes e passa depois: com `removeItem` que lança, "Limpar tudo" mostra o aviso com texto próprio para apagar, a confirmação continua aberta, o histórico gravado não muda e, com o navegador liberado, tentar de novo apaga; forma do `handleLimpar` presa por teste; spec de navegador com `setItem` que lança: depois de Confirmar, o aviso fica visível e legível, conferido com relógio falso e pela caixa do texto do motivo (e, se o dono escolher levar a pessoa até ele na pergunta deixada pela `REL-FIX-034`, à vista mesmo longe do topo), o registro continua, o Confirmar segue clicável e a segunda falha seguida, ao excluir ou ao limpar, insere o aviso de novo (mata os mutantes R03a, R03b, R05a, R05b e R06 a R11 do gate da `REL-FIX-034`); guardrail `erros-nos-componentes.test.ts` verde sem edição; no teste da forma do `handleDeletar` da `REL-FIX-034`, só o acréscimo do contador; `lint`, `typecheck` e `test` verdes |

**Linha nova B-91** (D5 do `@po`):

| B-91 | Controle de peso, salvar com falha repetida sem reanúncio (origem: `REL-FIX-037`, D5). `ControlePesoTool.tsx`, `handleSalvar` (`catch` de `salvarPeso`): se o navegador recusar gravar duas vezes seguidas com o mesmo texto, o estado não muda e o aviso `role="alert"` não é inserido de novo (mesmo defeito que a `REL-FIX-037` corrige para excluir e limpar; por leitura, não visto no salvar). Aplicar o contador `falhasDoHistorico` também no `catch` do salvar, sem mexer na chamada condicional de `setErroStorage` que o AC13 da `REL-FIX-027` conta, e acrescentar o teste de navegador ao spec do controle de peso. Sem mudar cálculo, validação nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-85 | 0,05 d | Teste que falha antes e passa depois: duas falhas seguidas do salvar dão 2 inserções do alerta; guardrail `erros-nos-componentes.test.ts` verde sem edição; `lint`, `typecheck` e `test` verdes |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Draft: levantamento do B-85 com reprodução por execução (parte pura, Chrome, mutantes R03a a R11 e Q07a a Q07c), desenho recomendado experimentado numa segunda cópia, 16 ACs, mutantes, tarefas em ordem TDD, 11 decisões para o `@po`, 3 perguntas ao dono. Base `main` em `377fb51`. | `@sm` |
| 2026-12-08 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Decisões D1 a D11 do `@po`; AC1, AC4, AC5, AC7, AC8, AC10 e AC15 ajustados; mutantes P1 a P8; tarefas 3 e 8; linha B-85 corrigida e B-91 nova. | `@po` |
| 2026-12-08 | 0.3 | Implementada (desenho A; D1 a D11): testes vermelhos, correção, 52 mutantes (51 mortos; E1/R01 vivo, como previsto), gate local verde, spec 6 vezes seguidas verde. Status: Ready → Ready for Review. | `@dev` |
| 2026-12-08 | 1.0 | PR #103 mesclado (`ea9bc4c`); CI do PR: run `47965496696` (`pull_request`, cabeça `ca68fa8`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1913 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47966657221` (`push`, `ea9bc4c`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1913 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (01:55 UTC), sem publicação; **produção segue em `3eb34fb`, sem a mudança do controle de peso**. Plano atualizado (B-85 Concluída; linhas novas B-91 e B-94); anotação de fechamento no gate da REL-FIX-034. Status: Done | orquestrador (@devops) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-08 · **Veredito: PASS** (não bloqueante: dois achados low de força de teste; uma condição de CI) · Gate: `docs/qa/gates/REL-FIX-037-controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.yml` · Base `89b6984`, cabeça `2c6460c`.

- **Escopo:** diff exatamente nos 7 arquivos previstos; `peso-controller.ts` só com linhas `+`; o teste da `REL-FIX-034` com 4 linhas `-` e 4 `+` no primeiro teste (D9). 18 mutantes do `handleDeletar` mortos pelo teste editado, os 11 da validação também pelo original na base: a edição não afrouxa. Sem diff em `.github/`, migrations, `docs/clinical/`, `e2e-groups.json`, `playwright.config.ts`, `erros-nos-componentes.test.ts`; zero caractere invisível.
- **Navegador:** na base, AC8 e os dois AC10 falham (AC7, AC9 e os 3 antigos passam); na cabeça, 8/8. Instabilidade: zero falha e zero repetição em 5 rodadas seguidas sob carga (load average 11 a 17 em 4 CPUs), 80 execuções com `--workers=2 --repeat-each=10` e 5 rodadas contra o build de produção.
- **Mutantes:** 69 refeitos em cópia (53 da lista do `@dev`, inclusive P1 a P8, N1 a N13 e os R da `REL-FIX-034`, e 16 próprios); 62 mortos. Vivos: E1/R01 (previsto) e 6 próprios que escondem o motivo no filho do aviso (opacidade, transparência, recorte, fora da tela, `aria-hidden`): TEST-RF37-01 e TEST-RF37-02 (low), propostos para a B-94.
- **Acessibilidade (DOM):** a segunda falha desconecta o nó antigo e insere um novo `role="alert"`; leitor de tela não executado.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1884/1884, "Piso de cobertura: OK.", `limparHistoricoComAviso` 100%, `check:migrations` PASS.
- **Condições:** COND-RF37-01 (CI do PR verde, sem repetição nos testes novos); COND-RF37-02 (perguntas ao dono, não bloqueante). A B-91 foi confirmada por execução (duas falhas do salvar, uma inserção).
