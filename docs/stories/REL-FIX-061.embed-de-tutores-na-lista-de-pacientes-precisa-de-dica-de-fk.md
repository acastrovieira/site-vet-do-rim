# REL-FIX-061 — Lista de pacientes do `/lab` não carrega em produção: o embed `tutores(nome)` é ambíguo (duas FKs de `pets` para `tutores`); dica explícita de FK e guardrail que trava a regressão

**Status:** Draft (2026-12-09, `@sm`)
**Tipo:** correção de defeito em produção (SDC): **uma linha de `web/src`**, um guardrail novo de teste e, se o `@po` aceitar a D1, uma linha de log. **Sem migration.**
**Base da medição:** `main` em `e450a74` (Node 22.23.5, `typescript` 5.9.3, `@supabase/postgrest-js` e `@supabase/supabase-js` 2.105.4, de `web/node_modules`).
**Origem:** item **B-114** (novo; ainda não está em `docs/plano-conclusao-2026-12.md`: ver "Texto proposto para o plano"). Defeito confirmado pelo dono em produção.
**Executor:** `@dev` (correção e guardrail) e `@qa` (mutantes e gate) · **Estimativa:** **0,35 d** (palpite, não medido; o protótipo do guardrail já existe em cópia).
**Dependência:** nenhuma.
**Numeração:** `REL-FIX-061` indicada pelo orquestrador.
**CodeRabbit:** o CLI só roda no WSL do dono; não exigido aqui (mesma prática das stories anteriores do plano).

## Problema

### Em linguagem simples (para o dono)

Em produção, a tela **Pacientes** do `/lab` mostra "Não foi possível carregar os pacientes", mesmo com a clínica ativa. A lista pede ao banco cada paciente **junto com o nome do tutor**. Só que o banco tem **duas** ligações entre paciente e tutor (uma simples, pelo código do tutor, e outra "de clínica", que garante que paciente e tutor são da mesma clínica). Com duas ligações, o banco não sabe qual usar e **recusa a pergunta**. O código nunca disse qual ligação usar, e nenhum teste pegou porque o banco é simulado nos testes.

A correção é dizer qual ligação usar, na própria pergunta. Não muda dado, não muda banco, não muda o que o usuário vê quando a lista carrega.

### No código (conferido em `e450a74`)

- `web/src/app/lab/pacientes/page.tsx:50`: `.select('id, nome, especie, raca, status_paciente, criado_em, tutores(nome)', { count: 'exact' })` na tabela `pets`. O resultado é convertido com `as { data: ...; error: Error | null; count: number | null }` (a partir da linha 60; o tipo `error: Error | null` está na linha 70) e a tela mostra o aviso quando `Boolean(error) || count === null` (linha 74).
- **Duas FKs de `pets` para `tutores`** (lista do dono em produção, ambas `convalidated = true`): `fk_pets_tutor_same_clinic` (`FOREIGN KEY (clinic_id, tutor_id) REFERENCES tutores(clinic_id, id) ON DELETE CASCADE`) e `pets_tutor_id_fkey` (`FOREIGN KEY (tutor_id) REFERENCES tutores(id) ON DELETE CASCADE`). Nas migrations: a simples nasce no `CREATE TABLE` de `20260531000000_full_schema_setup.sql:89` (nome padrão do Postgres para `REFERENCES` na coluna; o nome em si não está escrito em migration); a composta em `20260718100000_tenancy_expand.sql:343` e `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:304`. As duas também estão em `web/src/types/database.generated.ts:529` e `:536` (`Relationships` de `pets`).
- **Essa é a única ocorrência de embed em `web/src`** (varredura abaixo): `grep -rn "tutores(" web/src supabase/functions` devolve só a linha 50 dessa página.
- **Por que os testes não pegaram:** o Supabase é simulado nos testes de unidade e no E2E; e **o `tsc` também não pega** (medido, ver "Reprodução"): o tipo gerado já sabe que a relação é ambígua, mas o `as { ... }` da página esconde isso.

## Reprodução por execução (2026-12-09, Node 22.23.5, `e450a74`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b114/` (`pairs.mjs`, `cp/`, `page.orig`, `page.fixed`; fora do repositório, não versionados). Tudo em **cópia** de `git archive` fora da árvore, com `web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada.

