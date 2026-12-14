# REL-FIX-090 — Autoteste do React simulado: cinco casos que faltam (o render do `setState` numa microtarefa, a limpeza de efeito sem lista no desmonte, a lista de dois itens, o desmonte antes do primeiro hook e o `renderizarDeNovo()` depois do desmonte), só teste

**Status:** Done (2026-12-14; implementada pelo `@dev`; antes: Ready, GO 8/10 do `@po`; "Decisões do `@po`" e "Textos exatos e regra de parada do gate" prevalecem sobre o Desenho)
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-124** de `docs/plano-conclusao-2026-12.md:174` (o que sobra do gate da `REL-FIX-080`, B-117). Achados **TEST-RF80-01 a TEST-RF80-04** (todos `low`) do gate `docs/qa/gates/REL-FIX-080-autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.yml` (mutantes `QA01`, `QA02`, `QA06`, `QA10`, `QA15`, `QA17`; sondas `s3` a `s7`). Story de origem: `docs/stories/REL-FIX-080.autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.md` (Done, mesclada pelo PR #148, `8edb32e`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,05 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-080` (B-117, concluída, no `main`). Árvore do levantamento: `origin/main` em `e3b035d`, worktree `wt-b124`, branch `local/b124`. Nenhuma outra linha aberta do plano cita `web/tests/unit/support-componente-react-simulado.test.ts` nem `stubs/react.mjs` (`grep` em `docs/plano-conclusao-2026-12.md`: só as linhas B-90, B-93, B-117 e B-124; as três primeiras estão concluídas).
**Numeração:** `REL-FIX-090` indicada pelo orquestrador; `REL-FIX-089` não existe nesta árvore (`docs/stories/` tem `REL-FIX-085` e `REL-FIX-088` como as últimas).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`, sem `.aiox-core/`.** Muda **um único arquivo de teste**: `web/tests/unit/support-componente-react-simulado.test.ts` (cinco casos acrescentados no fim). **O `web/tests/unit/support/componente/stubs/react.mjs` não muda**: está correto; falta prova que pegue seis defeitos plausíveis nele.
**Como foi conferido:** leitura mais **execução**, tudo em cópia fora da árvore (`git archive HEAD` do repositório inteiro, `web/node_modules` por link só na cópia, Node v22.23.5). Nela: (a) a base (`npm test`, `lint`, `typecheck`, o autoteste isolado e os quatro arquivos do gate); (b) cada mutante do gate aplicado **sozinho** ao stub, na base e com os cinco casos; (c) 21 mutantes vizinhos que eu inventei (`V1` a `V22`; o `V14` repete o `V15`); (d) duas sondas negativas (o caso escrito do jeito errado deixa o mutante vivo). Evidências em `/tmp/claude-0/s/033409223554/scratchpad/sm-b124/` (arquivos `evid-*.txt`, scripts em `tools/`). A árvore do worktree não recebeu mutante nem protótipo; só esta story entra no commit.

## Problema

### Em linguagem simples (para o dono)

Os testes das telas do site (por exemplo, o botão de baixar o relatório do laboratório) não rodam num navegador de verdade: rodam contra um **"React de mentira"**, um imitador pequeno que faz de conta que é o React (guarda o estado, dispara os efeitos, desmonta a tela). Se esse imitador errar, os testes das telas passam sem que a tela esteja certa, e ninguém vê. Por isso existe um **teste do próprio imitador** (o "autoteste"), que confere se ele se comporta como prometido.

O furo é este: o autoteste **deixa passar seis defeitos** que dá para colocar no imitador. É como conferir uma balança só com um peso: se a balança passa a errar para pesos grandes, a conferência com o peso único não acusa. Seis exemplos, em português:

1. **A hora do aviso.** O imitador promete atualizar a tela "logo em seguida" a uma mudança de estado (numa fila rápida, a microtarefa). Se ele passar a atualizar só "na próxima volta" (uma fila mais lenta), nenhum teste acusa, porque **todos os testes esperam a volta mais lenta** antes de olhar. (achado TEST-RF80-01; defeitos `QA01` e `QA02`)
2. **Fechar a tela e arrumar a casa.** Ao fechar a tela, o imitador deve rodar a "faxina" de todo efeito. Se ele passar a rodar a faxina só dos efeitos que têm uma lista de dependências (e esquecer os que não têm), nenhum teste acusa: nenhum fecha uma tela com esse tipo de efeito. (TEST-RF80-02; `QA06`)
3. **Mudou só o segundo item.** O imitador deve rodar o efeito de novo quando **qualquer** item da lista de dependências muda. Se ele passar a olhar só o primeiro item, nenhum teste acusa: o autoteste só usa listas de um item, e o hook real do site `web/src/hooks/useAccessibleDialog.ts` usa lista de dois (`:37`). (TEST-RF80-03; `QA15`)
4. **Fechar a tela e depois mandar redesenhar.** Mandar redesenhar uma tela já fechada deve dar erro alto (para o teste não mexer em tela morta sem perceber). Se o imitador deixar de reclamar, nenhum teste acusa. E o aviso "esta tela já foi fechada" tem de valer **antes** da primeira faxina, qualquer que seja a ordem dos itens da tela; se ele passar a marcar "fechada" só depois do primeiro item, nenhum teste acusa, porque o caso existente tem os itens numa ordem que esconde isso. (TEST-RF80-04; `QA17` e `QA10`)

**Hoje isso não machuca ninguém:** o imitador está certo e os testes das telas passam. O risco é **futuro**: alguém mexe no imitador (ou escreve um teste de tela que espera só a fila rápida) e o autoteste, que existe para pegar isso, fica calado. A story **só acrescenta testes** ao autoteste; não toca no imitador, no site nem em dado de paciente. Prioridade baixa, como a linha do plano.

### No código (conferido em `e3b035d`)

Stub `web/tests/unit/support/componente/stubs/react.mjs` (124 linhas; **não muda**) e autoteste `web/tests/unit/support-componente-react-simulado.test.ts` (**247 linhas, 9 testes**, `grep -c '^test('`):

| Peça | Linhas | O furo (medido: o mutante passa nos 39 testes dos quatro arquivos do gate) |
|---|---|---|
| `agendarRender`: `queueMicrotask(() => { … instancia.renderizar() })` | `react.mjs:46-53` (o `queueMicrotask` em `:49`); promessa escrita em `:4-9` ("o render do `setState` só acontece depois de uma microtarefa") e em `componente.ts:5-7` | `QA01` (`setImmediate`) e `QA02` (microtarefa dentro de microtarefa) passam: o autoteste espera sempre com `await proximaVolta()` (9 vezes; `proximaVolta` é o `setImmediate` de `node:timers/promises`, `:6`), os dois consumidores esperam com `esvaziarFila()` (24 chamadas; `componente.ts:86-88`, laço de `setImmediate`), e nenhum dos três arquivos tem `Promise.resolve`, `queueMicrotask` nem `process.nextTick` |
| `desmontar`: o laço `for (const hook of instancia.hooks) { if (hook.tipo === 'useEffect' && typeof hook.limpeza === 'function') hook.limpeza() }` | `react.mjs:113-118` (`montado = false` em `:114`, a condição em `:116`) | `QA06` (`Array.isArray(hook.deps)` na condição) passa: os testes que desmontam efeito com limpeza usam lista (`(1)` `[valor]`, `(7)` e `(8)` `[]`); o `(2)` tem efeito sem lista com limpeza, mas **não desmonta** |
| `depsMudaram`: `atuais.some((dep, i) => !Object.is(dep, anteriores[i]))` | `react.mjs:60-64` (`:63`) | `QA15` (só o primeiro item) passa: as listas do autoteste têm 0 ou 1 item (`[valor]` em `(1)`, `[]` em `(2)`, `(7)`, `(8)`); o hook real `useAccessibleDialog.ts:37` tem 2 (`[closeDisabled, onClose]`) |
| `renderizarDeNovo`: `if (!instancia.montado) throw new Error('renderizarDeNovo depois do desmonte')` | `react.mjs:109-112` (`:110`) | `QA17` (sem a conferência) passa: nenhum teste chama `renderizarDeNovo()` depois de `desmontar()` |
| `desmontar`: `instancia.montado = false` **antes** do laço | `react.mjs:113-118` (`:114`) | `QA10` (`montado = false` só depois do primeiro hook do laço) passa: o único caso que faz `setState` na limpeza (`(8)`, `:199-224`) declara o `useState` (`:201`) **antes** do efeito (`:202`); o primeiro hook do laço é o `useState`, que não tem limpeza |

Os `import`s do autoteste: `node:assert/strict`, `node:timers/promises` e `node:test` (`:5-7`); o tipo `Setter` está em `:17` e o `stub` em `:20-25`. Os cinco casos novos só usam esses nomes.

## Estado de hoje, medido (base `e3b035d`)

Cópia `git archive HEAD` do repositório inteiro em `/tmp/claude-0/s/033409223554/scratchpad/sm-b124/base` (Node v22.23.5):

- **Autoteste isolado** (`node --test tests/unit/support-componente-react-simulado.test.ts`): **9/9**.
- **Quatro arquivos do gate** da `REL-FIX-080` (autoteste 9, `lab-export-download-links-comportamento.test.ts` 15, `use-accessible-dialog-foco-inicial.test.ts` 9, `lab-export-download-links.test.ts` 6): **39/39**. Só os **três primeiros** usam o stub; o quarto usa o React real (`react-dom/server`, conforme a story `REL-FIX-080`, não reconferido).
- **`npm test` da raiz: 2459/2459** (`ℹ tests 2459`, `ℹ pass 2459`, `ℹ fail 0`, `ℹ skipped 0`), com **"Piso de cobertura: OK."** (`evid`: `base-npm-test.txt`).
- **`npm run lint`: exit 0. `npm run typecheck`: exit 0.**
- Último commit que tocou o stub: `75e2a54` (B-90); o autoteste: `7215c62` (`test(support): reforço (9) no autoteste do React simulado: setState depois do desmonte [B-117]`).

### Reprodução: cada mutante do gate, aplicado sozinho ao stub **só na cópia**

Cada linha: um mutante (a mutação, de `react.mjs`, por substituição de trecho com **ocorrência única conferida** por script, `tools/mut.py`), aplicado **sozinho**, stub restaurado e conferido depois (`assert` do script). "Falhou 0/N" = nenhum teste vermelho. As mutações foram **refeitas a partir do texto do gate** (o `mut.mjs` do `@qa` não existe mais nesta máquina; ver "Não conferido").

| # | Achado | Mutação | Autoteste (9) | Quatro arquivos (39) | `npm test` (2459) | `lint` | `typecheck` |
|---|---|---|---|---|---|---|---|
| `QA01` | TEST-RF80-01 | `queueMicrotask(…)` trocado por `setImmediate(…)` (`react.mjs:49`) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |
| `QA02` | TEST-RF80-01 | microtarefa dentro de microtarefa (o `renderizar()` só na segunda) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |
| `QA06` | TEST-RF80-02 | o desmonte só roda a limpeza de efeito com lista (`Array.isArray(hook.deps)` na condição de `:116`) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |
| `QA10` | TEST-RF80-04 | `montado = false` só depois do primeiro hook do laço do desmonte (`:114` movido para dentro do laço) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |
| `QA15` | TEST-RF80-03 | compara só o primeiro item da lista (`!Object.is(atuais[0], anteriores[0])` no lugar do `some` de `:63`) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |
| `QA17` | TEST-RF80-04 | `renderizarDeNovo()` sem a conferência de `montado` (a linha `:110` apagada) | vivo, falhou 0/9 | vivo, falhou 0/39 | vivo, falhou 0/2459, piso OK | exit 0 | exit 0 |

**Os seis passam hoje**: 0 de 6 acusados em cada nível (autoteste 0/9, quatro arquivos 0/39, `npm test` 0/2459, `lint` e `typecheck` exit 0). Confirma a linha B-124 e os quatro achados.

Os outros três mutantes de `QA01` a `QA06` (o pedido cita "QA01 a QA06"; a linha cita seis, de `QA01` a `QA17`):

| # | Mutação | Hoje | Por que fica vivo (e fica) |
|---|---|---|---|
| `QA03` | a microtarefa chama `renderizarDeNovo()` no lugar de `renderizar()` | vivo, 0/39 | **equivalente** (gate): a microtarefa já sai se `!montado` (`:50`) e `renderizarDeNovo()` só repete a mesma conferência (`:110`) antes de `renderizar()` |
| `QA04` | a flag `renderAgendado` é limpa depois de chamar o componente, antes dos efeitos | vivo, 0/39 (`evid-info-vivos-base.txt`; com os casos 0/44) | **info** (gate, `INFO-RF80-01`): só muda `setState` feito no corpo do render, que o cabeçalho do stub não promete |
| `QA05` | `agendarRender` sai também se `!montado` | vivo, 0/39 | **equivalente** (gate): `agendarRender` só é chamado pelo setter (`:40`), depois de sair se `!montado` (`:33-36`) |

### Reprodução: as sondas do `@qa` (s3 a s7), como casos

O gate dá as sondas por texto (`s3` a `s7`, "verdes no stub de hoje", 44/44). Escrevi os cinco casos da seção "Desenho" a partir delas e medi (cópia `final`): **os cinco passam no stub de hoje** (autoteste 14/14; quatro arquivos 44/44; `npm test` 2464/2464) e **cada mutante cai pelo caso certo** (tabela abaixo).

## Valor

Fecha o que o `@qa` deixou aberto na `REL-FIX-080`: o autoteste do React simulado passa a **pegar** os seis defeitos que hoje passam, sem custo para o site (nada em `web/src`) e sem mexer no imitador. Custo: cinco testes curtos (`+101 -0` no protótipo do `@po`, nenhuma linha existente alterada) e **+5** no total do `npm test` (2459 para 2464). Os cinco casos passam no stub de hoje (medido: 14/14, 25 rodadas seguidas pelo `@po`). Um deles, o `(10)`, fixa um contrato **do stub** que o React real não tem (ver "Decisões do `@po`", D2).

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

### D1: cinco casos, no fim do autoteste, numerados (10) a (14)

Os cinco casos vêm na ordem dos achados e seguem a numeração do arquivo `(1)` a `(9)`. Cada um é **verde no stub de hoje** e **vermelho com o seu mutante** (e só com ele, entre os seis). O texto exato está em "Textos exatos e regra de parada do gate" (T1). Resumo:

| Caso | Achado | O que confere | Mata |
|---|---|---|---|
| `(10)` `REL-FIX-090 AC1` | TEST-RF80-01 | `setState`, depois **uma só** `await Promise.resolve()`: `renders` já é 2 e a árvore já é a nova | `QA01`, `QA02` |
| `(11)` `REL-FIX-090 AC2` | TEST-RF80-02 | efeito **sem lista** com limpeza; `desmontar()`; a limpeza entra no registro | `QA06` |
| `(12)` `REL-FIX-090 AC3` | TEST-RF80-03 | lista de **dois** itens; muda só o 2º (efeito roda de novo); muda só o 1º (roda de novo) | `QA15` |
| `(13)` `REL-FIX-090 AC4` | TEST-RF80-04 | efeito **antes** do `useState`; a limpeza do desmonte faz `setState`; `setStateDepoisDoDesmonte` é 1 e não renderiza | `QA10` |
| `(14)` `REL-FIX-090 AC5` | TEST-RF80-04 | `desmontar()` e depois `renderizarDeNovo()` lança `renderizarDeNovo depois do desmonte`; `renders` segue 1 | `QA17` |

Por que **uma** espera de `Promise.resolve()` no `(10)`: a microtarefa do stub é a primeira da fila (foi agendada antes do `await`), então roda **antes** da continuação do `await`; `setImmediate` (`QA01`) e microtarefa dentro de microtarefa (`QA02`, que entra na fila **depois** da continuação) ainda não renderizaram. Medido: com `await proximaVolta()` no lugar, `QA01` e `QA02` ficam **vivos** (0/14, `evid-negativa-10-proximaVolta.txt`); por isso o comentário do caso.

Por que o efeito vem **antes** do `useState` no `(13)`: com o `useState` antes (a ordem do `(8)`), `QA10` fica **vivo** (0/14, `evid-negativa-13-useState-antes.txt`).

O `(12)` tem uma asserção de controle (depois de `renderizarDeNovo()` com o mesmo estado, o registro segue com um só efeito); ela **não** mata mutante próprio (o mutante "a lista sempre mudou" já cai nos testes existentes), por isso não entra no nome do teste.

### D2: totais esperados (protótipo `final`, medido)

| Medida | Hoje (`e3b035d`) | Com os cinco casos |
|---|---|---|
| `grep -c '^test('` do autoteste | 9 | **14** |
| Autoteste isolado | 9/9 | **14/14** (20 rodadas seguidas: 20 de 20 com 14 verdes, `evid-final-20-rodadas.txt`) |
| Quatro arquivos do gate | 39/39 | **44/44** |
| `npm test` da raiz | 2459/2459 | **2464/2464**, "Piso de cobertura: OK." |
| `lint`, `typecheck` | 0, 0 | **0, 0** |
| Linhas do arquivo | 247 | **345** (protótipo do `@sm`); **348** (protótipo do `@po`, com o comentário do `(10)` de cinco linhas) |
| `git diff --numstat` | | **`98 0`** (`@sm`); **`101 0`** (`@po`); **0 linhas `-`**: nenhuma linha existente muda |
| `stubs/react.mjs` | | **`cmp` igual** (sem diff) |

Se o `main` andar antes, medir de novo a base: "base mais 5" (e o arquivo de 247 linhas pode mudar de número).

### D3: tabela de mutantes (cada um morto por qual caso)

Cada mutante sozinho no stub da cópia `final`, com os cinco casos; "4 arq." = os quatro arquivos do gate (44 testes); "`npm test`" = suíte inteira (2464); `lint` e `typecheck` seguem em exit 0 nos seis (medido).

| # | Mutação | Autoteste (14) | Quatro arquivos (44) | `npm test` (2464) | Morto por |
|---|---|---|---|---|---|
| `QA01` | `queueMicrotask(…)` trocado por `setImmediate(…)` (`react.mjs:49`) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(10)` AC1 |
| `QA02` | microtarefa dentro de microtarefa (o `renderizar()` só na segunda) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(10)` AC1 |
| `QA06` | o desmonte só roda a limpeza de efeito com lista (`Array.isArray(hook.deps)` na condição de `:116`) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(11)` AC2 |
| `QA10` | `montado = false` só depois do primeiro hook do laço do desmonte (`:114` movido para dentro do laço) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(13)` AC4 |
| `QA15` | compara só o primeiro item da lista (`!Object.is(atuais[0], anteriores[0])` no lugar do `some` de `:63`) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(12)` AC3 |
| `QA17` | `renderizarDeNovo()` sem a conferência de `montado` (a linha `:110` apagada) | **morto**, falhou 1/14 | **morto**, falhou 1/44 | **morto**, falhou 1/2464 (piso OK; `lint` 0, `typecheck` 0) | `(14)` AC5 |

Cada um dos seis cai **só** pelo caso previsto (1 de 14 no autoteste, 1 de 44 nos quatro arquivos); nenhum teste existente cai.

### D4: mutantes vizinhos (inventados por mim, medidos nos quatro arquivos, hoje e com os casos)

"Hoje" = os 39 testes da base; "com os casos" = os 44 da cópia `final` (`evid-vizinhos-*`, `evid-final-vizinhos-4arquivos.txt`).

| # | Mutação | Hoje | Com os casos | Leitura |
|---|---|---|---|---|
| V2 | compara só o **último** item da lista | vivo | **morto**, pelo `(12)` | o `(12)` muda o 1º e o 2º item |
| V3 | `process.nextTick` no lugar de `queueMicrotask` | vivo | **morto**, pelo `(10)` | `nextTick` roda depois das promessas |
| V6 | `renderizarDeNovo()` depois do desmonte sai calado (sem lançar, sem renderizar) | vivo | **morto**, pelo `(14)` | |
| V7 | a mensagem do erro de `renderizarDeNovo()` muda | vivo | **morto**, pelo `(14)` | o `(14)` confere a mensagem inteira |
| V22 | `renderizarDeNovo()` depois do desmonte **renderiza e depois lança** | vivo | **morto**, pelo `(14)` | por causa do `renders === 1` |
| V8 | `montado = false` depois do laço (todo o laço roda com `montado` verdadeiro) | morto só pelo `(8)` (1/39) | morto pelo `(8)` e pelo `(13)` (2/44) | o `(13)` é um segundo olho |
| V5 | `setTimeout(…, 0)` no lugar de `queueMicrotask` | **morto já hoje** (9/39, pelos consumidores) | morto (11/44) | `setTimeout(0)` roda **depois** do `setImmediate`; só o `setImmediate` escapava. A contagem varia entre rodadas (ordem de `setTimeout` e `setImmediate`); só o "morto" vale |
| V9, V10, V11, V19, V21, V1 | desmonte só com lista vazia; só sem lista ou vazia; limpeza dupla; sem limpar antes do efeito seguinte; a lista sempre mudou; `every` no lugar de `some` | mortos já hoje | mortos | já cobertos pelos testes existentes; não são vizinhos vivos |
| V17, V18 | a microtarefa não confere `montado`; a flag não é limpa em `renderizar()` | mortos já hoje | mortos | idem |

**Vizinhos que seguem VIVOS com os casos (declarados; nenhum é achado da B-124):**

| # | Mutação | Com os casos | Por que fica de fora |
|---|---|---|---|
| V4 | `Promise.resolve().then(…)` no lugar de `queueMicrotask(…)` | vivo (0/44) | **equivalente**: os dois entram na mesma fila de microtarefas, na mesma ordem |
| V20 | `montado = false` logo antes da **primeira limpeza** em vez de antes do laço | vivo (0/44) | **equivalente**: nada observável acontece entre o início do laço e a primeira limpeza |
| V15 | a lista é comparada só até o 2º item (3º item em diante ignorado) | vivo (0/44) | lista de **três** itens: o `(12)` tem dois (o hook real tem dois); a linha B-124 não pede |
| V16 | `!=` no lugar de `Object.is` na comparação da lista (`0` e `''` ficam "iguais") | vivo (0/44) | a promessa do stub diz "quando `deps` muda", não cita `Object.is` para a lista; a linha B-124 não pede |
| V12 | só `anteriores === undefined` conta como "mudou" (lista que **vira** "sem lista" entre dois renders) | vivo (0/44) | comportamento não prometido; o React real avisa |
| V13 | lista de **tamanho diferente** conta como igual | vivo (0/44) | = `QA13` do gate, `INFO-RF80-01`, "não prometido" |
| `QA04`, `QA09`, `QA19`, `QA21` | flag limpa depois do componente; o desmonte apaga `hook.limpeza`; todas as limpezas antes de todos os efeitos; o 2º `desmontar()` não roda nada | vivos (0/44) | os quatro são `info` do gate (`INFO-RF80-01` e `-02`); fora da B-124 |
| `QA03`, `QA05` | ver acima | vivos (0/44) | equivalentes do gate |

Se o `@po` quiser fechar o V15 e o V16, são **mais um caso cada** (fora da B-124); decisão aberta 5.

### D5: o cabeçalho do autoteste **não muda**

A linha B-124 diz "o cabeçalho promete o render do `setState` numa microtarefa". Esse cabeçalho é o **do stub** (`react.mjs:4-9`; o de `componente.ts:5-7` diz o mesmo), que **não pode mudar**. O cabeçalho do autoteste (`:1-4`) não fala de microtarefa, de desmonte nem de lista de dependências: diz só que o stub é "exercitado sozinho, com componentes de função mínimos escritos neste arquivo". Nenhuma frase dele fica falsa nem curta com os cinco casos, e a `REL-FIX-080` (que acrescentou três casos e depois um quarto) também não o editou (diff `+91 -0`, segundo o gate). Proposta: **não editar o cabeçalho**; o motivo de cada escolha não óbvia vai em **dois comentários de caso** (T2). Decisão aberta 3.

### D6: alternativas descartadas

- **`(10)` com sonda por `queueMicrotask`** no lugar de `await Promise.resolve()` (`queueMicrotask(() => { visto = m.renders })` e olhar `visto` depois de `await proximaVolta()`): mesma matriz (mata `QA01`, `QA02`, `V3`; `V4` vivo). Descartada por **ser mais longa** e por o gate já nomear a forma `await Promise.resolve()` (sonda `s3`). Não depende de quantos ticks o `await` leva; `await Promise.resolve()` depende da regra do `await` (a continuação entra na fila depois da microtarefa já agendada; medido no Node v22.23.5, não conferi outro motor). Medi as duas na cópia (`evid-alternativa-sonda-microtarefa.txt`).
- **Um caso por mutante (seis casos).** `QA01` e `QA02` caem pelo mesmo caso; seis seria duplicar.
- **Mexer no stub** (por exemplo, expor a fila): fora da linha ("sem mudar o `stubs/react.mjs`").
- **Pôr as asserções novas dentro dos casos existentes** (por exemplo, `Promise.resolve()` no `(3)`): altera linha existente e muda a leitura de teste já validado; a linha pede "nenhum teste existente afrouxado". Descartada.

## Critérios de Aceitação

Todos em `web/tests/unit/support-componente-react-simulado.test.ts` (e na story). Nenhuma amostra tem PII (componentes sintéticos de função com `number` e `string`).

1. **AC1 (microtarefa).** O teste `REL-FIX-090 AC1 (10)` (nome exato em "Textos exatos e regra de parada do gate", T1 do `@po`) passa no stub de hoje e **fica vermelho** com `QA01` e com `QA02`. (Decisão do `@po` D10: "e só ele" sai dos AC1 a AC5; vale "o caso da tabela está entre os vermelhos e nenhum dos 9 testes de hoje cai".)
2. **AC2 (limpeza sem lista).** O teste `REL-FIX-090 AC2 (11)` passa hoje e fica vermelho com `QA06`.
3. **AC3 (lista de dois itens).** O teste `REL-FIX-090 AC3 (12)` passa hoje e fica vermelho com `QA15` e com `V2` (último item).
4. **AC4 (desmonte antes do primeiro hook).** O teste `REL-FIX-090 AC4 (13)` passa hoje e fica vermelho com `QA10` nas três leituras medidas pelo `@po` (`QA10`, `QA10b`, `QA10c` em "Validação do `@po`"; na `QA10c` o `(14)` também cai). O efeito vem **antes** do `useState` na ordem dos hooks.
5. **AC5 (`renderizarDeNovo()` depois do desmonte).** O teste `REL-FIX-090 AC5 (14)` passa hoje e fica vermelho com `QA17`; confere a mensagem exata `renderizarDeNovo depois do desmonte` e `renders === 1`.
6. **AC6 (totais só crescendo).** `grep -c '^test('` do autoteste de **9** para **14**; quatro arquivos do gate de **39** para **44**; `npm test` da raiz de **2459** para **2464** ("base mais 5"); "Piso de cobertura: OK." na saída. Se o `main` andar antes, medir de novo a base.
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main -- web/tests/unit/support-componente-react-simulado.test.ts` mostra **só linhas `+`** (protótipo do `@po`: `101 0` no `--numstat`, 247 para 348 linhas; **0 linhas `-`**); nenhum `skip`, `todo` ou `only`; os 9 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; os cinco novos vêm **depois** do `(9)`, no fim do arquivo.
8. **AC8 (stub intocado).** `git diff origin/main -- web/tests/unit/support/componente/stubs/react.mjs` vazio (e `cmp` igual).
9. **AC9 (cada mutante cai pelo caso certo, medido).** Cada um dos seis mutantes (tabela D3), aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho o caso da tabela no autoteste, nos quatro arquivos (44) e no `npm test` (2464), e **nenhum** dos 9 testes de hoje; o `@dev` registra `falhou/total` e o nome de cada teste vermelho por mutante (nas formas do `@sm` e do `@po`, hoje: 1/14, 1/44 e 1/2464 cada). Os seis passam na base (0/39), o que o `@dev` reconfirma antes do código (vermelho antes do verde).
10. **AC10 (os comentários e nomes são os da story).** Os cinco nomes (T1 do `@po`) e os dois comentários (T2 do `@po`; o do `(10)` tem cinco linhas) letra a letra; nenhuma frase que uma execução desminta (a sustentação de cada frase está nas tabelas de T1 e T2).
11. **AC11 (estável).** O autoteste passa **20 de 20** rodadas seguidas (`node --test`, isolado) com 14 testes verdes em cada. **Uma** rodada vermelha (de qualquer caso, a qualquer tempo, no `@dev`, no `@qa` ou no CI) reprova: não se repete teste para ficar verde.
12. **AC12 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:timers/promises` e `node:test` (e o stub por `import()`); o cabeçalho (`:1-4`) intacto; a lista dos vizinhos vivos (D4) fica na story, **não** em comentário do arquivo.
13. **AC13 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e a story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/`, outro teste nem no stub.
14. **AC14 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere Unicode de categoria `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura por script Python).
15. **AC15 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Textos exatos e regra de parada (proposta do `@sm`, substituída)

