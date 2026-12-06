# LOW-FIX-001 — Lote de achados low (B-10), parte 1: guardrails do CI, testes do script de resumo e fechamento documental

**Status:** Draft
**Tipo:** reforço de teste de guardrail e fechamento de achados por escrito (SDC) · **Data:** 2026-12-06
**Origem:** item **B-10** de `docs/plano-conclusao-2026-12.md:70` ("Itens low abertos (CLIN-010, DOC-007, SEC-004, A11Y-005/006, DOC-LF, REQ-LF-04; … REQ-LF3-01 … TEST-LF3-02 … TEST-RF4-01 … TEST-RF4-02 … TEST-RF4-03 … QA-d e QA-h … ) em lote"; `@dev`; 1 d; critério do plano: "Fechados ou aceitos por escrito").
**Executor:** @dev · **Gate:** @qa · **Validação:** @po · **Estimativa:** P, 0,5 dia. Sem banco, sem API, sem migration, sem E2E, sem mudança de comportamento de produto, sem mudança em `.github/`.

> **Esta story é a parte 1 de uma divisão proposta do B-10** (decisão D1). Regra do dono: um PR por item do plano. O lote mistura quatro naturezas (guardrail de CI, produto/API, decisão clínica, segurança); por isso esta story fica só com o que é teste de guardrail e documentação. O resto sai do lote (tabela "Achados", classificação **(c)**).

## Problema

O B-10 junta 14 achados low de 6 gates. Conferidos no código atual de `local/b10` (base `8915973`), a situação é:

- **5 são lacunas de teste de CI que continuam abertas** (TEST-RF4-01, TEST-RF4-02, TEST-RF4-03, QA-d, QA-h): um guardrail que deixa passar um terceiro job em contêiner, um que falha com mensagem que engana quando há comentário no fim da linha, e duas mutações vivas no script de resumo do relatório do Playwright. Nenhuma tem risco de segurança; todas enfraquecem a prova que o CI dá.
- **2 são de documentação e continuam abertos** (DOC-007, A11Y-005): um exemplo de JSDoc que ainda ensina o padrão que o CLIN-007 removeu, e uma divergência aceita que nunca foi escrita na especificação.
- **2 já estão resolvidos ou sem fonte** (DOC-LF: corrigido pela `LAB-FIX-001` v1.0.2; A11Y-006: o id não existe em nenhum gate nem story) e precisam só de registro.
- **5 não cabem aqui** (CLIN-010, SEC-004, REQ-LF-04, REQ-LF3-01, TEST-LF3-02): tocam cálculo clínico, segurança, contrato de API ou texto de produto, e vão para itens próprios.

## Valor

Fecha por escrito, num PR pequeno e só de teste e texto, tudo o que é guardrail e documentação do lote, sem mexer em produto. Cada lacuna de teste fecha com mutação que morre; cada documento fecha com leitura objetiva. Os achados que exigem decisão do dono, do @ux ou do @architect deixam de ficar escondidos num lote de "1 dia" e ganham linha própria no plano (decisão D1).

## Achados do lote: fonte, estado conferido e classificação

Legenda: **(a)** corrigir nesta story; **(b)** aceitar por escrito (decisão do @po); **(c)** tirar do lote para item próprio. "Conferido" = lido ou medido por mim em `local/b10` (2026-12-06). Não executei `npm test` nesta etapa (só leitura); "não conferido" está dito onde vale.

