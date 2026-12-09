# REL-FIX-061 — Lista de pacientes do `/lab` não carrega em produção: o embed `tutores(nome)` é ambíguo (duas FKs de `pets` para `tutores`); dica explícita de FK e guardrail que trava a regressão

**Status:** Done (2026-12-09; mesclada pelo PR #129, merge `1ca983b`; gate do `@qa` PASS; CI do PR: run `48297176136` (`pull_request`, cabeça `97e46ee`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2221 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. COND-RF61-02, conferência do dono em produção, pendente.)
**Tipo:** correção de defeito em produção (SDC): **um arquivo de `web/src`** (a dica de FK e, pela D1 do `@po`, o log do código do erro) e um guardrail novo de teste. **Sem migration.**
**Base da medição:** `main` em `e450a74` (Node 22.23.5, `typescript` 5.9.3, `@supabase/postgrest-js` e `@supabase/supabase-js` 2.105.4, de `web/node_modules`).
**Origem:** item **B-114** (novo; ainda não está em `docs/plano-conclusao-2026-12.md`: ver "Texto proposto para o plano"). Defeito confirmado pelo dono em produção.
**Executor:** `@dev` (correção e guardrail) e `@qa` (mutantes e gate) · **Estimativa:** **0,35 d** (palpite, não medido; os protótipos do guardrail e do log já existem em cópia; D5 do `@po`).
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

## Desenho recomendado (proposta do `@sm`; as "Decisões do `@po`", abaixo, prevalecem)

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

1. **AC1 — correção (D2 do `@po`: FK simples).** `web/src/app/lab/pacientes/page.tsx` embute o tutor com dica de FK: o literal do `.select(` contém `tutores!pets_tutor_id_fkey(nome)`, com um comentário curto logo acima da consulta dizendo que a dica escolhe a FK simples `pets_tutor_id_fkey` porque a escolha depende do modelo de vínculo pet-tutor (a composta `fk_pets_tutor_same_clinic` pode mudar no redesenho futuro do vínculo) e que a clínica continua garantida pelo filtro `clinic_id` e pela RLS. Nenhuma outra linha da consulta muda (colunas, `count: 'exact'`, ordem, filtro por `clinic_id`, `ilike`, `range`). O `typecheck` continua verde sem editar o `as`.
2. **AC2 — guardrail dos embeds (D3; ajustado pelo `@po`).** Teste novo `web/tests/unit/guardrails/embeds-postgrest.test.ts` (sem banco, só `node:*` e `typescript`, com o cabeçalho padrão de guardrail textual e uma linha `// Tema:`): (a) lê os pares e FKs de `web/src/types/database.generated.ts` por AST; (b) varre os `.select(` cujo primeiro argumento é literal (aspas simples, duplas ou crase sem `${}`) de `web/src` **e de `supabase/functions`** (o protótipo do `@sm` não varre `supabase/functions`: mutante P4 do `@po` vivo nele) e **reprova**: embed com mais de uma FK entre as tabelas e sem dica, embed entre tabelas sem FK conhecida, dica que não é nome de FK do par e embed com `.from(...)` não literal; a mensagem cita arquivo, a linha do `.select` (não a do início da cadeia: o protótipo diz `:48` para o `.select` da linha 50), o par e o motivo; (c) **passa** com o código corrigido (`web/src` e `supabase/functions` sem falso positivo); (d) **autoteste** com fonte de exemplo: reprova `tutores(nome)` em `pets`, `tutores!nao_existe(nome)`, dica de outro par, alias sem dica (`t:tutores(nome)`), `...tutores(nome)`, `tutores!inner(nome)` (modificador não é dica), `tutores!tutor_id(nome)` (dica por coluna, D3), `pets(nome)` a partir de `laudos_pdf`, `pets(...)` a partir de `tutores`, embed aninhado ambíguo em crase de várias linhas, `.insert(...).select(...)`, `await`, aspas duplas e `.from(variavel)` com embed; passa `tutores!pets_tutor_id_fkey(nome)`, `tutores!fk_pets_tutor_same_clinic(nome)` (as duas FKs do par são aceitas), `tutores!pets_tutor_id_fkey!inner(nome)`, `...tutores!pets_tutor_id_fkey(nome)`, `select('id, nome')` e `select(variavel)`; (e) **limites escritos no comentário do teste** (D6): `.select(variavel)` e concatenação (`'id, ' + 'tutores(nome)'`) não são lidos; o par vem do gerado (FK que falta no gerado não é vista); dica na outra FK do mesmo par passa (M4, equivalente hoje; o comentário do teste diz que a FK escolhida na página depende do modelo de vínculo pet-tutor, D2); `.rpc()` fora; agregado do PostgREST com parênteses (`count()`) reprova como embed sem FK conhecida (falha fechado).
3. **AC3 — as FKs de tenancy que o guardrail usa existem em migration.** Teste: todo `foreignKeyName` do gerado que casa `^fk_.*_same_clinic$` ou `fk_triagens_pet_tutor_same_clinic` aparece em texto em `supabase/migrations/*.sql`.
4. **AC4 — log seguro do erro da lista (D1 aceita pelo `@po`).** Em `page.tsx`: `import { safeLogCode } from '@/lib/safe-log-code'`; o tipo de `error` no `as` passa de `Error | null` a `{ code?: unknown } | null`; logo depois de `hasQueryError`, `if (error) console.error('[Pacientes] list_query_failed', { code: safeLogCode(error.code) })`. Teste por AST do arquivo da página (no mesmo arquivo do guardrail): a página tem **exatamente uma** chamada `console.*`, que é `console.error` com dois argumentos, o rótulo literal e um objeto cujo **único** campo é `code: safeLogCode(error.code)` (nunca `error`, `error.message`, `query`, `q` nem dado de paciente). `hasQueryError` e o aviso da tela não mudam.
5. **AC5 — verde com o código corrigido.** `npm test` = **2211** (base medida pelo `@po` em `98d5e07`, igual a `e450a74` em código) mais os testes novos (o protótipo do `@po` com o AC4 dá **2215/2215**; o `@dev` registra o real), "Piso de cobertura: OK."; `lint` e `typecheck` verdes; o único arquivo de `web/src` com diferença é `src/app/lab/pacientes/page.tsx`.
6. **AC6 — vermelho contra os mutantes.** Em cópia, um por vez, com `npm test` completo, cada mutante "deve morrer" da tabela abaixo (M1 a M3, M5 a M7, M9, M10 e P1 a P4, P7, P10 a P13 do `@po`) deixa pelo menos um teste vermelho; M4, M8 e P9 ficam vivos e escritos como limites.
7. **AC7 — escopo e higiene.** Sem migration (`supabase/` com 0 bytes de diferença, `supabase/migration-integrity.json` intacto); sem `.aiox-core/`, plano nem gates editados pelo `@dev`; nenhum `skip`, `only` ou `todo`; `guardrails-sem-import.test.ts` e o cabeçalho de guardrail textual verdes; nenhum caractere invisível, marca combinante nem emoji literal nos arquivos e na story; dados de exemplo sintéticos; sem PII em log, mensagem ou teste.

## Mutantes que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, com `npm test` completo. Medição do `@sm`: **só o arquivo do protótipo** (`node --test`), em cópia, sobre a página com a dica.

| # | Alteração | Resultado do protótipo | Deve |
|---|---|---|---|
| M0 | Código de hoje (sem dica) | teste "embeds de web/src" **vermelho** (`pets -> tutores: 2 FKs sem dica`) | morrer (AC2: é o vermelho da TDD) |
| M1 | Tirar a dica de `page.tsx` (`tutores(nome)`) | 1 teste vermelho | morrer (AC2) |
| M2 | Dica com nome inexistente (`tutores!fk_nao_existe(nome)`) | 1 teste vermelho | morrer (AC2; o `tsc` não pega: dá `{ nome: string }[]`) |
| M3 | Dica de FK de outro par (`tutores!fk_triagens_pet_same_clinic(nome)`) | 1 teste vermelho | morrer (AC2) |
| M4 | Dica na outra FK do par (com a D2 do `@po`: `tutores!fk_pets_tutor_same_clinic(nome)`) | **vivo** (3 de 3 verdes; refeito pelo `@po` nos dois sentidos) | **continua vivo**: equivalente em resultado hoje (D2) |
| M5 | Embed novo ambíguo: `from('laudos_pdf').select('id, pets(nome)')` num arquivo de `web/src` | 1 teste vermelho | morrer (AC2) |
| M6 | Alias sem dica: `t:tutores(nome)` | 1 teste vermelho | morrer (AC2) |
| M7 | `database.generated.ts` sem a FK `pets_tutor_id_fkey` (gerado defasado) e página sem dica | o teste de varredura passa (o par deixa de ser ambíguo); o **autoteste** fica vermelho (1 teste) | morrer pelo autoteste (que usa o gerado de verdade); limite escrito |
| M8 | `.select(colunas)` com variável contendo `tutores(nome)` | vivo (autoteste mostra `select(variavel)` sem problema) | **continua vivo** (limite escrito) |
| M9 | `console.error(..., { code: safeLogCode(error.code), message: ... })`, `{ error }`, `{ code: String(error.code) }`, terceiro argumento `query` ou `console.warn(error)` a mais | `@po`, protótipo do AC4: 1 teste vermelho em cada uma das cinco formas | morrer (AC4) |
| M10 | Remover o `console.error` | `@po`: 1 teste vermelho | morrer (AC4) |

**Mutantes próprios do `@po`** (medidos em cópia só no arquivo do guardrail, protótipo do `@sm` com o cabeçalho padrão, página com a dica composta; M1 a M4, M6, P1 e P2 refeitos com a página na dica simples da D2: mesmos resultados, e o M4 vira "dica na composta", vivo):

| # | Alteração | Protótipo | Deve |
|---|---|---|---|
| P1 | `tutores!inner(nome)` (modificador sem dica) | 1 vermelho (`2 FKs sem dica`) | morrer (AC2) |
| P2 | `tutores!tutor_id(nome)` (dica por coluna) | 1 vermelho (`dica tutor_id não é FK do par`) | morrer (AC2, D3) |
| P3 | `from('triagens').select(` com crase de duas linhas e `pets(nome)` em `src/lib` | 1 vermelho (`3 FKs sem dica`) | morrer (AC2) |
| P4 | `from("pets").select("id, tutores(nome)")` num `.ts` de `supabase/functions/parse-laudo/` | **vivo** (o protótipo não varre `supabase/functions`) | morrer (AC2 b) |
| P5 | `from('pets').select('count()')` (agregado) | 1 vermelho (`pets -> count: nenhuma FK conhecida`) | falso positivo aceito, falha fechado (limite escrito, D6) |
| P6 | `tutores!fk_pets_tutor_same_clinic!inner(nome)` | verde | passar (sem falso positivo) |
| P7 | `from(t).select('id, tutores(nome)')` com `t` variável | 1 vermelho (`embed sem .from('tabela') literal`) | morrer (AC2) |
| P8 | `...tutores!fk_pets_tutor_same_clinic(nome)` | verde | passar (sem falso positivo) |
| P9 | `select('id, ' + 'tutores(nome)')` | vivo | **continua vivo** (limite escrito, como M8) |
| P10 | aspas duplas sem dica em `src/lib` | 1 vermelho | morrer (AC2) |
| P11 | `nome::text, tutores(nome)` | 1 vermelho | morrer (AC2) |
| P12 | `from('tutores').select('id, pets(nome)')` (outro sentido) | 1 vermelho | morrer (AC2) |
| P13 | `tutor(nome)` (tabela inexistente) | 1 vermelho (`nenhuma FK conhecida`) | morrer (AC2) |

Não medidos pelo `@sm`: os mutantes com `npm test` completo, `lint` e `typecheck` (só `tsc` da página, três estados, e o arquivo do guardrail); M9 e M10 (dependem da D1). Medido pelo `@po`: M0 e M1 (a mesma página) com `npm test` completo (2213 pass, 1 fail, piso OK); M2 a M7 e P1 a P13 só no arquivo do guardrail; M9 e M10 no protótipo do AC4.

## Tarefas (ordem TDD)

- [x] **T0 Base.** Árvore limpa; `npm test`, `lint` e `typecheck` verdes sobre o `main`; registrar `main` e contagem (base medida pelo `@po` em cópia de `98d5e07`: **2211/2211**, piso OK).
- [x] **T1 Vermelho.** Escrever o guardrail (AC2, com o cabeçalho padrão: sem ele `guardrails-sem-import.test.ts` reprova, medido pelo `@po` com o protótipo) e o teste de FKs em migration (AC3) **sem** corrigir a página: o teste de varredura reprova `page.tsx` com `pets -> tutores: 2 FKs sem dica`; o autoteste e o AC3 verdes.
- [x] **T2 Correção (AC1).** Acrescentar `!pets_tutor_id_fkey` ao embed e o comentário do modelo de vínculo (D2). Verde: `npm test`, `lint`, `typecheck`.
- [x] **T3 Log (AC4, D1 aceita).** Teste por AST vermelho primeiro (a página ainda sem o `console.error`), depois o `import`, o tipo de `error` e a linha.
- [x] **T4 Vermelho contra mutantes (AC6).** M1 a M10 e P1 a P13, um por vez em cópia; registrar quantos testes caem; restaurar e conferir com `cmp`.
- [x] **T5 Higiene (AC7).** `git diff --stat` só nos arquivos da File List; nenhum `export` novo no teste; `guardrails-sem-import.test.ts` verde.
- [x] **T6** `@dev` preenche o Dev Agent Record e a File List implementada; o gate é do `@qa`; o dono confere em produção depois do deploy (ver "Não conferido").

## Riscos

- **R1. A correção não bastar em produção.** O defeito está confirmado pela lista de FKs do dono e pelo tipo gerado, mas **o comportamento do PostgREST em produção só se confirma depois do deploy**: se a lista continuar com o aviso, a causa é outra (D1 ajuda: o código no log). Mitigação: a conferência do dono (Não conferido) vem antes de marcar a story Done.
- **R2. Falso positivo por dica de coluna.** O guardrail só aceita nome de FK como dica; quem usar `tutores!tutor_id(nome)` (válido no tipo) reprova. Saída: lista de exceção comentada ou aceitar nome de coluna que pertença a uma única FK do par (D3).
- **R3. Falso positivo por tabela sem FK conhecida.** Embed de view, função relacionada ou tabela fora do gerado reprova alto. Hoje não há. Saída igual à do R2.
- **R4. Gerado defasado.** O par vem de `database.generated.ts`; se o banco ganhar uma FK e o tipo gerado não for regenerado, o guardrail não vê a ambiguidade (M7 só mostra o caso inverso). Mitigação existente: a regeneração do tipo acompanha a migration (fluxo do projeto; não conferido nesta story).
- **R5. Nome da FK acoplado.** A dica fica acoplada a `pets_tutor_id_fkey` (nome padrão do Postgres, não escrito em migration; confere com a lista do dono e o gerado). Renomear ou remover essa FK exige migration nova (invariante 1), regenerar o gerado e atualizar a página; o guardrail reprova a dica que deixou de ser FK do par. Se o redesenho do vínculo remover a FK composta, o par deixa de ser ambíguo e a dica continua válida.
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
2. **Tenancy por `clinic_id` + membership:** a dica escolhe a FK simples (D2 do `@po`); a garantia de clínica não depende da dica: o filtro `clinic_id`, a RLS de `pets` e `tutores` e a FK composta validada no banco não mudam.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção sem runbook:** a story não executa nada em produção; a conferência pós-deploy é do dono.
7. **Sem PII em logs:** o log da D1 (aceita pelo `@po`) leva só um código curto, forçado por `safeLogCode`; AC4 proíbe `message`, `error` e dado de paciente.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/pacientes/page.tsx` | dica de FK no embed (AC1); `import` de `safeLogCode`, tipo de `error` e `console.error` só com o código (AC4, D1) |
| `web/tests/unit/guardrails/embeds-postgrest.test.ts` | novo: guardrail dos embeds, autoteste, teste das FKs em migration e teste do log da lista (AC2, AC3, AC4) |
| `docs/stories/REL-FIX-061.embed-de-tutores-na-lista-de-pacientes-precisa-de-dica-de-fk.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-114 (quem edita é o orquestrador; ver "Texto proposto para o plano (do `@po`)") |

**Sem mudança:** `supabase/`, `web/src/types/`, `.aiox-core/`, `web/tests/coverage-floor.json`, gates, os demais testes.

## File List (implementada pelo `@dev`)

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/pacientes/page.tsx` | dica `tutores!pets_tutor_id_fkey(nome)` e comentário do modelo de vínculo (AC1); `import` de `safeLogCode`, tipo de `error` passa a `{ code?: unknown }` ou nulo e `if (error) console.error('[Pacientes] list_query_failed', { code: safeLogCode(error.code) })` (AC4) |
| `web/tests/unit/guardrails/embeds-postgrest.test.ts` | novo, 4 testes: varredura de `web/src` e `supabase/functions` (AC2 b, c), autoteste (AC2 d), FKs de tenancy em migration (AC3), log da lista por AST (AC4) |
| `docs/stories/REL-FIX-061.embed-de-tutores-na-lista-de-pacientes-precisa-de-dica-de-fk.md` | Status, tarefas, esta File List, Dev Agent Record, Change Log |

`docs/plano-conclusao-2026-12.md`: não editado pelo `@dev` (é do orquestrador).

## Decisões abertas para o `@po` (propostas do `@sm`; histórico, decididas em "Decisões do `@po`")

- **D1. Registrar o código do erro da lista em log.** Recomendado: **dentro** (AC4): uma linha com `safeLogCode`, sem PII. Alternativa: fora (o `hasQueryError` fica mudo; o próximo defeito parecido volta a depender de SQL em produção).
- **D2. Qual FK na dica.** Recomendado: `fk_pets_tutor_same_clinic` (composta, de tenancy). Alternativa: `pets_tutor_id_fkey`. O guardrail aceita as duas (M4 vivo, equivalente); se o `@po` quiser **fixar** a composta, acrescentar uma regra "a dica de `pets` -> `tutores` é a FK com `clinic_id` nas colunas" (cerca de 6 linhas; não medida).
- **D3. Rigor do guardrail com dica por coluna.** Recomendado: só nome de FK (mais simples, sem ambiguidade). Alternativa: aceitar também nome de coluna que pertença a uma só FK do par (mais flexível, mais código; o comportamento do PostgREST com FK composta não foi conferido).
- **D4. Tirar o `as { ... }` da página** para o `tsc` pegar a classe sozinho. Recomendado: **fora** (muda o tipo de `error` e `count`, não medido; o guardrail cobre).
- **D5. Estimativa.** Recomendado: **0,35 d** (0,25 d sem a D1).

## Texto proposto para o plano (do `@sm`; substituído pelo do `@po`, abaixo)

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

## Validação do `@po` (2026-12-09, Pax)

**Decisão: GO, 9/10. Status: Draft → Ready.** Régua: o defeito relatado pelo dono (aviso na lista com clínica ativa; duas FKs validadas de `pets` para `tutores`) e a orientação do orquestrador (custo do guardrail contra o risco; desenho proporcional; sem migration). As "Decisões do `@po`" abaixo prevalecem.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK | Diz a tela, a causa (embed ambíguo, duas FKs) e o desenho (dica e guardrail). |
| 2 | Descrição completa | OK | Linguagem simples e código com arquivo:linha, reconferidos: `.select` em `page.tsx:50`, o tipo de `error` (`Error` ou `null`) em `:70`, `hasQueryError` em `:74`; FKs em `database.generated.ts:529` e `:536`; a composta em `20260718100000_tenancy_expand.sql:343` e `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:304`; `tutores(` só na página. |
| 3 | ACs testáveis | OK depois de ajuste | Todos por unidade, sem banco. Ajustes: AC1 (FK simples e comentário, D2), AC2 (varre `supabase/functions` de verdade, linha do `.select` na mensagem, autoteste ampliado, limites escritos), AC4 (forma exata do log, D1), AC5 (base 2211 medida), AC6 (P1 a P13). |
| 4 | Escopo dentro e fora | OK | Uma página e um arquivo de teste; sem migration; o redesenho do vínculo pet-tutor e o `as` da página ficam fora. |
| 5 | Dependências | OK | Nenhuma; `main` `e450a74`. |
| 6 | Estimativa | OK | 0,35 d (D5); protótipos do guardrail e do log já medidos em cópia. |
| 7 | Valor | OK | Prioridade alta: a tela principal do `/lab` não carrega em produção. |
| 8 | Riscos | OK depois de ajuste | R5 reescrito para a FK simples (D2). Custo do guardrail pesado abaixo. |
| 9 | Critério de pronto | OK | Vermelho na página de hoje, verde com a dica; mutantes; `lint`, `typecheck`, `test`; conferência do dono depois do deploy. |
| 10 | Alinhamento e veracidade | Parcial | Números do `@sm` conferem por execução. Duas falhas: o desenho diz que `supabase/functions` entra na varredura, mas o protótipo não varre (P4 vivo); e o protótipo não tem o cabeçalho de guardrail textual (com ele em `npm test`, `guardrails-sem-import.test.ts` reprova: 2213 pass, 1 fail). Corrigidos no AC2 e na T1. `PGRST201` segue não conferido e sai do texto do plano. |

**Executor e gate:** `@dev` executa, `@qa` faz o gate; story de código de aplicação e teste, sem schema (sem `@data-engineer`). CodeRabbit: o CLI roda só no WSL do dono; não exigido (mesma prática das stories anteriores).

**Reprodução por execução** (cópia `git archive HEAD` de `98d5e07` fora da árvore, `web/node_modules` por ligação simbólica; Node 22.23.5; scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b114/`, não versionados; dados sintéticos)

1. **Tipo gerado:** sonda com o cliente de `requireLabClinicContext` e `tsc --noEmit`: `tutores(nome)` dá `SelectQueryError<"Could not embed because more than one relationship was found for 'tutores' and 'pets' ...">`; `!fk_pets_tutor_same_clinic` e `!pets_tutor_id_fkey` dão `{ nome: string }`; `!fk_nao_existe` e `!fk_triagens_pet_same_clinic` dão `{ nome: string }[]` (o tipo não acusa dica errada). Na página, `tsc` 0 erros sem dica, com a dica e com dica inexistente: o `as` esconde. Confere com o `@sm`.
2. **Base:** `npm test` **2211/2211**, piso OK.
3. **Protótipo do `@sm` com o cabeçalho padrão** (`npm test` completo): página de hoje **2213 pass, 1 fail** (`src/app/lab/pacientes/page.tsx:48 pets -> tutores: 2 FKs sem dica`); com a dica composta **2214/2214**; piso OK nos dois; `eslint` do teste e da página 0. Arquivo sozinho: 0,76 s de relógio.
4. **Sem falso positivo:** 48 `.select(` em `web/src` (um único com `(`, o da página) e 2 em `supabase/functions` (`"role"`, `"clinic_id"`), todos em uma linha. Seis pares ambíguos no gerado (`pairs.mjs` do `@sm`), iguais aos da story.
5. **Mutantes do `@sm`:** M1, M2, M3, M5, M6 com 1 vermelho; M4 vivo; M7 (gerado sem `pets_tutor_id_fkey`, página sem dica) morre pelo autoteste. Mutantes do `@po`: tabela P1 a P13 acima (P4 vivo no protótipo: lacuna do AC2 corrigida; P5 falso positivo fechado aceito; P9 limite).
6. **D1 em cópia:** página com `import` de `safeLogCode`, `error: { code?: unknown } | null` e `if (error) console.error('[Pacientes] list_query_failed', { code: safeLogCode(error.code) })`, mais o teste por AST (cerca de 25 linhas): `npm test` **2215/2215**, piso OK, `tsc` 0, `npm run lint` 0; M9 (cinco formas) e M10 com 1 vermelho cada. Logar sem o `if (error)` não compila (`error` pode ser nulo).
7. **D2 em cópia:** a mesma versão com `tutores!pets_tutor_id_fkey(nome)`: `npm test` **2215/2215**, piso OK, `tsc` 0, `eslint` 0; M1, M2, M3, M6, P1 e P2 com 1 vermelho; a dica na composta (M4) vive.

**Custo do guardrail contra o risco (pedido do orquestrador).** Risco: defeito real em produção na tela principal do `/lab`, invisível ao `tsc` (por causa do `as`) e aos testes (Supabase simulado); seis pares de tabelas com mais de uma FK no gerado, de modo que qualquer embed novo entre eles repete o defeito. Custo: cerca de 140 linhas num arquivo só, menos de 1 s, zero falso positivo hoje, sem lista de exceção. Alternativas mais baratas não cobrem a classe: um teste que só procura a dica na página (cerca de 5 linhas) não pega o próximo embed; tirar o `as` (D4) não protege outras páginas com `as`. Conclusão: guardrail **proporcional**, sem os extras do protótipo que não pagam: nada de regra que fixe qual FK do par usar (a escolha fica no comentário, D2), nada de lista de exceção antecipada (D3), e os casos que custariam mais código ficam como limites escritos (D6).

`[AUTO-DECISION]` Guardrail da classe dentro da story → risco real, custo pequeno, alternativas baratas não cobrem a classe (motivo: proporção medida).
`[AUTO-DECISION]` Log do código dentro (D1) → três linhas e um teste curto; dá o diagnóstico pelo log se a correção não bastar (R1), sem depender de SQL do dono em produção (motivo: medido verde, sem PII).
`[AUTO-DECISION]` FK simples na dica (D2) → informação do dono via orquestrador: o vínculo pet-tutor será redesenhado e a composta pode mudar; a simples tende a sobreviver; hoje o resultado é o mesmo (motivo: menor acoplamento ao modelo de vínculo).
`[AUTO-DECISION]` Sem linha B-116 → nada sai do escopo para outra story; o redesenho do vínculo é decisão do dono, não item derivado desta correção.

## Decisões do `@po` (prevalecem sobre D1 a D5 do `@sm`)

- **D1. Log do código do erro: dentro** (AC4). Forma exata no AC4; rótulo `[Pacientes] list_query_failed`; só quando `error` existe; nunca `message`, `error`, `query` nem dado de paciente. A lista de tutores (`src/app/lab/tutores/page.tsx`, mesmo `hasQueryError` mudo) fica como está: não tem embed nem defeito conhecido.
- **D2. Dica na FK simples `pets_tutor_id_fkey`**, não na composta (muda a recomendação do `@sm`). Motivo: o dono informou (pelo orquestrador) que pretende redesenhar o vínculo, com pet-tutor como vínculo principal e o acesso de veterinário e clínica concedido pelo tutor e mutável ao longo da vida do paciente; esse redesenho pode remover ou mudar `fk_pets_tutor_same_clinic`, e a FK simples tende a sobreviver. Hoje as duas dão o mesmo tutor (a composta é validada no banco), e a garantia de clínica vem do filtro `clinic_id`, da RLS e da própria FK composta, não da dica. O guardrail aceita as duas FKs do par (sem regra que fixe uma: M4 vivo e equivalente hoje); o comentário da página e o do teste dizem que a escolha depende do modelo de vínculo pet-tutor. Medido: tipo `{ nome: string }`, `npm test` 2215/2215, `tsc` e `eslint` 0.
- **D3. Dica só por nome de FK.** Dica por coluna (`tutores!tutor_id`) e modificador sozinho (`!inner`, `!left`) reprovam (P1, P2). Sem lista de exceção agora: quem precisar dela cria na story que precisar.
- **D4. O `as` da página fica** (fora de escopo; o guardrail cobre a classe). O tipo de `error` muda só no que a D1 pede.
- **D5. Estimativa: 0,35 d.** Palpite, não medido.
- **D6. Limites escritos no comentário do teste, sem regra:** `.select(variavel)` e concatenação (M8, P9); FK que falta no gerado (R4); dica na outra FK do mesmo par (M4); `.rpc()`; agregado com parênteses (`count()`) reprova como embed sem FK conhecida, falha fechado (P5).
- **D7. Mensagem do guardrail com a linha do `.select`** (não a do início da cadeia), para o aviso apontar a linha a corrigir.
- **Condição:** nenhuma antes do `@dev`; depois do `@qa`, o `@devops` confere o CI do PR (Node 22.18.0 da CI não conferido); depois do deploy, o dono abre `/lab/pacientes` com a clínica ativa (lista, busca `?q=` e segunda página) antes de a story ir a Done. Navegador local: nada a conferir (a página depende do banco real).

## Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Linha **nova**, depois da B-113 (`docs/plano-conclusao-2026-12.md:163`); nenhuma outra linha muda. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script).

| B-114 | **Prioridade alta (defeito em produção).** Lista de pacientes do `/lab` mostra "Não foi possível carregar os pacientes" com clínica ativa (relato do dono): a consulta de `web/src/app/lab/pacientes/page.tsx:50` embute `tutores(nome)` e `pets` tem duas FKs validadas para `tutores` em produção (`fk_pets_tutor_same_clinic`, composta, e `pets_tutor_id_fkey`, simples; consulta somente leitura do dono), o que torna o embed ambíguo; o `typecheck` e os testes não pegaram (Supabase simulado; o `as { ... }` da página esconde o `SelectQueryError` que o tipo gerado já produz, medido: `tsc` 0 erros com e sem a dica). Story `REL-FIX-061` (Ready, GO 9/10 do `@po` em 2026-12-09). Varredura dos 50 `.select(` de `web/src` e `supabase/functions`: este é o único embed do projeto; seis pares de tabelas têm mais de uma FK no gerado, sem uso em código. Desenho: (1) dica `tutores!pets_tutor_id_fkey(nome)`, a FK simples, porque a escolha depende do modelo de vínculo pet-tutor que o dono pretende redesenhar (a composta pode mudar; hoje as duas dão o mesmo tutor, e a clínica segue garantida pelo filtro `clinic_id` e pela RLS); (2) guardrail sem banco `web/tests/unit/guardrails/embeds-postgrest.test.ts` que lê os pares do `database.generated.ts` por AST e reprova embed ambíguo sem dica, dica que não é FK do par, embed sem FK conhecida e embed com `.from` não literal, em `web/src` e `supabase/functions`; (3) log só do código do erro da lista, `safeLogCode(error.code)`. Medido pelo `@po` em cópia: base 2211/2211; vermelho na página de hoje; versão final 2215/2215, piso OK, `lint` e `typecheck` 0; tirar a dica, dica inexistente, dica de outro par, embed novo ambíguo e log com mensagem mortos. Sem migration (a FK redundante não é removida). O comportamento em produção só se confirma depois do deploy, pelo dono | `@sm` `@po` `@dev` `@qa` | — | 0,35 d | Lista de pacientes com a dica na FK simples, `npm test` com o guardrail verde e vermelho contra tirar a dica, dica inexistente, dica de outro par, embed novo ambíguo e log com mais que o código; `lint`, `typecheck` e `test` verdes; depois do deploy, o dono abre `/lab/pacientes` com a clínica ativa e vê a lista (e a busca e a segunda página) |

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD, 2026-12-09. Worktree `wt-b114`, branch `local/b114`, sobre `main` `e450a74` (story validada em `4d0223d`). Node 22.23.5, `typescript` 5.9.3 de `web/node_modules`. Máquina com carga média de 17 a 21 (outros agentes). Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/dev-b114/` (`mut.py`, `mut-resumo.txt`, `mut/*.log`, `t-*.log`, `lint.log`, `tc.log`, `mig.log`; fora do repositório, não versionados).

**IDS.** REUSE: protótipo do `@sm` (`sm-b114/cp/web/tests/unit/guardrails/embeds-postgrest.test.ts`) com o cabeçalho e o teste do AC4 do `@po` (`po-b114/proto-d1.ts`); `safeLogCode` de `web/src/lib/safe-log-code.ts`. ADAPT: `page.tsx` (único arquivo de `web/src`). CREATE: `embeds-postgrest.test.ts` (nenhum guardrail existente lê embeds; o vizinho `tipos-do-banco.test.ts` protege o gerado, não os `.select`).

**Correções sobre o protótipo** (conferidas contra AC2 e D3, D6, D7):
- Varre também `supabase/functions` (P4 morre); caminhos na mensagem relativos à raiz do repositório (`web/src/...`, `supabase/functions/...`).
- A linha citada é a do nome `select` (`n.expression.name`), não a do início da cadeia (D7): `web/src/app/lab/pacientes/page.tsx:50` no vermelho (o protótipo dizia `:48`).
- Leitura do gerado sem `!` de asserção não nula (guardas `ts.isTypeLiteralNode`, `ts.isPropertySignature`); `.from` atravessa também parênteses; dica com espaços aparada.
- Autoteste ampliado com todos os casos do AC2 (d), com mensagem exata nos que fixam o motivo (`2 FKs sem dica`, `dica nao_existe não é FK do par`, `dica tutor_id não é FK do par`, `nenhuma FK conhecida`, `3 FKs sem dica` em crase de várias linhas, linha 3 no embed aninhado de cadeia multilinha, `embed sem .from('tabela') literal`); passam as duas FKs do par, `!pets_tutor_id_fkey!inner`, `...tutores!pets_tutor_id_fkey`, `select('id, nome')` e `select(colunas)`.
- AC3 com guarda "nenhuma FK de tenancy lida do gerado" (a leitura quebrada não passa calada) e mensagem com o nome da FK.
- Limites (D6) no comentário de abertura: variável, crase com `${}` e concatenação; FK que falta no gerado; outra FK do mesmo par (com a nota do modelo de vínculo pet-tutor, D2); `.rpc()`; agregado `count()` falha fechado.

**T0 Base** (worktree limpo em `4d0223d`, código igual a `e450a74`): `npm test` **2211/2211**, "Piso de cobertura: OK." (35 s).

**T1 e T3 Vermelho** (teste novo, página de hoje): arquivo sozinho 2 pass, 2 fail; `npm test` **2213 pass, 2 fail** (2215), piso OK. Falhas: AC2 varredura (`web/src/app/lab/pacientes/page.tsx:50 pets -> tutores: 2 FKs sem dica`) e AC4 (nenhuma chamada `console`). Autoteste, AC3 e `guardrails-sem-import.test.ts` verdes.

**T2 e T3 Verde** (dica, comentário, `import`, tipo de `error` e a linha do log): arquivo 4/4. Gate local na raiz do worktree: `npm run lint` 0; `npm run typecheck` 0 (sem editar o `as` além do tipo de `error` pedido pelo AC4); `npm test` **2215/2215** (base 2211 → 2215, +4), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 ativos). Commit `f426f8f`.

**T4 Mutantes** (`npm test` completo, um por cópia de `git archive HEAD` de `f426f8f` fora da árvore, `web/node_modules` por ligação simbólica, três em paralelo; cópias apagadas ao fim). Todos com 2215 testes e piso OK:

| Mutante | Resultado | Teste que cai |
|---|---|---|
| M1, M2, M3, M6 | 1 fail cada (morto) | AC2 varredura (`page.tsx:55`: `2 FKs sem dica`; `dica fk_nao_existe não é FK do par`; `dica fk_triagens_pet_same_clinic não é FK do par`; `2 FKs sem dica`) |
| M4 (dica na composta) | 2215/2215 (**vivo**, limite) | nenhum |
| M5 | 1 fail (morto) | AC2 varredura (`laudos_pdf -> pets: 2 FKs sem dica`) |
| M7 (gerado sem `pets_tutor_id_fkey`, página sem dica) | 1 fail (morto) | AC2 autoteste |
| M8 (`.select(colunas)`) | 2215/2215 (**vivo**, limite) | nenhum |
| M9 a, b, c, d, e (`message`, `{ error }`, `String(error.code)`, terceiro argumento `query`, `console.warn(error)` a mais) | 1 fail cada (mortos) | AC4 |
| M10 (sem o `console.error`) | 1 fail (morto) | AC4 |
| P1, P2, P11 | 1 fail cada (mortos) | AC2 varredura (`2 FKs sem dica`; `dica tutor_id não é FK do par`; `2 FKs sem dica`) |
| P3 | 1 fail (morto) | AC2 varredura (`triagens -> pets: 3 FKs sem dica`, linha 3, a do `.select`) |
| P4 (`supabase/functions/parse-laudo/`) | 1 fail (morto) | AC2 varredura (`supabase/functions/parse-laudo/__p4.ts:1 pets -> tutores: 2 FKs sem dica`) |
| P5 (`count()`) | 1 fail (falha fechado, limite escrito) | AC2 varredura (`pets -> count: nenhuma FK conhecida`) |
| P6, P8 | 2215/2215 (passam, sem falso positivo) | nenhum |
| P7 | 1 fail (morto) | AC2 varredura (`embed sem .from('tabela') literal`) |
| P9 (concatenação) | 2215/2215 (**vivo**, limite) | nenhum |
| P10, P12, P13 | 1 fail cada (mortos) | AC2 varredura (`2 FKs sem dica`; `tutores -> pets: 2 FKs sem dica`; `pets -> tutor: nenhuma FK conhecida`) |

Na página corrigida a dica está na linha 55 (o comentário do AC1 empurra o `.select` quatro linhas).

**T5 Higiene:** `git diff e450a74 --stat`: só `page.tsx`, o teste novo e esta story; `supabase/`, `.github/`, `.aiox-core/`, `web/src/types/` e `web/tests/coverage-floor.json` com 0 bytes de diferença; nenhum `skip`, `only`, `todo` nem `export` no teste; linhas novas sem caractere invisível, combinante, astral ou emoji (conferido por ponto de código; só letras latinas acentuadas, em comentário); dados de exemplo sintéticos.

**Desvios:** nenhum de escopo. A mensagem cita o caminho a partir da raiz do repositório (`web/src/...`), não de `web/` como no protótipo, para distinguir `supabase/functions`. Mutantes com `lint` e `typecheck` não rodados (só `npm test`, como pede o AC6).

**Não conferido:** comportamento em produção (dono, depois do deploy); código `PGRST201`; Node 22.18.0 da CI, CI do PR, `next build` e E2E; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido (fora da missão).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Draft criado a partir do defeito confirmado pelo dono (B-114): embed ambíguo `tutores(nome)` na lista de pacientes; varredura de embeds; protótipo de guardrail medido em cópia | `@sm` (River) |
| 2026-12-09 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready; D1 a D7 do `@po` (D2: dica na FK simples `pets_tutor_id_fkey`, pelo redesenho futuro do vínculo pet-tutor informado pelo dono); AC1, AC2, AC4 a AC6, mutantes P1 a P13, tarefas, riscos e plano ajustados | `@po` (Pax) |
| 2026-12-09 | 0.3.0 | Implementada: dica `tutores!pets_tutor_id_fkey(nome)`, log só do código do erro e guardrail `embeds-postgrest.test.ts` (4 testes); `npm test` 2211 → 2215, mutantes conforme AC6; Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-09 | 1.0 | PR #129 mesclado (`1ca983b`); CI do PR: run `48297176136` (`pull_request`, cabeça `97e46ee`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2221 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48298846472` (`push`, `1ca983b`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2221 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8408890494` success (12:10 UTC) no commit. Plano atualizado (B-114 Concluída). Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-09

### Reviewed By: Quinn (`@qa`)

Gate independente na cabeça `2e0c688` contra a base `4d0223d` (story validada). Mutações e sondas em cópias `git archive` fora da árvore, uma por laço, apagadas no fim; roteiros e saídas em `/tmp/claude-0/s/933048846366/scratchpad/qa-b114/` (não versionados).

- **Escopo:** em `web/src` só `src/app/lab/pacientes/page.tsx`; `.github/`, `supabase/`, `coverage-floor.json`, `web/src/types/`, `.aiox-core/`, plano e gates intocados. Linhas removidas: o `.select` sem dica (o defeito), `error: Error | null` (pedido pelo AC4), o Status e as caixas da story; nenhum teste antigo tocado. Sem caractere invisível nem emoji; sem `only`, `skip` nem `todo`.
- **Comportamento:** sonda de tipo: `tutores(nome)` dá `SelectQueryError` ("more than one relationship was found"); com `!pets_tutor_id_fkey`, `{ nome: string }`. A FK existe no gerado (`:536`) e na migration `20260531000000_full_schema_setup.sql:89` (`REFERENCES` na coluna, nome padrão do Postgres; nenhuma migration a remove). Filtro `clinic_id`, ordem, `range` e `ilike` sem diferença. Log com uma única chamada `console`, só `safeLogCode(error.code)`. Guardrail sem falso positivo: 50 `.select(` (todos literais, 1 com embed: o da página).
- **Ataque:** 13 mutantes da story com `npm test` completo conforme a tabela (11 mortos; M4 e P9 vivos, limites). 11 próprios: 7 morrem no guardrail novo (embed aninhado inverso, `!left` sozinho, `.tsx` novo com par ambíguo, `console.log`, `safeLogCode` da `message`, FK de tenancy renomeada no gerado, dica em caixa alta), tirar o `.range` morre em teste antigo; tirar o `.eq('clinic_id', ...)` vive (anterior à story, RLS cobre; INFO-RF61-01); `console['error'](error)` e `globalThis.console.error(error)` a mais vivem com `lint` e `tsc` 0 (TEST-RF61-01, low, sem bloqueio: nenhuma dessas formas existe em `web/src`).
- **Desvios do `@dev`:** caminho a partir da raiz do repositório na mensagem e `.select` na linha 55: aceitos (AC2 e D7).
- **Gate local** (raiz do worktree): `npm run lint` 0; `npm run typecheck` 0; `npm test` 2215/2215, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 ativos). Guardrail sozinho: 4/4 em 1,3 s.
- **Condições:** COND-RF61-01 (CI do PR verde na cabeça mesclada, `@devops`); COND-RF61-02 (depois do deploy, o dono abre `/lab/pacientes` com a clínica ativa: lista, busca `?q=` e segunda página; só então Done).
- **Não executado:** CI e Node 22.18.0; produção e o código `PGRST201`; M6, M8, M9c a M9e, P1, P3, P5, P6, P8, P10 a P13 (medidos pelo `@dev`); `build`, E2E, navegador (página depende do banco real); CodeRabbit.

`[AUTO-DECISION]` Status mantido em Ready for Review → a missão proíbe marcar Done e a story depende de COND-RF61-02 (motivo: instrução explícita).
`[AUTO-DECISION]` TEST-RF61-01 não bloqueia → o código entregue cumpre o AC4 e as formas que escapam do teste não existem em `web/src`; o hotfix é de prioridade alta (motivo: severidade low, correção de cerca de 4 linhas quando o arquivo for tocado).

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-061-embed-de-tutores-na-lista-de-pacientes-precisa-de-dica-de-fk.yml