Proposta do `@sm`; **substituída** pela seção "Textos exatos e regra de parada do gate" do `@po`, mais abaixo (o comentário do `(10)` e a regra de parada mudam; o resto fica igual). Todo trecho abaixo foi medido na cópia `final` (14/14, `evid-diff-final.patch`). O `@dev` escreve **letra a letra**; se a estrutura mudar, a frase muda junto e o `@po` é consultado antes do gate.

**T1. Os cinco casos** (acrescentados no fim do arquivo, depois do `(9)`, uma linha em branco entre eles; Setter, `stub` e `proximaVolta` já existem no arquivo):

```ts
test('REL-FIX-090 AC1 (10): o render do setState vem numa microtarefa: uma espera de Promise.resolve() já o vê, sem esperar a volta seguinte', async () => {
  let mudar: Setter<number> = () => {}
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  mudar(1)
  assert.equal(m.renders, 1)

  // Promise.resolve() e não proximaVolta(): esperar a volta seguinte (setImmediate) esconderia
  // um render que viesse numa tarefa ou numa microtarefa de dentro de outra microtarefa.
  await Promise.resolve()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)
})

test('REL-FIX-090 AC2 (11): o desmonte roda a limpeza de um efeito sem lista de dependências', () => {
  const registro: string[] = []
  function Componente() {
    stub.useEffect(() => {
      registro.push('efeito')
      return () => {
        registro.push('limpeza')
      }
    })
    return null
  }

  const m = stub.montar(Componente)
  assert.deepEqual(registro, ['efeito'])

  m.desmontar()
  assert.deepEqual(registro, ['efeito', 'limpeza'])
})

test('REL-FIX-090 AC3 (12): efeito com lista de dois itens roda de novo quando muda só o primeiro ou só o segundo item', async () => {
  const registro: string[] = []
  let mudarA: Setter<string> = () => {}
  let mudarB: Setter<string> = () => {}
  function Componente() {
    const [a, setA] = stub.useState('a0')
    const [b, setB] = stub.useState('b0')
    mudarA = setA
    mudarB = setB
    stub.useEffect(() => {
      registro.push(`efeito:${a}|${b}`)
    }, [a, b])
    return null
  }

  const m = stub.montar(Componente)
  m.renderizarDeNovo()
  assert.deepEqual(registro, ['efeito:a0|b0'])

  mudarB('b1')
  await proximaVolta()
  assert.deepEqual(registro, ['efeito:a0|b0', 'efeito:a0|b1'])

  mudarA('a1')
  await proximaVolta()
  assert.deepEqual(registro, ['efeito:a0|b0', 'efeito:a0|b1', 'efeito:a1|b1'])
})

test('REL-FIX-090 AC4 (13): o setState na limpeza do desmonte é contado mesmo quando o efeito vem antes do useState na ordem dos hooks', async () => {
  let mudar: Setter<number> = () => {}
  function Componente() {
    // O efeito vem antes do useState de propósito: com o useState antes, marcar o desmonte só depois
    // do primeiro hook do laço também passaria.
    stub.useEffect(() => () => {
      mudar(1)
    }, [])
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  m.desmontar()
  await proximaVolta()
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)
  assert.equal(m.setStateDepoisDoDesmonte, 1)
})

test('REL-FIX-090 AC5 (14): renderizarDeNovo() depois do desmonte falha alto e não renderiza', () => {
  function Componente() {
    return null
  }

  const m = stub.montar(Componente)
  m.desmontar()
  assert.throws(() => m.renderizarDeNovo(), { message: 'renderizarDeNovo depois do desmonte' })
  assert.equal(m.renders, 1)
})
```