| Id | Fonte (arquivo:linha) | Estado conferido no código atual | Classe |
|---|---|---|---|
| **TEST-RF4-01** (low) | `docs/qa/gates/REL-FIX-004-guardrails-do-ci-residuos-low-do-gate-da-rel-fix-002.yml:203-217` | **Aberto.** `web/tests/unit/guardrails/ci-workflows.test.ts:208` ainda tem `const CONTAINER_JOBS = ['e2e-public', 'e2e-cross-browser']` e o G5 (`:586-606`) itera só essa lista. `.github/workflows/ci.yml` tem hoje exatamente 2 `    container:` (linhas 314 e 386; `grep -n "^    container:"`), então o teste passa, mas um terceiro job em contêiner escaparia. | **(a)** |
| **TEST-RF4-02** (low) | mesmo gate, `:218-233` | **Aberto.** G2 (`:548`) exige `/^ {10}persist-credentials: false$/m` (sem tolerar comentário no fim da linha); G3 (`:562`) lê `node-version:(.*)$` sem tirar o comentário; G5 (`:595`) lê `shell:` em qualquer parte do passo, inclusive dentro de `run:`. O comentário de limites do AC14 (`:441-443`) só declara o caso do G1. | **(a)** (L5 e L8: código; L9: declarar, ver D3) |
| **TEST-RF4-03** (low) | mesmo gate, `:234-245` | **Aberto.** G1 (`:527-538`) usa `/continue-on-error["']?\s*:/`; não lê chave com escape em aspas duplas nem chave complexa `? `. O comentário AC14 (ii) (`:436-440`) não cita escapes nem chave complexa. O gate registra "não verificado se o parser do GitHub Actions aceita essas formas" e eu também não verifiquei. | **(a)** só declaração, ou **(b)** (ver D2) |
| **QA-d** (da TEST-RF6-03, low) | `docs/qa/gates/REL-FIX-006-rastro-do-playwright-nos-jobs-de-smoke-do-ci.yml:86` (mutação) e `:234-251` (achado TEST-RF6-03; "vivas e aceitas" em `:243`) | **Aberto.** `web/scripts/e2e-report-summary.mjs:138-140` escreve `failed_attempts=${failedAttempts.length > 0}`; nenhum teste de `web/tests/unit/e2e-groups.test.ts` combina teste pulado com `GITHUB_OUTPUT` (`grep -n skipped` só acha `:132`, `:140` e contagens de `stats`; o `GITHUB_OUTPUT` só é ligado em `runSummary`, `:195-230`). | **(a)** (ver D4) |
| **QA-h** (idem) | `docs/qa/gates/REL-FIX-006-…yml:87` e `:243-251` | **Aberto.** `FAILED_ATTEMPT = new Set(['failed', 'timedOut', 'interrupted'])` em `e2e-report-summary.mjs:29`; `grep -n "interrupted" web/tests/unit/e2e-groups.test.ts` devolve vazio (só `timedOut` aparece, `:263`). Tirar `interrupted` do conjunto não falha teste algum. | **(a)** (ver D4) |
| **DOC-007** (low) | `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:695-703` | **Aberto.** `web/src/components/ui/Field.tsx:107` ainda mostra `<input {...control} type="number" inputMode="decimal" step="0.1" />` no JSDoc. É comentário (zero efeito de execução). O guardrail `field-e-graficos.test.ts:146-148` ("CLIN-009: … não usam `input type="number"`") olha componentes nomeados, não o JSDoc do `Field` (não conferi que o arquivo do `Field` não está na lista dele; a tarefa 4 confere). | **(a)** |
| **A11Y-005** (low, `accepted` no gate) | `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:740-747` e `:424-427`; `docs/stories/ITER-005.acessibilidade-e-ux.md:485,503` | **Aceito no gate, mas a ação sugerida ("registrar a divergência na especificação") não foi feita.** `docs/ux/especificacao-contraste-e-field.md:550` ainda diz `focus-visible:…` para o Foco do `Field`; o código usa `focus-within` (`web/src/components/ui/Field.tsx:35-36`, justificativa em `:27-30`). `grep -n "focus-within" docs/ux/especificacao-contraste-e-field.md` não acha nada. | **(a)** (texto; D5) |
| **A11Y-006** | **fonte não encontrada.** Procurei `A11Y-006` em todo o repositório (`grep -rn "A11Y-006"` em `docs/`, `web/`, `supabase/`, `.aiox/`, incluindo `docs/_archive/` e todos os `docs/qa/gates/*.yml`): a única ocorrência é a própria linha do plano (`docs/plano-conclusao-2026-12.md:70`, "A11Y-005/006"). Os ids A11Y existentes são só `A11Y-005` (ITER-005). Provável grafia errada ou item que nunca foi escrito; **não inventei conteúdo**. | **(b)** retirar do texto do plano (D6) |
| **DOC-LF** (DOC-LF-07, -08, -09, low, gate da `LAB-FIX-001`) | `docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml:188-225` (o plano só diz "DOC-LF"; os únicos ids com esse prefixo são DOC-LF-07 a -09, mais o `INFO-LF-10`, info) | **Já resolvido.** `docs/runbooks/lab-fix-001-aplicacao-producao.md:7` ("Revisto em 2026-12-04, com os achados DOC-LF-07, DOC-LF-08 e DOC-LF-09"); `:63` traz a instrução "destaque só o SELECT … *Run selected*" (DOC-LF-07); `:77` e `:90` trazem `soma_pesos_em_gramas` como inteiro, "idêntica antes e depois" (DOC-LF-08); `:109` diz "nenhuma linha … é o esperado" (DOC-LF-09). Registro: `docs/stories/LAB-FIX-001.peso-do-paciente-virgula-e-tres-casas.md:95` (v1.0.2) e `:81`. O gate YAML ainda lista os três como achados sem `status:` fechado. | **(a)** só registro (fechar no gate; D7) |
| **REQ-LF-04** (low) | `docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml:149-160` | **Aberto.** `web/src/app/api/pets/route.ts:72` e `web/src/app/api/pets/[id]/route.ts:106` usam `optionalNumber(body.peso_atual, 'Peso atual', 0.01, 250)`; `web/src/lib/api-validation.ts:206-224` (`optionalNumber`) só checa faixa e inteiro, sem casas. 4.1255 enviado direto à API segue sendo aceito e arredondado pelo banco. O formulário já recusa a 4ª casa. | **(c)** contrato de API de dado clínico; ver tabela de divisão |
| **REQ-LF3-01** (low) | `docs/qa/gates/LAB-FIX-003-exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.yml:130-146` | **Aberto.** `web/src/app/api/lab/export/route.ts:192-196` (404 com `exportSkippedEmptyMessage(skippedLaudos) ?? …`) e `web/src/lib/lab/export-selection.ts:52-58` (mensagem só do laudo ilegível). A decisão de redação é de produto (@po); o gate sugere juntar as duas causas e diz "pode ir junto do B-15". | **(c)** texto de produto, mesma rota do B-17 e B-15 |
| **TEST-LF3-02** (low) | mesmo gate, `:147-159` | **Aberto.** `web/tests/unit/api-handlers-lab.test.ts:508-510` (cota "unavailable") só afirma `x-ratelimit-policy`; os testes de `x-export-skipped` (`:397`, `:415`, `:439`) não usam `rateLimit: 'unavailable'`. É só teste (uma linha de fixture e duas asserções), mas no mesmo arquivo e na mesma rota que o B-17 e o REQ-LF3-01. | **(c)** junto do item da exportação (seria **(a)** se o @po preferir; D1) |
| **CLIN-010** (low, clínico) | `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:682-694` | **Aberto.** `web/src/lib/forms/decimal-input.ts:14-34` lê "1.200" como 1,2 (`DECIMAL = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/`, cabeçalho: "não há separador de milhar"); `parseIrisForm` (`web/src/lib/iris-staging.ts:79-83`) aceita 1,2 mg/dL. Corrigir muda como o leitor (compartilhado por peso, IRA e Reposição) lê números e cria texto de erro novo. O próprio gate diz: "Decisão do dono; sem texto novo sem @ux". | **(c)** decisão do dono + @ux |
| **SEC-004** (low, segurança) | `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:732-739` | **Aberto e não conferido.** O redirect 308 está em `web/next.config.ts:57-65` (`redirects()`), e o `headers()` com `source: '/(.*)'` está em `:19-24`. A conferência pedida pelo gate ("na Vercel (Preview)") não é possível aqui: não tenho acesso à Vercel e `next start` local não foi executado. Se faltar cabeçalho, a correção mexe em `proxy.ts` ou em rota (segurança). | **(c)** @architect/@devops, com Preview |
| **QA-d / QA-h** | ver linhas acima | | **(a)** |