### 1. O tipo gerado já acusa a ambiguidade; o `as` da página a esconde

Arquivo de sonda com `createClient()` de `@/lib/supabase/server` (cliente tipado `Database`), cada consulta atribuída a `number` para o `tsc` imprimir o tipo inferido de `tutores`:

| Embed | Tipo inferido de `tutores` (postgrest-js 2.105.4) |
|---|---|
| `tutores(nome)` (hoje) | `SelectQueryError<"Could not embed because more than one relationship was found for 'tutores' and 'pets' you need to hint the column with tutores!<columnName> ?">` |
| `tutores!fk_pets_tutor_same_clinic(nome)` | `{ nome: string }` (objeto, não nulo: `tutor_id` é `NOT NULL`) |
| `tutores!pets_tutor_id_fkey(nome)` | `{ nome: string }` |
| `tutores!tutor_id(nome)` (nome de coluna) | `{ nome: string }` no tipo (no banco: não conferido) |
| `tutores!nao_existe(nome)` | **`{ nome: string }[]`** (o tipo **não** vira erro: dica inexistente dá vetor) |

Na página real, `tsc --noEmit` dá **0 erros em `src/`** nos três estados: hoje (sem dica), com a dica certa e com dica inexistente. É por isso que o defeito chegou à produção com `typecheck` verde: o `as { data: Array<{ ... tutores: { nome: string } | null }> | null ... }` converte o tipo de erro sem reclamar.

**Formato aceito da dica** (tipos de `@supabase/postgrest-js` 2.105.4, `dist/index.d.mts`, comentário das linhas 152 a 156 e `FindMatchingHintTableRelationships` na linha 440): `campo!dica(filhos)`, com a dica casada, nesta ordem, com `foreignKeyName`, depois `referencedRelation`, depois `columns: [dica]`; também `campo!dica!inner(...)` e `campo!dica!left(...)`. Para a FK de tenancy: `tutores!fk_pets_tutor_same_clinic(nome)`. O tipo inferido **não muda para quem chama** (a página já declara `tutores: { nome: string } | null` no `as`; o real passa a ser `{ nome: string }`, subconjunto aceito pelo `as`).

### 2. O código do erro no PostgREST: não conferido

O erro de relação ambígua tem o código **PGRST201** na documentação do PostgREST, segundo o orquestrador. **Não conferido:** `@supabase/postgrest-js` não traz o código `PGRST201` em lugar nenhum (`grep` em `node_modules/@supabase/postgrest-js`: 0 ocorrências; o pacote só repassa o erro do servidor) e a documentação do PostgREST não abriu desta máquina (proxy de saída respondeu 403). A mensagem de tipo do próprio postgrest-js ("more than one relationship was found") está conferida; o código, não.

### 3. Varredura de todos os embeds

`grep -rn "\.select(" web/src supabase/functions`: **50 chamadas** (48 em `web/src`, 2 em `supabase/functions/parse-laudo/index.ts`). Todas leem o literal da chamada; **uma única** tem `(` dentro da lista de colunas.

| Onde | Embed | Veredito |
|---|---|---|
| `web/src/app/lab/pacientes/page.tsx:50` | `pets` -> `tutores(nome)` | **Ambíguo (2 FKs); defeito; corrigido por esta story** |
| 47 chamadas restantes de `web/src` (`profiles`, `pets`, `tutores`, `laudos_pdf`, `clinics`, `clinic_memberships`, só colunas) | nenhum | sem embed; sem risco de ambiguidade |
| `supabase/functions/parse-laudo/index.ts:629` e `:699` | nenhum (`"role"`, `"clinic_id"`) | sem embed |

**Pares ambíguos no esquema gerado** (leitura por AST de todos os `Relationships` de `web/src/types/database.generated.ts`, `pairs.mjs`: 9 tabelas com `Relationships`, 20 pares de tabelas, **6 com mais de uma FK**, em qualquer direção):

