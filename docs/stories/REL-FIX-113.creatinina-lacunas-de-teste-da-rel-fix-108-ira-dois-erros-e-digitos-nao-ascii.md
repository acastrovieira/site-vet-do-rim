# REL-FIX-113 — Creatinina: fecha duas lacunas de teste da REL-FIX-108 (IRA com os dois campos errados; dígitos de outras escritas)

**Status:** Draft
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
- **AC3.** Com a creatinina `'１.２００'`: `parseIrisForm` (cão) devolve `{ input: null, errors: { creatinina: IRIS_ERROR_MESSAGES.creatinina } }`; `parseIraForm` (seção aberta, atual e anterior `'１.２００'`, horas `'24'`) devolve `errors` `{ creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed }`. Mata M-B por outro caminho.
- **AC4.** Nenhum arquivo de `web/src/` muda; nenhum teste existente é editado, removido, pulado nem afrouxado (`git diff` dos testes existentes: 0 linha); o arquivo novo não tem `skip`, `todo` nem `only`.
- **AC5.** Os dois mutantes M-A e M-B, aplicados um de cada vez em cópia `git archive`, são **mortos** pelos testes novos (tabela de mutantes acima; o `@dev` refaz e registra a contagem).
- **AC6.** Sem PII; amostras sintéticas; nenhum caractere invisível proposital no fonte (algarismos não ASCII como escape); varredura de Cf e Zs fora de U+0020 e CR nos arquivos tocados dá 0.
- **AC7.** `lint` 0, `typecheck` 0, `npm test` **total = base do `main` no momento + 3** (base de hoje `0926b9f`: 2736, logo 2739) com "Piso de cobertura: OK.", `check:migrations` PASS.

## Tarefas

- [ ] 1. Reconferir a base: `npm test` na raiz do worktree do `@dev` (esperado 2736 em `0926b9f`, ou o total do `main` no momento).
- [ ] 2. Escrever `web/tests/unit/rel-fix-113-creatinina-lacunas.test.ts` com os 3 testes (AC1 a AC3), importando só módulos que o teste da `REL-FIX-108` já importa.
- [ ] 3. Confirmar que os testes passam sem mutante e que cada mutante (M-A, M-B) os faz falhar (AC5); registrar as contagens.
- [ ] 4. Varrer os arquivos tocados por caracteres invisíveis (AC6).
- [ ] 5. `lint`, `typecheck`, `test` (total e piso), `check:migrations`; preencher "Registro do `@dev`" e a File List real.

## Riscos

- Baixo. Só teste. Um teste que falhasse sem mutante indicaria que o código mudou desde `0926b9f` (rebase), caso em que se reconfere a tabela do "hoje".
- Os testes fixam o comportamento atual da IRA com os dois campos errados. Se o dono decidir depois mudar a regra (B-163), o teste deve ser **editado por decisão**, nunca apagado, e a story daquela mudança diz qual decisão.

## Fora de escopo

- **OBS-RF108-01 (item 3 da linha B-165).** Na IRA, um envio com erro não limpa o resultado que já estava na tela. Lido: `web/src/components/ferramentas/IRACalculator.tsx:216` declara `result` e `:249` é o **único** `setResult` do arquivo (nunca para `null`); o envio com erro sai em `:240` (`if (!values) return`) sem tocar no resultado, e o `onChange` do campo só tira o erro (`:280`, e `:338` para a anterior). No IRIS, `invalidateResult` (`IRISStagingModel.tsx:205-209`) esvazia o resultado a cada mudança. Isso é **mudança de comportamento da tela** (e a linha do plano diz que a decisão é do `@po`, ouvido o `@ux-design-expert`), não teste. Também não há hoje teste que renderize a `IRACalculator` (os arquivos de teste que a citam, como `guardrails/field-e-graficos.test.ts:99`, leem o texto do fonte; conferido por `grep`), então a correção pede decisão de como testar. Fica **aberta** como pergunta abaixo e sem story.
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

## Proposta de teste (rascunho validado na cópia, para o `@dev` adaptar)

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

## Perguntas abertas ao dono

Nenhuma bloqueia esta story. Uma sobra do item 3, em linguagem simples:

- **Q1.** Na calculadora de IRA, se o usuário calcula um grau, depois digita uma creatinina com erro (por exemplo "1.200") e envia, o aviso aparece no campo e o grau antigo continua na tela, ao lado. O número recusado nunca entra no cálculo; o que fica é o resultado velho. Na calculadora de IRIS o resultado some a cada mudança. Você quer que a IRA também apague o resultado antigo quando o envio tem erro (ou quando um campo muda)? Se sim, é uma story própria (decisão do `@po` com o `@ux-design-expert`, e um jeito de testar a tela), não esta.

## Texto proposto para o plano (o orquestrador cola; o `@sm` não edita o plano)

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

## Change Log

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-15 | Draft criado a partir da linha B-165 e do gate da `REL-FIX-108`. | `@sm` (River) |