Resumo: **(a)** TEST-RF4-01, TEST-RF4-02, TEST-RF4-03 (declaração), QA-d, QA-h, DOC-007, A11Y-005, DOC-LF (registro); **(b)** A11Y-006 (retirar do plano; fonte inexistente); **(c)** CLIN-010, SEC-004, REQ-LF-04, REQ-LF3-01, TEST-LF3-02.

## Divisão proposta do B-10 (decisão D1)

Esta story cobre só a parte 1. Linhas novas do plano, em texto pronto (o plano **não** foi editado; ids B-28 a B-31 seguem o último existente, B-27; o @po ajusta a numeração):

- **B-10 (reescrita da linha, para a parte 1):** `| B-10 | Itens low do lote que são teste de guardrail e documentação (story LOW-FIX-001): TEST-RF4-01, TEST-RF4-02 e TEST-RF4-03 do gate da REL-FIX-004 (guardrail de CI), QA-d e QA-h do gate da REL-FIX-006 (testes do script de resumo), DOC-007, A11Y-005 (registro na especificação) e fechamento por escrito de DOC-LF (já resolvido na LAB-FIX-001 v1.0.2); A11Y-006 sem fonte, retirado. CLIN-010, SEC-004, REQ-LF-04, REQ-LF3-01 e TEST-LF3-02 saem do lote (B-28 a B-31) | @dev | — | 0,5 d | Cada achado fechado no gate com prova (mutação morta ou leitura), ou aceito por escrito; lint, typecheck e test verdes |`
- **B-28:** `| B-28 | Exportação do laboratório, achados low do gate da LAB-FIX-003: REQ-LF3-01 (404 "nada exportado" cita só o laudo ilegível quando o período pedido também não tem laudo legível; @po decide a redação e se junta as duas causas) e TEST-LF3-02 (X-Export-Skipped junto de X-RateLimit-Policy: degraded-read-only, uma linha de fixture e duas asserções em api-handlers-lab.test.ts). Mesma rota do B-17; fazer depois do B-17 ou junto dele, e avaliar com o B-15 | @dev, @po, @qa | B-17 | 0,25 d | Mensagem decidida e testada com literal; teste de cota degradada com descarte; mutação que tira o cabeçalho morre |`
- **B-29:** `| B-29 | Peso do paciente pela API, REQ-LF-04 do gate da LAB-FIX-001: a API e as RPCs aceitam qualquer número de casas e o banco arredonda (4.1255 vira 4.126). @po decide entre recusar a 4ª casa na rota (optionalNumber com opção de casas; sem migration) ou aceitar por escrito; qualquer mudança na RPC é migration nova e @data-engineer | @po, @dev, @data-engineer | — | 0,25 d | Decisão registrada; se recusar, teste que falha antes e passa depois nas duas rotas (POST e PATCH) |`
- **B-30:** `| B-30 | CLIN-010 (low, clínico, gate da ITER-005): creatinina de laudo em µmol/L com ponto de milhar ("1.200") é lida como 1,2 mg/dL (estágio errado). Decisão do dono sobre recusar "ponto + 3 dígitos" ou mostrar dica "use mg/dL"; @ux redige o texto; o leitor decimal é compartilhado com peso, IRA e Reposição | dono, @ux-design-expert, @dev, @qa | — | 0,5 d | Decisão do dono registrada; teste antes/depois nos campos afetados; sem texto novo sem @ux |`
- **B-31:** `| B-31 | SEC-004 (low, gate da ITER-005): o 308 de /ferramentas/calculadora-tfg pode sair sem os cabeçalhos de headers(). Conferir na Vercel (Preview) com curl -I; se faltar, mover o redirect para proxy.ts ou page.tsx com permanentRedirect(), ou aceitar formalmente | @architect, @devops | — | 0,25 d | Cabeçalhos conferidos no Preview, ou correção com teste, ou aceite por escrito do @architect |`