Nomes e a sustentação de cada frase (medida):

| Nome (entre aspas simples, depois de `test(`) | Cada trecho conferido por |
|---|---|
| `REL-FIX-090 AC1 (10): o render do setState vem numa microtarefa: uma espera de Promise.resolve() já o vê, sem esperar a volta seguinte` | "vem numa microtarefa": `QA01`, `QA02`, `V3` caem (1/44 cada); "uma espera de Promise.resolve() já o vê": o caso passa com **uma** espera; "sem esperar a volta seguinte": com `await proximaVolta()` os dois ficam vivos (0/14, sonda negativa) |
| `REL-FIX-090 AC2 (11): o desmonte roda a limpeza de um efeito sem lista de dependências` | `QA06` cai (1/44); `V9` também cai no caso (3/44, junto com `(1)` e o existente `(e)` do `lab-export`) |
| `REL-FIX-090 AC3 (12): efeito com lista de dois itens roda de novo quando muda só o primeiro ou só o segundo item` | "só o segundo": `QA15` cai (compara só o primeiro); "só o primeiro": `V2` cai (compara só o último); as duas no mesmo caso, 1/44 cada |
| `REL-FIX-090 AC4 (13): o setState na limpeza do desmonte é contado mesmo quando o efeito vem antes do useState na ordem dos hooks` | `QA10` cai (1/44); com o `useState` antes do efeito `QA10` fica vivo (0/14); `V8` cai no `(13)` e no `(8)` (2/44) |
| `REL-FIX-090 AC5 (14): renderizarDeNovo() depois do desmonte falha alto e não renderiza` | "falha alto": `QA17` e `V6` caem; mensagem: `V7` cai; "não renderiza": `V22` cai só por `renders === 1` (1/44) |