| Par | FKs |
|---|---|
| `pets` / `tutores` | `fk_pets_tutor_same_clinic`, `pets_tutor_id_fkey` |
| `laudos_pdf` / `pets` | `fk_laudos_pdf_pet_same_clinic`, `laudos_pdf_pet_id_fkey` |
| `triagens` / `pets` | `fk_triagens_pet_same_clinic`, `fk_triagens_pet_tutor_same_clinic`, `triagens_pet_id_fkey` |
| `follow_ups` / `triagens` | `fk_follow_ups_triagem_same_clinic`, `follow_ups_triagem_id_fkey` |
| `exam_result_items` / `pets` | `exam_result_items_pet_id_fkey`, `fk_exam_items_pet_same_clinic` |
| `exam_result_items` / `laudos_pdf` | `exam_result_items_laudo_id_fkey`, `fk_exam_items_laudo_same_clinic` |

Cruzamento com `supabase/migrations/`: os sete nomes `fk_*_same_clinic` e `fk_triagens_pet_tutor_same_clinic` aparecem em migration (`20260718100000_tenancy_expand.sql` e `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql`; os de `exam_result_items`, em `20261118120000_security_audit_total_hardening.sql`); as FKs simples têm o nome padrão do Postgres (`<tabela>_<coluna>_fkey`) e vêm de `REFERENCES` na coluna. **Conclusão: nenhum outro embed ambíguo em código entregue; o `pets` -> `tutores` da lista é o único embed do projeto.** Os outros cinco pares são risco latente: qualquer embed futuro entre eles sem dica quebra do mesmo jeito (por isso o guardrail).

### 4. Protótipo do guardrail, medido em cópia

`tests/unit/guardrails/embeds-postgrest.test.ts` (protótipo do `@sm`, não versionado, em `sm-b114/cp/web/`), só `node:*` e `typescript` (AST), sem banco:

- **Fonte dos pares:** `Relationships` de `database.generated.ts` (saída da CLI do Supabase, já protegida por `tipos-do-banco.test.ts`), lida por AST. Um par de tabelas é ambíguo se tem mais de uma FK entre elas, em qualquer direção.
- **Varredura:** toda chamada `.select('...')` de `web/src` cujo primeiro argumento é literal (aspas ou crase sem `${}`) com `(`; a tabela de origem vem do `.from('tabela')` literal da cadeia; embeds aninhados, alias (`t:tutores`), `...` e dicas (`!dica`, `!inner`, `!left`) são lidos por um leitor de parênteses.
- **Regras:** (1) embed entre tabelas sem nenhuma FK conhecida reprova; (2) embed com mais de uma FK e sem dica reprova; (3) dica que não é nome de FK do par reprova.
- **Resultado no código de hoje:** teste 1 **vermelho**, com a mensagem `src/app/lab/pacientes/page.tsx:48 pets -> tutores: 2 FKs sem dica`. Com a dica na página: 3 de 3 verdes (`web/src` sem falso positivo: 48 `.select(`, 1 embed). **Tempo:** 0,7 s de relógio (`node --test` do arquivo), contra os 30 s de um `tsc` completo.

## Valor

Desbloqueia a lista de pacientes em produção (o dono não vê pacientes pela lista) e fecha a classe de defeito: embed sem dica entre tabelas com FK simples e FK de tenancy, que o `tsc` e os testes com Supabase simulado não enxergam.

## Desenho recomendado (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

### 1. Correção: `tutores!fk_pets_tutor_same_clinic(nome)`

Avaliação das opções:

| Opção | Prós | Contras |
|---|---|---|
| **`tutores!fk_pets_tutor_same_clinic(nome)`** (recomendada) | Nome de constraint é único no esquema; a FK composta é a de tenancy (invariante 2: tutor da mesma clínica por construção); o nome já é lido pelo guardrail; igual ao que o tipo gerado chama de `foreignKeyName` | O nome fica acoplado à migration de tenancy (se a FK for renomeada, o guardrail reprova e o PostgREST também) |
| `tutores!pets_tutor_id_fkey(nome)` | Funciona igual | É a FK simples, que não carrega a garantia de clínica; nome padrão do Postgres (acoplado a nome gerado) |
| `tutores!tutor_id(nome)` (por coluna) | Curto; o tipo aceita | Dica por coluna é ambígua com duas FKs que contêm `tutor_id`; como o PostgREST resolve a dica por coluna numa FK composta: **não conferido**; o guardrail recomendado não aceita |