## Decisões em aberto para o @po

> Cada decisão traz opções e a recomendação do @sm. O @dev não começa antes de o @po fechar D1 a D7 (a validação pode fechar todas de uma vez).

**D1 — Dividir o B-10?**
- A) Dividir como na seção anterior: esta story (parte 1) + B-28 a B-31. **Recomendada:** respeita "um PR por item"; só esta parte é 100% teste e texto; as demais precisam de decisão (@po, dono, @ux, @architect) ou tocam API, texto de produto e segurança.
- B) Manter tudo numa story. Não recomendo: o PR misturaria CI, API de dado clínico e redirect de segurança, com revisores diferentes, e o "1 d" do plano não inclui as decisões.
- C) Variante de A: levar o TEST-LF3-02 (só teste) para esta story. Não recomendo: é o mesmo arquivo e a mesma rota do B-17; fica melhor junto dele (conflito de merge).

**D2 — TEST-RF4-03 (escape em chave entre aspas duplas; chave complexa `?`).**
- A) **Só declarar** no comentário de limites (AC14 (ii)) que o G1 não lê as duas formas, sem código novo. **Recomendada:** o gate diz que só aparecem por evasão deliberada, "não verificado se o parser do GitHub Actions aceita"; um regex a mais para YAML é mais fragilidade (ver o histórico do Q32 na REL-FIX-004).
- B) Acrescentar guardrail que recusa, em `.github/workflows/*.yml`, linha de chave com `\` dentro de aspas duplas ou com `? ` no início. Custo baixo, mas sem prova de que o Actions aceita essas formas.
- C) Aceitar por escrito, sem tocar no comentário. Fica pior que A.

**D3 — TEST-RF4-02, caso L9 (texto `shell:` dentro de `run:` dispara o G5).**
- A) **Só declarar** no comentário do AC14 que o G5 também dispara com texto em `run:` (falso positivo aceito, falha alto). **Recomendada:** é o que o gate sugere; consertar exigiria ler o escalar em bloco, que o AC14 (ii) já declara fora do alcance.
- B) Fazer o G5 ignorar o corpo de `run:`. Mais código num regex que já tem limites; risco de abrir burla.
- (L5 e L8, comentário de fim de linha em `persist-credentials: false` e em `node-version`, são consertados em todos os casos; ver AC2.)

**D4 — QA-d e QA-h: o gate da REL-FIX-006 os chama "vivas e aceitas" (`:243`), e o plano os pôs no B-10.**
- A) **Fechar com teste** (um caso de teste pulado com `GITHUB_OUTPUT`; um caso com resultado `interrupted`), sem mexer no script. **Recomendada:** custo de ~20 linhas de teste, e o `failed_attempts` é a condição do upload do rastro (o B-25 depende dele).
- B) Aceitar por escrito de novo. Não recomendo: o B-25 reaproveita essa saída.

**D5 — A11Y-005: confirmar o aceite e como registrar.**
- A) **Registrar a divergência em `docs/ux/especificacao-contraste-e-field.md`** (nota junto da linha 550: o `Field` usa `focus-within`, por causa do `input type="date"`, K3 da ITER-005), mantendo o aceite do @qa. **Recomendada.** Dono da especificação é o @ux; a nota é só texto e o @po confirma.
- B) Trocar o `Field` para `focus-visible`. Rejeitada: reintroduz o defeito K3 (anel some no botão do calendário do `input date`, `Field.tsx:27-30`) e é mudança de produto.

**D6 — A11Y-006 não tem fonte.**
- A) **Retirar "A11Y-006" do texto do B-10 e registrar "sem fonte localizada em 2026-12-06".** **Recomendada:** não dá para classificar um achado sem descrição.
- B) Pedir ao @ux/@qa o que era. Se alguém tiver a descrição, vira item novo; não bloqueia esta story.

**D7 — DOC-LF: quem fecha no gate YAML.** O runbook já foi corrigido (evidência na tabela). O gate da `LAB-FIX-001` continua sem `status` fechado nos três achados.
- A) **O @qa fecha DOC-LF-07, -08, -09 no gate com a evidência da tabela** (re-review do @qa de runbook estava "pendente" na v1.0.2 da `LAB-FIX-001`; esta story não edita gates). **Recomendada.**
- B) O @po aceita o fechamento por leitura desta story. Aceitável.

## Critérios de aceite

> Verificáveis por comando ou leitura objetiva. "Mutação morre" = `npm test` falha **no teste indicado** com a mutação aplicada em cópia de trabalho; "controle passa" = o arquivo de teste fica verde com o controle aplicado. Todos os ACs valem depois de D1 = A (se outra, o @po reescreve a lista).

- [ ] **AC1 (TEST-RF4-01).** O teste lê do texto de `ci.yml` (sem linhas inteiras de comentário) todo job com `^    container:` e afirma igualdade de conjuntos com `CONTAINER_JOBS`, com mensagem no formato "job <id> tem container: e não está em CONTAINER_JOBS; acrescente-o (ganha imagem, `--user 1001`, `defaults.run.shell: bash` e G5)" e, no sentido inverso, "job <id> está em CONTAINER_JOBS e não tem container:". Prova: M1 e M2 morrem; C1 passa.
- [ ] **AC2 (TEST-RF4-02, L5 e L8).** O G2 aceita `persist-credentials: false` seguido de comentário de fim de linha (`  # texto`) e o G3 lê `node-version` sem o comentário de fim de linha; os dois **continuam recusando** valor errado mesmo com comentário (`persist-credentials: true # false`, `node-version: '22.17.0' # 22.18.0`). A mensagem do G2 passa a dizer "(sem aspas; o comentário no fim da linha é aceito)" ou equivalente. Prova: C2 e C3 passam; M3 e M4 morrem.
- [ ] **AC3 (TEST-RF4-02 L9 e TEST-RF4-03, D2 = A e D3 = A).** O comentário de limites do AC14 de `ci-workflows.test.ts` (bloco que começa em `// REL-FIX-004 (B-14)`) passa a declarar: (iv) o G5 também dispara com o texto `shell:` dentro de `run:` (falso positivo aceito, falha alto); (v) o G1 não lê chave com escape em aspas duplas (`"continue\x2don-error"`) nem chave complexa (`? continue-on-error`), formas que só aparecem por evasão deliberada e cuja aceitação pelo GitHub Actions **não foi verificada**. Leitura objetiva do diff; nenhuma asserção nova para essas formas.
- [ ] **AC4 (QA-d).** `web/tests/unit/e2e-groups.test.ts` tem teste que roda `e2e-report-summary.mjs` (via `runSummary`) com um relatório que tem **só testes pulados** (nenhuma tentativa não aprovada) e afirma `output === 'failed_attempts=false\n'`, que a seção "Tentativas que falharam" não aparece e que a lista de pulados aparece; e um segundo caso com **pulado + flaky** que afirma `failed_attempts=true\n` e que o teste pulado não vira linha de tentativa. Prova: M5 morre.
- [ ] **AC5 (QA-h).** O mesmo arquivo tem teste com uma tentativa de `status: 'interrupted'` (teste `unexpected`, uma tentativa) que afirma `failed_attempts=true\n`, a linha `· tentativa 1/1 ·` com o resultado do teste, e `status: 0`. Prova: M6 morre.
- [ ] **AC6 (DOC-007).** O exemplo do JSDoc de `web/src/components/ui/Field.tsx` (hoje `:107`) mostra `type="text" inputMode="decimal"` e cita `readDecimalInput` (`web/src/lib/forms/decimal-input.ts`) como leitor do valor, sem `type="number"` nem `step`. Só comentário: `git diff -U0 origin/main...HEAD -- web/src/components/ui/Field.tsx | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[+-]\s*(\*|/\*\*|\*/)'` devolve vazio (nenhuma linha de código mudou).
- [ ] **AC7 (A11Y-005, D5 = A).** `docs/ux/especificacao-contraste-e-field.md` registra, junto do Foco do `Field` (hoje `:550`), que o código usa `focus-within` e não `focus-visible`, o motivo (botão do calendário do `input type="date"`, K3 da ITER-005, `Field.tsx:27-30`), o efeito (anel também no clique com mouse em `select` e `date`; sem impacto em WCAG) e o aceite (A11Y-005, low, @qa, `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:740`). Prova: `grep -n "focus-within" docs/ux/especificacao-contraste-e-field.md` acha a nota.
- [ ] **AC8 (DOC-LF, D7).** A seção "Registro do @sm" desta story traz, para DOC-LF-07, -08 e -09, o fechamento proposto com a evidência (arquivo:linha) da tabela, em texto pronto para o @qa colar no gate. Esta story **não edita** `docs/qa/gates/*.yml`.
- [ ] **AC9 (A11Y-006, D6).** O registro "A11Y-006: fonte não encontrada" está nesta story (feito) e o texto novo da linha do B-10 (proposta na seção de divisão) não o cita. Esta story não edita o plano.
- [ ] **AC10 (mutações).** Cada mutação da lista obrigatória foi aplicada em cópia de trabalho, testada e **desfeita**, nunca commitada; um registro por mutação (id, mutação, teste que a matou, primeira linha da mensagem de falha) está no Dev Agent Record. Os controles C1 a C3 passam. Ao final, `git status --short .github web/package.json web/package-lock.json web/scripts` está vazio.
- [ ] **AC11 (escopo).** `git diff --name-only origin/main...HEAD` lista, de código/teste, **apenas** `web/tests/unit/guardrails/ci-workflows.test.ts`, `web/tests/unit/e2e-groups.test.ts` e `web/src/components/ui/Field.tsx` (só o comentário); de documentação, só esta story, `docs/ux/especificacao-contraste-e-field.md` e, se o orquestrador atualizar, `docs/STATUS.md` e a linha do B-10 do plano. **Se algum teste exigir mudar o `ci.yml` ou o `e2e-report-summary.mjs`, parar e devolver ao @po** (muda de teste para mudança de CI/script; precisa de prova por execução e revisão do @devops).
- [ ] **AC12 (sem dependência nova).** `web/tests/unit/guardrails/guardrails-sem-import.test.ts` continua verde; o diff não acrescenta `import` além de `node:*`/`typescript`.
- [ ] **AC13 (mensagens que ensinam).** Toda asserção nova de guardrail (AC1, AC2) tem mensagem que diz **onde** (arquivo, job ou passo) e **o que fazer**. Prova: a primeira linha da mensagem de M1, M2, M3 e M4, registrada no AC10, contém as duas coisas.
- [ ] **AC14 (gate de saída).** `npm run lint`, `npm run typecheck` e `npm test` **verdes na raiz**, sem mutação aplicada; contagem de testes antes e depois registrada no Dev Agent Record (antes: não medida por mim; o @dev mede em `local/b10` antes de começar).

