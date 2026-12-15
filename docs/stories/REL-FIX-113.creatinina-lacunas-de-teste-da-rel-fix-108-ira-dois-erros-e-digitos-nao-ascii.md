# REL-FIX-113 — Creatinina: fecha duas lacunas de teste da REL-FIX-108 (IRA com os dois campos errados; dígitos de outras escritas)

**Status:** Done (2026-12-15; PR #185, `ddc6099`)
**Tipo:** só teste (SDC), sem mudança de comportamento · **Data:** 2026-12-15
**Origem:** itens (1) TEST-RF108-01 e (2) TEST-RF108-02 da linha **B-165** de `docs/plano-conclusao-2026-12.md:215` (linha que começa com `| B-165 |`), achados low do gate `docs/qa/gates/REL-FIX-108-creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.yml` (`issues`, cabeça `d5c94e1`). O item (3), OBS-RF108-01, **fica fora** desta story (seção "Fora de escopo").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido).
**Dependência:** B-30 (`REL-FIX-108`), já em `main`. Não depende de B-163 (Q2 e Q3 ficam lá).
**Sem banco, sem migration, sem `supabase/`, sem `.github/`, sem `.aiox-core/`, sem `web/src/`** (nenhum arquivo de código muda; só um arquivo de teste novo).
**Árvore do levantamento:** `main` em `0926b9f`, worktree `wt-b165`, branch `local/b165`, Node v22.23.5.
**Como foi conferido:** leitura (arquivo:linha) e execução em cópia `git archive` de `0926b9f` fora da árvore (`.../scratchpad/m165/`, `web/node_modules` por link só na cópia): os mutantes abaixo foram aplicados um a um e os testes propostos foram escritos e rodados na cópia. Nada foi escrito na árvore além desta story.

## Problema

### Em linguagem simples (para o dono)

A `REL-FIX-108` faz as calculadoras de IRIS e de IRA recusarem creatinina com três dígitos depois do ponto (por exemplo "1.200") e pedirem o valor em mg/dL. O revisor de qualidade (`@qa`) achou duas coisas que o código faz certo hoje, mas que **nenhum teste protege**. Se alguém mexer no código e quebrar uma delas, a suíte continua verde e ninguém percebe:

1. Na IRA, quando a creatinina atual **e** a creatinina anterior estão com erro ao mesmo tempo, a tela deve mostrar o aviso nos dois campos de uma vez. Hoje mostra. Mas se o código fosse alterado para só avisar a anterior quando a atual está certa, nenhum teste falharia: o usuário corrigiria um campo, enviaria de novo e só então veria o aviso do outro.
2. A regra do "ponto com três dígitos" vale só para algarismos comuns (0 a 9). Um texto escrito com algarismos de outras escritas (largura total, árabe-índico), como "１.２００", continua dando o erro de hoje ("Resultado não é válido" na IRA e o erro de faixa no IRIS). Se a regra fosse alterada para aceitar algarismos de qualquer escrita, essa entrada passaria a receber a mensagem de unidade. Nada seria calculado em nenhum dos dois casos (o valor segue recusado), mas a mudança passaria despercebida.

Esta story **não muda nenhum comportamento**: só acrescenta testes que fixam o que já acontece.

### No código (conferido em `0926b9f`)

- `web/src/lib/forms/ira-form.ts:50-69` (`parseIraForm`): `errors.creat` é preenchido primeiro (`:54-55`: `thousands` dá `CREATININE_UNIT_MESSAGE`, senão vazio ou zero dá `IRA_FORM_MESSAGES.creat`). Depois, com a seção aberta, `if (prev.thousands) errors.prevCreat = CREATININE_UNIT_MESSAGE` (`:62`) **não olha** `errors.creat`. Qualquer erro devolve `values: null`.
- `web/src/lib/forms/decimal-input.ts`: regra `THREE_DIGITS_AFTER_DOT = /^\d*\.\d{3}$/` (`:51`, sem flag `u`; `\d` casa só 0 a 9) e `readCreatinineInput` (`:58-61`), que cai em `readDecimalInput` fora da regra; `DECIMAL` (`:17`) também só aceita `\d` ASCII.
- `web/tests/unit/rel-fix-108-creatinina-milhar.test.ts` (126 linhas, 6 testes): o AC4 tem amostras com **um** campo errado por vez, e uma com atual vazia e anterior malformada (`'1,5,2'`), mas **nenhuma** com a atual com erro e a anterior `"1.200"`. O AC2 tem `'１,５'` (largura total, com vírgula) na lista `UNCHANGED`, e **nenhuma** amostra não ASCII com ponto e três dígitos.

### O "hoje", medido (sondas em cópia `git archive` de `0926b9f`)

Sonda que importa os módulos puros da cópia (`node --experimental-strip-types`):

| Entrada | Resultado hoje |
|---|---|
| `readCreatinineInput('１.２００')` (largura total) | `{ kind: 'invalid' }` (igual a `readDecimalInput`) |
| `readCreatinineInput('١.٢٠٠')` (árabe-índico) | `{ kind: 'invalid' }` (igual a `readDecimalInput`) |
| `parseIraForm`, atual `''`, anterior `'1.200'`, seção aberta, horas `'24'` | `errors`: atual "Informe a creatinina sérica atual" e anterior com a mensagem de unidade; `values: null` |
| `parseIraForm`, atual `'abc'`, anterior `'1.200'` | `errors`: atual "Informe a creatinina sérica atual" e anterior com a mensagem de unidade; `values: null` |
| `parseIraForm`, atual `'1.200'`, anterior `'1.200'` | `errors`: os dois com a mensagem de unidade; `values: null` |
| `parseIrisForm`, cão, creatinina `'１.２００'` | `{ input: null, errors: { creatinina: 'Creatinina inválida (0–30 mg/dL)' } }` |