O resultado é o mesmo (as duas FKs dão o mesmo tutor, porque a composta garante a mesma clínica; e a RLS de `tutores` se aplica nas duas). A escolha da composta é de coerência com a invariante 2, não de correção do resultado.

### 2. Guardrail `web/tests/unit/guardrails/embeds-postgrest.test.ts`

Como no protótipo da seção 4 de "Reprodução", mais: `supabase/functions/**/*.ts` entra na varredura (hoje sem embed; custo zero), e o arquivo é guardrail textual (cabeçalho padrão dos vizinhos: não executa código de `src/`, não conta para a cobertura, só `node:*` e `typescript`).

**Custo:** 0,7 s por rodada; cerca de 120 linhas de teste. **Falso positivo:** nenhum em `web/src` hoje; possíveis no futuro: (a) dica por nome de coluna, válida no PostgREST, reprova de propósito (R2); (b) embed em tabela sem FK conhecida (por exemplo função relacionada ou view sem `Relationships`) reprova (R3). Ambos têm saída por lista de exceção comentada.

**Limites escritos no teste:** `.select(variavel)` ou crase com `${}` não é lido; `.from(variavel)` com embed literal reprova alto (fica visível); o par vem do tipo gerado, então uma FK que existe no banco e falta no tipo gerado não é vista (o gerado é regenerado a cada migration; ver R4); `.rpc()`/funções não entram.

### 3. Log do código do erro (D1)

Registrar, no ramo de erro da lista, só o código em forma segura: `console.error('[Pacientes] list_query_failed', { code: safeLogCode(...) })`, na linha do padrão de `web/src/app/api/lab/export/route.ts:132` (`safeLogCode` de `web/src/lib/safe-log-code.ts`: `typeof` string e `^[A-Za-z0-9_.-]{1,32}$`, senão `'UNKNOWN'`; `PGRST201` cabe no padrão). O tipo `error: Error | null` do `as` não tem `.code`; passaria a `{ code?: unknown } | null` (ou leitura via `safeLogCode((error as {code?: unknown} | null)?.code)`). **Recomendação: dentro do escopo**: é uma linha, não tem PII (só o código), e teria dado o diagnóstico no log da Vercel em vez de depender do dono rodar SQL em produção. Sem teste de execução (a página é componente de servidor sem teste de unidade); o AC4 trava por AST (ver AC4).

## Critérios de Aceitação

Todos testáveis sem banco. O comportamento em produção só se confirma depois do deploy, pelo dono (ver "Não conferido").