## Mutações obrigatórias (aplicadas e desfeitas, nunca commitadas)

| Id | Mutação (cópia de trabalho) | Deve morrer em |
|---|---|---|
| M1 | acrescentar `container: { image: 'x' }` (ou o mesmo bloco de `e2e-public`) a um terceiro job de `ci.yml` (por exemplo `quality`), sem tocar em `CONTAINER_JOBS` | AC1 (conjunto) |
| M2 | tirar `'e2e-cross-browser'` de `CONTAINER_JOBS` (o `ci.yml` intacto) | AC1 (sentido inverso) |
| M3 | `persist-credentials: true # false` no checkout de `e2e-public` | G2 |
| M4 | `node-version: '22.17.0' # 22.18.0` no `setup-node` de `e2e-public` | G3 |
| M5 | em `e2e-report-summary.mjs:139`, trocar a condição por `failedAttempts.length > 0 \|\| skipped.length > 0` | AC4 |
| M6 | em `e2e-report-summary.mjs:29`, tirar `'interrupted'` do conjunto `FAILED_ATTEMPT` | AC5 |

**Controles negativos (devem passar):** C1 `ci.yml` intacto (os dois jobs em contêiner = `CONTAINER_JOBS`); C2 `persist-credentials: false  # nota` no checkout de `e2e-public` (L5); C3 `node-version: '22.18.0'  # piso de engines` no `setup-node` de `e2e-public` (L8).