Suíte na cópia (controle, sem mutante): os cinco arquivos `rel-fix-108-creatinina-milhar`, `decimal-input`, `clin009-virgula-peso-ira`, `iter005-iris-unificada` e `guardrails/iris-e-funil`, juntos: **36 passam, 0 falham**.

### Os mutantes vivos, reproduzidos (cópia de `0926b9f`, um de cada vez, mesmos cinco arquivos)

| Mutante | Troca | Resultado hoje | Resultado com os testes novos da story |
|---|---|---|---|
| **M-A** (Q16 do `@qa`, TEST-RF108-01) | `ira-form.ts:62`: `if (prev.thousands) errors.prevCreat` vira `if (prev.thousands && !errors.creat) errors.prevCreat` | **vivo** (36 passam, 0 falham) | **morto** (38 passam, 1 falha: AC1) |
| **M-B** (Q13 do `@qa`, TEST-RF108-02) | `decimal-input.ts`: `/^\d*\.\d{3}$/` vira `/^\p{Nd}*\.\p{Nd}{3}$/u` | **vivo** (36 passam, 0 falham) | **morto** (37 passam, 2 falham: AC2 e AC3) |

Controle com os testes novos e sem mutante: 39 passam, 0 falham.

## Valor

Trava, com teste, duas propriedades da recusa de creatinina que hoje só valem porque ninguém alterou o código. Custo: um arquivo de teste novo, sem risco para o usuário.

## Desenho

- **D1.** Um arquivo novo `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts`, com 3 testes (um por AC). **Não** se edita o `rel-fix-108-creatinina-milhar.test.ts` (nem outro teste existente), para que a base de testes só cresça.
- **D2.** Nenhum arquivo de `web/src/` muda. As amostras são sintéticas, com os algarismos não ASCII escritos como escape (`１` etc.) no fonte, para não deixar caractere invisível ou ambíguo no arquivo.
- **D3.** Os valores esperados saem das constantes que o código já exporta (`CREATININE_UNIT_MESSAGE`, `IRA_FORM_MESSAGES`, `IRIS_ERROR_MESSAGES`), não de texto copiado, como o teste da `REL-FIX-108` já faz.
- **D4.** Nenhum valor clínico, faixa, teto, fator ou texto novo para a tela.

## Critérios de Aceitação

- **AC1.** Em `parseIraForm` com a seção aberta e `prevCreat: '1.200'`, `hours: '24'`, para a creatinina atual `''`, `'abc'` e `'1.200'`, o resultado é `{ errors: { creat: <esperado>, prevCreat: CREATININE_UNIT_MESSAGE }, values: null }`, em que `<esperado>` é `IRA_FORM_MESSAGES.creat` para `''` e `'abc'` e `CREATININE_UNIT_MESSAGE` para `'1.200'`. Mata M-A.
- **AC2.** `readCreatinineInput('１.２００')` e `readCreatinineInput('١.٢٠٠')` (escritos como escape no fonte) são iguais a `readDecimalInput` da mesma entrada e valem `{ kind: 'invalid' }`. Mata M-B.
- **AC3.** Com a creatinina `'１.２００'`: `parseIrisForm` (cão) devolve `{ input: null, errors: { creatinina: IRIS_ERROR_MESSAGES.creatinina } }`; `parseIraForm` (seção aberta, atual e anterior `'１.２００'`, horas `'24'`) devolve `{ errors: { creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed }, values: null }` (resultado inteiro, não só `errors`; ajuste do `@po`). Mata M-B por outro caminho.
- **AC4.** Nenhum arquivo de `web/src/` muda; nenhum teste existente é editado, removido, pulado nem afrouxado (`git diff` dos testes existentes: 0 linha); o arquivo novo não tem `skip`, `todo` nem `only`.
- **AC5.** Os mutantes da **lista fechada** da seção "Mutantes que os testes devem matar (lista fechada do `@po`)" (M-A, M-A3, M-B, M-B2, M-B3, M-B4, vivos hoje, e o controle M-A2), aplicados um de cada vez em cópia `git archive`, são **mortos** pelos testes novos (o `@dev` refaz e registra a contagem de cada um).
- **AC6.** Sem PII; amostras sintéticas; nenhum caractere invisível proposital no fonte (algarismos não ASCII como escape); varredura de Cf e Zs fora de U+0020 e CR nos arquivos tocados dá 0.
- **AC7.** `lint` 0, `typecheck` 0, `npm test` **total = base do `main` no momento + 3** (base de hoje `0926b9f`: 2736, logo 2739) com "Piso de cobertura: OK.", `check:migrations` PASS.

## Tarefas

- [x] 1. Reconferir a base: `npm test` na raiz do worktree do `@dev` (esperado 2736 em `0926b9f`, ou o total do `main` no momento).
- [x] 2. Escrever `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` com o **texto exato** da seção "Texto exato do teste (do `@po`)" (cabeçalho, comentários e os 3 títulos), importando só módulos que o teste da `REL-FIX-108` já importa. Os algarismos não ASCII ficam como escape (`\uff11`, `\u0661` etc.); conferir com `grep -P` ou Python que o arquivo não tem nenhum algarismo não ASCII literal.
- [x] 3. Confirmar que os testes passam sem mutante e que cada mutante (M-A, M-B) os faz falhar (AC5); registrar as contagens.
- [x] 4. Varrer os arquivos tocados por caracteres invisíveis (AC6).
- [x] 5. `lint`, `typecheck`, `test` (total e piso), `check:migrations`; preencher "Registro do `@dev`" e a File List real.

## Riscos

- Baixo. Só teste. Um teste que falhasse sem mutante indicaria que o código mudou desde `0926b9f` (rebase), caso em que se reconfere a tabela do "hoje".
- Os testes fixam o comportamento atual da IRA com os dois campos errados. Se o dono decidir depois mudar a regra (B-163), o teste deve ser **editado por decisão**, nunca apagado, e a story daquela mudança diz qual decisão.