1. **AC1 — correção.** `web/src/app/lab/pacientes/page.tsx` embute o tutor com dica de FK: o literal do `.select(` contém `tutores!fk_pets_tutor_same_clinic(nome)` (D2). Nenhuma outra linha da consulta muda (colunas, `count: 'exact'`, ordem, filtro por `clinic_id`, `ilike`, `range`). O `typecheck` continua verde sem editar o `as`.
2. **AC2 — guardrail dos embeds (D3).** Teste novo `web/tests/unit/guardrails/embeds-postgrest.test.ts` (sem banco, só `node:*` e `typescript`): (a) lê os pares e FKs de `web/src/types/database.generated.ts` por AST; (b) varre os `.select(` literais de `web/src` e `supabase/functions` e **reprova**: embed com mais de uma FK entre as tabelas e sem dica, embed entre tabelas sem FK conhecida e dica que não é nome de FK do par; (c) **passa** com o código corrigido (`web/src` sem falso positivo); (d) **autoteste** com fonte de exemplo: reprova `tutores(nome)` em `pets`, `tutores!nao_existe(nome)`, dica de outro par, alias sem dica (`t:tutores(nome)`), `...tutores(nome)`, `pets(nome)` a partir de `laudos_pdf`, `pets(...)` a partir de `tutores`, embed aninhado ambíguo em crase de várias linhas, `.insert(...).select(...)` e `await`; passa `tutores!fk_pets_tutor_same_clinic(nome)`, `select('id, nome')` e `select(variavel)`.
3. **AC3 — as FKs de tenancy que o guardrail usa existem em migration.** Teste: todo `foreignKeyName` do gerado que casa `^fk_.*_same_clinic$` ou `fk_triagens_pet_tutor_same_clinic` aparece em texto em `supabase/migrations/*.sql`.
4. **AC4 — log seguro, só se a D1 for aceita.** O ramo de erro da lista chama `console.error` com um objeto cujo **único** campo é `code: safeLogCode(...)` (nunca `error`, `error.message`, `query`, `q` nem dado de paciente); teste por AST do arquivo da página. Se a D1 for recusada, o AC4 sai e o `hasQueryError` fica como está.
5. **AC5 — verde com o código corrigido.** `npm test` = contagem da base mais os testes novos (o protótipo tem 3; o `@dev` registra o real), "Piso de cobertura: OK."; `lint` e `typecheck` verdes; o único arquivo de `web/src` com diferença é a página (e, só se D1, nada além dela).
6. **AC6 — vermelho contra os mutantes.** Em cópia, um por vez, com `npm test` completo, cada mutante "deve morrer" da tabela abaixo deixa pelo menos um teste vermelho; o equivalente M4 e os limites declarados ficam vivos e escritos.
7. **AC7 — escopo e higiene.** Sem migration (`supabase/` com 0 bytes de diferença, `supabase/migration-integrity.json` intacto); sem `.aiox-core/`, plano nem gates editados pelo `@dev`; nenhum `skip`, `only` ou `todo`; `guardrails-sem-import.test.ts` e o cabeçalho de guardrail textual verdes; nenhum caractere invisível, marca combinante nem emoji literal nos arquivos e na story; dados de exemplo sintéticos; sem PII em log, mensagem ou teste.

## Mutantes que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, com `npm test` completo. Medição do `@sm`: **só o arquivo do protótipo** (`node --test`), em cópia, sobre a página com a dica.

| # | Alteração | Resultado do protótipo | Deve |
|---|---|---|---|
| M0 | Código de hoje (sem dica) | teste "embeds de web/src" **vermelho** (`pets -> tutores: 2 FKs sem dica`) | morrer (AC2: é o vermelho da TDD) |
| M1 | Tirar a dica de `page.tsx` (`tutores(nome)`) | 1 teste vermelho | morrer (AC2) |
| M2 | Dica com nome inexistente (`tutores!fk_nao_existe(nome)`) | 1 teste vermelho | morrer (AC2; o `tsc` não pega: dá `{ nome: string }[]`) |
| M3 | Dica de FK de outro par (`tutores!fk_triagens_pet_same_clinic(nome)`) | 1 teste vermelho | morrer (AC2) |
| M4 | Dica na outra FK do par (`tutores!pets_tutor_id_fkey(nome)`) | **vivo** (3 de 3 verdes) | **continua vivo**: equivalente em resultado (D2) |
| M5 | Embed novo ambíguo: `from('laudos_pdf').select('id, pets(nome)')` num arquivo de `web/src` | 1 teste vermelho | morrer (AC2) |
| M6 | Alias sem dica: `t:tutores(nome)` | 1 teste vermelho | morrer (AC2) |
| M7 | `database.generated.ts` sem a FK `pets_tutor_id_fkey` (gerado defasado) e página sem dica | o teste de varredura passa (o par deixa de ser ambíguo); o **autoteste** fica vermelho (1 teste) | morrer pelo autoteste (que usa o gerado de verdade); limite escrito |
| M8 | `.select(colunas)` com variável contendo `tutores(nome)` | vivo (autoteste mostra `select(variavel)` sem problema) | **continua vivo** (limite escrito) |
| M9 | (só se D1) `console.error(..., { code: safeLogCode(error.code), message: error.message })` ou `{ error }` | não medido (AC4 ainda não existe) | morrer (AC4) |
| M10 | (só se D1) remover o `console.error` | não medido | morrer (AC4) |

Não medidos pelo `@sm`: os mutantes com `npm test` completo, `lint` e `typecheck` (só `tsc` da página, três estados, e o arquivo do guardrail); M9 e M10 (dependem da D1).

## Tarefas (ordem TDD)