**T2. Os dois comentários novos** (dentro dos casos; o resto dos casos não tem comentário):

No `(10)`, logo antes de `await Promise.resolve()`:

```text
  // Promise.resolve() e não proximaVolta(): esperar a volta seguinte (setImmediate) esconderia
  // um render que viesse numa tarefa ou numa microtarefa de dentro de outra microtarefa.
```

No `(13)`, dentro de `Componente`, logo antes de `stub.useEffect(`:

```text
    // O efeito vem antes do useState de propósito: com o useState antes, marcar o desmonte só depois
    // do primeiro hook do laço também passaria.
```

| Trecho | Sustentado por |
|---|---|
| "esperar a volta seguinte (setImmediate) esconderia um render que viesse numa tarefa" | com `await proximaVolta()` no `(10)`, `QA01` (`setImmediate`) fica vivo, 0/14 |
| "ou numa microtarefa de dentro de outra microtarefa" | idem, `QA02` vivo, 0/14; com `await Promise.resolve()`, `QA02` cai |
| "com o useState antes, marcar o desmonte só depois do primeiro hook do laço também passaria" | `(13)` com `useState` antes do efeito: `QA10` vivo, 0/14 (`evid-negativa-13-useState-antes.txt`) |

**T3. O cabeçalho do autoteste (`:1-4`) não muda** (D5; AC12). Frase de apoio, **só na story**: o "cabeçalho que promete" da linha B-124 é o do stub, fora do alcance.

**T4. Frases a não escrever.** Os cinco casos descrevem o stub, não o React real: nenhum nome nem comentário deve dizer que o stub "é igual ao React" nem "fecha todo defeito do stub" (D4 lista o que fica vivo).

### Regra de parada do gate (proposta do `@sm`, substituída)

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase falsa no arquivo:** nome de teste ou comentário (T1, T2) que uma execução desminta (por exemplo, `QA01` vivo com o `(10)` aplicado).
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; qualquer `-` no diff do arquivo de teste; `skip`/`todo`/`only`; diff no stub ou em `web/src`; diff fora do arquivo de teste e da story.
3. **Mutante da tabela D3 vivo** (nos quatro arquivos ou no `npm test`) ou morto **por caso diferente do da tabela**, ou caso novo vermelho no stub de hoje.
4. **Caso instável** (não passa 20 de 20 isolado).

**Não pede iteração** (vai para linha nova do plano ou fica no gate como observação):
- vizinhos vivos declarados em D4 (`V4`, `V20`, `V15`, `V16`, `V12`, `V13`, `QA04`, `QA09`, `QA19`, `QA21`, `QA03`, `QA05`);
- mutante **fora** da tabela e fora da promessa do cabeçalho do stub;
- nome de teste largo mas verdadeiro; tempo de execução; CI e CodeRabbit não executados localmente.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado.

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-080` (story e gate: TEST-RF80-01 a 04, QA01 a QA06, sondas s3 a s7), o autoteste e o stub.
- [x] Base: contagens (`grep -c '^test('` 9; autoteste 9/9; quatro arquivos 39/39; `npm test` 2459/2459) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link só na cópia.
- [x] **Vermelho (AC9):** na cópia, os seis mutantes um por vez **sem** os casos: os seis passam (0 vermelho). Registrar.
- [x] **Verde:** os cinco casos (T1 do `@po`) no fim do arquivo, com os dois comentários (T2 do `@po`); autoteste 14/14; cada mutante deixa vermelho o caso da tabela D3 e nenhum dos 9 testes de hoje.
- [x] Sondas negativas (AC10): `(10)` com `await proximaVolta()` deixa `QA01` e `QA02` vivos; `(13)` com o `useState` antes do efeito deixa `QA10` vivo (confirmam a frase dos comentários). A frase do React real no comentário do `(10)` fica como medida pelo `@po` (sonda em "Validação do `@po`"); o `@dev` não precisa refazê-la.
- [x] Conferir AC6 (contagens), AC7 (`git diff -U0`: só `+`), AC8, AC11 (20 rodadas), AC12, AC13, AC14.
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.").
- [x] Mutantes (AC9) no `npm test` inteiro: um por vez; restaurar o stub e conferir por `cmp`.
- [x] Marcar as caixas, preencher a File List real, o Dev Agent Record e o Change Log.

## Riscos

1. **Teste que passa pela razão errada.** O `(10)` com `await proximaVolta()` parece certo e deixa `QA01` e `QA02` vivos (medido). Mitigação: o comentário T2 e a sonda negativa (AC10).
2. **O `(13)` reordenado.** Quem "arrumar" a ordem (`useState` antes do efeito) apaga o caso sem ver. Mitigação: o comentário T2 e a sonda negativa.
3. **Dependência do instante do `await`.** O `(10)` assume que `await Promise.resolve()` volta depois de **uma** microtarefa já enfileirada. Vale pela regra do `await` (Node v22.23.5, medido 20 de 20); outro motor ou versão futura pode mudar. Alternativa medida e equivalente em D6.
4. **Frase larga nos nomes.** Cada nome diz só o que o caso confere (T1, com a sustentação); o `(12)` não diz "e não quando nenhum muda" porque a asserção de controle não mata mutante próprio.
5. **`V4` e `V20` vivos** parecem lacuna e são equivalentes (D4); o `@qa` pode relistá-los: a regra de parada os deixa de fora.
6. **Totais mudam se o `main` andar.** 9, 39 e 2459 são de `e3b035d`: "base mais 5".
7. **Caractere invisível** em edição futura (AC14).

## Fora de escopo

- Qualquer mudança em `web/src`, em `stubs/react.mjs`, em `support/componente/componente.ts`, em `.github/`, em `supabase/` e em `.aiox-core/`.
- Editar qualquer um dos 9 testes de hoje, o cabeçalho do autoteste, `proximaVolta`, `Setter` ou o `stub`.
- Os vizinhos vivos de D4 (lista de três itens, `Object.is` na lista, lista que vira "sem lista", lista de tamanho diferente, `QA04`, `QA09`, `QA19`, `QA21`): ficam declarados; fechar qualquer um é caso novo (decisão aberta 5).
- O stub do `support/characterization/` (próprio, não afetado; conforme a story da `REL-FIX-080`, não reconferido aqui).
- Teste de comportamento no navegador, E2E, editar o plano, os gates ou os workflows (o plano é do orquestrador; o gate é do `@qa`).

## Não conferido (registro do `@sm`)

- **Nenhum mutante, caso ou sonda foi aplicado na árvore**; tudo na cópia. O **protótipo não é a implementação**; a forma final do código dos casos é do `@dev` (a de T1 é a medida).
- **Os mutantes do gate foram refeitos por mim a partir do texto do gate**, não do script do `@qa` (`qa-b117/tools/mut.mjs`, que não existe mais: `ls /tmp/claude-0/s/720494000742/scratchpad/qa-b117/tools` dá "No such file"). Em especial o `QA10` ("`montado = false` só depois do primeiro hook do laço do desmonte") é leitura minha (`let primeiro = true`, marca ao fim da 1ª volta do laço e de novo depois do laço); o do `@qa` pode ter outra forma. Os `QA03`, `QA04`, `QA05`, `QA09`, `QA19`, `QA21` também.
- **Os vizinhos (21 mutantes `V…` distintos) são meus**; o `@qa` ataca com os dele. Cada um foi aplicado por substituição de trecho com ocorrência única conferida; vários (por exemplo `V1` e `V21`) derrubam o arquivo de teste dos consumidores em laço de renders (`falhou 13/36`, `14/36`: o total cai porque testes são cancelados), então "morto" vale, o número não.
- **O `npm test` inteiro por mutante** foi rodado para os seis, na base e com os cinco casos (tabelas acima); os 21 vizinhos só nos quatro arquivos do gate.
- **Node v22.23.5 só.** Outro Node, CI e Linux/Windows: não rodados. A regra do `await` (D6, risco 3) não foi conferida em outro motor.
- **`lab-export-download-links.test.ts` usa o React real** (afirmação da story `REL-FIX-080`, não reconferida; só medi que roda 6 testes verdes nos quatro arquivos).
- **CodeRabbit** (CLI só no WSL do dono): não executado. **Máquina carregada** (dois jobs em paralelo): tempos não valem; só os resultados.
- A **estimativa de 0,05 d** é palpite (a da linha), não medida.
- `.aiox/accumulated-context.md` e `docs/framework/accumulated-context.md` **não existem** nesta árvore (`find`): a coerência entre stories foi conferida lendo a `REL-FIX-080` e a `REL-FIX-088`.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: os casos são componentes sintéticos de função (`number`, `string`); os testes não registram nome, e-mail, telefone nem conteúdo clínico.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support-componente-react-simulado.test.ts` | por acréscimo (protótipo do `@po`: `+101 -0`, 247 para 348 linhas): os cinco casos `(10)` a `(14)` no fim, com os dois comentários de T2 do `@po` |
| `docs/stories/REL-FIX-090.autoteste-do-react-simulado-microtarefa-limpeza-sem-lista-lista-de-dois-itens-e-desmonte-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `stubs/react.mjs`, `.github/`, `supabase/` nem `.aiox-core/`.

## File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support-componente-react-simulado.test.ts` | por acréscimo, `+101 -0` (`git diff --numstat`), 247 para 348 linhas; os cinco casos `(10)` a `(14)` no fim, com os dois comentários de T2 do `@po`; igual byte a byte ao protótipo do `@po` (`cmp` com a cópia `po-b124/final`) |
| `docs/stories/REL-FIX-090.autoteste-do-react-simulado-microtarefa-limpeza-sem-lista-lista-de-dois-itens-e-desmonte-so-teste.md` | status, caixas, esta File List, Dev Agent Record e Change Log |