## Fora de escopo

- **OBS-RF108-01 (item 3 da linha B-165).** Na IRA, um envio com erro não limpa o resultado que já estava na tela. Lido: `web/src/components/ferramentas/IRACalculator.tsx:216` declara `result` e `:249` é o **único** `setResult` do arquivo (nunca para `null`); o envio com erro sai em `:240` (`if (!values) return`) sem tocar no resultado, e o `onChange` do campo só tira o erro (`:280`, e `:338` para a anterior). No IRIS, `invalidateResult` (`IRISStagingModel.tsx:205-209`) esvazia o resultado a cada mudança. Isso é **mudança de comportamento da tela** (a linha do plano diz "decisão do `@po`, com teste"; o gate da `REL-FIX-108`, campo `owner` do OBS-RF108-01, diz "decisão do `@po` e do `@ux-design-expert`"; correção do `@po`), não teste. Também não há hoje teste que renderize a `IRACalculator` (os arquivos de teste que a citam, como `guardrails/field-e-graficos.test.ts:99`, leem o texto do fonte; conferido por `grep`), então a correção pede decisão de como testar. Fica **aberta** como pergunta abaixo e sem story.
- Vírgula "1,200" e teto da IRA para "1200" (Q2 e Q3 da B-30): linha **B-163**.
- Mensagem do lançamento manual e conversão µmol/L para mg/dL (B-134): outras linhas.
- Qualquer mudança em `decimal-input.ts`, `ira-form.ts` ou `iris-staging.ts`.

## Não conferido (registro do `@sm`)

- O comportamento em navegador do item 3 (leitura de código apenas; o gate do `@qa` também não mediu).
- `lint`, `typecheck`, `npm test` da raiz e `check:migrations`: **não rodados** pelo `@sm`. Foram rodados só os cinco arquivos de teste citados, na cópia. A base de 2736 vem do orquestrador; a soma 2736 + 3 = 2739 é conta, não medida.
- E2E (Playwright): sem relação com esta story e não rodado.
- Cobertura (piso): não medida.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) migrations append-only: nenhuma tocada; (2) tenancy: sem dado clínico, rota ou banco; (3) service role: não usada; (4) cron: não tocado; (5) calculadoras não homologadas: nada reativado nem alterado quanto a `ClinicalReviewNotice` e `noindex`; (6) produção: sem runbook nem produção; (7) sem PII: amostras sintéticas. Art. III (story antes do código), Art. IV (nenhum valor clínico, faixa ou teto inventado; cada número é de saída de comando ou de arquivo citado), Art. V.

## File List (prevista pelo `@sm`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` | novo: AC1 a AC3 (3 testes) |
| `docs/stories/REL-FIX-113.creatinina-lacunas-de-teste-da-rel-fix-108-ira-dois-erros-e-digitos-nao-ascii.md` | esta story |

Nenhum arquivo de `web/src/`, `supabase/`, `.github/` nem `.aiox-core/`.

## Proposta de teste (rascunho do `@sm`; SUBSTITUÍDA pela seção "Texto exato do teste (do `@po`)", abaixo)

Mantida como registro. Não usar: escreve os algarismos não ASCII como caractere literal (contra D2 e AC6) e o AC3 da IRA compara só `errors`.

Rodado na cópia de `0926b9f`: 3 testes, 3 passam sem mutante; M-A e M-B mortos. O `@dev` pode reescrever, desde que os ACs e a tabela de mutantes valham.

```ts
test('AC1: IRA com a atual e a anterior com erro mostra os dois erros', () => {
  const cases: Array<[string, string]> = [
    ['', IRA_FORM_MESSAGES.creat],
    ['abc', IRA_FORM_MESSAGES.creat],
    ['1.200', CREATININE_UNIT_MESSAGE],
  ]
  for (const [creat, esperado] of cases) {
    assert.deepEqual(
      parseIraForm({ creat, showPrev: true, prevCreat: '1.200', hours: '24' }),
      { errors: { creat: esperado, prevCreat: CREATININE_UNIT_MESSAGE }, values: null },
      JSON.stringify(creat),
    )
  }
})

test('AC2: dígitos não ASCII com ponto e três dígitos não casam a regra', () => {
  for (const raw of ['１.２００', '١.٢٠٠']) {
    assert.deepEqual(readCreatinineInput(raw), readDecimalInput(raw), JSON.stringify(raw))
    assert.deepEqual(readCreatinineInput(raw), { kind: 'invalid' }, JSON.stringify(raw))
  }
})

test('AC3: nas telas, o texto não ASCII segue dando os erros de hoje', () => {
  const raw = '１.２００'
  assert.deepEqual(
    parseIrisForm({ species: 'cao', creatinina: raw, sdma: null, upc: null, pressao: null }),
    { input: null, errors: { creatinina: IRIS_ERROR_MESSAGES.creatinina } },
  )
  assert.deepEqual(
    parseIraForm({ creat: raw, showPrev: true, prevCreat: raw, hours: '24' }).errors,
    { creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed },
  )
})
```

## Perguntas abertas ao dono (do `@sm`; SUBSTITUÍDAS pela seção "Perguntas ao dono (do `@po`)", abaixo)

Nenhuma bloqueia esta story. Uma sobra do item 3, em linguagem simples:

- **Q1.** Na calculadora de IRA, se o usuário calcula um grau, depois digita uma creatinina com erro (por exemplo "1.200") e envia, o aviso aparece no campo e o grau antigo continua na tela, ao lado. O número recusado nunca entra no cálculo; o que fica é o resultado velho. Na calculadora de IRIS o resultado some a cada mudança. Você quer que a IRA também apague o resultado antigo quando o envio tem erro (ou quando um campo muda)? Se sim, é uma story própria (decisão do `@po` com o `@ux-design-expert`, e um jeito de testar a tela), não esta.