- [ ] **T0 Base.** Árvore limpa; `npm test`, `lint` e `typecheck` verdes sobre o `main`; registrar `main` e contagem (base do plano: 2211 em `d8e3bbf`; **não medida** em `e450a74` pelo `@sm`).
- [ ] **T1 Vermelho.** Escrever o guardrail (AC2) e o teste de FKs em migration (AC3) **sem** corrigir a página: o teste de varredura reprova `page.tsx` com `pets -> tutores: 2 FKs sem dica`; o autoteste e o AC3 verdes.
- [ ] **T2 Correção (AC1).** Acrescentar `!fk_pets_tutor_same_clinic` ao embed. Verde: `npm test`, `lint`, `typecheck`.
- [ ] **T3 Log (AC4, só se D1).** Teste por AST vermelho primeiro (a página ainda sem o `console.error`), depois a linha e o tipo de `error`.
- [ ] **T4 Vermelho contra mutantes (AC6).** M1 a M8 (e M9 e M10 se D1), um por vez em cópia; registrar quantos testes caem; restaurar e conferir com `cmp`.
- [ ] **T5 Higiene (AC7).** `git diff --stat` só nos arquivos da File List; nenhum `export` novo no teste; `guardrails-sem-import.test.ts` verde.
- [ ] **T6** `@dev` preenche o Dev Agent Record e a File List implementada; o gate é do `@qa`; o dono confere em produção depois do deploy (ver "Não conferido").

## Riscos

- **R1. A correção não bastar em produção.** O defeito está confirmado pela lista de FKs do dono e pelo tipo gerado, mas **o comportamento do PostgREST em produção só se confirma depois do deploy**: se a lista continuar com o aviso, a causa é outra (D1 ajuda: o código no log). Mitigação: a conferência do dono (Não conferido) vem antes de marcar a story Done.
- **R2. Falso positivo por dica de coluna.** O guardrail só aceita nome de FK como dica; quem usar `tutores!tutor_id(nome)` (válido no tipo) reprova. Saída: lista de exceção comentada ou aceitar nome de coluna que pertença a uma única FK do par (D3).
- **R3. Falso positivo por tabela sem FK conhecida.** Embed de view, função relacionada ou tabela fora do gerado reprova alto. Hoje não há. Saída igual à do R2.
- **R4. Gerado defasado.** O par vem de `database.generated.ts`; se o banco ganhar uma FK e o tipo gerado não for regenerado, o guardrail não vê a ambiguidade (M7 só mostra o caso inverso). Mitigação existente: a regeneração do tipo acompanha a migration (fluxo do projeto; não conferido nesta story).
- **R5. Nome da FK acoplado.** Renomear `fk_pets_tutor_same_clinic` exige migration nova (invariante 1) e atualizar a página; o guardrail e o AC3 avisam.
- **R6. Estimativa.** 0,35 d é palpite; o protótipo pesa 120 linhas, mas o `@qa` refaz uns dez mutantes com `npm test` completo (de 30 a 150 s cada, conforme a carga).
- **R7. O `as` da página continua escondendo erro de tipo.** Fora de escopo (D4): o guardrail cobre a classe; tirar o `as` mudaria o tipo de `error` e `count` e não foi medido.

## Fora de escopo

- **Qualquer migration.** Não remover `pets_tutor_id_fkey` em produção nem alterar FK (invariante 1; e remover FK em produção exige runbook e confirmação do dono, invariante 6). A FK simples redundante é dívida de esquema, não desta story.
- Mudar o `as { ... }` da página ou o tipo de `Database` (D4).
- Outros embeds (não há) e as outras páginas da lista (`tutores`, laudos).
- Qualquer comando em produção; confirmação do código `PGRST201` na documentação do PostgREST.
- Plano, gates e `.aiox-core/`.

## Não conferido (registro do `@sm`)