Sem diff em `web/tests/unit/support/componente/stubs/react.mjs`, `componente.ts`, `web/src`, `.github/`, `supabase/`, `.aiox-core/`, plano ou STATUS.

## Dev Agent Record

**Agente:** Dex (`@dev`), modo YOLO, 2026-12-14. Worktree `wt-b124`, branch `local/b124`, sobre `a024941`. Node v22.23.5. `web/node_modules` por link temporário (removido antes de cada commit). Mutantes e sondas só em cópias `git archive HEAD` fora da árvore, em `/tmp/claude-0/s/033409223554/scratchpad/dev-b124/` (`base`, `final`, `neg10`, `neg13`); script de mutação reaproveitado do `@po` (`po-b124/tools/mut.py`, copiado para `dev-b124/tools/`; mesma receita, ocorrência única conferida, stub restaurado e conferido por `assert` e por `cmp` com o do worktree).

**Vermelho antes do verde (AC9, cópia `base`, sem os casos):** autoteste isolado 9/9; `QA01`, `QA02`, `QA06`, `QA10`, `QA10b`, `QA10c`, `QA15`, `QA17` falharam 0/9 no autoteste e 0/39 nos quatro arquivos do gate (`evid-mutantes-base.txt`). Os seis vivos, como na story.

**Verde (cópia `final`, com os cinco casos):** autoteste 14/14; quatro arquivos 44/44. Mutantes (`evid-mutantes-final.txt`, `evid-mutantes-final-npmtest.txt`):

| # | Autoteste (14) | Quatro arquivos (44) | `npm test` (2464) | Vermelhos |
|---|---|---|---|---|
| `QA01` | 1/14 | 1/44 | 1/2464, piso OK | `(10)` AC1 |
| `QA02` | 1/14 | 1/44 | 1/2464, piso OK | `(10)` AC1 |
| `QA06` | 1/14 | 1/44 | 1/2464, piso OK | `(11)` AC2 |
| `QA10` | 1/14 | 1/44 | 1/2464, piso OK | `(13)` AC4 |
| `QA10b` | 1/14 | 1/44 | não rodado | `(13)` AC4 |
| `QA10c` | 2/14 | 2/44 | não rodado | `(13)` AC4 e `(14)` AC5 (previsto em D10) |
| `QA15` | 1/14 | 1/44 | 1/2464, piso OK | `(12)` AC3 |
| `QA17` | 1/14 | 1/44 | 1/2464, piso OK | `(14)` AC5 |
| `V2` | 1/14 | 1/44 | não rodado | `(12)` AC3 |

Em nenhum mutante caiu um dos 9 testes de hoje. Stub da cópia restaurado e `cmp` igual ao do worktree ao fim.

**Sondas negativas (AC10, `evid-negativas.txt`):** `(10)` com `await proximaVolta()` no lugar de `await Promise.resolve()`: 14/14 no stub de hoje, `QA01` e `QA02` vivos (0/14). `(13)` com o `useState` antes do efeito: 14/14, `QA10` e `QA10b` vivos (0/14). Os dois comentários de T2 se sustentam. A frase do React real no comentário do `(10)` não foi refeita (como prevê a tarefa; medida pelo `@po`).

**Estabilidade (AC11):** autoteste isolado, 30 rodadas seguidas no worktree: 30 de 30 com 14 verdes e 0 falhas (`evid-estabilidade-30.txt`). Nenhuma rodada vermelha.

