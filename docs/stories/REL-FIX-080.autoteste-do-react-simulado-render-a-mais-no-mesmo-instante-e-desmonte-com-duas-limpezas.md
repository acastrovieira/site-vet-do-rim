# REL-FIX-080 — Autoteste do React simulado: dois casos que faltam (render a mais quando `setState` e `renderizarDeNovo()` acontecem juntos; desmonte que roda só a primeira limpeza), só teste

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **B-117** de `docs/plano-conclusao-2026-12.md:167`; achados **TEST-RF67-01** e **TEST-RF67-02** (severidade low) do gate `docs/qa/gates/REL-FIX-067-react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.yml` (mutantes `Q1` e `Q24`, sonda `s1`/`s2`, `closure_proposals.linha_nova_proposta`); story de origem `docs/stories/REL-FIX-067.react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.md` (Done, PR #133, merge `62dffd3`).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,05 d** (a da linha B-117; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-067` (B-90), no `main`. Nenhuma outra. A `REL-FIX-069` (B-93) não toca no stub nem neste autoteste (a linha B-117 e a linha B-93 do plano dizem o mesmo).
**Numeração:** `REL-FIX-080` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `.aiox-core/`.** Muda **um** arquivo de teste: `web/tests/unit/support-componente-react-simulado.test.ts`. O stub (`web/tests/unit/support/componente/stubs/react.mjs`) **não muda**: está correto; falta prova que pegue uma regressão nele.
**Base da medição:** `origin/main` em `dbbffd5` (worktree `wt-b117`, branch `local/b117`), Node v22.23.5; `web/node_modules` por link. Medi tudo em **cópia** `git archive HEAD` fora da árvore (a árvore não recebeu mutante nem protótipo). `npm test` da base, **medido por mim** na cópia: **2364/2364**, "Piso de cobertura: OK.". Com o protótipo desta story na cópia: **2366/2366**, "Piso de cobertura: OK.", `lint` e `typecheck` com exit 0.

## Problema

### Em linguagem simples (para o dono)

Os testes de alguns componentes da tela rodam o componente dentro de um "React de mentira" (`stubs/react.mjs`), que imita o ciclo de vida do React real sem navegador. Como um teste que depende de um instrumento errado engana quem o lê, esse React de mentira tem um teste só dele (o "autoteste"). A auditoria da `REL-FIX-067` achou duas coisas que o instrumento promete e o autoteste não confere:

1. **Refazer a tela a mais.** O React junta várias mudanças do mesmo instante num refazer só. O de mentira promete o mesmo e tem uma conferência para isso. Se alguém apagar essa conferência, nada falha, e a tela é refeita **uma vez a mais** quando uma mudança de estado e um refazer pedido por fora acontecem juntos. Hoje nenhum teste depende disso; um teste futuro herdaria a divergência sem ver.
2. **Limpeza no fechamento.** Quando o componente é fechado, cada efeito que deixou uma "limpeza" (cancelar um download, soltar um ouvinte) tem de rodar a sua. O autoteste só usa **um** efeito com limpeza; se o instrumento passasse a rodar só a primeira e esquecesse as outras, nada falharia, e um teste de componente com dois efeitos com limpeza deixaria de ver a segunda.

O conserto é **dois casos curtos** no autoteste, um para cada. Nenhum defeito existe hoje: o stub faz as duas coisas certas.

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

Dois casos novos **no fim** do autoteste (depois do caso 5, `:139-156`), por acréscimo; nenhum caso existente muda. O **stub não muda** (esperado e confirmado: os dois casos passam no stub de hoje). Texto escrito e medido na cópia; o `@dev` copia e ajusta só o que o `lint` pedir. Esperados escritos à mão, comparação por igualdade, só `node:*` e o stub, como o resto do arquivo; usam `Setter` e `proximaVolta` que o arquivo já declara (`:17`, `:6`).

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
```

Por que cada caso é do tamanho que é:

- **Caso (6).** Antes do `await`, o render síncrono já aconteceu (`renders` 2, `arvore` 1): isso vale com ou sem Q1. O defeito aparece **depois** do `await`: com Q1 a microtarefa agendada pelo `setState` renderiza de novo (`renders` **3**, mensagem `3 !== 2`). Um `setState` com `renderizarDeNovo()` **antes** ou **depois** do `await` não pega Q1; tem de ser no mesmo instante.
- **Caso (7).** O efeito do meio (`b`) **não devolve limpeza**: assim o caso mata também o `break` ao primeiro efeito sem limpeza (Q25) e a ordem inversa (Q27), além de Q24. Três efeitos com lista `[]`, que rodam uma vez na montagem; o `efeito:b` no registro prova que o efeito do meio rodou e não deixou limpeza.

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

## Mutantes que `@dev` e `@qa` devem matar

Cada um por substituição de trecho único (contagem 1 conferida), na cópia, arquivo restaurado depois; "morto" = pelo menos um teste vermelho nos quatro arquivos. Contagens do `@sm`.

| # | Mutante (no `react.mjs`) | Hoje | Com os dois casos | Quem mata |
|---|---|---|---|---|
| **Q1** | `:50` sem `!instancia.renderAgendado ||` | vivo (35/35) | **morto, 1** | caso (6); **obrigatório** (AC3) |
| **Q24** | `:116` com `{ hook.limpeza(); break }` | vivo (35/35) | **morto, 1** | caso (7); **obrigatório** (AC3) |
| Q27 | laço do desmonte em ordem inversa | vivo (35/35) | morto, 1 | caso (7); ver D1 |
| Q25 | `break` ao primeiro efeito sem limpeza | morto, 1 | morto, 2 | caso (7) mais o que já matava |
| Q26 | `hook.limpeza()` sem `typeof` | morto, 9 | morto, 10 | caso (7) mais o que já matava |
| Q28 | `hook.limpeza(); hook.limpeza()` | morto, 2 | morto, 2 | caso 1 e caso (7) |

O `@qa` refaz Q1, Q24 e Q27 nos quatro arquivos e no `npm test` inteiro, e tenta ao menos um mutante próprio (por exemplo o `renderizar()` sem limpar a flag, que o gate da `REL-FIX-067` deu como morto, `Q2`, em 9 testes; **não refeito por mim**).

## Critérios de Aceitação

1. **AC1.** O autoteste ganha o caso **(6)**: `setState` e `renderizarDeNovo()` no mesmo instante, `await`, e `renders` 2 e `arvore` com o valor novo depois da microtarefa (texto da seção "Proposta", ajustável só no que o `lint` pedir).
2. **AC2.** O autoteste ganha o caso **(7)**: três efeitos com lista `[]` (limpeza, sem limpeza, limpeza), e o registro depois de `desmontar()` mostra as duas limpezas, em ordem, e o efeito do meio só no `efeito:b` da montagem (texto da seção "Proposta"; a conferência de ordem depende de D1).
3. **AC3.** **Os dois mutantes morrem.** Q1 derruba o caso (6) e Q24 derruba o caso (7), cada um com pelo menos 1 teste vermelho nos quatro arquivos (esperado 36/37 em cada); com o stub de hoje, 37/37. Q27 morre pelo caso (7) se D1 for aceita.
4. **AC4.** Nenhum teste existente é removido, pulado (`skip`, `todo`, `only`) nem afrouxado: `git diff` do arquivo só tem linhas `+` (os casos novos, com a linha em branco que os separa); os 5 nomes `REL-FIX-067 AC2 (1)` a `(5)` seguem iguais e os 29 testes dos três arquivos que usam o stub e os 6 do quarto passam sem edição.
5. **AC5.** O total só cresce: autoteste **5 → 7**; quatro arquivos **35 → 37**; `npm test` **2364 → 2366** (base + 2; se o `main` andar antes, o `@dev` mede de novo a base e o total é base + 2).
6. **AC6.** `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." e `skipped 0`.
7. **AC7.** **Nada fora do arquivo de teste e da story:** `git diff --stat origin/main -- web/src web/tests/unit/support .github .aiox-core supabase docs/plano-conclusao-2026-12.md docs/STATUS.md` vazio; o `stubs/react.mjs` e o `componente.ts` não mudam.
8. **AC8.** Sem caractere invisível, de controle bidirecional ou de uso privado nas linhas acrescentadas; sem `console.`; só `node:assert/strict`, `node:timers/promises`, `node:test` e o stub (os imports já do arquivo); dados sintéticos (nenhum dado pessoal ou clínico).
9. **AC9.** O gate de saída da story: o `@qa` escreve o gate e a seção QA Results; o `@dev` registra a base medida, o vermelho dos mutantes e o verde no Dev Agent Record.

## Tarefas (ordem TDD)

- [ ] **T1.** Ler `web/AGENTS.md`, o gate da `REL-FIX-067` (achados e `closure_proposals`) e o cabeçalho do stub. Medir a base: autoteste (5), quatro arquivos (35) e `npm test` da raiz (esperado 2364, ou o que o `main` tiver); registrar.
- [ ] **T2.** Em cópia (`git archive HEAD` fora da árvore, `web/node_modules` por link), aplicar **Q1** e **Q24** (e Q27) ao stub e confirmar que ficam vivos (35/35) na suíte de hoje. É a prova de que o caso falta.
- [ ] **T3.** Escrever o caso **(6)** no fim do autoteste; rodar contra o stub de hoje (verde) e contra Q1 (vermelho, `3 !== 2`).
- [ ] **T4.** Escrever o caso **(7)** no fim do autoteste; rodar contra o stub de hoje (verde) e contra Q24, Q25 e Q27 (vermelho).
- [ ] **T5.** Refazer **todos** os mutantes da tabela, um por vez, nos quatro arquivos; registrar contagens e testes que caíram; restaurar o stub depois de cada um.
- [ ] **T6.** Conferir AC4, AC7 e AC8: `git diff` só `+` no arquivo de teste; `git diff --stat` dos protegidos vazio; varredura de caracteres invisíveis.
- [ ] **T7.** Da raiz: `npm run lint`, `npm run typecheck` e `npm test`; registrar os totais e "Piso de cobertura: OK.".
- [ ] **T8.** Preencher Dev Agent Record e File List; marcar os checkboxes; Status Draft → Ready for Review só depois do `@po` ter posto Ready.

## Riscos

1. **Caso (6) depende da ordem de `setState` e `renderizarDeNovo()`.** Se alguém inverter (`renderizarDeNovo()` primeiro), o caso deixa de pegar Q1 (o `setState` agendaria depois do render síncrono, e o render do `await` seria legítimo). Mitigação: o nome do caso diz "no mesmo instante" e a ordem fica no texto exato; o `@qa` confere que Q1 derruba o caso.
2. **Caso (7) fixa a ordem das limpezas** (`limpeza:a` antes de `limpeza:c`). É a ordem de hoje do stub (`instancia.hooks` do primeiro ao último, `react.mjs:115`); se um dia o stub passar a rodar na ordem inversa de propósito (a do React real no desmonte **não foi conferida** aqui), o caso cai e a story que mudar o stub troca o esperado. Ver D1.
3. **Fim do arquivo.** O arquivo é pequeno (156 linhas) e só a `REL-FIX-067` o tocou; conflito de rebase improvável, mas outra story que acrescente casos no fim dá conflito trivial.
4. **Contagem do `npm test` anda com o `main`.** 2364 é a de `dbbffd5`; o AC5 usa "base + 2" para não depender dela.
5. **Quarto arquivo do gate.** Quem conferir "quatro arquivos" pelo `import` do stub acha três (ver "Divergência"); o `@qa` roda os quatro para manter a conta do gate da `REL-FIX-067` (35 → 37).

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
| `web/tests/unit/support-componente-react-simulado.test.ts` | **M** (dois casos novos no fim: `REL-FIX-080 AC1 (6)` e `REL-FIX-080 AC2 (7)`; só linhas `+`) |
| `docs/stories/REL-FIX-080.autoteste-do-react-simulado-render-a-mais-no-mesmo-instante-e-desmonte-com-duas-limpezas.md` | esta story (A, depois M pelo `@po`, `@dev` e `@qa`) |
| `docs/qa/gates/REL-FIX-080-*.yml` | A, pelo `@qa` |

Nenhum outro arquivo.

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

## Dev Agent Record

(A preencher pelo `@dev`: base medida antes de editar, vermelho dos mutantes, verde, conferências.)

## QA Results

(A preencher pelo `@qa`.)

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-117 a partir da linha do plano e do gate da `REL-FIX-067` (TEST-RF67-01 e TEST-RF67-02); Q1 e Q24 refeitos em cópia de `dbbffd5` (vivos, 35/35); dois casos prototipados no fim do autoteste (5 → 7; quatro arquivos 35 → 37; `npm test` 2364 → 2366; `lint` e `typecheck` verdes) e medidos contra Q1, Q24, Q25, Q26, Q27 e Q28; stub inalterado; Status Draft. |