## Texto proposto para o plano pelo `@sm` (SUBSTITUÍDO pela seção "Texto proposto para o plano (do `@po`)", abaixo)

Marcadores `{PR}`, `{merge}`, `{CI}` a preencher depois do merge. **Substitui** a linha B-165 atual: os itens (1) e (2) ficam feitos e o item (3) segue aberto, na própria linha.

```text
| B-165 | Creatinina depois da `REL-FIX-108` (B-30), achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-108-creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.yml`). Itens (1) TEST-RF108-01 (IRA com a creatinina atual e a anterior com erro ao mesmo tempo, os dois erros esperados) e (2) TEST-RF108-02 (dígitos de outras escritas, como "１.２００", seguem dando o erro de hoje): **implementados pela REL-FIX-113** (PR {PR}, merge {merge}, CI {CI}), só teste: arquivo novo `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` com 3 testes, nenhum arquivo de `web/src/` muda, os mutantes M-A (`ira-form.ts`, anterior só quando a atual não tem erro) e M-B (regex com `\p{Nd}`) vivos antes e mortos depois, medidos em cópia `git archive` de `0926b9f`. **Segue aberto, não é teste**: (3) OBS-RF108-01, anterior à `REL-FIX-108`: na IRA, um envio com erro não limpa o resultado anterior (`web/src/components/ferramentas/IRACalculator.tsx:240-249`; o `onChange` só limpa o erro do campo), então a mensagem de unidade pode aparecer ao lado do grau calculado com o valor anterior (o número recusado nunca entra no cálculo); o IRIS invalida o resultado a cada mudança; limpar o resultado da IRA é mudança de comportamento da tela e não há hoje teste que renderize a `IRACalculator`; **[Dono decide]** se a IRA deve apagar o resultado antigo no envio com erro ou na mudança de campo, depois `@po` e `@ux-design-expert` | `@sm` `@po` `@dev` `@qa` | B-30 (`REL-FIX-108`) | 0,1 d (palpite, não medido) para os itens (1) e (2); o item (3) sem estimativa até a decisão | itens (1) e (2): os dois mutantes morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes (base do `main` + 3, "Piso de cobertura: OK."); item (3): decisão do dono registrada antes de qualquer código |
```

Conferência da linha: uma linha física, 6 colunas (7 barras), sem barra dentro de célula.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código; arquivo:linha em `0926b9f`) | OK |
| Relação com o plano e dependências (B-165; B-30 em `main`; B-163 separada) | OK |
| Arquivos a mudar identificados; sem variável de ambiente, API, migration | OK (um teste novo) |
| Autocontida: "hoje" medido por sonda; mutantes reproduzidos | OK |
| ACs testáveis com antes/depois e tabela de mutantes | OK |
| Sem invenção (Art. IV): nenhum valor clínico, faixa, teto ou texto novo | OK |
| Corte: só teste entra; item 3 (comportamento, decisão do `@po`) fora, como pergunta | OK |
| Texto proposto para a linha do plano (6 colunas, 7 barras, `{PR}`, `{merge}`, `{CI}`) | OK |
| CodeRabbit | N/A (CLI só no WSL do dono) |
| Pendências | `lint`, `typecheck`, `npm test` da raiz não rodados pelo `@sm`; validação do `@po` |

## Validação do `@po`

**Veredito: GO, 9/10.** Confiança alta. Conferido por leitura na cabeça `c9ffad9` (só esta story muda contra `0926b9f`: `git diff --stat 0926b9f..c9ffad9` dá 1 arquivo, 189 linhas) e por execução em cópia `git archive c9ffad9` fora da árvore (`.../scratchpad/po165/base`, `web/node_modules` por link só na cópia), com o texto exato de teste abaixo.

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e campos (Status, Origem, Executor, Gate, File List, Change Log) | PASS |
| 2 | Caminhos e linhas citados | PASS (`ira-form.ts:50-69`, `:54-55`, `:62`; `decimal-input.ts:17`, `:51`, `:58-61`; `rel-fix-108-creatinina-milhar.test.ts` com 126 linhas e 6 testes, amostra `'1,5,2'` em `:93`, `'１,５'` em `:30`; `IRACalculator.tsx:216`, `:240`, `:249` (único `setResult`), `:280`, `:338`; `IRISStagingModel.tsx:205-209`; `field-e-graficos.test.ts:99`; plano `:215`) |
| 3 | UI/tela | N/A (só teste; item 3, que é tela, fica fora) |
| 4 | ACs mensuráveis | PASS após ajuste: AC3 compara o resultado inteiro da IRA; AC5 aponta a lista fechada de mutantes |
| 5 | Instruções de teste | PASS após ajuste: texto exato do teste dado pelo `@po` (o rascunho do `@sm` tinha algarismo não ASCII literal, contra D2 e AC6) |
| 6 | Segurança e LGPD | PASS (sem `web/src`, sem PII, sem banco, nada em produção) |
| 7 | Tarefas em ordem | PASS |
| 8 | CodeRabbit | N/A (`coderabbit_integration.enabled: true` em `core-config.yaml:208-209`, mas a CLI só roda no WSL do dono; revisão manual pelo `@qa`) |
| 9 | Anti-alucinação | PASS com ressalva: todos os números do `@sm` reproduzem; uma atribuição errada corrigida (a linha do plano diz "decisão do `@po`"; o `@ux-design-expert` vem do gate, não do plano) |
| 10 | Prontidão do `@dev` | PASS (um arquivo, texto pronto, mutantes listados) |

Nota 9 e não 10: o rascunho de teste do `@sm` contrariava a própria D2 (algarismo não ASCII literal) e a lista de mutantes era curta (2); os dois foram corrigidos aqui.

### Releitura do `@po` (por execução, cópia de `c9ffad9`)

| Fato | Medido |
|---|---|
| Os cinco arquivos antigos (`rel-fix-108-creatinina-milhar`, `decimal-input`, `clin009-virgula-peso-ira`, `iter005-iris-unificada`, `guardrails/iris-e-funil`), sem mutante | 36 pass, 0 fail |
| Os cinco antigos mais o arquivo novo, sem mutante | 39 pass, 0 fail |
| `npm test` completo na cópia com o arquivo novo | 2739 testes, 2739 pass, 0 fail, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 |
| `npm run lint`, `npm run typecheck` na cópia com o arquivo novo | exit 0 e exit 0 |
| `npm run check:migrations` na cópia | "Migration integrity PASS: 46 active file(s)", exit 0 |
| Varredura do arquivo novo (Cf, Zs fora de U+0020, CR) | 0; nenhum algarismo não ASCII literal (todos como escape) |
| Mutantes (um de cada vez; antigos / arquivo novo) | ver a tabela da lista fechada abaixo |

## Decisões do `@po`

- **[AUTO-DECISION] D-PO1. Item (3) OBS-RF108-01 fica fora desta story → aceito o corte do `@sm`.** Motivo: muda o comportamento da tela (não é teste), não há hoje teste que renderize a `IRACalculator`, e juntar os dois quebraria o "só teste, base + 3". O item sai da B-165 e vira a linha nova **B-175**, para que a B-165 feche inteira no merge (a coluna "Pronto quando" de hoje exige o item 3).
- **[AUTO-DECISION] D-PO2. Posição do `@po` sobre o item 3 (a linha do plano dá a decisão ao `@po`):** a IRA deve apagar o resultado antigo pelo menos quando o envio tem erro, porque um grau velho ao lado de um aviso de erro pode ser lido como resultado do valor novo. O momento exato (só no envio com erro, ou já na mudança de qualquer campo, como no IRIS) é escolha de tela do `@ux-design-expert`, e o dono confirma (perguntas abaixo). Nenhum código antes disso.
- **D-PO3. Texto exato do teste** (seção abaixo) substitui o rascunho do `@sm`: escapes no lugar de algarismos literais; AC3 da IRA compara o resultado inteiro (`values: null` incluído).
- **D-PO4. Lista fechada de mutantes** (seção abaixo): 6 vivos hoje e 1 controle.

## Texto exato do teste (do `@po`)

Arquivo `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts`, 54 linhas, SHA-256 `0a2f8d240c189bacf5aab128745b453706766241fbbd5d9c99404a62ac480d7d` (medido na cópia). O `@dev` escreve exatamente isto; os escapes `\uXXXX` ficam como escape no fonte.

```ts
// REL-FIX-113 (B-165): duas lacunas de teste achadas pelo @qa no gate da REL-FIX-108 (B-30).
// Só teste: fixa o que o código já faz em `ira-form.ts` e `decimal-input.ts`, sem mudar nada.
// (1) TEST-RF108-01: na IRA, com a creatinina atual e a anterior com erro ao mesmo tempo, os
//     dois erros aparecem no mesmo envio (a anterior não espera a atual ficar certa).
// (2) TEST-RF108-02: a regra "três dígitos depois do ponto" vale só para os algarismos 0 a 9;
//     algarismos de outras escritas seguem recusados com o erro de hoje.
// Se o dono mudar uma dessas regras, este teste é editado por decisão, nunca apagado.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  CREATININE_UNIT_MESSAGE,
  readCreatinineInput,
  readDecimalInput,
} from '../../src/lib/forms/decimal-input.ts'
import { IRA_FORM_MESSAGES, parseIraForm } from '../../src/lib/forms/ira-form.ts'
import { IRIS_ERROR_MESSAGES, parseIrisForm } from '../../src/lib/iris-staging.ts'