Para iterar mais rápido (dentro de `web/`): `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` e o mesmo para `tests/unit/e2e-groups.test.ts`. A prova final é `npm test` na raiz, sem mutação.

## Definição de pronto

- AC1 a AC14 marcados; M1 a M6 mortas, C1 a C3 verdes, tudo desfeito e registrado; `lint`, `typecheck` e `npm test` verdes na raiz; File List, Dev Agent Record e Change Log preenchidos.
- O gate do @qa registra, por achado: TEST-RF4-01, TEST-RF4-02, QA-d e QA-h **fechados** (mutação reaplicada pelo @qa); TEST-RF4-03 **fechado por declaração** (ou aceito por escrito, D2); DOC-007 e A11Y-005 **fechados por leitura**; DOC-LF-07 a -09 **fechados** (D7); A11Y-006 **sem fonte**.
- O @po confirma, por escrito, D1 e as linhas B-28 a B-31 (o plano é atualizado pelo orquestrador, não por esta story).

## Dependências

- `REL-FIX-004` e `REL-FIX-006` (Done): fonte dos guardrails e do script.
- **Coordenação com o B-25** (`@devops`/`@qa`, depende do B-24): o B-25 mexe no `ci.yml` (condição e `path` do upload) e, quase certamente, em `ci-workflows.test.ts`. Esta story também edita esse arquivo de teste. **Não fazer em paralelo**; quem entrar depois rebaseia. Escopo não duplicado: o B-25 não tem QA-d, QA-h nem TEST-RF4-*; esta story não toca o upload do rastro.
- **Coordenação com o B-17** (low, `ITER-004`: 503 `LOOKUP_FAILED` em `lab/export`): não há sobreposição com esta parte. O B-17 só encosta no B-10 nas partes que esta story tirou (B-28).
- Sem dependência de produção, banco ou credenciais.