- **O comportamento em produção.** A lista só se confirma depois do deploy, **pelo dono**, com a clínica ativa e pelo menos um paciente com tutor (e a busca `?q=` e a segunda página). O `@sm` não teve acesso a produção.
- **O código `PGRST201`** do erro de relação ambígua: ver a seção 2 de "Reprodução" (ausente do postgrest-js; documentação inacessível; só a mensagem de tipo foi lida).
- **Dica por nome de coluna no banco** (`tutores!tutor_id(...)` com FK composta): só o tipo foi medido.
- **Mutantes com `npm test` completo, `lint` e `typecheck`:** só o arquivo do guardrail (`node --test`) e o `tsc` da página. O `lint` do arquivo novo não foi rodado.
- **Contagem do `npm test` em `e450a74`** e CI (Node 22.18.0 da CI, `next build`, E2E): não rodados.
- **Que o gerado reflete exatamente produção:** as duas FKs do par `pets`/`tutores` batem com a lista do dono; as dos outros cinco pares vêm só do gerado e das migrations.
- **Desempenho da consulta com a FK composta** (plano de execução): não medido.
- **CodeRabbit** (só no WSL do dono): não executado. **`.aiox/accumulated-context.md`:** não existe no repositório; coerência com as stories vizinhas pela leitura da `REL-FIX-060`.
- **Estimativa:** palpite.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` com 0 bytes de diferença.
2. **Tenancy por `clinic_id` + membership:** a dica escolhe a FK composta (`clinic_id, tutor_id`), a de tenancy; o filtro `clinic_id` e a RLS da página não mudam.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção sem runbook:** a story não executa nada em produção; a conferência pós-deploy é do dono.
7. **Sem PII em logs:** o log opcional (D1) leva só um código curto, forçado por `safeLogCode`; AC4 proíbe `message`, `error` e dado de paciente.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/pacientes/page.tsx` | dica de FK no embed (AC1); se D1, `console.error` com `safeLogCode` e tipo de `error` (AC4) |
| `web/tests/unit/guardrails/embeds-postgrest.test.ts` | novo: guardrail dos embeds, autoteste e teste das FKs em migration (AC2, AC3); se D1, o teste do AC4 (no mesmo arquivo ou em `ui-e-textos.test.ts`, a critério do `@dev`) |
| `docs/stories/REL-FIX-061.embed-de-tutores-na-lista-de-pacientes-precisa-de-dica-de-fk.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-114 (quem edita é o orquestrador; ver "Texto proposto para o plano") |

**Sem mudança:** `supabase/`, `web/src/types/`, `.aiox-core/`, `web/tests/coverage-floor.json`, gates, os demais testes.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Registrar o código do erro da lista em log.** Recomendado: **dentro** (AC4): uma linha com `safeLogCode`, sem PII. Alternativa: fora (o `hasQueryError` fica mudo; o próximo defeito parecido volta a depender de SQL em produção).
- **D2. Qual FK na dica.** Recomendado: `fk_pets_tutor_same_clinic` (composta, de tenancy). Alternativa: `pets_tutor_id_fkey`. O guardrail aceita as duas (M4 vivo, equivalente); se o `@po` quiser **fixar** a composta, acrescentar uma regra "a dica de `pets` -> `tutores` é a FK com `clinic_id` nas colunas" (cerca de 6 linhas; não medida).
- **D3. Rigor do guardrail com dica por coluna.** Recomendado: só nome de FK (mais simples, sem ambiguidade). Alternativa: aceitar também nome de coluna que pertença a uma só FK do par (mais flexível, mais código; o comportamento do PostgREST com FK composta não foi conferido).
- **D4. Tirar o `as { ... }` da página** para o `tsc` pegar a classe sozinho. Recomendado: **fora** (muda o tipo de `error` e `count`, não medido; o guardrail cobre).
- **D5. Estimativa.** Recomendado: **0,35 d** (0,25 d sem a D1).

## Texto proposto para o plano (do `@sm`)

Linha **nova**, depois da B-113 (`docs/plano-conclusao-2026-12.md:163`); nenhuma outra linha muda. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script).

| B-114 | **Prioridade alta (defeito em produção).** Lista de pacientes do `/lab` mostra "Não foi possível carregar os pacientes" com clínica ativa: a consulta de `web/src/app/lab/pacientes/page.tsx:50` embute `tutores(nome)` e `pets` tem duas FKs para `tutores` em produção (`fk_pets_tutor_same_clinic`, composta, e `pets_tutor_id_fkey`, simples, ambas validadas), o que o PostgREST recusa sem dica (código PGRST201 segundo a documentação, não conferido no código); o `typecheck` e os testes não pegaram (Supabase simulado; o `as { ... }` da página esconde o `SelectQueryError` que o tipo gerado já produz, medido: `tsc` 0 erros em `src/` com e sem a dica) (story `REL-FIX-061`, Draft, do `@sm` em 2026-12-09). Varredura de todos os `.select(` de `web/src` e `supabase/functions` (50 chamadas): este é o **único** embed do projeto; seis pares de tabelas têm mais de uma FK no gerado (`pets`/`tutores`, `laudos_pdf`/`pets`, `triagens`/`pets`, `follow_ups`/`triagens`, `exam_result_items`/`pets` e `exam_result_items`/`laudos_pdf`), sem uso em código. Desenho: (1) dica `tutores!fk_pets_tutor_same_clinic(nome)` (a FK de tenancy; tipo inferido `{ nome: string }`); (2) guardrail sem banco `web/tests/unit/guardrails/embeds-postgrest.test.ts` que lê os pares do `database.generated.ts` por AST e reprova embed ambíguo sem dica, dica que não é FK do par e embed sem FK conhecida (protótipo em cópia: vermelho no código de hoje, verde com a dica, M1 a M3, M5 e M6 mortos, 0,7 s); (3) decisão do `@po`: registrar `safeLogCode(error.code)` do erro da lista (recomendado dentro). Sem migration (a FK redundante não é removida em produção). O comportamento em produção só se confirma depois do deploy, pelo dono | `@sm` `@po` `@dev` `@qa` | — | 0,35 d | Lista de pacientes com a dica, `npm test` com o guardrail verde e vermelho contra tirar a dica, dica inexistente, dica de outro par e embed novo ambíguo; `lint`, `typecheck` e `test` verdes; depois do deploy, o dono abre `/lab/pacientes` com a clínica ativa e vê a lista (e a busca e a segunda página) |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `e450a74` | OK |
| Defeito reproduzido por execução (tipo inferido de cinco formas de embed; `tsc` da página em três estados; guardrail vermelho no código de hoje) | OK |
| Opções comparadas (FK composta, FK simples, coluna), recomendação, custo e falso positivo do guardrail (0,7 s; nenhum em `web/src`) | OK |
| Varredura de todos os embeds, cruzada com as migrations e o gerado, com veredito por embed | OK |
| ACs testáveis sem banco; mutantes com o que foi medido e o que não foi | OK |
| Tarefas em ordem TDD (vermelho primeiro) | OK |
| Sem migration; invariantes; sem PII; sem caractere invisível nem emoji literal | OK |
| Sem invenção (Art. IV): `PGRST201` e o comportamento em produção em "Não conferido" | OK |
| CodeRabbit | N/A (só no WSL do dono) |
| Pendências | D1 a D5 do `@po`; mutantes só no arquivo; produção só depois do deploy |

`[AUTO-DECISION]` Fonte dos pares = `database.generated.ts` por AST, e não uma lista escrita à mão → uma lista à mão envelhece sem aviso e o gerado já é guardrail da CLI (motivo: menos acoplamento; cruzamento com migration só pelos nomes `fk_*_same_clinic`, AC3).
`[AUTO-DECISION]` Dica só por nome de FK → o nome é único e o tipo o valida; coluna deixa o caso da FK composta sem conferência (motivo: R2, D3).
`[AUTO-DECISION]` Recomendar a FK composta, apesar de o resultado ser o mesmo → coerência com a invariante 2 (motivo: tenancy explícita na consulta).
`[AUTO-DECISION]` Não tirar o `as` da página → não medido e fora do defeito (motivo: D4).
`[AUTO-DECISION]` Recomendar o log dentro do escopo → uma linha, sem PII, diagnóstico do próximo defeito (motivo: D1).

- **Condição:** nenhuma antes do `@po`; depois do `@qa`, o `@devops` confere o CI do PR; o dono confere a lista em produção depois do deploy.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Draft criado a partir do defeito confirmado pelo dono (B-114): embed ambíguo `tutores(nome)` na lista de pacientes; varredura de embeds; protótipo de guardrail medido em cópia | `@sm` (River) |