// Amostras sintéticas, escritas como escape para não deixar caractere ambíguo no fonte.
const LARGURA_TOTAL = '\uff11.\uff12\uff10\uff10' // "1.200" com algarismos de largura total
const ARABE_INDICO = '\u0661.\u0662\u0660\u0660' // "1.200" com algarismos árabe-índicos

test('AC1: IRA com a creatinina atual e a anterior com erro mostra os dois erros no mesmo envio', () => {
  const casos: Array<[string, string]> = [
    ['', IRA_FORM_MESSAGES.creat],
    ['abc', IRA_FORM_MESSAGES.creat],
    ['1.200', CREATININE_UNIT_MESSAGE],
  ]
  for (const [creat, esperado] of casos) {
    assert.deepEqual(
      parseIraForm({ creat, showPrev: true, prevCreat: '1.200', hours: '24' }),
      { errors: { creat: esperado, prevCreat: CREATININE_UNIT_MESSAGE }, values: null },
      JSON.stringify(creat),
    )
  }
})

test('AC2: algarismos de outras escritas com ponto e três dígitos não entram na regra de mg/dL', () => {
  for (const raw of [LARGURA_TOTAL, ARABE_INDICO]) {
    assert.deepEqual(readCreatinineInput(raw), readDecimalInput(raw), JSON.stringify(raw))
    assert.deepEqual(readCreatinineInput(raw), { kind: 'invalid' }, JSON.stringify(raw))
  }
})