## Tarefas

- [ ] 1. Medir `npm test` em `local/b10` antes de mexer (contagem para o AC14) e conferir que as linhas citadas na tabela ainda batem (a base pode andar).
- [ ] 2. AC1: função que lista os jobs com `^    container:` (sobre o texto sem comentários, reaproveitando o recorte de jobs de `workflowSteps`/`jobBlock`) e asserções de igualdade nos dois sentidos, com as mensagens do AC1/AC13.
- [ ] 3. AC2: tolerar `\s+#.*$` no valor de `persist-credentials` e de `node-version`, sem enfraquecer a recusa de valor errado; ajustar a mensagem do G2.
- [ ] 4. Conferir (AC6) que `iris-e-funil.test.ts`, `field-e-graficos.test.ts` e `iter005-*field*.test.ts` não leem o texto do JSDoc do `Field`; trocar o exemplo.
- [ ] 5. AC3: acrescentar (iv) e (v) ao comentário de limites.
- [ ] 6. AC4 e AC5: três casos novos em `e2e-groups.test.ts`, reaproveitando `smokeReport`, `runSummary` e `attemptLines`; relatórios sintéticos, sem texto de página.
- [ ] 7. AC7: nota na especificação do `Field`.
- [ ] 8. AC10: mutações e controles, um por vez; `git status --short` limpo nos caminhos do AC10 ao final.
- [ ] 9. AC14: `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## Testing

Testes de unidade de guardrail e de script (`node:test`, arquivos existentes). Determinísticos: texto de workflow e relatórios sintéticos do Playwright; nenhum E2E, nenhum teste de tempo, nunca `skip`/`todo`/`only`/`fixme`. As mutações provam que cada teste novo **morde**; os controles provam que o conserto do TEST-RF4-02 não introduz falso negativo nem falso positivo conhecido.

## Riscos

- **Regex sobre YAML** (herdado da REL-FIX-004): o AC1 usa `^    container:` e não lê `container` em forma de fluxo ou com outro recuo; um `container` em forma de fluxo ou com outro recuo seria ignorado (não falha alto). Mitigação: o limite entra no comentário do AC3 e o conjunto é afirmado nos dois sentidos.
- **Tolerar comentário no valor** (AC2) pode virar burla se mal escrito (`true # false`): coberto por M3 e M4.
- **Conflito de merge com o B-25** em `ci-workflows.test.ts`: tratado em "Dependências".
- **Mudança de CI sem prova:** se o @dev concluir que precisa editar `ci.yml` ou o script, vale a trava do AC11.
- **Números e linhas desta story** foram lidos em `8915973`; podem ter andado (tarefa 1).

## Fora de escopo

- Qualquer item (c): CLIN-010, SEC-004, REQ-LF-04, REQ-LF3-01, TEST-LF3-02 (itens B-28 a B-31, se o @po aprovar a divisão).
- OBS-RF4-04 (passo de teste do `e2e-cross-browser` ignorar o navegador da matriz): é `info`, fora do lote B-10; o @po decide se vira item.
- QA-c2 e QA-f do gate da REL-FIX-006: já fechados antes (`partial_note` do gate, `:236-242`); não reabrir.
- Mudar `ci.yml`, o script `e2e-report-summary.mjs`, `.github/`, `web/src` (exceto o comentário do `Field`), banco, migration ou produção.
- O B-25 (rastro do Playwright no E2E Public) e o B-17 (503 `LOOKUP_FAILED`).

## Dev Notes (conferido por leitura, 2026-12-06)

