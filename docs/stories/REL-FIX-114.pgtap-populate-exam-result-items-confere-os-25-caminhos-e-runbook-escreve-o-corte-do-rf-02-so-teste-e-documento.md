# REL-FIX-114 — O pgTAP de `populate_exam_result_items` passa a conferir os 25 caminhos do `resultado_ia` (hoje confere 3) e o RF-02 do runbook da `REL-FIX-107` ganha critério escrito para "recente" (só teste SQL e documento)

**Status:** Draft (2026-12-15)
**Tipo:** reforço de teste pgTAP e correção de texto de runbook (SDC) · **Data:** 2026-12-15
**Origem:** item **B-160** de `docs/plano-conclusao-2026-12.md:210` (linha que começa com `| B-160 |`), achados low **TEST-RF107-01** e **OBS-RF107-02** do gate `docs/qa/gates/REL-FIX-107-populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.yml` (`issues`, e `seven_checks.2_testes`).
**Executor:** `@data-engineer` (pgTAP e runbook) · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido). Prioridade baixa.
**Dependência:** `REL-FIX-107` (B-137), Done no `main` (PR #180, merge `5a1a4ff`). Nada bloqueia: as Perguntas ao dono abaixo só fixam a data do corte do RF-02 (AC5).
**Árvore do levantamento:** worktree `wt-b160`, branch `local/b160`, base `0926b9f` (`main`). Base de testes do `main` nessa árvore: **2736** (informada pelo orquestrador; não rodei `npm test`, ver "Não conferido").
**Numeração:** `REL-FIX-114` indicada pelo orquestrador.
**Sem migration nova, sem `web/`, sem `supabase/functions`, sem `.github/`, sem banco remoto.** Nenhuma migration existente é editada (a `20261216120000` fica como está).

## Problema

### Em linguagem simples (para o dono)

A `REL-FIX-107` trocou a função do banco que preenchia a tabela antiga de resultados (`exam_result_items`) por uma que grava **só o número**. Para garantir que a função nova **lê cada número do lugar certo do laudo** (hemácias de hemácias, creatinina de creatinina etc.), existe um teste automático. O revisor do gate (`@qa`) mostrou que esse teste só olha 3 dos 25 exames. Se um dia alguém trocar, por engano, de onde a função lê o ALT (TGP) para o AST (TGO), o teste continua verde e um número iria para o exame errado. Hoje a função está certa (conferido por script no gate); falta a trava contra o erro futuro. É uma trava de teste, não muda nada no site nem no banco.

O segundo ponto é de texto. O runbook que o dono vai usar para aplicar essa migration em produção manda **parar se a "última gravação" da tabela for recente**, mas não diz o que é "recente". Quem lê no dia da aplicação não tem como decidir sozinho. Esta story escreve o critério com uma data de corte.

Nada aqui aplica algo em banco: a migration da `REL-FIX-107` **continua não aplicada** em staging e em produção.

### No código (lido na cabeça `0926b9f`)

**1. TEST-RF107-01 (cobertura do caso c).**

- A função tem **25** parâmetros: `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql:100-132` (`WITH parametros(parametro, categoria, valor)`; linhas `:103-131`, uma por parâmetro; contei 25 e o pgTAP existente também afirma 25 em `populate_exam_result_items_so_numeros_test.sql:240`).
- A fixture do pgTAP preenche **3** caminhos numéricos e 1 de texto (`supabase/tests/populate_exam_result_items_so_numeros_test.sql:64-72`): `serie_vermelha.hemacias`, `bioquimica.creatinina`, `plaquetas.contagem` e `bioquimica.ureia` como texto.
- O caso (c) confere o valor só desses 3 (`results_eq`, `:194-205`) e que os outros **22** ficam nulos (`:207-213`). Uma troca de caminho em qualquer um dos 22 outros parâmetros lê uma chave ausente da fixture e continua dando `NULL`; o teste passa.
- Medido por mim (ver "O que foi medido"): o mutante M9 do gate (`alt_tgp` lendo `ast_tgo`) passa **29/29** no arquivo atual e **falha 1/32** no arquivo proposto.
- Hoje os 25 caminhos estão certos: o gate comparou por script com a versão antiga (`20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:924-952`; conferi na árvore que essas linhas são as 25 tuplas, com 5 linhas de comentário de grupo no meio).
- `safe_parse_numeric` devolve `NULL` para texto não numérico, negativo ou ≥ 100000000 (`20261118120000_security_audit_total_hardening.sql:726-747`); os números sintéticos propostos ficam dentro disso.

**2. OBS-RF107-02 (runbook).**

- `docs/runbooks/rel-fix-107-aplicacao-producao.md:109`: "`ultima_gravacao` mostra a data da última vez que a função (ou outra coisa) escreveu na tabela: se for recente, **pare** e avise o `@data-engineer`". Sem data nem prazo. O SQL do RF-02 está em `:92-107` (`max(extracted_at) AS ultima_gravacao` em `:104`); `extracted_at` é `timestamptz NOT NULL DEFAULT now()` (`20260823000200_exam_result_items.sql:84`).
- A seção 5 compara todas as colunas do RF-02 antes e depois e exige "iguais" (`:158`); uma coluna nova calculada só do próprio `max(extracted_at)` continua igual antes e depois (a migration não toca em linha).
- O que se sabe para escolher a data (nada disso é "recente" por definição do dono):
  - O app publicado na Vercel em 2026-12-04 é o `main` `dd392a3` (`docs/STATUS.md:8`). Em `dd392a3` **não há chamada** a `populate_exam_result_items` em `web/src` nem em `supabase/functions` (`git grep`: só o comentário `supabase/functions/parse-laudo/index.ts:905` e o tipo gerado `database.generated.ts:826`). O ADR-005 (`docs/architecture/ADR-005-exam-result-items-destino.md:9-13`) lista as 3 chamadas antigas, todas removidas.
  - A Edge Function publicada em produção é a **v11 de 2026-11-05**, "nada verificado depois" (`docs/STATUS.md:57`); essa data é anterior ao ADR-005 (2026-12-01, `ADR-005:3`). **Não conferido** se a v11 chama a função. Se chamar, uma `ultima_gravacao` recente seria legítima (laudo novo processado pela função antiga), não prova de chamador estranho.

## Valor

Fecha as duas sobras low da `REL-FIX-107`: uma regressão silenciosa de caminho, que poria o número de um exame no exame errado se alguém reativasse a função, e uma ambiguidade num runbook que o dono usa sozinho. Custo baixo; risco ao paciente hoje é nulo (ninguém chama a função).

## Corte do que entra e do que fica fora

| Entra | Fica fora (e por quê) |
|---|---|
| Caso novo **(c2)** no pgTAP existente: um laudo sintético com um número distinto em cada um dos 25 caminhos e `results_eq` dos 25 (parametro, categoria, valor) | Qualquer edição do SQL da migration `20261216120000` (append-only; hoje os 25 caminhos estão certos, então **não é preciso migration nova**) |
| Duas asserções de apoio ao (c2): a chamada devolve 25; a fixture tem 25 números distintos | Mudar, remover ou afrouxar qualquer asserção existente (os casos a a g ficam como estão, inclusive o "22 de 25 nulos" do (c)) |
| `plan(29)` vira `plan(32)` | Refazer os mutantes M1 a M8 do gate (unidade, faixa, status, espécie, privilégio, `search_path`): o corpo e as asserções a a g não mudam |
| RF-02 do runbook: critério escrito para "recente" (data de corte) e coluna booleana no SQL do RF-02 | Aplicar a migration em staging ou produção; rodar o runbook; consultar produção |
| Texto do plano (B-160) como proposta | Perguntas 1 a 6 da `REL-FIX-107` (seguem na B-166); remoção física (B-167) |
| | Cobrir `unidade`, `ref_*` e `status_ref` nos 25 caminhos: já vale pelas asserções (a), (b) e (f) existentes |

## Desenho proposto (para o `@data-engineer`)

### 1. pgTAP: caso (c2)

Arquivo: `supabase/tests/populate_exam_result_items_so_numeros_test.sql` (o mesmo; **só acréscimo**). Fixture nova (laudo `74000000-0000-4000-8000-000000000006`, pet canino `73000000-0000-4000-8000-000000000001`, tabela temporária `t_resultado_25`), inserida junto das fixtures, antes de "Linhas antigas pré-gravadas". Cada caminho recebe um número sintético distinto (`1000+n` mais `n/10000`), na ordem dos parâmetros da função; o JSON é escrito por extenso, **sem gerar a partir da mesma lista do esperado**, para que um erro de caminho na função apareça como diferença:

| n | parametro | categoria | caminho no `resultado_ia` | valor sintético |
|---|---|---|---|---|
| 1 | `hemacias` | `serie_vermelha` | `serie_vermelha.hemacias` | `1001.0001` |
| 2 | `hemoglobina` | `serie_vermelha` | `serie_vermelha.hemoglobina` | `1002.0002` |
| 3 | `hematocrito` | `serie_vermelha` | `serie_vermelha.hematocrito` | `1003.0003` |
| 4 | `vcm` | `serie_vermelha` | `serie_vermelha.vcm` | `1004.0004` |
| 5 | `hcm` | `serie_vermelha` | `serie_vermelha.hcm` | `1005.0005` |
| 6 | `chcm` | `serie_vermelha` | `serie_vermelha.chcm` | `1006.0006` |
| 7 | `rdw` | `serie_vermelha` | `serie_vermelha.rdw` | `1007.0007` |
| 8 | `leucocitos_totais` | `serie_branca` | `serie_branca.leucocitos_totais` | `1008.0008` |
| 9 | `neutrofilos_segmentados` | `serie_branca` | `serie_branca.neutrofilos_segmentados` | `1009.0009` |
| 10 | `neutrofilos_bastoes` | `serie_branca` | `serie_branca.neutrofilos_bastoes` | `1010.0010` |
| 11 | `linfocitos` | `serie_branca` | `serie_branca.linfocitos` | `1011.0011` |
| 12 | `monocitos` | `serie_branca` | `serie_branca.monocitos` | `1012.0012` |
| 13 | `eosinofilos` | `serie_branca` | `serie_branca.eosinofilos` | `1013.0013` |
| 14 | `basofilos` | `serie_branca` | `serie_branca.basofilos` | `1014.0014` |
| 15 | `plaquetas_contagem` | `plaquetas` | `plaquetas.contagem` | `1015.0015` |
| 16 | `plaquetas_vpm` | `plaquetas` | `plaquetas.vpm` | `1016.0016` |
| 17 | `ureia` | `bioquimica_renal` | `bioquimica.ureia` | `1017.0017` |
| 18 | `creatinina` | `bioquimica_renal` | `bioquimica.creatinina` | `1018.0018` |
| 19 | `fosforo` | `bioquimica_renal` | `bioquimica.fosforo` | `1019.0019` |
| 20 | `potassio` | `bioquimica_renal` | `bioquimica.potassio` | `1020.0020` |
| 21 | `sodio` | `bioquimica_renal` | `bioquimica.sodio` | `1021.0021` |
| 22 | `albumina` | `bioquimica_renal` | `bioquimica.albumina` | `1022.0022` |
| 23 | `proteina_total` | `bioquimica_renal` | `bioquimica.proteina_total` | `1023.0023` |
| 24 | `alt_tgp` | `bioquimica_hepatica` | `bioquimica.alt_tgp` | `1024.0024` |
| 25 | `ast_tgo` | `bioquimica_hepatica` | `bioquimica.ast_tgo` | `1025.0025` |

Mais `"data_coleta": "2026-01-03"` no topo do documento.

Asserções novas, depois do bloco (c) e antes do (d), com cabeçalho de comentário `(c2)`:

1. a chamada (como `service_role`, pelo invólucro público, como em (a)) devolve **25**;
2. fixture: `count(DISTINCT)` dos números folha de `t_resultado_25` é **25** (trava para quem, no futuro, repetir um número e esconder uma troca de caminho);
3. `results_eq` de `SELECT parametro, categoria, valor ... WHERE laudo_id = ...006 ORDER BY parametro` contra um `VALUES` de 25 linhas escrito por extenso (parametro, categoria, valor), `ORDER BY parametro` nos dois lados.

Detalhes que já funcionaram no protótipo: `SET LOCAL ROLE service_role` e `RESET ROLE` em volta da chamada, como em (a) e (f); `t_resultado_25` é lida só como `postgres` (por isso não precisa de `GRANT`); `::text` e `::numeric` só na primeira linha do `VALUES` do esperado.

### 2. Runbook: RF-02 e critério

No `docs/runbooks/rel-fix-107-aplicacao-producao.md` (**só texto**):

- no SQL do RF-02 (`:104`), depois de `max(extracted_at) AS ultima_gravacao`, acrescentar `, (max(extracted_at) >= TIMESTAMPTZ '2026-12-04 00:00:00+00') AS escrita_desde_o_corte` (data provisória; ver Pergunta 1);
- trocar a frase de `:109` por critério escrito. Texto proposto: "`escrita_desde_o_corte` = `false` (ou `NULL`, tabela vazia): siga. `true`: **pare** e avise o `@data-engineer` antes de aplicar. A data de corte é 2026-12-04 (o app publicado nessa data, `dd392a3`, não chama a função; `docs/STATUS.md:8`). Uma escrita depois dessa data pode vir de um chamador fora do repositório ou da Edge Function publicada, que o repositório não consegue verificar; quem decide é o `@data-engineer` com o dono. Não use 'recente' sem a data."
- a tabela de colunas da seção 5 (`:150-158`) e o registro de evidências (`:195-198`) já dizem "todas as colunas do RF-02 iguais"; a coluna nova entra nessa regra sem outra edição. Conferir, ao editar, que nenhum texto do runbook enumera as colunas do RF-02 por nome.

## Critérios de Aceitação

1. **AC1.** O arquivo `populate_exam_result_items_so_numeros_test.sql` tem o caso (c2): fixture com 25 números distintos, um por caminho do `resultado_ia`, e `results_eq` dos 25 (parametro, categoria, valor). Verificação: leitura do diff e pgTAP.
2. **AC2.** `plan(29)` passa a `plan(32)` (3 asserções novas, nenhuma removida); o arquivo termina com `finish()` e `ROLLBACK` como hoje. Verificação: `git diff` só com linhas acrescentadas, mais a linha do `plan`.
3. **AC3.** Nenhuma asserção existente é editada, removida ou afrouxada (casos a a g, incluindo o "22 de 25 nulos"). Verificação: `git diff` do arquivo sem linha removida além da do `plan(29)`.
4. **AC4.** Cada mutante da tabela "Mutantes" faz o arquivo falhar com o corpo mutado e passa com o corpo da `20261216120000` como está. Verificação: execução em Postgres descartável (o `@qa` repete; o CI só prova o corpo verdadeiro).
5. **AC5.** O RF-02 do runbook tem a coluna `escrita_desde_o_corte` e o texto do critério com **data escrita** (sem a palavra "recente" como único critério), e o SQL do RF-02 continua somente leitura (`BEGIN TRANSACTION READ ONLY` ... `ROLLBACK`).
6. **AC6.** Nenhuma migration é criada nem editada; `supabase/migration-integrity.json` sem diff; `npm run check:migrations` PASS com o mesmo número de arquivos da base.
7. **AC7.** Dados só sintéticos: os UUIDs novos seguem o padrão `7x000000-0000-4000-8000-...` do arquivo; os 25 números não são valores clínicos nem faixa; sem PII; sem unidade nova.
8. **AC8.** `web/`, `supabase/functions`, `.github/` e `database.generated.ts` sem diff; `npm test` = base do `main` (2736) + 0, com "Piso de cobertura: OK.".
9. **AC9.** O runbook continua dizendo que não foi executado e nenhuma linha sua aplica algo; nada é consultado em produção ou staging.

## Mutantes que o pgTAP novo deve matar

Cada um aplicado sobre uma cópia do banco com as 46 migrations, por `CREATE OR REPLACE` do corpo da `20261216120000` com **uma** substituição de texto (medidos por mim; arquivo atual = 29 asserções, arquivo proposto = 32):

| Mutante | Troca no corpo da função | Arquivo atual | Arquivo proposto |
|---|---|---|---|
| M9 (do gate, TEST-RF107-01) | `alt_tgp` lê o caminho de `ast_tgo` | **vivo** (29/29) | morto (1/32) |
| M10 | `hemoglobina` lê o caminho de `hematocrito` | **vivo** | morto (1/32) |
| M12 | `sodio` lê o caminho de `potassio` | **vivo** | morto (1/32) |
| M13 | categoria de `alt_tgp` vira `bioquimica_renal` | **vivo** | morto (1/32) |
| M14 | `basofilos` lê do grupo `serie_vermelha` | **vivo** | morto (1/32) |
| M16 | `rdw` lê uma chave inexistente (`rdw_x`) | **vivo** | morto (1/32) |
| M11 | `plaquetas_vpm` lê o caminho de `plaquetas.contagem` | morto (2/29) | morto (3/32) |
| M15 | nome do parâmetro `chcm` vira `chmc` | morto (29/29; motivo da falha geral não investigado) | morto (32/32) |

Os seis primeiros são o ganho (vivos hoje, mortos depois). M11 e M15 são controle: já morriam. Os mutantes M1 a M8 do gate (unidade, faixa, status, espécie, privilégio, `search_path`) **não foram refeitos** (não mudam com esta story; o corpo e as asserções a a g seguem iguais).

## Tarefas

- [ ] T1 (AC1, AC2, AC3): acrescentar a fixture e o caso (c2) ao pgTAP, `plan(32)`.
- [ ] T2 (AC4): rodar o arquivo no Postgres descartável com o corpo da migration (32/32) e com cada mutante (falha); registrar os números.
- [ ] T3 (AC5, AC9): editar o RF-02 do runbook (SQL e texto do critério) com a data da Pergunta 1.
- [ ] T4 (AC6, AC8): `npm run lint`, `npm run typecheck`, `npm test` (total e piso), `npm run check:migrations`.
- [ ] T5 (AC7): varredura de caracteres invisíveis (Cf, Zs fora do espaço, CR) e de PII nos arquivos tocados.
- [ ] T6: PR pelo `@devops`; anexar o link do CI com "Database Contract" verde (pgTAP com o arquivo novo ok).

## Critério de pronto

- `npm run lint` e `npm run typecheck`: exit 0.
- `npm test`: **base do `main` no momento (hoje 2736) + 0** (só SQL e documento), "Piso de cobertura: OK.".
- `npm run check:migrations`: PASS, mesma contagem de arquivos da base.
- No CI do PR: job **"Database Contract"** verde (pgTAP com o arquivo alterado, `Result: PASS`, `db lint` e advisors sem falha); "Database Types" e Node verdes. A contagem de testes pgTAP do job esperada é a do `main` no momento + 3 (no CI da `REL-FIX-107`: 18 arquivos, 559 testes; não conferido que o `main` de hoje ainda seja 559).
- Local, se houver Postgres: 32/32 com o corpo verdadeiro e falha em cada mutante da tabela.

## Riscos

| Risco | Mitigação |
|---|---|
| O CI roda o pgTAP no Supabase real (papéis e RLS diferentes do esqueleto local); a fixture nova insere em `laudos_pdf` como o resto do arquivo | Mesmo padrão das fixtures já verdes no CI (`REL-FIX-107`, r2 do gate); a prova é o job "Database Contract" do PR |
| Número sintético parecer valor clínico | Faixa `1001.0001` a `1025.0025`, acima de qualquer faixa plausível; AC7 |
| Data de corte do RF-02 mal escolhida (parar à toa ou não parar) | Pergunta 1; a regra manda **parar e consultar**, nunca decide sozinha |
| Alterar o RF-02 quebrar a comparação da seção 5 | Coluna derivada de `max(extracted_at)`, igual antes e depois; tarefa T3 confere o texto |

## Perguntas ao dono (linguagem simples)

1. **Data de corte do runbook.** Antes de aplicar a migration, o runbook olha a data da última escrita na tabela antiga. Proposta: parar se houve escrita **desde 2026-12-04** (dia em que o app publicado deixou de chamar a função; o código desse dia não a chama). Há uma dúvida: a leitora de laudos (Edge Function `parse-laudo`) publicada em produção é de 2026-11-05 e eu não consigo conferir se ela ainda chama a função. Você sabe a data da última publicação da `parse-laudo` no painel do Supabase e se ela foi republicada depois da ITER-002? **(a)** manter 2026-12-04; **(b)** usar outra data (diga qual); **(c)** não sei (o runbook manda parar e consultar o `@data-engineer` em qualquer escrita desde 2026-12-04, como proposto).
2. **Mais testes?** Sem pergunta: o reforço é só do mesmo teste, sem custo para você.

## Invariantes respeitados

Migrations append-only (nenhuma tocada). Tenancy e service role: nada novo em app ou função; o teste chama pelo mesmo papel simulado de (a). Nada em produção sem runbook e confirmação do dono (AC9). Sem PII e sem valor clínico (AC7). Artigo IV: cada afirmação tem arquivo e linha ou está em "Não conferido".

## O que foi medido (pelo `@sm`, nesta árvore, em cópia fora da árvore)

Cópia `git archive HEAD supabase` de `0926b9f` em `/tmp/claude-0/s/944647417887/scratchpad/b160` (fora da árvore), com `MAINTAIN` retirado só da cópia de `20260717114916_restrict_data_api_table_privileges.sql` (privilégio do PostgreSQL 17; o local é 16), no esqueleto de Supabase do `@qa` da `REL-FIX-107` (`/tmp/claude-0/s/944647417887/scratchpad/qa-b137/skeleton.sql`). Postgres 16 (apt) com `pg_prove`, cluster descartável fora de `/tmp/claude-0`, parado no fim.

- As **46** migrations aplicam sem erro no esqueleto.
- Arquivo atual: `pg_prove` **29/29**, `Result: PASS`.
- Arquivo proposto (rascunho só na cópia, descrito acima): `pg_prove` **32/32**, `Result: PASS`; as três novas são as de números 16, 17 e 18 do arquivo.
- Mutantes da tabela acima: resultados reproduzíveis com uma linha de `sed` cada sobre a migration.

## Não conferido

- Execução do pgTAP no ambiente do CI (Supabase real, CLI 2.107.0): só o job "Database Contract" do PR prova. `db lint` (plpgsql_check) e advisors: não rodei, o arquivo novo é só teste.
- `npm run lint`, `typecheck`, `test` e `check:migrations`: não rodei, a story só descreve arquivos SQL e Markdown e o orquestrador informou a base (2736). O `web/tests` não cita o runbook nem o pgTAP desta função por nome (`grep` em `web/tests`, `web/scripts`, `.github`: sem ocorrência).
- Se a Edge Function `parse-laudo` publicada em produção ainda chama `populate_exam_result_items`; data de publicação dela; conteúdo de `exam_result_items` em produção.
- Se os 25 nomes de chave do `resultado_ia` da fixture coincidem com o contrato da Edge Function (`supabase/functions/parse-laudo/contracts.ts`): a fixture copia as chaves **da função SQL**, que é o que o teste verifica; o contrato da leitora não foi comparado.
- O gate original diz que o RF-02 está em `:109`; na árvore atual o parágrafo está em `:109` e o SQL em `:92-107` (conferido).

## File List (prevista)

- `supabase/tests/populate_exam_result_items_so_numeros_test.sql` (acréscimo)
- `docs/runbooks/rel-fix-107-aplicacao-producao.md` (RF-02)
- `docs/stories/REL-FIX-114.*.md` (esta story)
- Gate do `@qa`: `docs/qa/gates/REL-FIX-114-*.yml`

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema claro, em linguagem simples e no código | OK |
| "Hoje" com arquivo:linha | OK |
| Corte do que entra e do que fica fora | OK |
| ACs testáveis e rastreáveis | OK (AC1 a AC9) |
| Mutantes definidos e medidos | OK (8; 6 vivos hoje) |
| Tarefas em ordem e ligadas a AC | OK |
| Critério de pronto com números | OK (base 2736 + 0; pgTAP 29 para 32) |
| Sem invenção (valor clínico, número sem fonte) | OK; data de corte é decisão do dono, proposta com fonte |
| Dependências e riscos | OK |

[AUTO-DECISION] Acrescentar o caso (c2) em vez de ampliar a fixture do (c) → decisão: acréscimo (motivo: a regra 6 proíbe afrouxar teste existente; ampliar a fixture do (c) mudaria o "22 de 25 nulos" e as asserções vizinhas).
[AUTO-DECISION] Data de corte provisória 2026-12-04 → decisão: usar, sujeita à Pergunta 1 (motivo: é a única data com evidência no repositório de que o app publicado não chama a função; a Edge Function não pôde ser conferida).

## Texto proposto para o plano (o `@sm` não edita o plano; uma linha física, 6 colunas, 7 barras)

Linha B-160 (substitui a atual, `docs/plano-conclusao-2026-12.md:210`; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador):

```text
| B-160 | **Story escrita (`REL-FIX-114`, Draft):** só teste SQL e documento, sem migration nova e sem aplicar nada em banco (a `20261216120000` da `REL-FIX-107` segue **não aplicada**). (1) TEST-RF107-01: o caso (c) do pgTAP `supabase/tests/populate_exam_result_items_so_numeros_test.sql` confere o valor de só 3 dos 25 caminhos do `resultado_ia` (`:64-72`, `:194-213`); a story acrescenta o caso (c2), laudo sintético com um número distinto em cada um dos 25 caminhos e `results_eq` dos 25 (`plan(29)` para `plan(32)`, nenhuma asserção existente editada). Medido pelo `@sm` em Postgres 16 local descartável: o mutante M9 (`alt_tgp` lendo o caminho de `ast_tgo`) passa 29/29 hoje e falha 1/32 no arquivo proposto; mais 5 mutantes de caminho e de categoria (M10, M12, M13, M14, M16) vivos hoje e mortos; M11 e M15 já morriam. (2) OBS-RF107-02: o RF-02 do runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md:109` manda parar se `ultima_gravacao` for "recente"; a story escreve o critério com data de corte (proposta 2026-12-04, app `dd392a3` sem chamada; `docs/STATUS.md:8`) e uma coluna booleana no SQL do RF-02, sujeita à resposta do dono sobre a Edge Function `parse-laudo` publicada (v11 de 2026-11-05, não conferida). Implementação: {PR}, merge {merge}, CI {CI}. Baixa prioridade | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na data de corte | B-137 | 0,05 d (palpite, não medido) | o mutante de caminho morre no caso (c2); o critério do RF-02 escrito no runbook com data; nenhum teste existente afrouxado; `check:migrations` PASS sem migration nova; pgTAP verde no job Database Contract do CI; `lint`, `typecheck` e `test` verdes (base do `main` + 0) |
```

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1.0 | Story criada (Draft) a partir da B-160 | @sm (River) |
