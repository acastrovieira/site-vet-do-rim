# REL-FIX-080 — Autoteste do React simulado: dois casos que faltam (render a mais quando `setState` e `renderizarDeNovo()` acontecem juntos; desmonte que roda só a primeira limpeza), só teste

**Status:** Done (2026-12-12; mesclada pelo PR #148, merge `8edb32e`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `48981802250` (`pull_request`, cabeça `37a6197`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2368 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **B-117** de `docs/plano-conclusao-2026-12.md:167`; achados **TEST-RF67-01** e **TEST-RF67-02** (severidade low) do gate `docs/qa/gates/REL-FIX-067-react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.yml` (mutantes `Q1` e `Q24`, sonda `s1`/`s2`, `closure_proposals.linha_nova_proposta`); story de origem `docs/stories/REL-FIX-067.react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.md` (Done, PR #133, merge `62dffd3`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,05 d** (a da linha B-117; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-067` (B-90), no `main`. Nenhuma outra. A `REL-FIX-069` (B-93) não toca no stub nem neste autoteste (a linha B-117 e a linha B-93 do plano dizem o mesmo).
**Numeração:** `REL-FIX-080` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `.aiox-core/`.** Muda **um** arquivo de teste: `web/tests/unit/support-componente-react-simulado.test.ts` (três casos novos no fim, depois da validação do `@po`; ver "Decisões do `@po`"). O stub (`web/tests/unit/support/componente/stubs/react.mjs`) **não muda**: está correto; falta prova que pegue uma regressão nele.
**Base da medição:** `origin/main` em `dbbffd5` (worktree `wt-b117`, branch `local/b117`), Node v22.23.5; `web/node_modules` por link. Medi tudo em **cópia** `git archive HEAD` fora da árvore (a árvore não recebeu mutante nem protótipo). `npm test` da base, **medido por mim** na cópia: **2364/2364**, "Piso de cobertura: OK.". Com o protótipo desta story na cópia: **2366/2366**, "Piso de cobertura: OK.", `lint` e `typecheck` com exit 0.

## Problema

### Em linguagem simples (para o dono)

Os testes de alguns componentes da tela rodam o componente dentro de um "React de mentira" (`stubs/react.mjs`), que imita o ciclo de vida do React real sem navegador. Como um teste que depende de um instrumento errado engana quem o lê, esse React de mentira tem um teste só dele (o "autoteste"). A auditoria da `REL-FIX-067` achou duas coisas que o instrumento promete e o autoteste não confere:

1. **Refazer a tela a mais.** O React junta várias mudanças do mesmo instante num refazer só. O de mentira promete o mesmo e tem uma conferência para isso. Se alguém apagar essa conferência, nada falha, e a tela é refeita **uma vez a mais** quando uma mudança de estado e um refazer pedido por fora acontecem juntos. Hoje nenhum teste depende disso; um teste futuro herdaria a divergência sem ver.
2. **Limpeza no fechamento.** Quando o componente é fechado, cada efeito que deixou uma "limpeza" (cancelar um download, soltar um ouvinte) tem de rodar a sua. O autoteste só usa **um** efeito com limpeza; se o instrumento passasse a rodar só a primeira e esquecesse as outras, nada falharia, e um teste de componente com dois efeitos com limpeza deixaria de ver a segunda.

O conserto é **dois casos curtos** no autoteste, um para cada. Nenhum defeito existe hoje: o stub faz as duas coisas certas.

Na validação, o `@po` achou mais duas falhas possíveis do mesmo instrumento, na mesma região, que nem os dois casos pegariam: (a) uma mudança de estado pedida dentro de um efeito logo na abertura do componente seria perdida (a tela não seria refeita); (b) uma mudança de estado pedida durante o fechamento deixaria de ser contada como "mudança depois de fechado", que é justamente o que os testes usam para flagrar esse erro. Um **terceiro caso curto** pega as duas.

### No código (conferido em `dbbffd5`)

- **TEST-RF67-01.** `web/tests/unit/support/componente/stubs/react.mjs:46-53`: `agendarRender` marca `renderAgendado` e enfileira uma microtarefa; a microtarefa, em `:50`, faz `if (!instancia.renderAgendado || !instancia.montado) return`. O `renderizar()` limpa a flag (`:93`), então um render síncrono (`montar` em `:119` ou `renderizarDeNovo()` em `:109-112`) cancela o render agendado. O cabeçalho promete isso (`:8-11`: "A microtarefa não renderiza ... nem se um render síncrono já aconteceu"; "`renderizarDeNovo()` seguem síncronos e limpam o agendamento"). Nenhum caso do autoteste faz um `setState` e um `renderizarDeNovo()` no mesmo instante: o `renderizarDeNovo()` do caso 1 (`web/tests/unit/support-componente-react-simulado.test.ts:45`) vem **antes** de qualquer `setState`; o caso 3 (`:87-114`) só usa `setState`; o caso 4 (`:116-137`) desmonta.
- **TEST-RF67-02.** `react.mjs:113-118`: `desmontar()` põe `montado = false` e percorre `instancia.hooks` (`:115-117`), rodando a `limpeza` de todo `useEffect` que a tem. O autoteste só chama `desmontar()` em dois casos: o caso 1 (`:53-54`), com **um** efeito (`:33-38`, uma limpeza), e o caso 4 (`:126`), sem efeito. O caso 2 (`:57-85`) tem dois efeitos, mas não chama `desmontar()`.

## Estado de hoje, medido

Cópia `git archive HEAD` de `dbbffd5` (`/tmp/claude-0/s/720494000742/scratchpad/sm-b117/mut`), um mutante por vez, aplicado por substituição de trecho **único** (contagem 1 conferida por script), arquivo restaurado depois. "Quatro arquivos" = os quatro que o gate da `REL-FIX-067` rodou: `lab-export-download-links.test.ts` (6), `lab-export-download-links-comportamento.test.ts` (15), `use-accessible-dialog-foco-inicial.test.ts` (9) e o autoteste (5), **35** testes na base.

| Mutante (no `react.mjs`) | Quatro arquivos, suíte de hoje | Prova do defeito |
|---|---|---|
| **Q1** (TEST-RF67-01): `:50` vira `if (!instancia.montado) return` (guarda mantida, conferência da flag tirada) | **35/35 passam (vivo)** | com um teste de sonda (`setState(1)`, `renderizarDeNovo()`, `await`): `renders` **3** onde o React dá **2** |
| **Q24** (TEST-RF67-02): `:116` roda `hook.limpeza()` e dá `break` | **35/35 passam (vivo)** | com um teste de sonda de dois efeitos com limpeza: só a primeira limpeza no registro |
| Q27 (extra): laço do desmonte em ordem inversa (`[...instancia.hooks].reverse()`) | **35/35 passam (vivo)** | as limpezas rodam na ordem inversa da declaração |

Dos quatro arquivos, **só três usam o stub**: o autoteste (`support-componente-react-simulado.test.ts:20`), `lab-export-download-links-comportamento.test.ts` e `use-accessible-dialog-foco-inicial.test.ts` (os dois por `support/componente/componente.ts`, que importa o stub em `:32`); são 5 + 15 + 9 = **29** testes. O quarto, `lab-export-download-links.test.ts`, usa o React **real** (`support/render/render.ts:8-9`, `react-dom/server`) e só entrou na rodada do gate por ser do mesmo componente; Q1 e Q24 passam nele por não o tocarem (ver "Divergência com a linha B-117"). O `support/characterization/` tem **stub próprio** (`tsx-harness-hooks.mjs:19`, `harness.ts:15`) e não é afetado.

Totais de hoje (medidos na cópia): autoteste **5/5** (156 linhas), quatro arquivos **35/35**, `npm test` **2364/2364**, "Piso de cobertura: OK.".

## Proposta

Três casos novos **no fim** do autoteste (depois do caso 5, `:139-156`), por acréscimo (os casos (6) e (7) do `@sm`; o caso (8) acrescentado pelo `@po`, ver "Validação do `@po`"); nenhum caso existente muda. O **stub não muda** (esperado e confirmado: os dois casos passam no stub de hoje). Texto escrito e medido na cópia; o `@dev` copia e ajusta só o que o `lint` pedir. Esperados escritos à mão, comparação por igualdade, só `node:*` e o stub, como o resto do arquivo; usam `Setter` e `proximaVolta` que o arquivo já declara (`:17`, `:6`).

```ts
test('REL-FIX-080 AC1 (6): setState e renderizarDeNovo() no mesmo instante fazem um render só; a microtarefa agendada não renderiza de novo', async () => {
  let mudar: Setter<number> = () => {}
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  mudar(1)
  m.renderizarDeNovo()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)

  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)
})

test('REL-FIX-080 AC2 (7): o desmonte roda a limpeza de todos os efeitos, na ordem, e pula o efeito sem limpeza', () => {
  const registro: string[] = []
  function Componente() {
    stub.useEffect(() => () => {
      registro.push('limpeza:a')
    }, [])
    stub.useEffect(() => {
      registro.push('efeito:b')
    }, [])
    stub.useEffect(() => () => {
      registro.push('limpeza:c')
    }, [])
    return null
  }

  const m = stub.montar(Componente)
  assert.deepEqual(registro, ['efeito:b'])

  m.desmontar()
  assert.deepEqual(registro, ['efeito:b', 'limpeza:a', 'limpeza:c'])
})

test('REL-FIX-080 AC3 (8): setState num efeito da montagem renderiza depois da microtarefa; setState na limpeza do desmonte é contado e não renderiza', async () => {
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    stub.useEffect(() => {
      setValor(1)
      return () => {
        setValor(2)
      }
    }, [])
    return valor
  }

  const m = stub.montar(Componente)
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)

  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)

  m.desmontar()
  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)
  assert.equal(m.setStateDepoisDoDesmonte, 1)
})
```

Por que cada caso é do tamanho que é:

- **Caso (6).** Antes do `await`, o render síncrono já aconteceu (`renders` 2, `arvore` 1): isso vale com ou sem Q1. O defeito aparece **depois** do `await`: com Q1 a microtarefa agendada pelo `setState` renderiza de novo (`renders` **3**, mensagem `3 !== 2`). Um `setState` com `renderizarDeNovo()` **antes** ou **depois** do `await` não pega Q1; tem de ser no mesmo instante.
- **Caso (7).** O efeito do meio (`b`) **não devolve limpeza**: assim o caso mata também o `break` ao primeiro efeito sem limpeza (Q25) e a ordem inversa (Q27), além de Q24. Três efeitos com lista `[]`, que rodam uma vez na montagem; o `efeito:b` no registro prova que o efeito do meio rodou e não deixou limpeza.
- **Caso (8)** (do `@po`). O `setState` acontece **durante** um render síncrono (no efeito da montagem, que roda dentro de `renderizar()`, `react.mjs:104-107`) e **durante** o desmonte (na limpeza). Mata PO1 (a flag limpa no fim do render, depois dos efeitos: o render agendado pelo efeito é descartado, `renders` fica 1, mensagem `1 !== 2`) e PO2 (o desmonte roda as limpezas antes de `montado = false`: o `setState` da limpeza não é contado, `0 !== 1`). Os dois são o reverso dos casos (6) e (7): o (6) prova que o render síncrono cancela o agendamento feito **antes** dele; o (8), que não cancela o feito **dentro** dele; o (7) prova que todas as limpezas rodam; o (8), que rodam já com a instância desmontada.

### Medição dos casos propostos (cópia de `dbbffd5`, protótipo no fim do autoteste)

Autoteste isolado, `node --experimental-strip-types --test tests/unit/support-componente-react-simulado.test.ts`:

| Stub | Autoteste (7) | Quatro arquivos (37) | O que cai |
|---|---|---|---|
| de hoje (sem mutante) | **7/7** | **37/37** | nada |
| Q1 | 6/7 | 36/37 | só o caso (6): `3 !== 2` |
| Q24 | 6/7 | 36/37 | só o caso (7) |
| Q25 (`break` ao primeiro efeito sem limpeza) | 6/7 | 35/37 | o caso (7) (mais 1 de outro arquivo: já caía antes, 34/35) |
| Q26 (desmonte sem conferir `typeof hook.limpeza`) | — | 27/37 | o caso (7) (já caía antes: 26/35, em 9 testes dos três arquivos que usam o stub) |
| Q27 (ordem inversa) | 6/7 | 36/37 | só o caso (7) (**vivo hoje**, 35/35) |
| Q28 (a limpeza roda duas vezes) | 5/7 | 35/37 | o caso 1 e o caso (7) (já caía antes: 33/35) |

Totais com o protótipo na cópia: arquivo 156 → 197 linhas; `npm test` **2366/2366** (2364 + 2), "Piso de cobertura: OK."; `lint` exit 0; `typecheck` exit 0.

Refeito pelo `@po` em cópia própria de `10b2ebe` com os **três** casos (arquivo 156 → 224 linhas): autoteste **8/8**, quatro arquivos **38/38**; `npm test` da raiz da cópia **2367/2367** (2364 + 3; base 2364 do `@sm`, não refeita pelo `@po`), "Piso de cobertura: OK.", `skipped 0`; `lint` exit 0; `typecheck` exit 0. Tabela completa dos mutantes em "Validação do `@po`".

## Mutantes que `@dev` e `@qa` devem matar

Cada um por substituição de trecho único (contagem 1 conferida), na cópia, arquivo restaurado depois; "morto" = pelo menos um teste vermelho nos quatro arquivos. Contagens do `@sm`.

| # | Mutante (no `react.mjs`) | Hoje | Com os dois casos | Quem mata |
|---|---|---|---|---|
| **Q1** | `:50` sem `!instancia.renderAgendado ||` | vivo (35/35) | **morto, 1** | caso (6); **obrigatório** (AC4) |
| **Q24** | `:116` com `{ hook.limpeza(); break }` | vivo (35/35) | **morto, 1** | caso (7); **obrigatório** (AC4) |
| Q27 | laço do desmonte em ordem inversa | vivo (35/35) | morto, 1 | caso (7); **obrigatório** (AC4, D1) |
| Q25 | `break` ao primeiro efeito sem limpeza | morto, 1 | morto, 2 | caso (7) mais o que já matava |
| Q26 | `hook.limpeza()` sem `typeof` | morto, 9 | morto, 10 | caso (7) mais o que já matava |
| Q28 | `hook.limpeza(); hook.limpeza()` | morto, 2 | morto, 2 | caso 1 e caso (7) |
| **PO1** (`@po`) | `renderizar()` limpa `renderAgendado` **no fim** (depois do laço dos efeitos, `:104-107`) em vez de no começo (`:93`) | vivo (35/35; e 37/37 com os casos (6) e (7)) | **morto, 1** | caso (8), `1 !== 2`; **obrigatório** (AC4) |
| **PO2** (`@po`) | `desmontar()` põe `montado = false` **depois** do laço das limpezas (`:114` vai para depois de `:117`) | vivo (35/35; e 37/37 com os casos (6) e (7)) | **morto, 1** | caso (8), `0 !== 1`; **obrigatório** (AC4) |

Contagens de PO1 e PO2 e a coluna "Com os dois casos" delas: do `@po`, refeitas em cópia; com os três casos, Q1, Q24, Q27, Q25 e Q28 caem pelos mesmos casos da tabela (medido pelo `@po`). O `@qa` refaz Q1, Q24, Q27, PO1 e PO2 nos quatro arquivos e no `npm test` inteiro, e tenta ao menos um mutante próprio (por exemplo o `renderizar()` sem limpar a flag, que o gate da `REL-FIX-067` deu como morto, `Q2`, em 9 testes; **não refeito por mim**).

## Critérios de Aceitação

1. **AC1.** O autoteste ganha o caso **(6)**: `setState` e `renderizarDeNovo()` no mesmo instante, `await`, e `renders` 2 e `arvore` com o valor novo depois da microtarefa (texto da seção "Proposta", ajustável só no que o `lint` pedir).
2. **AC2.** O autoteste ganha o caso **(7)**: três efeitos com lista `[]` (limpeza, sem limpeza, limpeza), e o registro depois de `desmontar()` mostra as duas limpezas, **em ordem** (D1), e o efeito do meio só no `efeito:b` da montagem (texto da seção "Proposta").
3. **AC3.** O autoteste ganha o caso **(8)** (do `@po`): um `useState` e um efeito com lista `[]` que faz `setState(1)` e devolve uma limpeza que faz `setState(2)`; depois de `montar`, `renders` 1 e `arvore` 0; depois do `await`, `renders` 2 e `arvore` 1; depois de `desmontar()` e `await`, `renders` 2, `arvore` 1 e `setStateDepoisDoDesmonte` 1 (texto da seção "Proposta").
4. **AC4.** **Os mutantes morrem.** Q1 derruba o caso (6); Q24 e Q27 derrubam o caso (7); PO1 e PO2 derrubam o caso (8); cada um com pelo menos 1 teste vermelho nos quatro arquivos (esperado 37/38 em cada); com o stub de hoje, 38/38.
5. **AC5.** Nenhum teste existente é removido, pulado (`skip`, `todo`, `only`) nem afrouxado: `git diff` do arquivo só tem linhas `+` (os casos novos, com a linha em branco que os separa); os 5 nomes `REL-FIX-067 AC2 (1)` a `(5)` seguem iguais e os 29 testes dos três arquivos que usam o stub e os 6 do quarto passam sem edição.
6. **AC6.** O total só cresce: autoteste **5 → 8**; quatro arquivos **35 → 38**; `npm test` **2364 → 2367** (base + 3; se o `main` andar antes, o `@dev` mede de novo a base e o total é base + 3).
   - *Anotação do `@po`, 2026-12-12 (COND-RF80-02):* reforço (9) aceito; os totais valem **base + 4**: autoteste **5 → 9**, quatro arquivos **35 → 39**, três que usam o stub **29 → 33**, `npm test` **2364 → 2368** (ou a base do `main` + 4). Texto acima mantido como histórico; ver "Decisão do `@po` sobre o gate".
7. **AC7.** `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." e `skipped 0`.
8. **AC8.** **Nada fora do arquivo de teste e da story:** `git diff --stat origin/main -- web/src web/tests/unit/support .github .aiox-core supabase docs/plano-conclusao-2026-12.md docs/STATUS.md` vazio; o `stubs/react.mjs` e o `componente.ts` não mudam.
9. **AC9.** Sem caractere invisível, de controle bidirecional ou de uso privado nas linhas acrescentadas; sem `console.`; só `node:assert/strict`, `node:timers/promises`, `node:test` e o stub (os imports já do arquivo); dados sintéticos (nenhum dado pessoal ou clínico).
10. **AC10.** O gate de saída da story: o `@qa` escreve o gate e a seção QA Results; o `@dev` registra a base medida, o vermelho dos mutantes e o verde no Dev Agent Record.

## Tarefas (ordem TDD)

- [x] **T1.** Ler `web/AGENTS.md`, o gate da `REL-FIX-067` (achados e `closure_proposals`) e o cabeçalho do stub. Medir a base: autoteste (5), quatro arquivos (35) e `npm test` da raiz (esperado 2364, ou o que o `main` tiver); registrar.
- [x] **T2.** Em cópia (`git archive HEAD` fora da árvore, `web/node_modules` por link), aplicar **Q1**, **Q24**, **Q27**, **PO1** e **PO2** ao stub e confirmar que ficam vivos (35/35) na suíte de hoje. É a prova de que os casos faltam.
- [x] **T3.** Escrever o caso **(6)** no fim do autoteste; rodar contra o stub de hoje (verde) e contra Q1 (vermelho, `3 !== 2`).
- [x] **T4.** Escrever o caso **(7)** no fim do autoteste; rodar contra o stub de hoje (verde) e contra Q24, Q25 e Q27 (vermelho).
- [x] **T4b.** Escrever o caso **(8)** depois do (7); rodar contra o stub de hoje (verde) e contra PO1 (`1 !== 2`) e PO2 (`0 !== 1`) (vermelho).
- [x] **T5.** Refazer **todos** os mutantes da tabela, um por vez, nos quatro arquivos; registrar contagens e testes que caíram; restaurar o stub depois de cada um.
- [x] **T6.** Conferir AC5, AC8 e AC9: `git diff` só `+` no arquivo de teste; `git diff --stat` dos protegidos vazio; varredura de caracteres invisíveis.
- [x] **T7.** Da raiz: `npm run lint`, `npm run typecheck` e `npm test`; registrar os totais e "Piso de cobertura: OK.".
- [x] **T8.** Preencher Dev Agent Record e File List; marcar os checkboxes; Status Draft → Ready for Review só depois do `@po` ter posto Ready.

## Riscos

1. **Caso (6) depende da ordem de `setState` e `renderizarDeNovo()`.** Se alguém inverter (`renderizarDeNovo()` primeiro), o caso deixa de pegar Q1 (o `setState` agendaria depois do render síncrono, e o render do `await` seria legítimo). Mitigação: o nome do caso diz "no mesmo instante" e a ordem fica no texto exato; o `@qa` confere que Q1 derruba o caso.
2. **Caso (7) fixa a ordem das limpezas** (`limpeza:a` antes de `limpeza:c`). É a ordem de hoje do stub (`instancia.hooks` do primeiro ao último, `react.mjs:115`); se um dia o stub passar a rodar na ordem inversa de propósito (a do React real no desmonte **não foi conferida** aqui), o caso cai e a story que mudar o stub troca o esperado. Ver D1.
3. **Fim do arquivo.** O arquivo é pequeno (156 linhas) e só a `REL-FIX-067` o tocou; conflito de rebase improvável, mas outra story que acrescente casos no fim dá conflito trivial.
4. **Contagem do `npm test` anda com o `main`.** 2364 é a de `dbbffd5`; o AC6 usa "base + 3" para não depender dela.
5. **Quarto arquivo do gate.** Quem conferir "quatro arquivos" pelo `import` do stub acha três (ver "Divergência"); o `@qa` roda os quatro para manter a conta do gate da `REL-FIX-067` (35 → 38) e registra também a dos três que usam o stub (29 → 32) (D2).
6. **Caso (8) e regra de lint de `setState` em efeito.** O `lint` de hoje não reclama (medido pelo `@po`, exit 0: o `stub.useEffect` não é lido como hook do React). Se uma regra nova passar a reclamar, o `@dev` ajusta só a forma (por exemplo, `setValor` por uma variável de fora, como nos casos 1 e 3), sem mudar os esperados.

## Fora de escopo

- **Qualquer mudança no `stubs/react.mjs`, em `componente.ts` ou em `componente-hooks.mjs`.** O stub está correto; se o `@dev` achar defeito no stub, abre achado, não conserta aqui.
- **Os mutantes D3a e D3b da `REL-FIX-067`**, declarados equivalentes pelo `@po` e pelo `@qa` (stub sem a guarda `if (instancia.renderAgendado) return`; componente sem `controllerRef.current = null`). Não entram.
- **`web/tests/unit/support/characterization/`**: stub próprio, não tocado.
- **Ampliar o stub** (`useMemo`, ícones, import relativo sem extensão, que a `REL-FIX-069` descreve como possível trabalho futuro) e qualquer outro caso do autoteste (lote com mais de dois `setState`, `useRef`, ordem de hooks): já cobertos pelos casos 1 a 5 ou sem achado.
- **`web/src`, `.github/`, `supabase/`, `.aiox-core/`, plano, `STATUS.md`, gates de outras stories.** Quem põe a linha B-117 em "Implementada" e em "Concluída" é o orquestrador, depois do gate e do merge.

## Não conferido (registro do `@sm`)

- **O React real**: a ordem em que ele roda as limpezas dos efeitos no desmonte e o número exato de renders do real para `setState` junto de um render externo **não foram conferidos** por execução (o stub é o objeto do teste; os esperados são os que o cabeçalho do stub promete e os que o gate da `REL-FIX-067` mediu na sonda). A comparação com o real fica para quem decidir mudar o stub.
- **`npm run lint`, `typecheck` e `npm test` da raiz do worktree** (só na cópia, com o protótipo; o `@dev` roda na árvore dele).
- **Mutantes não refeitos:** Q2, Q3, Q4, Q5, Q7, Q15, Q16, Q22 e os da `REL-FIX-067` (S05, S06, L1, L2): as contagens são as do gate do `@qa` da `REL-FIX-067` e não dependem destes casos (estes só acrescentam). O `@qa` pode reconfirmar.
- **CI do PR**, rebase, PR e merge (a cargo do orquestrador e do `@devops`); E2E (não se aplica); CodeRabbit (CLI só no WSL do dono).
- **O caso (7) com efeitos que dependem de `deps` diferentes de `[]`:** não medido; o caso 1 já cobre efeito com lista que muda.
- **Se o `lab-export-download-links.test.ts` (6 testes, React real) deve mesmo contar entre os "quatro arquivos":** não conferi por que o gate da `REL-FIX-067` o incluiu (a leitura mostra que ele não importa o stub); mantive a conta do gate por prudência (ver D2).

## Invariantes respeitados

- **Só teste** (Art. III, story-driven; V, qualidade primeiro; IV, sem invenção: cada afirmação tem arquivo:linha ou medição). Nada em produção, nada em `web/src`, nenhuma migration, nenhum workflow (invariantes 1 a 4 do `CLAUDE.md`: não se aplicam; não há dado, rota, service role nem cron).
- **Sem PII** (invariante 7): os casos usam números e letras sintéticos (`'limpeza:a'`, `0`, `1`); sem log novo; o repositório é público.
- **Nenhuma calculadora clínica** (invariante 5) e nada em produção (invariante 6).
- **Framework:** nada em `.aiox-core/`; nenhum teste existente afrouxado.

## File List

Prevista:

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support-componente-react-simulado.test.ts` | **M** (três casos novos no fim: `REL-FIX-080 AC1 (6)`, `REL-FIX-080 AC2 (7)` e `REL-FIX-080 AC3 (8)`; só linhas `+`) |
| `docs/stories/REL-FIX-080.autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.md` | esta story (A, depois M pelo `@po`, `@dev` e `@qa`) |
| `docs/qa/gates/REL-FIX-080-*.yml` | A, pelo `@qa` |

Nenhum outro arquivo.

Real (`@dev`):

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support-componente-react-simulado.test.ts` | **M**: casos `REL-FIX-080 AC1 (6)`, `AC2 (7)` e `AC3 (8)` (`3285845`) e `REL-FIX-080 reforço (9)` (`eff0dc3`); só linhas `+` (91) |
| `docs/stories/REL-FIX-080.autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.md` | **M**: Status, tarefas, Dev Agent Record, File List, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — O caso (7) confere a ordem das limpezas (`limpeza:a` antes de `limpeza:c`)?** Proposta: **sim**. Motivo: é o comportamento de hoje do stub (`react.mjs:115`, do primeiro hook ao último), o caso 1 do autoteste já confere ordem (`:54`), e é o que mata Q27 (vivo hoje) sem custo extra. Contra: fixa uma ordem que o cabeçalho do stub não promete por escrito (`:13-14` só diz "no desmonte, roda as limpezas"); mitigação: o cabeçalho do stub não é editado (AC7); a ordem fica registrada só no caso e nesta decisão. Se o `@po` preferir não fixar a ordem, trocar o esperado por comparação sem ordem (ordenar o registro) e aceitar Q27 vivo.
- **D2 — Quantos arquivos o `@qa` roda para a conta "35 → 37"?** Proposta: **os quatro do gate da `REL-FIX-067`**, mesmo que só três usem o stub. Motivo: mantém a conta comparável com o gate de origem (35) e custa um arquivo de 6 testes; a divergência fica registrada nesta story e a linha B-117 pode ser corrigida para "três arquivos" quando o orquestrador a fechar.
- **D3 — Nome dos casos.** Proposta: **`REL-FIX-080 AC1 (6)` e `REL-FIX-080 AC2 (7)`**, continuando a numeração de dentro do arquivo (casos 1 a 5 são `REL-FIX-067 AC2 (n)`). Motivo: rastreia cada caso à story que o criou e o número `(6)`, `(7)` não colide com os cinco. Alternativa: `REL-FIX-067 AC2 (6)`/`(7)`, que esconde a origem.
- **D4 — Um ou dois casos?** Proposta: **dois** (um por achado, como a linha B-117 pede: "um caso curto no autoteste para cada"). Motivo: cada achado tem mutante e sonda próprios; juntar esconderia qual caiu.
- **D5 — Estimativa.** Proposta: **manter 0,05 d** (a da linha). Motivo: o texto dos dois casos já está escrito e medido; o trabalho do `@dev` é copiar, refazer seis mutantes e rodar o gate. Palpite, não medido.

## Divergência entre a linha B-117 do plano e o código

1. A linha diz que a microtarefa sem a flag "passa nos quatro arquivos". Confirmado por execução (35/35 nos quatro), **mas só três deles usam o stub** (autoteste, `lab-export-download-links-comportamento.test.ts`, `use-accessible-dialog-foco-inicial.test.ts`; 29 testes). O quarto, `lab-export-download-links.test.ts` (6), usa o React real (`support/render`) e passa por não ser tocado. A conta do gate da `REL-FIX-067` (35) está certa como "os quatro arquivos que o gate rodou"; só a leitura "que usam o stub" é imprecisa. Sem efeito no critério da linha.
2. O resto da linha confere: render a mais com `setState` e `renderizarDeNovo()` no mesmo instante (3 em vez de 2), desmonte que só roda a primeira limpeza passando (35/35), autoteste com um único efeito com limpeza e `desmontar()` (`:33-38`, `:53-54`), nada em `web/src`, fora da B-93. A estimativa e a dependência (B-90, no `main`) conferem.

## Validação do `@sm` (`story-draft-checklist`)

| Ponto | Resultado |
|---|---|
| Objetivo e valor claros, problema em linguagem simples e no código (arquivo:linha de `dbbffd5`) | OK |
| Relação com o plano (B-117, `:167`) e dependência (B-90 no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API, workflow | OK |
| Referências com seção (gate `TEST-RF67-01`/`02`, `Q1`, `Q24`, sondas `s1`/`s2`; story `REL-FIX-067`) | OK |
| Autocontida: texto exato dos dois casos, mutantes e totais medidos em cópia | OK |
| Casos de borda: efeito sem limpeza no meio (Q25, Q26), ordem (Q27), ordem do `setState` e do `renderizarDeNovo()` (risco 1) | OK |
| Teste: verde no stub de hoje (7/7, 37/37), vermelho com Q1 e Q24 (36/37 cada), `npm test` 2366/2366 | OK |
| Sem invenção (Art. IV): o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D5 do `@po`; estimativa não medida; React real não comparado |

`[AUTO-DECISION]` Caso (7) com um efeito sem limpeza no meio → motivo: mata também Q25 e Q27 sem caso extra (medido).
`[AUTO-DECISION]` Conta "35 → 37" mantém os quatro arquivos do gate → motivo: comparabilidade com a `REL-FIX-067` (D2).
`[AUTO-DECISION]` Stub não muda → motivo: os dois casos passam no stub de hoje (7/7, 37/37, medido).

## Validação do `@po`

Pax (`@po`), 2026-12-12, task `validate-next-story` em modo YOLO. Medido em cópia própria `git archive` de `10b2ebe` (`/tmp/claude-0/s/720494000742/scratchpad/po-b117/copia`, `web/node_modules` por link), Node v22.23.5; um mutante por vez, substituição de trecho com contagem 1 conferida por script, stub restaurado e conferido por `cmp` no fim. A árvore do worktree não recebeu mutante nem protótipo.

### O que conferi por leitura e por execução

| Afirmação da story | Resultado |
|---|---|
| Autoteste 5/5 e quatro arquivos 35/35 hoje | **Confere** (6 + 15 + 9 + 5) |
| Q1 (`react.mjs:50` sem `!instancia.renderAgendado ||`) vivo hoje | **Confere**, 35/35 |
| Q24 (`react.mjs:116` com `{ hook.limpeza(); break }`) vivo hoje | **Confere**, 35/35 |
| Q27 (ordem inversa) vivo hoje | **Confere**, 35/35 |
| Casos (6) e (7) passam no stub de hoje | **Confere**, 7/7 e 37/37 |
| Q1 derruba só o caso (6); Q24 e Q27 só o caso (7) | **Confere**, 36/37 cada |
| Q25 já caía antes (1 teste de `use-accessible-dialog-foco-inicial.test.ts`) e o caso (7) soma 1 | **Confere**, 34/35 e 35/37 |
| Divergência: só três dos "quatro arquivos" usam o stub | **Confere**: importam `stubs/react.mjs` o autoteste (`:20`) e `support/componente/componente.ts` (`:32`), usado por `lab-export-download-links-comportamento.test.ts` e `use-accessible-dialog-foco-inicial.test.ts`; `lab-export-download-links.test.ts` importa `support/render/render.ts` (React real, `:8-9`); `support/characterization/` carrega o stub próprio. O gate da `REL-FIX-067` (`:38-42`) diz que rodou os quatro e chama o `use-accessible-dialog` de "o outro consumidor do stub". |
| Texto dos casos (6) e (7) na story igual ao medido | **Confere** (`diff` do bloco da story contra o arquivo medido: igual) |
| Q26 e Q28, `npm test` 2364 da base | **Não refeitos** pelo `@po` (contagens do `@sm`) |

### Ataque aos casos propostos

Mutantes do `@po` na mesma região (agendamento da microtarefa e desmonte), cada um contra o autoteste de hoje, contra os casos (6) e (7) e contra os três casos:

| # | Mutante (no `react.mjs`) | Hoje (35) | Com (6) e (7) (37) | Com (6), (7) e (8) (38) |
|---|---|---|---|---|
| **PO1** | flag limpa no **fim** de `renderizar()` (depois dos efeitos) em vez do começo | vivo | **vivo** | morto, 1, caso (8) `1 !== 2` |
| **PO2** | `desmontar()` marca `montado = false` **depois** das limpezas | vivo | **vivo** | morto, 1, caso (8) `0 !== 1` |
| PO3 | flag limpa só na microtarefa (o render síncrono não limpa) | vivo | morto, caso (6) | morto, caso (6) |
| PO4 | desmonte roda só a **última** limpeza | vivo | morto, caso (7) | morto, caso (7) |
| PO5 | desmonte pula o hook 0 (`hooks.slice(1)`) | vivo | morto, caso (7) | morto, caso (7) |
| PO6 | microtarefa sem conferir `montado` | morto, autoteste 4 | morto | morto |
| PO7 | `renderizar()` não limpa a flag; a microtarefa confere e limpa | vivo | morto, caso (6) | morto, caso (6) |
| Q2 | `renderizar()` não limpa a flag | morto, 9 | morto, 10 | morto, 10 |

**PO1 e PO2 sobreviviam aos dois casos.** Os dois são plausíveis (mover uma linha no mesmo bloco) e têm efeito real nos testes de componente: com PO1, um `setState` feito num efeito da montagem (padrão comum, por exemplo "carregando") nunca refaz a árvore; com PO2, um `setState` na limpeza deixa de ser contado em `setStateDepoisDoDesmonte`, que é o contador que os testes de componente usam para flagrar `setState` depois do desmonte. Solução mais simples medida: **um caso (8)** de 26 linhas, com um único componente, que mata os dois (texto na "Proposta", AC3). Com os três casos, todos os mutantes acima e Q1, Q24, Q25, Q27 morrem; 38/38 no stub de hoje; `npm test` 2367/2367, "Piso de cobertura: OK.", `skipped 0`; `lint` e `typecheck` exit 0 (medido na cópia).

**Limite declarado (sem pendência):** não ataquei o resto do stub (`useRef`, ordem de hooks, `depsMudaram`, `Object.is` do setter); está fora da região do achado e os mutantes de lá foram medidos pelo gate da `REL-FIX-067`. `queueMicrotask` trocado por `setTimeout` é o Q4 do gate (morto, 9; não refeito).

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e estrutura | OK no padrão das stories `REL-FIX` (Status, Origem, Executor, AC, Tarefas, File List, Dev Agent Record, QA Results, Change Log); executor `@dev`, gate `@qa`, diferentes |
| 2 | Arquivos e caminhos | OK: um arquivo de teste, caminhos e linhas conferidos em `10b2ebe` |
| 3 | UI | N/A (só teste) |
| 4 | Critérios de aceitação | OK **depois do ajuste**: faltava o que mata PO1 e PO2 (AC3 novo, AC4 com cinco mutantes obrigatórios) |
| 5 | Instruções de teste | OK: texto exato, esperados, mutantes por substituição única, totais "base + 3" |
| 6 | Segurança | OK: só teste, dados sintéticos, sem log, sem PII, nada em `web/src` |
| 7 | Tarefas | OK: ordem TDD (prova de vida dos mutantes antes, um caso por vez); T4b acrescentada |
| 8 | CodeRabbit | `coderabbit_integration.enabled: true` em `core-config.yaml`, mas a CLI só roda no WSL do dono; mesma prática das stories anteriores: não aplicável aqui, sem seção própria |
| 9 | Sem invenção | OK: afirmações centrais refeitas; o que não refiz está acima como não refeito; o React real não foi conferido |
| 10 | Pronta para o `@dev` | OK: autocontida, texto medido, nenhuma decisão aberta |

**Nota 9/10. Veredito: GO.** Ponto perdido: os dois casos do rascunho deixavam vivos dois mutantes plausíveis da mesma região (corrigido nesta validação com o caso (8)). Confiança alta.

## Decisões do `@po`

- **D1 — Conferir a ordem das limpezas no caso (7): sim.** Mata Q27 (vivo hoje) sem custo, e o caso 1 já confere ordem. A ordem do React real no desmonte **não foi conferida**; se um dia o stub mudar de ordem de propósito, a story que mudar troca o esperado.
- **D2 — Conta nos quatro arquivos do gate (35 → 38) e também nos três que usam o stub (29 → 32).** Os quatro mantêm a conta comparável com o gate da `REL-FIX-067`; os três são os que de fato medem o stub. O `@qa` registra as duas.
- **D3 — Nomes `REL-FIX-080 AC1 (6)`, `REL-FIX-080 AC2 (7)` e `REL-FIX-080 AC3 (8)`.** Rastreia cada caso à story e ao AC que o pede; o número entre parênteses continua a numeração do arquivo.
- **D4 — Três casos, não dois.** Um por achado, como a linha pede, mais o caso (8) do ataque do `@po`, que pega PO1 e PO2 num componente só. Juntar o (8) ao (6) ou ao (7) esconderia qual mecanismo caiu.
- **D5 — Estimativa mantida em 0,05 d.** O texto dos três casos está escrito e medido; o `@dev` copia, refaz sete mutantes obrigatórios e roda o gate. Palpite, não medido.

Os ACs foram renumerados: o antigo AC3 (mutantes) virou AC4 e os seguintes andaram uma posição; as referências do `@sm` a "AC3" e "AC7" nas suas propostas abaixo são da numeração antiga.

## Pendências registradas

Nenhuma. PO1 e PO2 entram nesta story (caso (8)); nada vai para linha nova do plano (B-123 não é usada).

## Texto proposto para o plano

O `@po` não edita o plano. Frase corrigida da linha B-117, item (1), para o orquestrador:

> (1) TEST-RF67-01 (low): a microtarefa de `web/tests/unit/support/componente/stubs/react.mjs` sem conferir a flag de agendamento passa nos quatro arquivos que o gate da `REL-FIX-067` rodou (três usam o stub; `lab-export-download-links.test.ts` usa o React real) e dá um render a mais quando um `setState` e um `renderizarDeNovo()` acontecem no mesmo instante;

E, no fim do texto da linha, para registrar o que o `@po` acrescentou:

> Na validação, o `@po` achou mais dois mutantes vivos na mesma região (flag limpa no fim do render, depois dos efeitos; `montado = false` depois das limpezas do desmonte); um terceiro caso curto mata os dois.

Critério da linha, se o orquestrador quiser alinhar: "Teste que falha com a microtarefa sem conferir a flag, com o desmonte que roda só a primeira limpeza, com a flag limpa no fim do render e com o desmonte que marca `montado` depois das limpezas, e passa no stub de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes".

## Dev Agent Record

Dex (`@dev`), 2026-12-12, modo YOLO. Worktree `wt-b117`, branch `local/b117` sobre `1ab2135` (story validada; `origin/main` `dbbffd5`), Node v22.23.5, `web/node_modules` por link. Mutantes e protótipos só em cópia `git archive` de `1ab2135` fora da árvore (`/tmp/claude-0/s/720494000742/scratchpad/dev-b117/copia`); um mutante por vez, por substituição de trecho com contagem 1 conferida pelo script (`dev-b117/mutar.mjs`), stub restaurado depois de cada um e conferido por `cmp` no fim. A árvore do worktree nunca recebeu mutante.

### Commits

| Hash | Mensagem |
|---|---|
| `3285845` | `test(support): autoteste do React simulado ganha os casos (6), (7) e (8) [B-117]` (+68 linhas, 0 removidas) |
| `eff0dc3` | `test(support): reforço (9) no autoteste do React simulado: setState depois do desmonte [B-117]` (+23 linhas, 0 removidas; ver "Desvios") |
| (este) | `docs(story): REL-FIX-080 implementada, aguardando gate do @qa [B-117]` |

### Contagens do autoteste (`web/tests/unit/support-componente-react-simulado.test.ts`)

| Momento | Linhas | `test(` | `assert.` | Testes executados |
|---|---:|---:|---:|---|
| Antes (`1ab2135`) | 156 | 5 | 24 | 5/5 |
| Depois de `3285845` (casos 6 a 8, texto da "Proposta" sem ajuste) | 224 | 8 | 37 | 8/8 |
| Depois de `eff0dc3` (reforço 9) | 247 | 9 | 41 | 9/9 |

Quatro arquivos do gate da `REL-FIX-067`: **35/35** (base) → **38/38** (casos 6 a 8) → **39/39** (com o reforço). `npm test` da raiz: base **2364/2364** medida por mim na cópia de `1ab2135`, "Piso de cobertura: OK."; no worktree, depois dos dois commits de teste, **2368/2368** (base + 4), `skipped 0`, `todo 0`, "Piso de cobertura: OK.".

### Vermelho e verde

T2 (suíte de hoje, sem os casos novos, quatro arquivos): Q1, Q24, Q27, PO1 e PO2 **vivos, 35/35** cada (confere com o `@sm` e o `@po`).

Com os casos (6), (7) e (8) na cópia (38 testes nos quatro arquivos); stub de hoje **38/38**:

| Mutante | Resultado | Caso que cai | Mensagem |
|---|---|---|---|
| **Q1** | 37/38 | só o (6) | `3 !== 2` (`renders`) |
| **Q24** | 37/38 | só o (7) | `deepEqual` do registro (falta `limpeza:c`) |
| **Q27** | 37/38 | só o (7) | `deepEqual` do registro (ordem inversa) |
| **PO1** | 37/38 | só o (8) | `1 !== 2` (`renders`) |
| **PO2** | 37/38 | só o (8) | `0 !== 1` (`setStateDepoisDoDesmonte`) |

### Mutantes (todos, quatro arquivos, um por vez)

Coluna "hoje" = suíte de `1ab2135` (35); "(6)-(8)" = com os três casos (38); "com (9)" = com o reforço (39).

| # | Mutante (no `react.mjs`) | Hoje | (6)-(8) | Com (9) | Quem mata (casos novos) |
|---|---|---|---|---|---|
| Q1 | microtarefa sem conferir a flag | vivo | morto, 1 | morto, 1 | (6) |
| Q24 | desmonte: primeira limpeza e `break` | vivo | morto, 1 | morto, 1 | (7) |
| Q25 | desmonte: `break` no primeiro efeito sem limpeza | morto, 1 | morto, 2 | morto, 2 | (7) |
| Q26 | desmonte sem `typeof hook.limpeza` | morto, 9 | morto, 10 | morto, 10 | (7) |
| Q27 | desmonte em ordem inversa | vivo | morto, 1 | morto, 1 | (7) |
| Q28 | limpeza do desmonte roda duas vezes | morto, 2 | morto, 4 | morto, 4 | (7) e (8) |
| PO1 | flag limpa no fim de `renderizar()` | vivo | morto, 1 | morto, 1 | (8) |
| PO2 | `montado = false` depois das limpezas | vivo | morto, 1 | morto, 1 | (8) |
| PO3 | flag limpa só na microtarefa | vivo | morto, 1 | morto, 1 | (6) |
| PO4 | desmonte roda só a última limpeza | vivo | morto, 1 | morto, 1 | (7) |
| PO5 | desmonte pula o hook 0 | vivo | morto, 1 | morto, 1 | (7) |
| PO6 | microtarefa sem conferir `montado` | morto, 1 | morto, 1 | morto, 1 | — (caso 4) |
| PO7 | `renderizar()` não limpa; a microtarefa confere e limpa | vivo | morto, 1 | morto, 1 | (6) |
| Q2 | `renderizar()` não limpa a flag | morto, 9 | morto, 10 | morto, 10 | (6) |
| DEV1 | microtarefa: `||` vira `&&` | morto, 1 | morto, 2 | morto, 2 | (6) |
| DEV2 | setter depois do desmonte conta mas **não retorna** (chama a função de atualização e agenda) | vivo | **vivo** | morto, 1 | (9), `chamadas` `1 !== 0` |
| DEV3 | `desmontar()` sem `montado = false` | morto, 1 | morto, 2 | morto, 3 | (8) e (9) |
| DEV4 | `renderizar()` não roda a limpeza anterior antes do efeito | morto, 2 | morto, 2 | morto, 2 | — (casos 1 e 2) |
| DEV5 | `queueMicrotask` trocado por chamada síncrona | morto, 2 | morto, 4 | morto, 4 | (6) e (8) |
| DEV6 | `renderizarDeNovo()` restaura a flag depois do render | vivo | morto, 1 | morto, 1 | (6) |
| DEV7 | setter confere valor igual **antes** de conferir o desmonte | vivo | **vivo** | morto, 1 | (9) |
| DEV8 | `desmontar()` põe `renderAgendado = true` | vivo | vivo | vivo | **equivalente** (abaixo) |

Mortos com os três casos: Q1, Q24, Q25, Q26, Q27, Q28, PO1 a PO7, Q2, DEV1, DEV3 a DEV6. Vivos com os três casos: DEV2, DEV7 (mortos pelo reforço 9) e DEV8 (equivalente).

**DEV8 equivalente, justificado:** depois de `desmontar()`, `renderAgendado` só é lido em `agendarRender` (inalcançável: o setter retorna antes, em `react.mjs:33-36`) e na microtarefa (guardada por `!instancia.montado`, `:50`); `renderizar()` não roda mais (`renderizarDeNovo()` lança, `:110`). Nenhum caminho observável lê a flag depois do desmonte.

### Conferências (AC5, AC8, AC9)

- `git diff origin/main -- web/tests/unit/support-componente-react-simulado.test.ts`: **91 linhas `+`, 0 `-`**; os 5 nomes `REL-FIX-067 AC2 (1)` a `(5)` intactos.
- `git diff --stat origin/main -- web/src web/tests/unit/support .github .aiox-core supabase docs/plano-conclusao-2026-12.md docs/STATUS.md`: **vazio**; `stubs/react.mjs` igual ao original (`cmp`).
- Linhas acrescentadas: nenhum caractere de categoria Unicode `Cf`, `Co`, `Cs` ou de controle (varredura por script); nenhum `console.` nem `import` novo; dados sintéticos.

### Gate local (raiz do worktree, depois de `eff0dc3`)

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | **2368/2368**, `fail 0`, `skipped 0`, `todo 0`; `src/lib/**` linhas 95.06% (piso 93%), branches 94.40% (92%), funções 94.87% (92%); `src/app/api/**` linhas 93.95% (91%), branches 91.94% (84%), funções 95.12% (94%); "Piso de cobertura: OK." |
| `npm run check:migrations` | exit 0, "Migration integrity PASS: 45 active file(s)" |

`lint` e `typecheck` também rodaram com exit 0 depois de `3285845`, antes do reforço.

### Desvios em relação à story

1. **Caso (9) de reforço** (commit separado `eff0dc3`), fora dos três casos dos ACs: dois mutantes próprios do `@dev` na região do setter depois do desmonte (DEV2, DEV7) sobreviviam aos casos (6) a (8). O cabeçalho do stub (`react.mjs:9-10`) promete "Depois do desmonte, o `setState` é ignorado e contado"; o caso (9) confere essas duas coisas (valor igual também é contado; a função de atualização não é chamada). Efeito nos totais: autoteste **5 → 9** (AC6 diz 8), quatro arquivos **35 → 39** (AC6 diz 38), `npm test` base **+ 4** (AC6 diz + 3). `[AUTO-DECISION]` Mutante próprio vivo → reforço em commit separado (motivo: regra do orquestrador para esta story; o commit pode ser descartado sem afetar os casos 6 a 8 se o `@qa` ou o `@po` preferirem manter o escopo de três casos).
2. Nenhum ajuste no texto dos casos (6), (7) e (8): o `lint` não pediu mudança.

### Não conferido

- O React real (ordem das limpezas no desmonte, renders com `setState` junto de render externo, chamada da função de atualização depois do desmonte): não executado; os esperados são os que o cabeçalho do stub promete.
- O `npm test` com só os três casos (sem o reforço) no worktree: não rodado; medido só depois de `eff0dc3` (2368). O `@po` mediu 2367 com os três casos na cópia dele.
- CI do PR, rebase, push e merge (a cargo do `@devops`); E2E (não se aplica); CodeRabbit (CLI só no WSL do dono).
- Mutantes fora da região (useRef, ordem de hooks, `depsMudaram`, `Object.is` do setter) e os da `REL-FIX-067` (S05, S06, L1, L2, Q3 a Q22): não refeitos.

## QA Results

Quinn (`@qa`), 2026-12-12, task `qa-gate` em modo YOLO. Gate: `docs/qa/gates/REL-FIX-080-autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.yml`.

**Veredito: CONCERNS, não bloqueante.** AC1 a AC5 e AC7 a AC10 cumpridos; AC6 cumprido no sentido e excedido na letra (reforço (9): base + 4 em vez de base + 3), pendente de anotação do `@po` (COND-RF80-02).

Medido pelo `@qa` em cópias próprias `git archive` (`1ab2135`, `3285845` e a cabeça), `web/node_modules` por link; a árvore não recebeu mutante nem sonda.

| Conferência | Resultado |
|---|---|
| Escopo (`git diff 1ab2135..HEAD`) | Só o autoteste (91 linhas `+`, 0 `-`, um hunk) e a story; `stubs/react.mjs` igual (`cmp`); nada em `web/src`, `.github`, `package.json`, `supabase`, `.aiox-core`, plano, `STATUS.md` |
| Texto dos casos (6) a (8) | Igual ao bloco da "Proposta" (`diff` vazio) |
| Contagens do autoteste | 156 → 224 → 247 linhas; `test(` 5 → 8 → 9; `assert.` 24 → 37 → 41; executados 5 → 8 → 9 |
| Quatro arquivos / três que usam o stub | 35 → 38 → 39 / 29 → 32 → 33 |
| `npm test` | base 2364/2364; com os três casos 2367/2367; cabeça (worktree) **2368/2368**, `skipped 0`; `src/lib/**` linhas 95.06%, `src/app/api/**` linhas 93.95%; "Piso de cobertura: OK." |
| `lint`, `typecheck`, `check:migrations` | exit 0, exit 0, PASS (45 arquivos) |
| Q1, Q24, Q27, PO1, PO2 | vivos na base (35/35); mortos na cabeça (38/39), cada um só pelo caso certo ((6); (7); (7); (8); (8)); no `npm test` inteiro 2367/2368 |
| 20 repetições do autoteste | 20/20 verdes (9/9), nenhuma falha intermitente; os casos esperam com `setImmediate`, sem timer |
| Mutantes próprios (21) | 7 mortos (QA08, QA12, QA16 só pelos casos novos), 3 equivalentes provados, 6 vivos com achado low, 5 vivos info |

**Reforço (9):** testa a promessa escrita do stub (`react.mjs:9-10`, "ignorado e contado"); mata DEV2 e DEV7 de fato (vivos com os três casos, mortos só pelo (9)) e também o QA12 do `@qa`, achado de forma independente. É aumento de escopo pequeno (não é TEST-RF67-01 nem TEST-RF67-02), na mesma região do PO2. **Recomendação: manter `eff0dc3`**; os totais do AC6 ficam base + 4 (autoteste 9, quatro arquivos 39, três 33, `npm test` 2368) e isso exige anotação do `@po` (DOC-RF80-01, low; COND-RF80-02).

**Achados:** DOC-RF80-01 (low, reforço e AC6); TEST-RF80-01 (low, microtarefa não distinguida de tarefa: QA01, QA02); TEST-RF80-02 (low, limpeza de efeito sem lista no desmonte: QA06); TEST-RF80-03 (low, lista de dependências com mais de um item: QA15; `useAccessibleDialog.ts:37` usa dois); TEST-RF80-04 (low, `renderizarDeNovo()` depois do desmonte e `montado` antes da primeira limpeza em qualquer posição: QA17, QA10); INFO-RF80-01 e INFO-RF80-02. Os quatro TEST são fora do escopo da B-117, cada um morto por uma sonda curta medida (verde no stub de hoje); proposta de linha nova B-NN no gate.

**Condições:** COND-RF80-01 (CI do PR verde na cabeça mesclada, total do "Quality Gates" = base do `main` + 4, ou + 3 se `eff0dc3` sair, e "Piso de cobertura: OK."); COND-RF80-02 (anotação do `@po` no AC6 ou descarte de `eff0dc3`).

**Não executado:** CI do PR; texto das mensagens de falha dos obrigatórios; Q25, Q26, Q28, PO3 a PO7, Q2, DEV1, DEV3 a DEV6 e DEV8 (do `@dev` e do `@po`); mutantes próprios no `npm test` inteiro (só nos quatro arquivos, que são todos os que carregam o stub); React real; E2E, build, `check:predeploy`; CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Status mantido em Ready for Review (motivo: o `@qa` só edita QA Results; Done é do orquestrador depois do merge).
`[AUTO-DECISION]` Veredito CONCERNS em vez de PASS (motivo: AC6 excedido na letra até a anotação do `@po`; quatro achados low novos, nenhum bloqueante).

## Decisão do `@po` sobre o gate

Pax (`@po`), 2026-12-12, sobre o gate CONCERNS (iteração 1, cabeça `356229c`). O `@po` não editou o gate, o plano, testes nem código.

### 1. COND-RF80-02 — reforço (9) (`eff0dc3`): **mantido**

- **Motivo.** O caso (9) confere a promessa escrita do stub (`react.mjs:9-10`: "Depois do desmonte, o `setState` é ignorado e contado em `setStateDepoisDoDesmonte`"), na mesma região que o `@po` já trouxe para o escopo com o PO2 (o contador que os testes de componente usam para flagrar `setState` depois do desmonte). Mata DEV2, DEV7 e QA12, vivos com os três casos. Custo: 23 linhas, só `+`, commit separado, sem mudar stub nem `web/src`. Descartar devolveria três mutantes vivos à linha nova sem ganho.
- **AC6 anotado** (no próprio AC, como acréscimo datado, sem reescrever o texto original): totais em **base + 4**: autoteste **5 → 9**, quatro arquivos **35 → 39**, três que usam o stub **29 → 33**, `npm test` **2364 → 2368** (ou a base do `main` + 4, para a COND-RF80-01).
- **Conferido pelo `@po`:** por leitura, o diff de `eff0dc3` (um caso, 23 linhas `+`, só o autoteste) e o cabeçalho do stub (`:9-10`); por execução, em cópia `git archive` de `356229c` fora da árvore (`web/node_modules` por link, stub restaurado e conferido por `cmp`): autoteste **9/9** no stub de hoje; DEV2 (setter depois do desmonte conta e não retorna) **8/9**, cai só o (9); uma forma do DEV7 escrita pelo `@po` (valor igual depois do desmonte não é contado) **8/9**, cai só o (9). **Não refeito pelo `@po`:** o texto exato do DEV7 do `@dev`, o QA12, os quatro arquivos e o `npm test` 2368 (números do `@dev` e do `@qa`).

### 2. TEST-RF80-01 a TEST-RF80-04: **linha nova do plano** (sem iteração 2)

- **Motivo.** Os quatro são low, fora do escopo da B-117 (não são TEST-RF67-01 nem TEST-RF67-02) e nenhum mostra defeito no stub de hoje; a story já cresceu um caso além dos ACs. Iteração 2 reabriria o ciclo `@dev`/`@qa` desta story por um item de baixa prioridade de 0,05 d; a linha nova mantém o escopo fechado e a B-117 pronta para PR. O `@qa` deixou a linha pronta em `closure_proposals.linha_nova`, com as sondas s3 a s7 já medidas.
- **Correção do texto:** o `@qa` escreveu "Um caso curto para cada", mas o (4) tem duas garantias e duas sondas (s6 e s7); são **cinco** casos curtos. Também deixei explícito que "quatro arquivos" são os do gate (três usam o stub), como na linha da B-117. Dependência B-117 mantida: os casos novos entram no fim do mesmo arquivo, depois do (9).
- **Texto final para o orquestrador** (numerar `B-NN`):

> | B-NN | React simulado dos testes de componente, o que sobra do gate da `REL-FIX-080` (B-117), só teste, em `web/tests/unit/support-componente-react-simulado.test.ts`, sem mudar o `stubs/react.mjs` nem `web/src`: (1) TEST-RF80-01 (low): o cabeçalho promete o render do `setState` numa microtarefa, mas trocar `queueMicrotask` por `setImmediate` ou por microtarefa dentro de microtarefa passa nos quatro arquivos do gate (três usam o stub), porque todo teste espera com `setImmediate`; (2) TEST-RF80-02 (low): o desmonte que só roda a limpeza de efeito com lista passa, porque nenhum caso desmonta efeito sem lista; (3) TEST-RF80-03 (low): comparar só o primeiro item da lista de dependências passa, porque o autoteste só usa listas de um item, e `web/src/hooks/useAccessibleDialog.ts` usa lista de dois; (4) TEST-RF80-04 (low): `renderizarDeNovo()` depois do desmonte sem lançar passa, e `montado = false` marcado só depois do primeiro hook do laço do desmonte passa, porque o caso (8) declara o `useState` antes do efeito. Cinco casos curtos (um para cada achado, dois para o (4)), já medidos em sondas do `@qa` (s3 a s7, verdes no stub de hoje). Baixa prioridade | `@dev` `@qa` | B-117 | 0,05 d | Teste que falha com cada um dos seis mutantes do gate da `REL-FIX-080` (QA01, QA02, QA06, QA10, QA15, QA17) e passa no stub de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

- **Não conferido pelo `@po`:** as sondas s3 a s7 e os mutantes QA01, QA02, QA06, QA10, QA15 e QA17 (medidos pelo `@qa`, não refeitos); por leitura, conferi só a lista de dois itens em `web/src/hooks/useAccessibleDialog.ts:37`.

### Efeito no gate e no status

- COND-RF80-02 resolvida por esta seção; DOC-RF80-01 atendido. Resta a COND-RF80-01 (CI do PR, total = base do `main` + 4), a cargo do orquestrador e do `@devops`.
- Para os textos de `closure_proposals` do gate: valem como estão (supõem `eff0dc3` mantido). Status segue **Ready for Review**; Done é do orquestrador depois do merge.

`[AUTO-DECISION]` Reforço (9) mantido → motivo: testa promessa escrita do stub, mata três mutantes, custo de 23 linhas em commit separado (recomendação do `@qa`).
`[AUTO-DECISION]` TEST-RF80-01 a 04 em linha nova, não iteração 2 → motivo: low, fora do escopo da B-117, 0,05 d, linha já pronta e medida.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-117 a partir da linha do plano e do gate da `REL-FIX-067` (TEST-RF67-01 e TEST-RF67-02); Q1 e Q24 refeitos em cópia de `dbbffd5` (vivos, 35/35); dois casos prototipados no fim do autoteste (5 → 7; quatro arquivos 35 → 37; `npm test` 2364 → 2366; `lint` e `typecheck` verdes) e medidos contra Q1, Q24, Q25, Q26, Q27 e Q28; stub inalterado; Status Draft. |
| 2026-12-12 | `@po` (Pax) | Validada **GO 9/10**, Status Draft → Ready. Refeitos em cópia de `10b2ebe`: base 5/5 e 35/35, Q1, Q24 e Q27 vivos, os dois casos verdes no stub de hoje e vermelhos com o mutante certo, divergência dos "quatro arquivos" confirmada. Ataque: PO1 (flag limpa no fim do render) e PO2 (`montado = false` depois das limpezas) vivos com os dois casos; caso (8) acrescentado (AC3 novo, ACs renumerados, AC4 com Q1, Q24, Q27, PO1 e PO2 obrigatórios, totais base + 3: autoteste 8, quatro arquivos 38, `npm test` 2367 medido na cópia, `lint` e `typecheck` 0; T4b). D1 a D5 decididas; sem pendência nova; texto proposto para a linha B-117. |
| 2026-12-12 | `@dev` (Dex) | Implementada, Status Ready → Ready for Review. Casos (6), (7) e (8) no fim do autoteste (`3285845`), texto da "Proposta" sem ajuste; vermelho em cópia: Q1, Q24, Q27, PO1 e PO2 derrubam o caso certo (37/38), verde 38/38. 22 mutantes refeitos (os 14 da story e 8 próprios); DEV2 e DEV7 vivos com os três casos, mortos pelo caso de reforço (9) em commit separado (`eff0dc3`, desvio do AC6: autoteste 5 → 9, quatro arquivos 35 → 39, `npm test` 2364 → 2368); DEV8 equivalente justificado. Gate local: `lint` 0, `typecheck` 0, `npm test` 2368/2368 com "Piso de cobertura: OK.", `check:migrations` PASS. |
| 2026-12-12 | `@po` (Pax) | Decisão sobre o gate CONCERNS: reforço (9) (`eff0dc3`) mantido, AC6 anotado em base + 4 (autoteste 9, quatro arquivos 39, três que usam o stub 33, `npm test` 2368), COND-RF80-02 resolvida; DEV2 e uma forma do DEV7 refeitos em cópia (8/9, só o (9) cai). TEST-RF80-01 a 04 vão para linha nova do plano (`B-NN`), sem iteração 2; texto do `@qa` corrigido (cinco casos curtos, não um por achado). Status segue Ready for Review. |
| 2026-12-12 | orquestrador (`@devops`) | PR #148 mesclado (`8edb32e`); CI do PR: run `48981802250` (`pull_request`, cabeça `37a6197`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2368 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48982691360` (`push`, `8edb32e`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2368 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8496449078` success (13:59 UTC) no commit. Plano atualizado (B-117 concluída; linha nova B-124); anotação de fechamento no gate da REL-FIX-067; Status: Ready for Review → Done |