- Reaproveitar `withoutComments`, `jobBlock`, `workflowSteps`, `stepWith`, `stepName`, `workflowFiles`, `CONTAINER_JOBS` de `ci-workflows.test.ts`. O guardrail não pode importar `src/` nem parser de YAML (`guardrails-sem-import.test.ts`).
- `e2e-groups.test.ts:170-230` tem `smokeReport` (relatório sintético no formato do Playwright 1.61.1), `runSummary` (liga `GITHUB_STEP_SUMMARY` e `GITHUB_OUTPUT` em arquivos temporários) e `attemptLines`. Para `interrupted`: o teste fica `status: 'unexpected'`, o resultado `status: 'interrupted'`.
- Em `e2e-report-summary.mjs`, o teste pulado tem `t.status === 'skipped'` e não passa por `collectFailedAttempts` com resultado não aprovado; por isso `failed_attempts` fica `false` hoje (o AC4 prova isso e a M5 prova que o teste morde).
- A11Y-005 e DOC-007 vêm do gate da `ITER-005`; o JSDoc do `Field` é só comentário.
- Ignorar arquivos temporários `web/tests/e2e/zz-*` de outro agente, se aparecerem no `git status`.

## Registro do @sm

- [AUTO-DECISION] Id `LOW-FIX-001` → livre (`docs/stories` não tem prefixo `LOW`; padrão `{área}-FIX-{nº}`) (razão: o lote não tem área única).
- [AUTO-DECISION] Dividir o B-10 → proposta D1 = A (razão: um PR por item; natureza e revisores diferentes).
- [AUTO-DECISION] CLIN-010 e SEC-004 → (c) (razão: cálculo clínico e segurança; o gate manda decisão do dono/@ux e conferência na Vercel).
- [AUTO-DECISION] REQ-LF-04 → (c) (razão: contrato de API de dado clínico e possível migration; o gate diz "@po decide").
- [AUTO-DECISION] QA-d e QA-h → (a), com D4 (razão: o B-25 reaproveita `failed_attempts`).
- [AUTO-DECISION] "DOC-LF" do plano = DOC-LF-07, -08, -09 do gate da `LAB-FIX-001` (razão: únicos ids com esse prefixo; o `INFO-LF-10` é info).
- [AUTO-DECISION] A11Y-006 → sem fonte; nenhum conteúdo inventado (razão: grep em todo o repositório).
- Fechamento proposto para colar no gate da `LAB-FIX-001` (texto pronto, para o @qa, D7): "DOC-LF-07, DOC-LF-08 e DOC-LF-09: FECHADOS. Runbook `docs/runbooks/lab-fix-001-aplicacao-producao.md` revisto em 2026-12-04 (v1.0.2 da LAB-FIX-001): instrução de *Run selected* (`:63`), soma dos pesos em gramas como inteiro (`:77`, `:90`) e 'nenhuma linha' como esperado do LF-02 (`:109`). Conferido por leitura em 2026-12-06 pelo @sm; o re-review do @qa de runbook segue como o da v1.0.2 (pendente)."
- Não conferido: `npm test` (não executado), existência real de cabeçalhos do 308 na Vercel (SEC-004), se o GitHub Actions aceita chave com escape ou complexa (TEST-RF4-03), contagem atual de testes.

## File List

Prevista (o @dev atualiza):

- `web/tests/unit/guardrails/ci-workflows.test.ts` (modificado: AC1, AC2, comentário AC3)
- `web/tests/unit/e2e-groups.test.ts` (modificado: AC4, AC5)
- `web/src/components/ui/Field.tsx` (modificado: só o comentário JSDoc, AC6)
- `docs/ux/especificacao-contraste-e-field.md` (modificado: nota do AC7)
- `docs/stories/LOW-FIX-001.lote-de-achados-low-parte-1-guardrails-do-ci-e-fechamento-documental.md` (esta story)
- (do @qa) `docs/qa/gates/LOW-FIX-001-….yml`; fechamentos nos gates da `REL-FIX-004`, `REL-FIX-006`, `LAB-FIX-001` e `ITER-005`

## Dev Agent Record

_(a preencher pelo @dev: contagem de testes antes e depois, uma linha por mutação M1 a M6 e controle C1 a C3, diferenças entre o texto da story e o código na data da implementação, não verificado.)_

## QA Results

_(a preencher pelo @qa.)_

## Change Log

| Versão | Data | Autor | Mudança |
|---|---|---|---|
| 0.1 | 2026-12-06 | @sm (River) | Rascunho (Status: Draft) a partir do item B-10 do plano e dos gates da `ITER-005`, `LAB-FIX-001`, `LAB-FIX-003`, `REL-FIX-004` e `REL-FIX-006`. Parte 1 de uma divisão proposta (D1); achados CLIN-010, SEC-004, REQ-LF-04, REQ-LF3-01 e TEST-LF3-02 classificados (c). |