**Gate de saída (raiz do worktree, com o teste novo):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, `ℹ tests 2464`, `ℹ pass 2464`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`, `ℹ todo 0`, "Piso de cobertura: OK."; `npm run check:migrations` exit 0 ("Migration integrity PASS: 45 active file(s)").

**Conferências:** `grep -c '^test('` 14 (AC6); `git diff -U0` do autoteste: 0 linhas `-`, `+101 -0`; nenhum `skip`, `todo` ou `only`; imports só `node:assert/strict`, `node:timers/promises`, `node:test`; cabeçalho `:1-4` igual ao de `HEAD` (AC7, AC12); diff vazio em `stubs/react.mjs`, `componente.ts` e `web/src` (AC8, AC13); caracteres invisíveis (Cf, Zs fora de U+0020, Zl, Zp, CR) por script Python: 0 nos dois arquivos (AC14). Nomes e comentários letra a letra (T1 e T2 do `@po`; arquivo igual byte a byte ao protótipo): nenhum desvio.

**Commits:** `24626a6` (o teste); a story em commit seguinte.

**Não conferido:** `QA10b`, `QA10c` e `V2` no `npm test` inteiro (só autoteste e quatro arquivos); os seis mutantes no `npm test` inteiro na base (medido pelo `@sm`, não por mim); React real (sonda do `@po`, não refeita); outro Node, CI e Windows; CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Reaproveitar o `mut.py` do `@po` em vez de escrever outro → REUSE (motivo: mesma receita das tabelas da story; conferido antes de usar; só lê e escreve dentro da cópia passada).

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Cinco casos, um por achado e dois para o (4), como a linha pede? | **Sim.** Cada um mata o seu mutante e só ele (D3); fundir `(13)` e `(14)` esconderia qual dos dois caiu |
| 2 | Forma do `(10)`: `await Promise.resolve()` (a sonda `s3` do gate) ou a sonda por `queueMicrotask` (D6)? | **`await Promise.resolve()`.** Mesma matriz, mais curta, é a que o gate nomeia; a alternativa não depende do número de ticks do `await` (risco 3) |
| 3 | Editar o cabeçalho do autoteste (`:1-4`)? | **Não** (D5): não promete nada que os casos mudem; a `REL-FIX-080` também não editou. Os dois comentários dentro dos casos (T2) guardam o porquê |
| 4 | Os dois comentários dos casos `(10)` e `(13)` (T2): manter? | **Sim.** Sem eles um "conserto de estilo" (`proximaVolta` no `(10)`; `useState` antes no `(13)`) deixa `QA01`, `QA02` e `QA10` vivos sem ninguém ver (medido: 0/14) |
| 5 | Fechar já os vizinhos vivos `V15` (lista de três itens) e `V16` (`Object.is` na lista), cada um **mais um caso**? | **Não.** A linha B-124 pede cinco casos; os dois não são promessa escrita do stub e o gate não os listou; ficam em D4. Se o `@po` quiser, entram como `(15)` e `(16)` na mesma story (base mais 7) |
| 6 | Manter a asserção de controle no `(12)` (`renderizarDeNovo()` com o mesmo estado: o efeito não roda de novo) sem nomeá-la no título? | **Sim.** Curta e verdadeira; o nome só diz o que mata mutante (T1) |
| 7 | Estimativa: manter **0,05 d**? | **Manter** (palpite, não medido): cinco casos curtos, mutantes com receita; o protótipo roda verde |
| 8 | Ajustar a linha B-124 do plano no fechamento (divergências abaixo)? | **Sim**, mas é do orquestrador |
| 9 | Regra de parada do gate: aceitar a proposta acima (máximo 2 iterações do `@dev`)? | **Sim**, como as das stories vizinhas (`REL-FIX-088`) |

## Divergências entre a linha B-124 do plano e o código desta árvore

1. A linha diz "o **cabeçalho** promete o render do `setState` numa microtarefa". O cabeçalho é o **do stub** (`react.mjs:4-9`, e `componente.ts:5-7`; o gate cita `:4-7`), não o do autoteste, cujo cabeçalho (`:1-4`) não fala de microtarefa. O pedido ao `@sm` perguntava se o cabeçalho precisa de ajuste: **não** (D5).
2. "Passa nos quatro arquivos do gate (três usam o stub)": **confirmado** (39/39, mutantes 0/39); detalhe: autoteste 9, `lab-export-download-links-comportamento` 15, `use-accessible-dialog-foco-inicial` 9 e `lab-export-download-links` 6; só o último não usa o stub.
3. "Todo teste espera com `setImmediate`": **confirmado**: autoteste 9 `await proximaVolta()` (`setImmediate` de `node:timers/promises`, `:6`), consumidores 24 `await esvaziarFila()` (`componente.ts:86-88`); 0 `Promise.resolve`/`queueMicrotask`/`process.nextTick` nos três arquivos. Acréscimo: `setTimeout(…, 0)` no lugar de `queueMicrotask` **já cai hoje** (9/39), porque roda depois do `setImmediate`; só `setImmediate` e a microtarefa aninhada escapavam.
4. "O desmonte que só roda a limpeza de efeito com lista passa, porque nenhum caso desmonta efeito sem lista": **confirmado** (`QA06` 0/39). O caso `(2)` tem efeito sem lista com limpeza, mas não desmonta.
5. "Comparar só o primeiro item passa… `useAccessibleDialog.ts` usa lista de dois": **confirmado** (`QA15` 0/39; `web/src/hooks/useAccessibleDialog.ts:37` `[closeDisabled, onClose]`, efeito em `:34-37`).
6. "`renderizarDeNovo()` depois do desmonte sem lançar passa": **confirmado** (`QA17` 0/39). "`montado = false` marcado só depois do primeiro hook passa, porque o caso (8) declara o `useState` antes do efeito": **confirmado** (`QA10` 0/39; `(8)` em `:199-224`, `useState` em `:201`, efeito em `:202`; e com o `useState` antes do efeito num caso novo `QA10` segue vivo, 0/14).
7. "Cinco casos curtos… já medidos em sondas do `@qa` (s3 a s7, verdes no stub de hoje)": **reproduzido como cinco casos** (autoteste 14/14, quatro arquivos 44/44, `npm test` 2464/2464); as sondas em si não existem mais nesta máquina (só o texto do gate).
8. "Teste que falha com cada um dos seis mutantes (QA01, QA02, QA06, QA10, QA15, QA17)": **confirmado**; os seis são mortos por **cinco** casos (um caso mata dois: `QA01` e `QA02`) e cada um **só** pelo seu. O pedido ao `@sm` falava em "QA01 a QA06": `QA03` e `QA05` são **equivalentes** e `QA04` é `info` no gate; ficam vivos (0/39 e 0/44, medido) e **não** são da B-124.
9. A linha não diz o total de hoje: o gate fechou com **2368** testes; a base de hoje é **2459** (a diferença vem de outras stories; não decomposta).
10. "Baixa prioridade", "0,05 d", dependência `B-117` (Done): conferidos como estão na linha; a estimativa é palpite.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, `arquivo:linha` conferido em `e3b035d`) | OK |
| Relação com o plano e dependência (B-117 concluída, no `main`; nenhuma outra story no mesmo arquivo) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (linha B-124 do plano, gate da `REL-FIX-080` com os achados e mutantes, story de origem) | OK |
| Autocontida: reprodução dos seis mutantes (autoteste, quatro arquivos, `npm test`, `lint`, `typecheck`), cinco casos com código completo, totais, tabela de mutantes, vizinhos vivos declarados | OK |
| Casos de borda: ordem dos hooks (`(13)`), mensagem do erro, listas de um e dois itens, microtarefa dentro de microtarefa, `nextTick` | OK |
| Teste: vermelho pelo stub mutante (AC9), verde no stub de hoje, mutantes mortos **pelo caso certo**, sonda negativa, 20 de 20 | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| Comentários e nomes: texto exato, cada trecho com sustentação medida (T1, T2) | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | nove decisões do `@po`; estimativa não medida; os totais 9, 39 e 2459 mudam se outra story entrar antes |

`[AUTO-DECISION]` Cinco casos, não seis nem quatro → motivo: um caso por achado, dois para o (4); `QA01` e `QA02` caem pelo mesmo caso.
`[AUTO-DECISION]` `await Promise.resolve()` no `(10)` → motivo: é a sonda `s3` do gate; a alternativa por `queueMicrotask` tem a mesma matriz e é mais longa (D6).
`[AUTO-DECISION]` Efeito antes do `useState` no `(13)` → motivo: com o `useState` antes, `QA10` fica vivo (medido).
`[AUTO-DECISION]` Cabeçalho do autoteste intacto; dois comentários dentro dos casos → motivo: o "cabeçalho que promete" é o do stub, fora do alcance; o porquê de duas escolhas não óbvias precisa ficar no arquivo.
`[AUTO-DECISION]` Nome do `(12)` sem "e não quando nenhum muda" → motivo: a asserção de controle não mata mutante próprio (medido); o nome só diz o que se sustenta.
`[AUTO-DECISION]` Vizinhos vivos declarados e não fechados (`V15`, `V16`, `V12`, `V13`) → motivo: a linha pede cinco casos; os quatro não são promessa escrita do stub.

## Validação do `@po`

**Veredito: GO 8/10.** Pax (`@po`), 2026-12-14, tarefa `validate-next-story` em modo autônomo, sobre `4100f1d` (story Draft em cima de `e3b035d`).

**Como foi conferido.** Cópias `git archive HEAD` do repositório inteiro fora da árvore, em `/tmp/claude-0/s/033409223554/scratchpad/po-b124/` (`base`; `proto` com o T1 do `@sm`, igual byte a byte ao `final` do `@sm`; `final` com o texto do `@po`; `neg10` e `neg13` para as sondas negativas; `estab` para as rodadas repetidas), `web/node_modules` por link só nas cópias, Node v22.23.5. Mutantes refeitos por script próprio (`tools/mut.py`: troca de trecho com ocorrência única conferida, um mutante por vez, stub restaurado e conferido por `assert` e por `cmp` no fim). React real: sonda `react-real/sonda.mjs` com `react` e `react-dom/client` 19.2.4 do `node_modules` e um contêiner falso mínimo, em build de desenvolvimento e de produção. Nada aplicado na árvore além desta story.

**Afirmações centrais do `@sm`, conferidas por execução:**

| Afirmação | Resultado do `@po` |
|---|---|
| Base: `npm test` 2459/2459, piso OK, `lint` 0, `typecheck` 0 | **Confirmado** (`base-npm-test.txt`: `ℹ tests 2459`, `ℹ pass 2459`, `ℹ fail 0`, "Piso de cobertura: OK."; `lint` exit 0; `typecheck` exit 0) |
| Os seis mutantes da linha vivos hoje (0/39 nos quatro arquivos) | **Confirmado**: `QA01`, `QA02`, `QA06`, `QA10`, `QA15`, `QA17` falham 0/39 na base (`evid-mutantes-base-4arq.txt`) |
| Protótipo: 14/14, 44/44, `npm test` 2464/2464 com piso OK, `lint` 0, `typecheck` 0 | **Confirmado** no protótipo do `@sm` e no do `@po` (`proto-npm-test.txt`, `final-npm-test.txt`: 2464/2464, "Piso de cobertura: OK."; `lint` e `typecheck` exit 0 nos dois) |
| Cada mutante morre pelo seu caso | **Confirmado**: 1/44 cada, pelo caso da tabela D3 (`evid-mutantes-final-4arq.txt`); no `npm test` inteiro 1/2464 cada, piso OK, pelo caso certo (`evid-mutantes-proto-npmtest.txt`) |
| `stubs/react.mjs` sem diff; diff do teste só `+` | **Confirmado**: `cmp` igual nas cópias depois de todas as rodadas; `+98 -0` (`@sm`), `+101 -0` (`@po`) |
| Sondas negativas | **Confirmado**: `(10)` com `await proximaVolta()` deixa `QA01`, `QA02` e `V3` vivos (0/14); `(13)` com o `useState` antes do efeito deixa `QA10` e `QA10b` vivos (0/14) (`evid-negativa-10.txt`, `evid-negativa-13.txt`) |
| Estabilidade 20 de 20 | **Confirmado e ampliado**: protótipo do `@sm` 30 de 30 rodadas isoladas com 14 verdes (com a máquina carregada por um `npm test` em paralelo); protótipo do `@po` 25 de 25; os seis mutantes mais o `V3`, 10 rodadas cada, sempre 1/14 pelo mesmo caso (`evid-estabilidade-30.txt`, `evid-final-estabilidade-25.txt`, `evid-estabilidade-mutantes-10x.txt`). Nenhuma rodada vermelha |

**Ataque ao desenho.**

(a) **Comportamento que o React real não tem.** Sonda no React 19.2.4 real (`evid-react-real-dev.txt`, `evid-react-real-prod.txt`, iguais nos dois builds):

| Caso | React 19.2.4 real | Leitura |
|---|---|---|
| `(10)` | `setState` chamado fora de um evento, depois da montagem: renders 1 logo depois, 1 depois de uma e de três esperas de `Promise.resolve()`, **2 depois de uma volta de `setImmediate`** (5 rodadas iguais) | **diverge**: o `(10)` prende um contrato **do stub** (cabeçalho `react.mjs:4-8`) que o React não tem; com `QA01` (`setImmediate`) o stub ficaria **mais perto** do React. Decisão D2 |
| `(11)` | `["efeito","limpeza"]` | igual |
| `(12)` | `["efeito:a0\|b0","efeito:a0\|b1","efeito:a1\|b1"]` | igual |
| `(13)` | 1 render, nenhum erro no `setState` da limpeza | igual no que se observa; a contagem `setStateDepoisDoDesmonte` é API do stub, sem par no React |
| `(14)` | sem par (`renderizarDeNovo()` é API do stub) | não comparável |

(b) **Promessas escritas sem teste, vivas mesmo com os cinco casos** (mutantes do `@po`, quatro arquivos, 0/44 cada; `evid-mutantes-final-4arq.txt`):

| # | Promessa (cabeçalho de `react.mjs`) | Mutante | React 19.2.4 real |
|---|---|---|---|
| `P1` | "cada `setState` com valor novo (`Object.is`) atualiza o valor na hora" (`:4-5`) | o setter guarda o valor novo e só o aplica no render seguinte | duas funções de atualização no mesmo instante dão 2 (o mutante daria 1) |
| `P2` | "`useEffect(fn, deps)`: roda depois do render" (`:13`) | o efeito roda dentro do corpo do componente, na chamada de `useEffect` | o corpo termina antes do efeito |
| `P3`, `P4` | "A ordem dos hooks é conferida a cada render" (`:15`) | conferir só o índice 0 (`P3`); não conferir quando um dos dois é `useEffect` (`P4`) | não comparado |

Nenhum dos quatro é achado da B-124 nem do gate da `REL-FIX-080` (não estão entre `QA01` e `QA21`). Item pequeno: **não entram nesta story**; vão para a **B-142** (D11). Mortos já hoje, sem caso novo: limpeza anterior depois do efeito novo (`P5`, pelo `(1)` e pelo `(2)`), desmonte em ordem inversa (`P6`, pelo `(7)`). Vivo e **não** prometido: `renders` contado depois dos efeitos (`P7`). Os vizinhos `V15` e `V16` do `@sm` não são promessa escrita (D5). `componente.ts:5-7` não promete nada além do que os casos cobrem.

(c) **Caso que passa por acidente:** nenhum. Cada asserção que dá nome ao caso é a que o mutante derruba (tabela D3 e as duas sondas negativas). Uma ressalva de forma, não de acidente: o `QA10` não tem texto exato no gate; na leitura `QA10c` (marca `montado = false` só no fim da primeira volta do laço, sem marcar de novo depois dele) caem o `(13)` **e** o `(14)` (2/44), porque o `(14)` não tem hook. O "e só ele" dos AC1 a AC5 do `@sm` faria o gate pedir iteração por uma escolha de forma do mutante; trocado (D10).

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | os cinco casos e "só teste" no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono e `arquivo:linha` conferidos em `e3b035d` |
| 3 | ACs testáveis | **0** | o "e só ele" dos AC1 a AC5 depende da forma do `QA10` (a `QA10c` mata dois casos); corrigido (D10) |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; stub, `componente.ts` e `web/src` fora |
| 5 | Dependências | 1 | B-117 Done no `main`; base `e3b035d` medida |
| 6 | Estimativa | 1 | 0,05 d, palpite declarado |
| 7 | Valor | 1 | os seis mutantes da linha passam a cair |
| 8 | Riscos | **0** | não dizia que o `(10)` prende um contrato do stub que o React real não tem, e o comentário do `(10)` dizia "numa tarefa" sem medir outra tarefa além do `setImmediate`; corrigido (D2, D4) |
| 9 | Critério de pronto | 1 | AC6, AC7, AC9, AC11, AC15 |
| 10 | Alinhamento com a origem | 1 | os seis mutantes da linha, nem mais nem menos; as promessas vivas fora da linha vão para a B-142 |

**Total: 8/10, GO.** Nada bloqueia o `@dev`.

## Decisões do `@po` (prevalecem sobre o Desenho)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Sim, cinco casos**, `(10)` a `(14)`, no fim do arquivo | um por achado e dois para o (4), como a linha; cada mutante da linha cai pelo seu caso (1/44 e 1/2464); fundir o `(13)` e o `(14)` esconderia qual caiu |
| D2 | **`await Promise.resolve()`** no `(10)`, mantendo o caso, com uma frase a mais no comentário: o que o caso prende é contrato do stub, não do React | a forma é a da sonda `s3` do gate, mais curta, e mata `QA01`, `QA02` e `V3` (10 de 10 rodadas, também com o caso rodado sozinho por `--test-name-pattern`); o caso fica porque o cabeçalho do stub promete a microtarefa e a linha B-124 pede a prova; a frase nova evita que alguém leia o caso como "o React faz assim" (o React 19.2.4 real, medido, não faz); se o stub deve seguir o React é decisão da B-142 (D11) |
| D3 | **Não editar** o cabeçalho do autoteste (`:1-4`) | nenhuma frase dele fica falsa nem curta; o "cabeçalho que promete" da linha é o do stub, que não muda |
| D4 | **Manter os dois comentários**, com o do `(10)` reescrito (T2) | sem eles, um "conserto de estilo" apaga o caso sem ninguém ver (medido: 0/14 nas duas sondas negativas); "numa tarefa" vira "num `setImmediate`", porque só o `setImmediate` foi medido escondido pela volta seguinte |
| D5 | **Não fechar** `V15` (lista de três itens) nem `V16` (`!=` no lugar de `Object.is` na lista) | não são promessa escrita do stub nem achado do gate; ficam declarados em D4 do Desenho, sem linha no plano |
| D6 | **Manter** a asserção de controle do `(12)` sem nomeá-la | curta, verdadeira, e não mata mutante próprio; o nome só diz o que se sustenta |
| D7 | **Manter 0,05 d** (palpite, não medido) | cinco casos de texto fixo; a mudança do `@po` é só de comentário |
| D8 | **Sim**: o orquestrador ajusta a linha B-124 no fechamento e cria a B-142 (texto abaixo) | divergências 1 a 10 do `@sm` conferidas (2 a 8 por execução; 1, 9 e 10 por leitura) |
| D9 | **Aceitar a regra de parada com três ajustes** (seção abaixo): caso intermitente é falha (sem repetir), "morto pelo caso certo" quer dizer "o caso da tabela está entre os vermelhos", e mutante vivo de promessa fora da tabela vai para a B-142 | modelo da `REL-FIX-088`; o "e só ele" faria o gate depender da forma do mutante |
| D10 | Tirar o "e só ele" dos AC1 a AC5 (já feito nos ACs) e escrever no AC9 "o caso da tabela vermelho e nenhum dos 9 testes de hoje" | a `QA10c` derruba o `(13)` e o `(14)` (2/44); as demais formas medidas derrubam só o caso da tabela |
| D11 | **B-142** para `P1`, `P2`, `P3`/`P4` e para a decisão sobre o momento do render | promessas escritas sem teste, fora da linha B-124 e dos achados do gate; não inflar uma story de baixa prioridade |

`[AUTO-DECISION]` O `(10)` prende comportamento do stub que o React real não tem → manter e declarar no comentário (motivo: é promessa escrita do stub e a linha pede a prova; a divergência fica medida e vai para decisão na B-142).
`[AUTO-DECISION]` Promessas `P1` a `P4` vivas → B-142, não nesta story (motivo: fora da linha e do gate; item pequeno).
`[AUTO-DECISION]` "e só ele" → sai (motivo: depende da forma do `QA10`, que o gate não fixa em texto).

## Textos exatos e regra de parada do gate

Toda frase abaixo foi conferida no protótipo do `@po` (cópia `final`: 14/14, 25 de 25 rodadas; `npm test` 2464/2464, piso OK; `lint` 0; `typecheck` 0; diff em `evid-diff-final-po.patch`). O `@dev` escreve **letra a letra**; se a estrutura do código mudar, a frase muda junto e o `@po` é consultado antes do gate.

**T1. Os cinco casos:** o código do T1 do `@sm` (na seção substituída acima), **com uma só troca**: o comentário do `(10)` passa a ser o de T2 abaixo. Os cinco nomes ficam iguais, letra a letra:

| Nome (entre aspas simples, depois de `test(`) | Cada trecho conferido por |
|---|---|
| `REL-FIX-090 AC1 (10): o render do setState vem numa microtarefa: uma espera de Promise.resolve() já o vê, sem esperar a volta seguinte` | "vem numa microtarefa": `QA01` e `QA02` caem (1/44); "uma espera de Promise.resolve() já o vê": o caso passa com uma espera (25 de 25); "sem esperar a volta seguinte": com `await proximaVolta()`, `QA01` e `QA02` vivos (0/14). Fala do stub; o comentário diz que não é o React |
| `REL-FIX-090 AC2 (11): o desmonte roda a limpeza de um efeito sem lista de dependências` | `QA06` cai (1/44); igual no React real |
| `REL-FIX-090 AC3 (12): efeito com lista de dois itens roda de novo quando muda só o primeiro ou só o segundo item` | "só o segundo": `QA15` cai; "só o primeiro": `V2` cai (1/44 cada); igual no React real |
| `REL-FIX-090 AC4 (13): o setState na limpeza do desmonte é contado mesmo quando o efeito vem antes do useState na ordem dos hooks` | `QA10`, `QA10b` e `QA10c` caem; com o `useState` antes, `QA10` e `QA10b` vivos (0/14); `V8` cai no `(8)` e no `(13)` |
| `REL-FIX-090 AC5 (14): renderizarDeNovo() depois do desmonte falha alto e não renderiza` | "falha alto": `QA17` e `V6` caem; a mensagem: `V7` cai; "não renderiza": `V22` cai só por `renders === 1` |

**T2. Os dois comentários novos.**

No `(10)`, logo antes de `await Promise.resolve()` (cinco linhas, dois espaços de recuo):

```text
  // Promise.resolve() e não proximaVolta(): esperar a volta seguinte (setImmediate) esconderia
  // um render que viesse num setImmediate ou numa microtarefa de dentro de outra microtarefa.
  // Contrato do stub, não do React: no React 19.2 real, o mesmo setState chamado fora de um
  // evento não aparece depois de três esperas de Promise.resolve() e aparece depois de uma
  // volta de setImmediate.
```

No `(13)`, dentro de `Componente`, logo antes de `stub.useEffect(` (igual ao do `@sm`, quatro espaços de recuo):

```text
    // O efeito vem antes do useState de propósito: com o useState antes, marcar o desmonte só depois
    // do primeiro hook do laço também passaria.
```

| Trecho | Sustentado por |
|---|---|
| "esperar a volta seguinte (setImmediate) esconderia um render que viesse num setImmediate" | `(10)` com `await proximaVolta()`: `QA01` vivo, 0/14 (`evid-negativa-10.txt`) |
| "ou numa microtarefa de dentro de outra microtarefa" | idem, `QA02` vivo, 0/14; com `await Promise.resolve()`, `QA02` cai |
| "Contrato do stub, não do React" | cabeçalho de `react.mjs:4-8` (o stub promete a microtarefa); a sonda do React real (linha seguinte) |
| "no React 19.2 real, o mesmo setState chamado fora de um evento não aparece depois de três esperas de Promise.resolve() e aparece depois de uma volta de setImmediate" | sonda do `@po`, `react`/`react-dom` 19.2.4, builds de desenvolvimento e de produção, 5 rodadas: renders 1, 1, 1 e 2 (`evid-react-real-dev.txt`, `evid-react-real-prod.txt`). Exceção conhecida, fora da frase: um `setState` dentro de um evento do React não foi medido (por isso "fora de um evento") |
| "com o useState antes, marcar o desmonte só depois do primeiro hook do laço também passaria" | `(13)` com `useState` antes: `QA10` e `QA10b` vivos, 0/14 (`evid-negativa-13.txt`) |

**T3.** O cabeçalho do autoteste (`:1-4`) não muda (D3). **T4. Frases a não escrever:** "o stub é igual ao React", "como o React" em qualquer dos cinco casos, "fecha todo defeito do stub".

### Regra de parada do gate

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase que vai para o `main` e fica falsa:** nome de teste ou comentário de T1 e T2 (ou outro comentário novo) que uma execução desminta, ou texto diferente do de T1 e T2.
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; diff em `web/tests/unit/support/componente/stubs/react.mjs`, em `componente.ts` ou em `web/src`; diff fora do arquivo de teste e da story.
3. **Teste removido, pulado ou afrouxado:** qualquer linha `-` no diff do autoteste; `skip`, `todo` ou `only`; asserção dos 9 testes de hoje editada.
4. **Mutante da tabela D3 vivo** (`QA01`, `QA02`, `QA06`, `QA10` em qualquer das leituras medidas, `QA15`, `QA17`) no autoteste, nos quatro arquivos ou no `npm test`; ou o caso da tabela **fora** dos vermelhos; ou um dos 9 testes de hoje vermelho com um deles; ou caso novo vermelho no stub de hoje.
5. **Caso intermitente:** qualquer rodada vermelha de um dos cinco casos no stub de hoje, em qualquer máquina (do `@dev`, do `@qa` ou do CI). **Não se repete o teste para ficar verde**; o caso é reescrito.

**Não pede iteração** (vai para a B-142, para linha nova do plano ou fica no gate como observação):
- mutante vivo de promessa escrita **fora** da tabela D3 (`P1` a `P4` e outros que o `@qa` achar): entra na B-142 ou em linha nova;
- vizinhos declarados (`V4`, `V20` equivalentes; `V15`, `V16`, `V12`, `V13`, `P7` não prometidos; `QA03`, `QA05` equivalentes; `QA04`, `QA09`, `QA19`, `QA21` info do gate);
- outro caso novo também vermelho com um mutante da tabela (por exemplo a `QA10c`, que derruba o `(13)` e o `(14)`);
- o `V3` (`process.nextTick`): hoje morto pelo `(10)`, mas não é promessa (o cabeçalho diz `queueMicrotask`); se viver noutro Node, é observação;
- a divergência do `(10)` com o React real (já declarada; decisão na B-142);
- nome largo mas verdadeiro; tempo; CI e CodeRabbit não executados localmente.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado (sem terceira iteração automática).

## Pendências registradas

- **B-142** (nova, baixa prioridade): promessas do cabeçalho do stub sem teste (`P1`, `P2`, `P3`/`P4`) e a decisão sobre o momento do render do `setState` (microtarefa do stub contra a volta de `setImmediate` do React 19.2 real). Texto pronto abaixo.
- Sem linha: `V15`, `V16`, `V12`, `V13`, `P7` (não prometidos); `V4`, `V20`, `QA03`, `QA05` (equivalentes).

## Texto proposto para o plano

**B-124, frases corrigidas** (no fechamento, o orquestrador troca na linha):
1. "o cabeçalho promete o render do `setState` numa microtarefa" → "o cabeçalho do stub (`react.mjs:4-8`; e `componente.ts:5-7`) promete o render do `setState` numa microtarefa".
2. "Cinco casos curtos (um para cada achado, dois para o (4)), já medidos em sondas do `@qa` (s3 a s7, verdes no stub de hoje)" → "Cinco casos curtos (um para cada achado, dois para o (4)), das sondas do `@qa` (s3 a s7, que não existem mais), reproduzidos como casos pela `REL-FIX-090` (verdes no stub de hoje; o caso do (1) prende um contrato do stub que o React 19.2 real não tem, declarado no comentário dele; B-142)".
3. Coluna de critério: "Teste que falha com cada um dos seis mutantes do gate" → "Teste que falha com cada um dos seis mutantes do gate (o caso da tabela entre os vermelhos; nenhum teste antigo cai)".

**Linha nova B-142** (6 colunas, 7 barras):

```text
| B-142 | React simulado dos testes de componente, depois da `REL-FIX-090` (B-124), só teste e uma decisão: (1) promessas escritas no cabeçalho de `web/tests/unit/support/componente/stubs/react.mjs` que nenhum teste prende (medido pelo `@po` da B-124 em cópia de `4100f1d` com os cinco casos da `REL-FIX-090`: cada mutante passa nos 44 testes dos quatro arquivos do gate): (a) "atualiza o valor na hora" (`:4-5`): guardar o valor novo e só aplicá-lo no render seguinte passa (duas funções de atualização no mesmo instante dariam 1; o React 19.2 real dá 2); (b) o `useEffect` "roda depois do render" (`:13`): rodar o efeito dentro do corpo do componente, na chamada de `useEffect`, passa; (c) "A ordem dos hooks é conferida a cada render" (`:15`): conferir só o índice 0, ou não conferir quando um dos dois hooks é `useEffect`, passa (o caso (5) só troca `useRef` por `useState` no índice 0). Um caso curto para cada, no fim de `web/tests/unit/support-componente-react-simulado.test.ts`, sem mudar `web/src`. (2) Decisão: o stub renderiza o `setState` numa microtarefa (promessa do cabeçalho, presa pelo caso (10) da `REL-FIX-090`), e o React 19.2 real, com um `setState` chamado fora de um evento, não renderiza depois de três esperas de `Promise.resolve()` e renderiza depois de uma volta de `setImmediate` (sonda do `@po` da B-124 com `react-dom/client` e contêiner falso, builds de desenvolvimento e de produção); manter o stub (e dizer no cabeçalho dele que o render vem antes do do React) ou seguir o React (muda o stub, o caso (10) e o comentário dele). Baixa prioridade | `@po` `@dev` `@qa` | B-124 | 0,05 d (palpite, não medido) | três testes que falham com os mutantes de (a), (b) e (c) e passam no stub de hoje; decisão de (2) registrada na story e, se o stub mudar, o caso (10) e o comentário mudam junto; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Não conferido (registro do `@po`)

- Os seis mutantes no `npm test` inteiro **na base** (o `@po` mediu na base só os quatro arquivos, 0/39; o `@sm` mediu 0/2459). No protótipo, os seis no `npm test` inteiro: medidos (1/2464 cada).
- `P1` a `P7`, `QA10b`, `QA10c` e os `V…`: só nos quatro arquivos, não no `npm test` inteiro.
- A forma exata dos mutantes do `@qa` (o script não existe mais): refeitas pelo texto do gate; para o `QA10`, três leituras.
- React real: só com contêiner falso em Node, componentes que devolvem `null`, `setState` chamado fora de qualquer evento; sem navegador, sem `act()`, sem evento do React.
- Outro Node, CI, Windows: não rodados. CodeRabbit: não executado (CLI só no WSL do dono).
- A estimativa de 0,05 d: palpite.

## QA Results

**Decisão: CONCERNS** (não bloqueante, **sem iteração do `@dev`**: nenhum achado cai na regra de parada). Quinn (`@qa`), 2026-12-14, `qa-gate` sobre `548381a` (base `e3b035d`). Gate: `docs/qa/gates/REL-FIX-090-autoteste-do-react-simulado-microtarefa-limpeza-sem-lista-lista-de-dois-itens-e-desmonte-so-teste.yml`. Tudo refeito por execução em cópias `git archive` fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/qa-b124/`), Node v22.23.5; nada aplicado no worktree além deste texto e do gate.

- **Diff:** só o autoteste (`+101 -0`, 247 para 348 linhas, as 247 primeiras iguais às da base) e a story; 9 testes antigos com os mesmos nomes e ordem; 0 `skip`/`todo`/`only`; nada no stub, `componente.ts`, `web/src`, `.github/`, `supabase/`, `.aiox-core/`, plano nem STATUS.
- **Textos:** bloco novo igual, por script, ao T1 com o T2 do `@po`; cada frase conferida por execução (sondas negativas `neg10` e `neg13`; sonda própria do React 19.2.4 real, dev e prod): nenhuma frase falsa.
- **Mutantes (receitas do `@qa`):** `QA01`, `QA02`, `QA06`, `QA10` (mais as leituras `QA10c` e `QA10d`), `QA15`, `QA17` vivos na base (0/39) e mortos pelo caso da tabela na cabeça (1/44; `QA10c` 2/44 com o `(14)`, previsto); os seis no `npm test` inteiro: 1/2464 cada, piso OK. 28 mutantes próprios nas mesmas classes: 23 mortos, 5 vivos (equivalentes ou declarados: `Promise.resolve().then`, `montado` antes da primeira limpeza, `V15`, `V16`, `TypeError` com a mesma mensagem); 0 burla.
- **Gate na cabeça:** `lint` 0; `typecheck` 0; `npm test` 2464/2464 duas vezes, 0 fail, "Piso de cobertura: OK."; `check:migrations` PASS (45). Base `e3b035d`: 2459. Sobre o `main` `c4a1944` (2541): 2546 (+5). Estabilidade: 30 de 30 rodadas isoladas com 14 verdes.
- **Achados (low, para a B-142):** TEST-RF90-01: a última frase do comentário do `(10)` é verdadeira lida em sequência, mas uma volta de `setImmediate` logo depois do `setState` não basta no React real (o render só aparece na segunda volta); TEST-RF90-02: `P1` a `P4` reconfirmados vivos (0/44 cada).
- **Condições:** CI do PR com a base do `main` no momento + 5 e piso OK; rebase sobre o `main` e gate local refeito.
- **Não conferido:** CI e Node do CI; mutantes próprios e `P1` a `P4` no `npm test` inteiro; React real em navegador ou dentro de evento; CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` A frase "aparece depois de uma volta de setImmediate" do comentário do `(10)` é frase falsa (volta ao `@dev`)? → **Não**: lida em sequência ("não aparece depois de três esperas … e aparece depois de uma volta") é exatamente o medido (sondas do `@po` e do `@qa`); a leitura isolada é larga e vai para a B-142 (regra "nome largo mas verdadeiro"), onde a decisão do momento do render pode reescrever o comentário.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Rascunho (Draft) do item B-124 a partir da linha do plano e do gate da `REL-FIX-080`: reprodução por execução em cópia de `e3b035d` (seis mutantes vivos na base: autoteste 0/9, quatro arquivos 0/39, `npm test` 0/2459, `lint` e `typecheck` 0), protótipo de cinco casos (autoteste 14/14, quatro arquivos 44/44, `npm test` 2464/2464, `+98 -0`), 22 mutantes vizinhos, duas sondas negativas, textos exatos e regra de parada propostos, nove decisões abertas, dez divergências da linha. Nada fora desta story foi alterado. |
| 2026-12-14 | `@po` (Pax) | Validação: **GO 8/10**, status **Ready**. Conferido em cópias de `4100f1d`: base 2459/2459, protótipo 2464/2464 com piso OK, `lint` 0, `typecheck` 0; seis mutantes da linha vivos hoje (0/39) e mortos pelo seu caso (1/44, 1/2464); estabilidade 30 de 30 e 25 de 25; sondas negativas refeitas; React 19.2.4 real comparado (o `(10)` prende contrato do stub, não do React). Decisões D1 a D11; comentário do `(10)` reescrito (`+101 -0`); "e só ele" fora dos AC1 a AC5 (forma `QA10c`); AC7, AC9, AC10, AC11, D2, Tarefas e File List ajustados; regra de parada fixada (caso intermitente reprova); B-142 proposta para `P1` a `P4` e a decisão do momento do render. |
| 2026-12-14 | `@dev` (Dex) | Implementação: cinco casos `(10)` a `(14)` acrescentados ao autoteste (`+101 -0`, commit `24626a6`, igual ao protótipo do `@po`); seis mutantes vivos na base (0/39) e mortos pelo caso da tabela com os casos (1/44 e 1/2464 cada); sondas negativas refeitas; 30 de 30 rodadas isoladas verdes; gate: `lint` 0, `typecheck` 0, `npm test` 2464/2464 com piso OK, `check:migrations` PASS. Status **InReview**. |
| 2026-12-14 | `@qa` (Quinn) | Gate **CONCERNS** (não bloqueante, sem iteração do `@dev`): AC1 a AC15 conferidos por execução; seis mutantes da tabela vivos na base e mortos pelo caso certo (1/44, 1/2464); 28 mutantes próprios, 23 mortos e 5 equivalentes ou declarados; `npm test` 2464/2464 com piso OK (sobre `c4a1944`: 2546); 30 de 30 rodadas; achados TEST-RF90-01 e TEST-RF90-02 (low) para a B-142. Status segue **InReview**. |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #164 mesclado (`d471b5f`); CI do PR run `49353033503` (cabeça `8b12d31`), tentativa 1: 11 jobs success e 1 skipped, 2550 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de job nem de teste; CI do `main`, run `49355013470`, tentativa 1, verde, 2550 testes, sem repetição; deployment de Production `8544057163` success. TEST-RF90-01 lido pelo orquestrador como frase verdadeira na sequência em que está escrita (sem volta ao `@dev`); a melhoria de redação foi para a linha B-142, criada no plano. |