test('AC3: IRIS e IRA seguem dando o erro de hoje para algarismos de outras escritas', () => {
  assert.deepEqual(
    parseIrisForm({ species: 'cao', creatinina: LARGURA_TOTAL, sdma: null, upc: null, pressao: null }),
    { input: null, errors: { creatinina: IRIS_ERROR_MESSAGES.creatinina } },
  )
  assert.deepEqual(
    parseIraForm({ creat: LARGURA_TOTAL, showPrev: true, prevCreat: LARGURA_TOTAL, hours: '24' }),
    { errors: { creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed }, values: null },
  )
})
```

Títulos dos testes (exatos):

1. `AC1: IRA com a creatinina atual e a anterior com erro mostra os dois erros no mesmo envio`
2. `AC2: algarismos de outras escritas com ponto e três dígitos não entram na regra de mg/dL`
3. `AC3: IRIS e IRA seguem dando o erro de hoje para algarismos de outras escritas`

## Mutantes que os testes devem matar (lista fechada do `@po`)

Aplicados um de cada vez na cópia de `c9ffad9`; "antigos" = os cinco arquivos citados acima (36 testes); "novo" = só o arquivo novo (3 testes).

| Mutante | Troca (um de cada vez) | Antigos | Novo |
|---|---|---|---|
| **M-A** (Q16 do gate, TEST-RF108-01) | `ira-form.ts:62`: `if (prev.thousands) errors.prevCreat` vira `if (prev.thousands && !errors.creat) errors.prevCreat` | 36 pass, 0 fail (vivo) | 2 pass, 1 fail (AC1): morto |
| **M-A3** | `ira-form.ts:62`: `errors.prevCreat = CREATININE_UNIT_MESSAGE` vira `errors.prevCreat = errors.creat ?? CREATININE_UNIT_MESSAGE` (a anterior herda o erro da atual) | 36 pass, 0 fail (vivo) | 2 pass, 1 fail (AC1): morto |
| **M-B** (Q13 do gate, TEST-RF108-02) | `decimal-input.ts:51`: `/^\d*\.\d{3}$/` vira `/^\p{Nd}*\.\p{Nd}{3}$/u` | 36 pass, 0 fail (vivo) | 1 pass, 2 fail (AC2, AC3): morto |
| **M-B2** | `decimal-input.ts:59`: o texto passa por `.normalize('NFKC')` antes da regra | 36 pass, 0 fail (vivo) | 1 pass, 2 fail (AC2, AC3): morto |
| **M-B3** | `decimal-input.ts:51`: a classe de dígito passa a aceitar 0 a 9 e os algarismos de largura total (U+FF10 a U+FF19) | 36 pass, 0 fail (vivo) | 1 pass, 2 fail (AC2, AC3): morto |
| **M-B4** | `decimal-input.ts:51`: a classe de dígito passa a aceitar 0 a 9 e os algarismos árabe-índicos (U+0660 a U+0669) | 36 pass, 0 fail (vivo) | 2 pass, 1 fail (AC2): morto (só a amostra árabe-índica o mata) |
| **M-A2** (controle, já morto hoje) | `ira-form.ts`: `if (errors.creat) return { errors, values: null }` antes da linha `:57` | 35 pass, 1 fail (AC4 da `REL-FIX-108`) | 1 pass, 2 fail (AC1, AC3): morto |

Controle sem mutante: antigos 36 pass, novo 3 pass. Fontes restaurados depois de cada mutante (`diff` contra `git show c9ffad9:` sem saída).

## Regra de parada para o gate do `@qa`

- **Confere:** (1) `git diff --name-only` contra a base do PR: só o arquivo novo, esta story e o gate; `web/src` e testes existentes com 0 linha de diff; (2) o arquivo novo é byte a byte o texto exato acima (SHA-256 igual) ou, se o `@dev` registrou desvio, os 3 títulos exatos e os ACs valem; sem `skip`, `todo`, `only`; nenhum algarismo não ASCII literal; (3) os 7 mutantes da lista fechada, um de cada vez em cópia `git archive`, com o resultado da tabela; (4) `lint` 0, `typecheck` 0, `npm test` = base do `main` + 3 com "Piso de cobertura: OK.", `check:migrations` PASS; (5) varredura de invisíveis 0.
- **Volta ao `@dev`** só se: um mutante da lista fechada sobreviver; um teste novo falhar sem mutante; aparecer diff em `web/src` ou em teste existente; total diferente de base + 3; `lint`, `typecheck`, `test` ou `check:migrations` vermelho; algarismo não ASCII literal ou invisível no fonte; `skip`/`todo`/`only`.
- **Vira linha nova, sem iteração (achado low, não bloqueia):** mutante vivo **fora** da lista fechada; o item 3 (já é a B-175); vírgula "1,200" e teto da IRA (B-163); redação de comentário; qualquer proposta de mudar `web/src`.
- **Máximo:** 1 iteração do `@dev`. Se a segunda rodada falhar, o `@qa` registra FAIL e devolve ao `@po`, sem terceira rodada.

## Texto proposto para o plano (do `@po`)

Tabela B, uma linha física cada, 6 colunas e 7 barras, sem barra dentro de célula; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador no fechamento. A B-165 **substitui** a linha atual (`docs/plano-conclusao-2026-12.md:215`); a B-175 é nova.

```text
| B-165 | Creatinina depois da `REL-FIX-108` (B-30), achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-108-creatinina-recusa-tres-digitos-depois-do-ponto-e-pede-mg-dl-iris-e-ira.yml`). **Implementada pela REL-FIX-113** (PR {PR}, merge {merge}, CI {CI}), só teste, nos itens (1) TEST-RF108-01 (IRA com a creatinina atual e a anterior com erro ao mesmo tempo: os dois erros no mesmo envio) e (2) TEST-RF108-02 (algarismos de outras escritas, com ponto e três dígitos, seguem com o erro de hoje): arquivo novo `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` com 3 testes, nenhum arquivo de `web/src/` muda; mutantes M-A e M-A3 (`ira-form.ts`) e M-B, M-B2, M-B3 e M-B4 (`decimal-input.ts`) vivos antes e mortos depois, medidos em cópia `git archive` de `c9ffad9`. Item (3) OBS-RF108-01 (a IRA não apaga o resultado antigo no envio com erro) **movido para a B-175** | `@sm` `@po` `@dev` `@qa` | B-30 (`REL-FIX-108`) | 0,1 d (palpite, não medido) | os seis mutantes morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes (base do `main` + 3, "Piso de cobertura: OK.") |
| B-175 | Calculadora de IRA, item (3) da B-165 (OBS-RF108-01 do gate da `REL-FIX-108`, anterior a ela): um envio com erro não apaga o resultado anterior (`web/src/components/ferramentas/IRACalculator.tsx:240` sai com `if (!values) return` antes do único `setResult`, `:249`; o `onChange` só tira o erro do campo, `:280` e `:338`), então o aviso de erro pode aparecer ao lado do grau calculado com o valor anterior (o número recusado nunca entra no cálculo); o IRIS já apaga o resultado a cada mudança (`invalidateResult`, `IRISStagingModel.tsx:205-209`). Mudança de comportamento da tela, não teste; hoje nenhum teste renderiza a `IRACalculator` (os que a citam leem o fonte). Lido no código, não medido em navegador. Posição do `@po` (REL-FIX-113, D-PO2): apagar pelo menos no envio com erro. **[Dono]** confirma e escolhe o momento (envio com erro ou mudança de campo, como no IRIS), ouvido o `@ux-design-expert`; depois o `@sm` cria a story. Baixa prioridade | `@po` `@ux-design-expert` `@sm` `@dev` `@qa` | B-30 (`REL-FIX-108`) | sem estimativa até a decisão | decisão do dono registrada; na IRA, envio com erro (ou mudança de campo, conforme a decisão) não deixa resultado anterior na tela, com teste que falha sem a correção; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Perguntas ao dono (do `@po`)

Nenhuma bloqueia esta story; as duas são da B-175.

- **Q1.** Na calculadora de IRA, quando o usuário envia um valor com erro, o resultado calculado antes deve sumir da tela, como já acontece no IRIS?
- **Q2.** Se sim, ele deve sumir já quando o usuário muda qualquer campo (como no IRIS) ou só quando ele envia com erro?

## Não conferido pelo `@po`

- Comportamento em navegador do item 3 (só leitura de código, como o `@sm` e o gate).
- `npm test`, `lint`, `typecheck` e `check:migrations` foram rodados **na cópia** com o arquivo novo, não no worktree do `@dev`; a base 2736 não foi medida isoladamente (2739 medido menos os 3 testes novos, contados 39 - 36 nos arquivos citados).
- E2E (Playwright): sem relação, não rodado.
- CodeRabbit: não rodado (CLI só no WSL do dono).

## File List (real, do `@dev`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` | novo, 54 linhas, 3 testes (AC1 a AC3); SHA-256 `0a2f8d240c189bacf5aab128745b453706766241fbbd5d9c99404a62ac480d7d`, igual ao texto exato do `@po` |
| `docs/stories/REL-FIX-113.creatinina-lacunas-de-teste-da-rel-fix-108-ira-dois-erros-e-digitos-nao-ascii.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

Nenhum arquivo de `web/src/`, `supabase/`, `.github/` nem `.aiox-core/`; nenhum teste existente tocado.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO. **Árvore:** worktree `wt-b165`, branch `local/b165`, cabeça de partida `6aafc94`. **Cópia de execução:** `git archive 6aafc94` em `.../scratchpad/dev165/base`, mais o arquivo novo, com `web/node_modules` por link só na cópia (nenhum link deixado no worktree).

### Decisões (IDS)

- **REUSE** do texto exato do `@po` (seção "Texto exato do teste"): o arquivo foi gravado com Python a partir das linhas do bloco `ts` desta story, para preservar os escapes `\uXXXX`. SHA-256 conferido igual ao fixado (`sha256sum`); 54 linhas (`wc -l`); nenhum algarismo não ASCII literal (Python, `isdigit()` com código acima de 127: nenhum).
- Nenhum módulo novo: o teste importa só `decimal-input.ts`, `ira-form.ts` e `iris-staging.ts`, já importados pelos testes da `REL-FIX-108`.
- Linhas citadas reconferidas na cabeça `6aafc94`: `ira-form.ts:62` (`if (prev.thousands) errors.prevCreat = CREATININE_UNIT_MESSAGE`) e `decimal-input.ts:51` (`/^\d*\.\d{3}$/`); `git diff --stat 0926b9f 6aafc94` mostra só esta story.

### Gate (raiz da cópia, com o arquivo novo)

| Comando | Resultado |
|---|---|
| `npm test` sem o arquivo novo (base, tarefa 1) | 2736 testes, 2736 pass, 0 fail, "Piso de cobertura: OK.", exit 0 |
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | 2739 testes, 2739 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 |
| `npm run check:migrations` | "Migration integrity PASS: 46 active file(s)", exit 0 |

### Mutantes da lista fechada (um de cada vez; "antigos" = os cinco arquivos citados, 36 testes; "novo" = o arquivo novo, 3 testes)

| Mutante | Antigos | Novo | Resultado |
|---|---|---|---|
| controle (sem mutante) | 36 pass, 0 fail | 3 pass, 0 fail | — |
| M-A | 36 pass, 0 fail | 2 pass, 1 fail (AC1) | morto |
| M-A3 | 36 pass, 0 fail | 2 pass, 1 fail (AC1) | morto |
| M-B | 36 pass, 0 fail | 1 pass, 2 fail (AC2, AC3) | morto |
| M-B2 | 36 pass, 0 fail | 1 pass, 2 fail (AC2, AC3) | morto |
| M-B3 | 36 pass, 0 fail | 1 pass, 2 fail (AC2, AC3) | morto |
| M-B4 | 36 pass, 0 fail | 2 pass, 1 fail (AC2) | morto |
| M-A2 (controle) | 35 pass, 1 fail | 1 pass, 2 fail (AC1, AC3) | morto |

Igual à tabela do `@po`. Os fontes foram restaurados depois de cada mutante (`diff` contra `git show HEAD:` sem saída). M-B3 e M-B4 usaram as classes `[0-9\uFF10-\uFF19]` e `[0-9\u0660-\u0669]`; M-A2 inseriu a linha antes de `let prevCreat` (`ira-form.ts:57`).

### Varredura e AC4

- Caracteres invisíveis (Cf, Zs fora de U+0020, CR) nos dois arquivos tocados, com Python (`unicodedata.category`): 0 e 0.
- `git diff 0926b9f -- web/src web/tests` mostra só o arquivo novo; nenhum `skip`, `todo` ou `only` no arquivo novo (`grep`).

### Não conferido pelo `@dev`

- Gate rodado na cópia `git archive`, não no worktree (regra da sessão); E2E (Playwright) não rodado; CodeRabbit não rodado (CLI só no WSL do dono).

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-15, iteração 0). Arquivo: `docs/qa/gates/REL-FIX-113-creatinina-lacunas-de-teste-da-rel-fix-108-ira-dois-erros-e-digitos-nao-ascii.yml`.

Conferido por execução própria na cabeça `7ffe819` (base `0926b9f`), em cópias `git archive` fora da árvore (`qa165/` do scratchpad, `web/node_modules` por link só nas cópias, Node v22.23.5), seguindo a regra de parada do `@po`:

| Verificação | Medido |
|---|---|
| Diff contra a base | `git diff --name-status 0926b9f 7ffe819`: 2 `A` (esta story e o teste novo), 451 inserções; `web/src`, testes existentes, `supabase`, `.github`, `.aiox-core`: 0 linha; com o gate, 3 arquivos |
| Arquivo novo | SHA-256 `0a2f8d240c189bacf5aab128745b453706766241fbbd5d9c99404a62ac480d7d`, igual ao fixado e byte a byte igual ao bloco do texto exato (extraído da story por Python); 54 linhas; 3 títulos exatos; sem `skip`, `todo`, `only`; nenhum algarismo não ASCII literal |
| Mutantes (script próprio, um de cada vez; antigos 36 / novo 3) | controle 36/0 e 3/0; M-A 36/0, novo 2/1 (AC1); M-A3 36/0, 2/1 (AC1); M-B 36/0, 1/2 (AC2, AC3); M-B2 36/0, 1/2 (AC2, AC3); M-B3 36/0, 1/2 (AC2, AC3); M-B4 36/0, 2/1 (AC2); M-A2 35/1, 1/2 (AC1, AC3). Todos mortos, igual às tabelas do `@po` e do `@dev`; fontes restaurados (`diff` sem saída) |
| AC7 | `lint` 0, `typecheck` 0, `check:migrations` 0 ("Migration integrity PASS: 46 active file(s)"); `npm test` cabeça 2739/2739/0 fail, base `0926b9f` 2736/2736/0 fail, "Piso de cobertura: OK." nos dois (base + 3) |
| Invisíveis e PII | 0 (Cf, Zs fora de U+0020, CR) na story, no teste e no gate; sem PII (único acerto do `grep` é trecho do SHA-256) |

Achados low, sem iteração: OBS-RF113-01 (a linha B-165 atual cita `IRACalculator.tsx:236-240`; no código são `:240` e `:249`, já corrigido na B-175 proposta); OBS-RF113-02 (a story, não o fonte, tem algarismos não ASCII literais; só registro). Condição do PR: COND-RF113-01 (linhas B-165 e B-175 no plano no mesmo PR). Textos das linhas em `closure_proposals` do gate.

**Não conferido pelo `@qa`:** mutantes fora da lista fechada; navegador (item 3, B-175); E2E; CI e Node do CI; `lint`, `typecheck` e `check:migrations` na base; suíte sobre `main` mais novo que `0926b9f`; CodeRabbit.

## Change Log

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-15 | Draft criado a partir da linha B-165 e do gate da `REL-FIX-108`. | `@sm` (River) |
| 2026-12-15 | 1.1.0. Validated GO (9/10). Status: Draft → Ready. Texto exato do teste (escapes; AC3 com resultado inteiro), lista fechada de 7 mutantes, regra de parada do `@qa`, item 3 movido para a linha nova B-175, atribuição da decisão do item 3 corrigida. | `@po` (Pax) |
| 2026-12-15 | 1.2.0. Implementada: arquivo de teste novo igual ao texto exato (SHA-256 conferido), gate verde (2739 testes, piso OK), 7 mutantes da lista fechada mortos. Status: Ready → InReview. | `@dev` (Dex) |
| 2026-12-15 | 1.3.0. Gate PASS, iteração 0: SHA-256 e diff conferidos, 7 mutantes da lista fechada reproduzidos e mortos, 2736 → 2739 com piso OK, `lint`, `typecheck` e `check:migrations` verdes; achados low OBS-RF113-01 e OBS-RF113-02; COND-RF113-01 (B-165 e B-175 no plano no mesmo PR); QA Results e gate `docs/qa/gates/REL-FIX-113-creatinina-lacunas-de-teste-da-rel-fix-108-ira-dois-erros-e-digitos-nao-ascii.yml` | `@qa` (Quinn) |
| 2026-12-15 | Status: InReview → Done. PR #185 mesclado (`ddc6099`); CI do PR run `49590885024` (cabeça `ba78995`), tentativa 1: 11 jobs success e 1 skipped, 2751 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49592834217` (`ddc6099`), tentativa 1, 11 jobs success e 1 skipped, 2751 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8574180264` success. Total do CI do PR = base do `main` (2748) + 3. Sobra na linha B-175 do plano (pergunta ao dono) | Orquestrador |
