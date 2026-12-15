# REL-FIX-114 — O pgTAP de `populate_exam_result_items` passa a conferir os 25 caminhos do `resultado_ia` (hoje confere 3) e o RF-02 do runbook da `REL-FIX-107` ganha critério escrito para "recente" (só teste SQL e documento)

**Status:** Done (2026-12-15; PR #187, `f3d81c2`)
**Tipo:** reforço de teste pgTAP e correção de texto de runbook (SDC) · **Data:** 2026-12-15
**Origem:** item **B-160** de `docs/plano-conclusao-2026-12.md:210` (linha que começa com `| B-160 |`), achados low **TEST-RF107-01** e **OBS-RF107-02** do gate `docs/qa/gates/REL-FIX-107-populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.yml` (`issues`, e `seven_checks.2_testes`).
**Executor:** `@data-engineer` (pgTAP e runbook) · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido). Prioridade baixa.
**Dependência:** `REL-FIX-107` (B-137), Done no `main` (PR #180, merge `5a1a4ff`). Nada bloqueia a implementação: o runbook não traz data de corte (D1 do `@po`); o dono escreve a data antes de executar o runbook, e sem ela o runbook manda parar.
**Árvore do levantamento:** worktree `wt-b160`, branch `local/b160`, base `0926b9f` (`main`). Base de testes do `main` nessa árvore: **2736** (informada pelo orquestrador; não rodei `npm test`, ver "Não conferido").
**Numeração:** `REL-FIX-114` indicada pelo orquestrador.
**Sem migration nova, sem `web/`, sem `supabase/functions`, sem `.github/`, sem banco remoto.** Nenhuma migration existente é editada (a `20261216120000` fica como está).

## Problema

### Em linguagem simples (para o dono)

A `REL-FIX-107` trocou a função do banco que preenchia a tabela antiga de resultados (`exam_result_items`) por uma que grava **só o número**. Para garantir que a função nova **lê cada número do lugar certo do laudo** (hemácias de hemácias, creatinina de creatinina etc.), existe um teste automático. O revisor do gate (`@qa`) mostrou que esse teste só olha 3 dos 25 exames. Se um dia alguém trocar, por engano, de onde a função lê o ALT (TGP) para o AST (TGO), o teste continua verde e um número iria para o exame errado. Hoje a função está certa (conferido por script no gate); falta a trava contra o erro futuro. É uma trava de teste, não muda nada no site nem no banco.

O segundo ponto é de texto. O runbook que o dono vai usar para aplicar essa migration em produção manda **parar se a "última gravação" da tabela for recente**, mas não diz o que é "recente". Quem lê no dia da aplicação não tem como decidir sozinho. Esta story escreve o critério: **você** define a data de corte, por escrito, antes de aplicar; se houver gravação nesse dia ou depois, ou se a data não tiver sido escrita, o runbook manda parar. O runbook não traz data sugerida.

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
| RF-02 do runbook: critério escrito no lugar de "recente", com a data de corte **definida pelo dono antes de executar** (pré-condição 7 nova) e linha RF-02c no registro de evidências (D1 e D2 do `@po`) | Aplicar a migration em staging ou produção; rodar o runbook; consultar produção; **escrever uma data de corte no runbook**; mudar o SQL do RF-02 (a coluna booleana do Desenho caiu, D1) |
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

> **Substituído pelas decisões D1 e D2 do `@po`** (seção "Decisões do `@po`"): o SQL do RF-02 não muda, o runbook não traz data, e o texto exato é o de "Texto exato do runbook". O texto do `@sm` abaixo fica só como registro.

No `docs/runbooks/rel-fix-107-aplicacao-producao.md` (**só texto**):

- no SQL do RF-02 (`:104`), depois de `max(extracted_at) AS ultima_gravacao`, acrescentar `, (max(extracted_at) >= TIMESTAMPTZ '2026-12-04 00:00:00+00') AS escrita_desde_o_corte` (data provisória; ver Pergunta 1);
- trocar a frase de `:109` por critério escrito. Texto proposto: "`escrita_desde_o_corte` = `false` (ou `NULL`, tabela vazia): siga. `true`: **pare** e avise o `@data-engineer` antes de aplicar. A data de corte é 2026-12-04 (o app publicado nessa data, `dd392a3`, não chama a função; `docs/STATUS.md:8`). Uma escrita depois dessa data pode vir de um chamador fora do repositório ou da Edge Function publicada, que o repositório não consegue verificar; quem decide é o `@data-engineer` com o dono. Não use 'recente' sem a data."
- a tabela de colunas da seção 5 (`:150-158`) e o registro de evidências (`:195-198`) já dizem "todas as colunas do RF-02 iguais"; a coluna nova entra nessa regra sem outra edição. Conferir, ao editar, que nenhum texto do runbook enumera as colunas do RF-02 por nome.

## Critérios de Aceitação

1. **AC1.** O arquivo `populate_exam_result_items_so_numeros_test.sql` tem o caso (c2) com o texto exato de D3 (fixture com 25 números distintos, um por caminho do `resultado_ia`; trava da fixture; `results_eq` dos 25 (parametro, categoria, valor)). Verificação: leitura do diff e pgTAP.
2. **AC2.** `plan(29)` passa a `plan(32)` (3 asserções novas, nenhuma removida); o arquivo termina com `finish()` e `ROLLBACK` como hoje. Verificação: `git diff` só com linhas acrescentadas, mais a linha do `plan`.
3. **AC3.** Nenhuma asserção existente é editada, removida ou afrouxada (casos a a g, incluindo o "22 de 25 nulos"). Verificação: `git diff` do arquivo sem linha removida além da do `plan(29)`.
4. **AC4.** (texto do `@po`) Com o corpo da `20261216120000` como está, o arquivo dá 32/32; cada mutante da **lista fechada D4** faz o arquivo falhar na asserção 18; M15 fica fora da contagem (morre pela `CHECK` da tabela, não pelo teste). Verificação: execução em Postgres descartável pelo `@data-engineer` e repetida pelo `@qa`, com os números no registro; o CI só prova o corpo verdadeiro.
5. **AC5.** (texto do `@po`) O runbook recebe exatamente as três edições de "Texto exato do runbook": pré-condição 7 na seção 1, parágrafo do RF-02 no lugar de `:109` e linha RF-02c na seção 7. O bloco SQL do RF-02 (`:92-107`) fica **sem diff**; o runbook não contém nenhuma data de corte (`grep -c '2026-12-04'` no runbook = 0) e a palavra "recente" deixa de ser critério (`grep -c 'recente'` = 0).
6. **AC6.** Nenhuma migration é criada nem editada; `supabase/migration-integrity.json` sem diff; `npm run check:migrations` PASS com o mesmo número de arquivos da base.
7. **AC7.** Dados só sintéticos: os UUIDs novos seguem o padrão `7x000000-0000-4000-8000-...` do arquivo; os 25 números não são valores clínicos nem faixa; sem PII; sem unidade nova.
8. **AC8.** `web/`, `supabase/functions`, `.github/` e `database.generated.ts` sem diff; `npm test` = base do `main` (2736) + 0, com "Piso de cobertura: OK.".
9. **AC9.** O runbook continua dizendo que não foi executado e nenhuma linha sua aplica algo; nada é consultado em produção ou staging.

## Mutantes que o pgTAP novo deve matar

> **Substituída pela lista fechada D4 do `@po`** (medida de novo, com o motivo do M15). A tabela do `@sm` abaixo fica como registro; a linha do M15 está errada no motivo e na contagem (o arquivo não roda nenhuma asserção: "Bad plan", 0 de 29).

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

- [x] T1 (AC1, AC2, AC3): acrescentar a fixture e o caso (c2) ao pgTAP com o texto exato de D3, `plan(32)`.
- [x] T2 (AC4): rodar o arquivo no Postgres descartável com o corpo da migration (32/32) e com cada mutante da lista D4 (falha na 18); registrar os números e o comando de cada mutante.
- [x] T3 (AC5, AC9): aplicar ao runbook as três edições de "Texto exato do runbook" (D2); SQL do RF-02 sem diff; nenhuma data de corte no runbook.
- [x] T4 (AC6, AC8): `npm run lint`, `npm run typecheck`, `npm test` (total e piso), `npm run check:migrations`.
- [x] T5 (AC7): varredura de caracteres invisíveis (Cf, Zs fora do espaço, CR) e de PII nos arquivos tocados.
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
| Data de corte do RF-02 mal escolhida (parar à toa ou não parar) | Pergunta 1; a regra manda **parar e consultar**, nunca decide sozinha. (`@po`) A data sai do runbook e passa a ser escrita pelo dono antes de executar (D1) |
| (`@po`) A Edge Function publicada (v11, 2026-11-05, `docs/STATUS.md:57`) provavelmente ainda chama a função: o código do repositório a chamava até o commit `6d9fd7e` (2026-12-01; `git show 6d9fd7e~1:supabase/functions/parse-laudo/index.ts`, linha 986). Nesse caso, qualquer laudo lido em produção grava na tabela e o RF-02 mostra escrita depois de qualquer data de corte | O critério manda **parar e consultar**, não decidir sozinho; Pergunta 2 do `@po` ao dono; linha nova B-176 proposta |
| (`@po`) Ordem do `results_eq` depender da colação do banco do CI | Os dois lados do (c2) têm `ORDER BY`; medido em colação `C.UTF-8` e em ICU `en-US` (32/32 nos dois) |
| Alterar o RF-02 quebrar a comparação da seção 5 | Coluna derivada de `max(extracted_at)`, igual antes e depois; tarefa T3 confere o texto |

## Perguntas ao dono (linguagem simples)

> **Substituídas pelas perguntas do `@po`** (seção "Perguntas ao dono (registro do `@po`)"). A frase "dia em que o app publicado deixou de chamar a função" abaixo não tem fonte: `docs/STATUS.md:8` só diz que o app publicado em 2026-12-04 é o `dd392a3`, que não chama a função; o dia em que o app publicado deixou de chamar não está registrado.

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

Arquivos alterados na implementação (`@data-engineer`, branch `local/b160`):

- `supabase/tests/populate_exam_result_items_so_numeros_test.sql` (commit `c826228`; numstat 119/1, a única linha removida é `SELECT plan(29);`, trocada por `SELECT plan(32);`)
- `docs/runbooks/rel-fix-107-aplicacao-producao.md` (commit `1b5df10`; as três edições de D2; numstat 10/1, a única linha removida é o parágrafo antigo do RF-02)
- `docs/stories/REL-FIX-114.pgtap-populate-exam-result-items-confere-os-25-caminhos-e-runbook-escreve-o-corte-do-rf-02-so-teste-e-documento.md` (Status, tarefas, File List e Dev Agent Record)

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

## Validação do `@po`

**Veredito: GO 8/10.** Pax (`@po`), 2026-12-15, tarefa `validate-next-story` em modo autônomo, sobre `b20679a` (`local/b160`, base `0926b9f`). Status Draft → Ready. As Decisões do `@po` (D1 a D6) prevalecem sobre o Desenho, os ACs e a tabela de mutantes do `@sm`.

**Como foi conferido.** Leitura e `grep` na árvore `wt-b160`. Medição própria, independente da do `@sm`: cópia `git archive HEAD supabase` em `/tmp/claude-0/s/944647417887/scratchpad/po-b160/tree` (fora da árvore), com `MAINTAIN` retirado só da cópia de `20260717114916_restrict_data_api_table_privileges.sql:3`, sobre o esqueleto do `@qa` da `REL-FIX-107` (`/tmp/claude-0/s/944647417887/scratchpad/qa-b137/skeleton.sql`), num PostgreSQL 16.15 descartável (`pg_prove`, pgTAP 1.3.2), cluster em `/tmp/po-b160-pg`, parado no fim. Rascunho do (c2) escrito pelo `@po` (é o texto exato de D3), não o do `@sm`.

| Medida | Resultado |
|---|---|
| 46 migrations sobre o esqueleto | aplicam sem erro; `md5(prosrc)` da função = `69c1196955949d712d2091198f599608` (o "depois" do runbook, `:34`) |
| Arquivo atual, corpo verdadeiro | `pg_prove` 29/29, `Result: PASS` |
| Arquivo com o (c2) de D3, corpo verdadeiro | 32/32, `Result: PASS`; as novas são as asserções 16, 17 e 18 |
| Mesmo par em banco com colação ICU `en-US` (o local padrão é `C.UTF-8`) | 29 + 32 = 61 testes, `Result: PASS` (a ordem do `results_eq` não depende da colação) |
| Sonda da trava da fixture: `ast_tgo` com o mesmo número de `alt_tgp` | falham a 17 e a 18 (a trava pega número repetido) |
| Mutantes | tabela de D4 |

**Afirmações do `@sm`, reconferidas:**

| Afirmação | Resultado do `@po` |
|---|---|
| 25 parâmetros em `20261216120000...sql:100-132`, tuplas em `:103-131` | **Confirmado** (7 + 7 + 2 + 7 + 2, com 5 linhas de comentário de grupo) |
| Fixture do (c) com 3 números e 1 texto (`test.sql:64-72`); (c) em `:194-205` e `:207-213`; 25 em `:240` | **Confirmado** |
| 25 caminhos iguais aos de `20260830000000...sql:924-952` | **Confirmado** por leitura das 25 tuplas |
| `safe_parse_numeric` em `20261118120000...sql:726-747` (nulo para texto, negativo, ≥ 100000000) | **Confirmado** |
| `extracted_at timestamptz NOT NULL DEFAULT now()` em `20260823000200...sql:84` | **Confirmado** |
| RF-02: SQL `:92-107`, `max(extracted_at)` `:104`, parágrafo `:109`, seção 5 `:150-158`, evidências `:195-198` | **Confirmado** |
| `dd392a3` sem chamada em `web/src` e `supabase/functions` | **Confirmado** (`git grep`: só `parse-laudo/index.ts:905`, comentário, e `database.generated.ts:826`) |
| `docs/STATUS.md:8` (Vercel publica `dd392a3` em 2026-12-04) e `:57` (v11 de 2026-11-05, nada verificado depois) | **Confirmado** |
| "dia em que o app publicado deixou de chamar a função" (Pergunta 1 do `@sm`) | **Sem fonte.** O STATUS só diz que o app de 2026-12-04 não chama; o dia em que deixou de chamar não está registrado |
| v11 "não conferida" se chama a função | **Achado novo:** o código da `parse-laudo` no repositório chamou a função até o commit `6d9fd7e` (2026-12-01); `git show 6d9fd7e~1:supabase/functions/parse-laudo/index.ts` tem `"populate_exam_result_items"` na linha 986. A v11 é de 2026-11-05, antes disso: **provavelmente** chama (o código publicado não está no repositório; inferência, não prova). Clone raso (`git rev-parse --is-shallow-repository` = `true`) |
| M15 "morto (29/29; motivo não investigado)" | **Corrigido:** o nome `chmc` viola a `CHECK` `exam_result_items_parametro_check` (`20260823000200_exam_result_items.sql:54-60`) já na primeira chamada do caso (a); a transação aborta e o `pg_prove` diz "Bad plan. You planned 32 tests but ran 0" (no atual, 0 de 29). Quem mata é o esquema, não o teste |
| Base de testes 2736 | **Não conferido** (informada pelo orquestrador) |

**Checklist de 10 pontos (`story-lifecycle`), sobre o Draft recebido:**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | diz o que entra e que é só teste e documento |
| 2 | Descrição completa | 1 | linguagem simples para o dono; `arquivo:linha` conferidos; uma frase sem fonte corrigida (Pergunta 1) |
| 3 | ACs testáveis | **0** | AC5 punha no runbook uma data que o dono não confirmou (T3 dependia da Pergunta 1, então o Ready ficava condicionado) e a coluna booleana exigia editar o bloco SQL, que o runbook manda não editar (`:59`); AC4 contava o M15, que o teste não mata. Corrigido por D1, D2 e D4 |
| 4 | Escopo (dentro e fora) | 1 | corte explícito; sem migration |
| 5 | Dependências | 1 | `REL-FIX-107` Done; com D1 nenhuma resposta do dono bloqueia a implementação |
| 6 | Estimativa | 1 | 0,05 d, palpite declarado |
| 7 | Valor | 1 | fecha TEST-RF107-01 e OBS-RF107-02 |
| 8 | Riscos | **0** | faltava o risco principal do critério: a Edge Function publicada provavelmente ainda grava na tabela (achado acima), o que faz qualquer data de corte disparar a parada; e a colação no `results_eq`. Acrescentados na tabela de Riscos |
| 9 | Critério de pronto | 1 | números e CI; regra de parada abaixo |
| 10 | Alinhamento com a origem | 1 | linha B-160 (`plano:210`) e gate `REL-FIX-107` (`:165-173` e `:183-188`, mais `:93` e `:158`) |

**Total: 8/10, GO.**

## Decisões do `@po` (prevalecem sobre o Desenho e os ACs)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **O runbook não traz data de corte.** O dono escreve a data (AAAA-MM-DD) na conversa antes de rodar o RF-02 (pré-condição 7 nova); sem ela, o runbook manda parar. O bloco SQL do RF-02 fica **sem diff** (a coluna `escrita_desde_o_corte` do Desenho cai). 2026-12-04 fica só nesta story, como **candidata**, com fonte `docs/STATUS.md:8` e a ressalva do achado da v11 | No Invention: data não confirmada pelo dono não entra num procedimento de produção como se valesse. A coluna exigiria um literal de data dentro do bloco, e o runbook manda não editar o texto dos blocos (`rel-fix-107-aplicacao-producao.md:59`); sem coluna nova, a comparação da seção 5 (`:158`) fica como está |
| D2 | Texto exato do runbook: as três edições da seção "Texto exato do runbook" (pré-condição 7; parágrafo de `:109`; linha RF-02c). Nada mais muda no runbook | critério escrito, parada explícita sem a data, e evidência que vai ao STATUS só como `sim`/`não` (regra do runbook `:190`) |
| D3 | Texto exato do pgTAP: a seção "Texto exato do caso (c2)". Fixture antes de "Linhas antigas pré-gravadas" (`test.sql:88`); asserções depois de `:242` e antes do cabeçalho do (d) (`:244`); 3 linhas novas de cabeçalho (lista de casos e lista de fixtures); `plan(32)`. A trava da fixture é **uma** asserção (`ARRAY[count(*), count(DISTINCT)]` = `ARRAY[25, 25]`); o `VALUES` do esperado tem `ORDER BY 1` | medido 32/32; a trava conta folhas e distintos de uma vez; `ORDER BY` nos dois lados tira a dependência da colação |
| D4 | **Lista fechada de mutantes** (abaixo). Os 8 "vivos hoje" são obrigatórios; os 3 de controle também; M15 sai da contagem (morre pela `CHECK`, não pelo teste) e fica registrado como controle de esquema | medido pelo `@po` |
| D5 | ACs e tarefas: AC1, AC4, AC5, T1, T2 e T3 reescritos acima (marcados "texto do `@po`" onde mudou o sentido) | consequência de D1 a D4 |
| D6 | Perguntas ao dono: as do `@po` substituem as do `@sm`; nenhuma bloqueia a implementação. A resposta à Pergunta 1 vale para o dia da aplicação, não para esta story | a data entra na conversa do dia da aplicação, não no repositório |

## Texto exato do caso (c2) (D3; para o `@data-engineer`)

Linhas acrescentadas no cabeçalho do arquivo. Depois de `--   (c) valor, categoria, especie e data_coleta batem com o resultado_ia;` (`:9`):

```sql
--   (c2) os 25 caminhos do resultado_ia, um número distinto em cada um
--       (REL-FIX-114, B-160);
```

Depois de `--   laudo regravado . 74000000-0000-4000-8000-000000000005 (caso f)` (`:34`):

```sql
--   laudo 25 números  74000000-0000-4000-8000-000000000006 (caso c2)
```

`SELECT plan(29);` (`:39`) vira `SELECT plan(32);`.

Fixture, inserida imediatamente antes de `-- Linhas antigas pré-gravadas com faixa, unidade e status (como a versão` (`:88`), seguida de uma linha em branco:

```sql
-- (c2) resultado_ia sintético com os 25 caminhos que a função lê, um número
-- distinto em cada caminho (1000 + n, mais n/10000, na ordem dos parâmetros
-- da função). O JSON é escrito à mão, sem gerar a partir da lista do
-- esperado em (c2): se a função ler um parâmetro do caminho errado, o número
-- gravado é o de outro exame e o results_eq de (c2) falha. Os números não
-- são valores clínicos nem faixa de referência (REL-FIX-114, B-160).
CREATE TEMP TABLE t_resultado_25 (doc jsonb) ON COMMIT DROP;
INSERT INTO t_resultado_25 VALUES ('{
  "data_coleta": "2026-01-03",
  "serie_vermelha": {
    "hemacias": "1001.0001",
    "hemoglobina": "1002.0002",
    "hematocrito": "1003.0003",
    "vcm": "1004.0004",
    "hcm": "1005.0005",
    "chcm": "1006.0006",
    "rdw": "1007.0007"
  },
  "serie_branca": {
    "leucocitos_totais": "1008.0008",
    "neutrofilos_segmentados": "1009.0009",
    "neutrofilos_bastoes": "1010.0010",
    "linfocitos": "1011.0011",
    "monocitos": "1012.0012",
    "eosinofilos": "1013.0013",
    "basofilos": "1014.0014"
  },
  "plaquetas": {
    "contagem": "1015.0015",
    "vpm": "1016.0016"
  },
  "bioquimica": {
    "ureia": "1017.0017",
    "creatinina": "1018.0018",
    "fosforo": "1019.0019",
    "potassio": "1020.0020",
    "sodio": "1021.0021",
    "albumina": "1022.0022",
    "proteina_total": "1023.0023",
    "alt_tgp": "1024.0024",
    "ast_tgo": "1025.0025"
  }
}'::jsonb);

INSERT INTO public.laudos_pdf (
  id, pet_id, clinic_id, nome_arquivo, status, origem_resultado, resultado_ia
)
SELECT '74000000-0000-4000-8000-000000000006', '73000000-0000-4000-8000-000000000001',
       '71000000-0000-4000-8000-000000000001', 'sintetico.pdf', 'concluido', 'manual', r.doc
FROM t_resultado_25 AS r;
```

Asserções, inseridas imediatamente antes do cabeçalho do caso (d) (a linha de traços de `:244`), seguidas de uma linha em branco:

```sql
-- ---------------------------------------------------------------------------
-- (c2) os 25 caminhos do resultado_ia (laudo canino 006; REL-FIX-114, B-160)
-- ---------------------------------------------------------------------------
-- O caso (c) confere o valor de só 3 parâmetros; uma troca de caminho em um
-- dos outros 22 lê uma chave ausente da fixture e continua dando nulo. Aqui
-- cada parâmetro tem um número próprio, então trocar o caminho, o grupo ou a
-- categoria de qualquer um dos 25 muda o resultado.
SET LOCAL ROLE service_role;

SELECT is(
  public.populate_exam_result_items('74000000-0000-4000-8000-000000000006'),
  25,
  '(c2) a chamada sobre o laudo com os 25 caminhos devolve 25'
);

RESET ROLE;

-- Trava da fixture: 25 números folha e todos distintos. Um número repetido
-- esconderia a troca entre os dois caminhos que o repetem.
SELECT is(
  (SELECT ARRAY[count(*), count(DISTINCT e.valor)]
   FROM t_resultado_25 AS r
   CROSS JOIN LATERAL jsonb_each(r.doc) AS g(grupo, conteudo)
   CROSS JOIN LATERAL jsonb_each_text(g.conteudo) AS e(chave, valor)
   WHERE jsonb_typeof(g.conteudo) = 'object'),
  ARRAY[25, 25]::bigint[],
  '(c2) fixture: 25 números folha, todos distintos'
);

SELECT results_eq(
  $$SELECT parametro, categoria, valor
    FROM public.exam_result_items
    WHERE laudo_id = '74000000-0000-4000-8000-000000000006'
    ORDER BY parametro$$,
  $$VALUES
    ('albumina'::text, 'bioquimica_renal'::text, 1022.0022::numeric),
    ('alt_tgp', 'bioquimica_hepatica', 1024.0024),
    ('ast_tgo', 'bioquimica_hepatica', 1025.0025),
    ('basofilos', 'serie_branca', 1014.0014),
    ('chcm', 'serie_vermelha', 1006.0006),
    ('creatinina', 'bioquimica_renal', 1018.0018),
    ('eosinofilos', 'serie_branca', 1013.0013),
    ('fosforo', 'bioquimica_renal', 1019.0019),
    ('hcm', 'serie_vermelha', 1005.0005),
    ('hemacias', 'serie_vermelha', 1001.0001),
    ('hematocrito', 'serie_vermelha', 1003.0003),
    ('hemoglobina', 'serie_vermelha', 1002.0002),
    ('leucocitos_totais', 'serie_branca', 1008.0008),
    ('linfocitos', 'serie_branca', 1011.0011),
    ('monocitos', 'serie_branca', 1012.0012),
    ('neutrofilos_bastoes', 'serie_branca', 1010.0010),
    ('neutrofilos_segmentados', 'serie_branca', 1009.0009),
    ('plaquetas_contagem', 'plaquetas', 1015.0015),
    ('plaquetas_vpm', 'plaquetas', 1016.0016),
    ('potassio', 'bioquimica_renal', 1020.0020),
    ('proteina_total', 'bioquimica_renal', 1023.0023),
    ('rdw', 'serie_vermelha', 1007.0007),
    ('sodio', 'bioquimica_renal', 1021.0021),
    ('ureia', 'bioquimica_renal', 1017.0017),
    ('vcm', 'serie_vermelha', 1004.0004)
    ORDER BY 1$$,
  '(c2) os 25 parâmetros: cada valor lido do seu caminho, com a sua categoria'
);
```

## Texto exato do runbook (D2; para o `@data-engineer`)

Arquivo `docs/runbooks/rel-fix-107-aplicacao-producao.md`. Três edições, nada mais. Conferido pelo `@po` numa cópia fora da árvore: bloco SQL do RF-02 igual byte a byte, `grep -c '2026-12-04\|recente'` = 0, tabela da seção 1 com 4 barras por linha e da seção 7 com 5, sem caracteres invisíveis.

**Edição 1.** Seção 1, uma linha nova depois da linha 6 da tabela (`:49`):

```text
| 7 | **Data de corte do RF-02** escrita pelo dono, na conversa, no formato AAAA-MM-DD, antes de rodar o RF-02 (story `REL-FIX-114`). Este runbook **não** traz a data: uma data sugerida em story não vale como data de corte | Frase do dono com a data. Sem a frase: **pare** |
```

**Edição 2.** Seção 3, o parágrafo de `:109` é trocado por:

```text
Anote todas as colunas. Na seção 5 elas têm de ser **iguais**, caractere por caractere (a migration não toca em linha). `ultima_gravacao` mostra a data e a hora da última vez que a função (ou outra coisa) escreveu na tabela. Compare o **dia** de `ultima_gravacao` com a data de corte que o dono escreveu (pré-condição 7 da seção 1):

- `ultima_gravacao` vazia (tabela sem linhas) ou num dia **anterior** à data de corte: siga;
- `ultima_gravacao` **no dia** da data de corte ou depois: **pare** e avise o `@data-engineer` antes de aplicar. Essa escrita pode vir de um chamador fora do repositório ou da Edge Function `parse-laudo` publicada em produção, que o repositório não consegue verificar; seguir depois disso só com decisão do dono, por escrito, ouvido o `@data-engineer`;
- data de corte não escrita pelo dono: **pare**. Não troque a data de corte por impressão ("faz pouco tempo") nem por uma data sugerida em story;
- na dúvida sobre o dia (horário perto da meia-noite, fuso do SQL Editor): trate como "no dia da data de corte" e **pare**.

Anote em RF-02c (seção 7) só `sim` ou `não` para "anterior à data de corte", sem a data e a hora.
```

**Edição 3.** Seção 7, uma linha nova depois da linha RF-02a (`:195`):

```text
| RF-02c | `ultima_gravacao` do RF-02a comparada com a data de corte do dono (pré-condição 7) | `sim` (anterior à data de corte, ou tabela vazia) | PENDENTE |
```

## Mutantes: lista fechada do `@po` (D4)

Cada mutante é **uma** troca de texto numa linha do `VALUES` de `20261216120000...sql:103-131` (o M17 troca duas linhas entre si), aplicada por `psql -f` do arquivo inteiro da migration mutada sobre uma cópia (`CREATE DATABASE ... TEMPLATE`) do banco com as 46 migrations; a migration é reexecutável (`CREATE OR REPLACE`, `ALTER ... OWNER`, `REVOKE`, `GRANT`, `COMMENT`). Script: `/tmp/claude-0/s/944647417887/scratchpad/po-b160/mutantes.py`. Medido pelo `@po`:

| Mutante | Troca (linha do `VALUES`) | Atual (29) | Proposto (32) | Papel |
|---|---|---|---|---|
| M9 | `alt_tgp` lê `bioquimica.ast_tgo` | 0 falhas (vivo) | falha a 18 | obrigatório |
| M10 | `hemoglobina` lê `serie_vermelha.hematocrito` | vivo | falha a 18 | obrigatório |
| M12 | `sodio` lê `bioquimica.potassio` | vivo | falha a 18 | obrigatório |
| M13 | categoria de `alt_tgp` vira `bioquimica_renal` | vivo | falha a 18 | obrigatório |
| M14 | `basofilos` lê do grupo `serie_vermelha` | vivo | falha a 18 | obrigatório |
| M16 | `rdw` lê `serie_vermelha.rdw_x` (chave inexistente) | vivo | falha a 18 | obrigatório |
| M17 (`@po`) | `vcm` e `hcm` trocam de caminho entre si | vivo | falha a 18 | obrigatório |
| M20 (`@po`) | `neutrofilos_bastoes` lê `serie_branca.neutrofilos_segmentados` | vivo | falha a 18 | obrigatório |
| M11 | `plaquetas_vpm` lê `plaquetas.contagem` | falham 10 e 11 | falham 10, 11 e 18 | controle |
| M18 (`@po`) | categoria de `hemacias` vira `serie_branca` | falha a 10 | falham 10 e 18 | controle |
| M19 (`@po`) | `ureia` lê `bioquimica.creatinina` | falham 10, 11 e 12 | falham 10, 11, 12 e 18 | controle |
| M15 | nome `chcm` vira `chmc` | 0 de 29 rodadas ("Bad plan") | 0 de 32 rodadas | **fora da contagem**: morre pela `CHECK` `exam_result_items_parametro_check` (`20260823000200...sql:54-60`), não por asserção |

Os mutantes M1 a M8 do gate da `REL-FIX-107` não são refeitos (o corpo e as asserções a a g não mudam). Um mutante de nome de parâmetro só sobrevive à `CHECK` se trocar por outro nome válido, o que é troca de caminho e já está coberto acima.

## Regra de parada do gate (`@qa`)

- **FAIL (volta ao `@data-engineer`; no máximo 2 iterações; a terceira escala ao orquestrador):** linha removida ou editada no pgTAP além de `plan(29)`; fixture ou asserções do (c2) diferentes de D3 sem motivo registrado no "Registro do `@data-engineer`"; local diferente de 32/32 com o corpo verdadeiro; qualquer mutante "obrigatório" ou "controle" de D4 que passe; bloco SQL do RF-02 com diff; qualquer data de corte escrita no runbook ou `grep -c 'recente'` diferente de 0; edição do runbook fora das três de D2; migration criada ou editada, ou diff no `supabase/migration-integrity.json`; diff em `web/`, `supabase/functions`, `.github/` ou `database.generated.ts`; `npm test` diferente da base do `main` + 0 ou sem "Piso de cobertura: OK."; número que pareça valor clínico, PII ou caractere invisível nos arquivos tocados.
- **Sem PASS antes do CI:** o máximo antes do job "Database Contract" verde no CI do PR é CONCERNS ("aguardando CI"). PASS exige o link do CI com "Database Contract" verde (pgTAP com o arquivo novo, `Result: PASS`, `db lint` e advisors sem falha), "Database Types" e o job de Node verdes.
- **Para tudo e devolve ao `@po`:** se o CI falhar no (c2) por diferença do Supabase real (papel, RLS, gatilho) e o conserto exigir mudar asserção existente ou o texto de D3 além de ajuste de fixture; ou se o dono pedir, antes do merge, que a data de corte fique escrita no runbook.
- **Vira linha nova, sem iteração:** versão e data da `parse-laudo` publicada e se ela chama a função (B-176 proposta); conteúdo de `exam_result_items` em produção; contrato de chaves da `parse-laudo` (`contracts.ts`) diferente das 25 chaves da função SQL; CodeRabbit não executado (só no WSL do dono); resposta do dono à Pergunta 1 (vale para o dia da aplicação, não reabre a story).

## Perguntas ao dono (registro do `@po`; nenhuma bloqueia a implementação)

1. No dia de aplicar a correção da `REL-FIX-107`, que data você quer como corte, sabendo que se a tabela antiga tiver gravação nesse dia ou depois a aplicação para (a candidata é 2026-12-04, dia em que o site publicado já estava numa versão que não chama a função)?
2. No painel do Supabase, qual é a versão e a data de publicação da função de leitura de laudos `parse-laudo` (se ainda for a v11 de 2026-11-05, ela provavelmente continua gravando na tabela antiga a cada laudo lido)?

## Textos exatos para o plano (`@po`; substituem o do `@sm`; uma linha física cada, 7 barras)

```text
| B-160 | **Story `REL-FIX-114` (Ready, `@po` GO 8/10):** só teste SQL e texto de runbook, sem migration nova e sem aplicar nada em banco (a `20261216120000` da `REL-FIX-107` segue **não aplicada** em staging e produção). (1) TEST-RF107-01: o caso (c) do pgTAP `supabase/tests/populate_exam_result_items_so_numeros_test.sql` confere o valor de só 3 dos 25 caminhos do `resultado_ia`; a story acrescenta o caso (c2), laudo sintético com um número distinto em cada um dos 25 caminhos, trava da fixture e `results_eq` dos 25 (`plan(29)` para `plan(32)`, nenhuma asserção existente editada). Medido pelo `@po` em PostgreSQL 16.15 local descartável: 29/29 hoje e 32/32 no proposto; 8 mutantes de caminho, grupo e categoria (M9, M10, M12, M13, M14, M16, M17, M20) passam 29/29 hoje e falham na asserção 18 do proposto; M11, M18 e M19 já morriam; M15 (nome `chmc`) morre pela `CHECK` da tabela, não pelo teste. (2) OBS-RF107-02: o RF-02 do runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md:109` mandava parar se `ultima_gravacao` fosse "recente"; a story troca por critério escrito com a **data de corte definida pelo dono antes de executar** (pré-condição 7 nova; sem a data, parar) e a evidência RF-02c; o runbook não traz data e o SQL do RF-02 não muda; 2026-12-04 fica só como candidata na story (`docs/STATUS.md:8`). Implementação: {PR}, merge {merge}, CI {CI}. Baixa prioridade | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na data de corte | B-137 | 0,05 d (palpite, não medido) | os 8 mutantes obrigatórios morrem no caso (c2); runbook sem data de corte escrita, com pré-condição da data do dono e parada; SQL do RF-02 sem diff; nenhum teste existente afrouxado; `check:migrations` PASS sem migration nova; job Database Contract verde no CI do PR; `lint`, `typecheck` e `test` verdes (base do `main` + 0) |
| B-176 | **[Dono]** Conferir a Edge Function `parse-laudo` publicada em produção (achado do `@po` na `REL-FIX-114`, B-160): `docs/STATUS.md:57` registra a v11 de 2026-11-05 e nada verificado depois; o código da função no repositório chamou `populate_exam_result_items` até o commit `6d9fd7e` de 2026-12-01 (`git show 6d9fd7e~1:supabase/functions/parse-laudo/index.ts`, linha 986). Se a versão publicada for anterior a esse commit, cada laudo lido em produção provavelmente ainda grava em `exam_result_items` com a faixa sem fonte que a D17 mandou tirar (até a `20261216120000` ser aplicada) e o RF-02 do runbook da `REL-FIX-107` vai mostrar escrita depois de qualquer data de corte. Só leitura no painel do Supabase (versão e data de publicação); nada é republicado nem aplicado por esta linha | dono; `@devops` acompanha; `@data-engineer` lê o resultado | — | 0,1 d (palpite, não medido) | versão e data da `parse-laudo` publicada anotadas no `STATUS.md` (só número da versão e data); data de corte do RF-02 escolhida pelo dono com esse dado |
```

## Não conferido (registro do `@po`)

- Execução no ambiente do CI (Supabase real, papéis e RLS reais, `db lint` e advisors): só o job "Database Contract" do PR prova; exigido do `@data-engineer` (link no registro) e do `@qa` (regra de parada).
- `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations`: não rodados pelo `@po` (só a story mudou); a base 2736 é a informada pelo orquestrador.
- Se a v11 da `parse-laudo` publicada chama a função: só a inferência pelo histórico do repositório (clone raso); data de publicação real; conteúdo de `exam_result_items` em produção.
- Contrato de chaves da `parse-laudo` (`supabase/functions/parse-laudo/contracts.ts`) contra as 25 chaves da função SQL.
- Fuso em que o SQL Editor de produção mostra `ultima_gravacao` (o texto do runbook manda parar na dúvida).
- CodeRabbit (`coderabbit_integration.enabled: true` em `.aiox-core/core-config.yaml`, mas só roda no WSL do dono).

## Texto proposto para o plano (o `@sm` não edita o plano; uma linha física, 6 colunas, 7 barras)

> **Substituído** pelos "Textos exatos para o plano (`@po`)". Fica só como registro.

Linha B-160 (substitui a atual, `docs/plano-conclusao-2026-12.md:210`; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador):

```text
| B-160 | **Story escrita (`REL-FIX-114`, Draft):** só teste SQL e documento, sem migration nova e sem aplicar nada em banco (a `20261216120000` da `REL-FIX-107` segue **não aplicada**). (1) TEST-RF107-01: o caso (c) do pgTAP `supabase/tests/populate_exam_result_items_so_numeros_test.sql` confere o valor de só 3 dos 25 caminhos do `resultado_ia` (`:64-72`, `:194-213`); a story acrescenta o caso (c2), laudo sintético com um número distinto em cada um dos 25 caminhos e `results_eq` dos 25 (`plan(29)` para `plan(32)`, nenhuma asserção existente editada). Medido pelo `@sm` em Postgres 16 local descartável: o mutante M9 (`alt_tgp` lendo o caminho de `ast_tgo`) passa 29/29 hoje e falha 1/32 no arquivo proposto; mais 5 mutantes de caminho e de categoria (M10, M12, M13, M14, M16) vivos hoje e mortos; M11 e M15 já morriam. (2) OBS-RF107-02: o RF-02 do runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md:109` manda parar se `ultima_gravacao` for "recente"; a story escreve o critério com data de corte (proposta 2026-12-04, app `dd392a3` sem chamada; `docs/STATUS.md:8`) e uma coluna booleana no SQL do RF-02, sujeita à resposta do dono sobre a Edge Function `parse-laudo` publicada (v11 de 2026-11-05, não conferida). Implementação: {PR}, merge {merge}, CI {CI}. Baixa prioridade | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na data de corte | B-137 | 0,05 d (palpite, não medido) | o mutante de caminho morre no caso (c2); o critério do RF-02 escrito no runbook com data; nenhum teste existente afrouxado; `check:migrations` PASS sem migration nova; pgTAP verde no job Database Contract do CI; `lint`, `typecheck` e `test` verdes (base do `main` + 0) |
```

## Dev Agent Record

**Agente:** Dara (`@data-engineer`), 2026-12-15, modo autônomo, worktree `wt-b160`, branch `local/b160` (cabeça de partida `2be886b`, base `0926b9f946ca71bd06d8f63b6cc70cbc9d09d2d5`).

**Como foi aplicado.** As duas edições foram feitas por script que extrai os blocos das seções "Texto exato do caso (c2)" e "Texto exato do runbook" desta story e os insere nas âncoras indicadas por D3 e D2 (nenhum texto redigitado). Conferência: o arquivo pgTAP resultante é idêntico byte a byte ao rascunho do `@po` (`scratchpad/po-b160/proposto.sql`) e o runbook resultante é idêntico ao `scratchpad/po-b160/rb/novo.md` (`diff` vazio nos dois). `git diff` do pgTAP: única linha removida é `SELECT plan(29);`. Bloco SQL do RF-02 sem diff; `grep -c '2026-12-04'` = 0 e `grep -c 'recente'` = 0 no runbook; a linha 6 do runbook ("Este runbook não foi executado") segue igual.

**pgTAP local** (PostgreSQL 16.15, pgTAP 1.3.2, cluster descartável próprio em `/tmp/de-b160-pg`, porta 55462, parado no fim; cópia `git archive 0926b9f supabase` fora da árvore, `MAINTAIN` retirado só da cópia de `20260717114916_restrict_data_api_table_privileges.sql:3`; esqueleto `scratchpad/qa-b137/skeleton.sql`):

| Medida | Resultado |
|---|---|
| Migrations sobre o esqueleto | 46 aplicam sem erro; `md5(prosrc)` = `69c1196955949d712d2091198f599608` |
| Arquivo de `0926b9f`, corpo verdadeiro | 29/29, `Result: PASS` |
| Arquivo de `c826228`, corpo verdadeiro | 32/32, `Result: PASS`; 16, 17 e 18 são as do (c2) |

**Mutantes (lista fechada D4)**, script do `@po` copiado com só host, porta e caminhos trocados; cada mutante difere da migration em 1 linha (M17 em 2), aplicado por `psql -f` sobre `CREATE DATABASE mut TEMPLATE base`:

| Mutante | Atual (29) | Proposto (32) | Papel |
|---|---|---|---|
| M9, M10, M12, M13, M14, M16, M17, M20 | 0 falhas, 29 ok (vivos) | 1 falha, a 18; 31 ok | obrigatórios: todos mortos |
| M11 | falham 10 e 11 | falham 10, 11 e 18 | controle |
| M18 | falha a 10 | falham 10 e 18 | controle |
| M19 | falham 10, 11 e 12 | falham 10, 11, 12 e 18 | controle |
| M15 | 0 rodadas | 0 rodadas; `pg_prove`: `exam_result_items_parametro_check` violada e "Bad plan. You planned 32 tests but ran 0." | fora da contagem |

**Gate local** (cópia `git archive HEAD` mais os dois arquivos alterados, fora da árvore, com link para o `node_modules`): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, 2736 testes, 2736 ok, 0 falha, "Piso de cobertura: OK.". `npm run check:migrations` com `MIGRATION_BASE_REF=0926b9f946ca71bd06d8f63b6cc70cbc9d09d2d5`: PASS, 46 arquivos ativos (rodado no worktree, porque o script precisa de git; link temporário do `node_modules` removido em seguida). `git diff 0926b9f` em `supabase/migrations`, `supabase/migration-integrity.json`, `web/`, `supabase/functions` e `.github/`: vazio.

**Varredura (T5).** Os três arquivos tocados: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR; nenhum e-mail, CPF ou telefone nas linhas acrescentadas. UUIDs novos no padrão `74000000-...-000000000006`; números sintéticos `1001.0001` a `1025.0025`.

[AUTO-DECISION] `check:migrations` falhou na cópia sem `.git` ("not a git repository") → rodado no worktree com o link temporário, removido antes do commit (motivo: o script lê o manifesto pelo git; só leitura).
[AUTO-DECISION] Havia outro cluster PostgreSQL rodando em `/tmp/b160-pg` (porta 55460), que não foi iniciado por mim → não parado (motivo: só paro o que iniciei; ver relatório ao orquestrador).

**Não conferido.** Job "Database Contract" do CI (Supabase real, `db lint`, advisors): só no PR (T6, `@devops`). CodeRabbit (só no WSL do dono). Colação ICU (medida só pelo `@po`; aqui só a padrão do cluster). Contrato de chaves da `parse-laudo` contra as 25 chaves da função SQL. Nada consultado em staging ou produção.

## QA Results

**Veredito: CONCERNS ("aguardando CI").** Quinn (`@qa`), 2026-12-15, iteração 0, sobre `fa4a5d9` (base `0926b9f`). Gate: `docs/qa/gates/REL-FIX-114-pgtap-populate-exam-result-items-confere-os-25-caminhos-e-runbook-escreve-o-corte-do-rf-02-so-teste-e-documento.yml`. Nenhum item de FAIL da "Regra de parada do gate" acionado (D2, D3 e D4 sem desvio). PASS só com o link do CI do PR com "Database Contract", "Database Types" e Node verdes (COND-RF114-01). Status segue InReview.

**Medido pelo `@qa` (execução própria):**

| Medida | Resultado |
|---|---|
| `git diff 0926b9f HEAD --numstat` | só pgTAP (119/1), runbook (10/1) e story; `supabase/migrations`, manifesto, `web/`, `supabase/functions`, `.github/`: sem diff |
| pgTAP contra D3 | reconstrução a partir de `0926b9f` com os 4 blocos da story nas âncoras de D3: idêntica byte a byte ao arquivo de `HEAD`; única linha removida `SELECT plan(29);` |
| Runbook contra D2 | reconstrução a partir de `0926b9f` com os 3 blocos: idêntica byte a byte; SQL do RF-02 (base `:92-107`, `HEAD` `:93-108`) igual por `cmp`; `2026-12-04` = 0, `recente` = 0; nenhuma data de corte (só 2026-12-15, data de escrita) |
| PostgreSQL 16.15 próprio (porta 55474, parado no fim) | 46 migrations aplicam; `md5(prosrc)` = `69c1196955949d712d2091198f599608`; arquivo antigo 29/29, novo 32/32 (`Result: PASS`) |
| Lista fechada D4 | M9, M10, M12, M13, M14, M16, M17, M20: antigo 29 ok, novo falha só a 18. M11: 10, 11 → 10, 11, 18. M18: 10 → 10, 18. M19: 10, 11, 12 → 10, 11, 12, 18. M15: 0 rodadas, `exam_result_items_parametro_check`, "Bad plan" |
| Gate local no worktree | `lint` 0; `typecheck` 0; `npm test` 2736/2736 (base + 0), "Piso de cobertura: OK."; `check:migrations` PASS, 46 arquivos |
| Invisíveis e PII | Cf 0, Zs fora de U+0020 0, CR 0 nos arquivos tocados; sem PII nas linhas novas |
| Contrato da `parse-laudo` no repositório | `supabase/functions/parse-laudo/index.ts:257-316` tem as mesmas 25 chaves que a função SQL lê (versão publicada não conferida) |

**Achado novo (low, não bloqueia):** OBS-RF114-01. O runbook ainda diz "ninguém chama a função" em `:49`, `:189` e `:193`, o que o parágrafo novo do RF-02 (`:113`) e a B-176 põem em dúvida. Fora do escopo de D2; proposta linha nova B-177 no gate.

**Não conferido:** CI do PR (Supabase real, `db lint`, advisors); colação ICU (só a do `@po`); `parse-laudo` publicada e conteúdo de produção; CodeRabbit (só no WSL do dono).

[AUTO-DECISION] Linha B-160 do `@po` adotada com o estado do gate e os números do `@qa` no lugar de "(Ready, `@po` GO 8/10)" → decisão: adaptar (motivo: a linha é de fechamento; "Ready" ficaria desatualizado). B-176 adotada sem mudança (fontes conferidas).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1.0 | Story criada (Draft) a partir da B-160 | @sm (River) |
| 2026-12-15 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. D1 a D6: runbook sem data de corte (dono escreve antes de executar), SQL do RF-02 sem diff, textos exatos do (c2) e do runbook, lista fechada de mutantes (M15 fora), regra de parada, perguntas e textos B-160 e B-176 | @po (Pax) |
| 2026-12-15 | 0.3.0 | Implementada — Status: Ready → InReview. Caso (c2) no pgTAP com o texto de D3, `plan(32)` (`c826228`); três edições de D2 no runbook (`1b5df10`); registro com 32/32 local e lista D4 medida (`fa4a5d9`). Entrada do Change Log preenchida pelo `@qa` no gate, a partir do Dev Agent Record | @data-engineer (Dara) |
| 2026-12-15 | 0.4.0 | Gate CONCERNS ("aguardando CI"), iteração 0: pgTAP e runbook iguais a D3 e D2 byte a byte, 32/32 e lista D4 reproduzidos em Postgres próprio, `npm test` 2736 + 0; achado low OBS-RF114-01 (linha nova B-177); Status segue InReview | @qa (Quinn) |
| 2026-12-15 | 0.5.0 | Status: InReview → Done. PR #187 mesclado (`f3d81c2`); CI do PR run `49599631342` (cabeça `5fe847d`), tentativa 1: 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49601795375` (`f3d81c2`), tentativa 1, 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; **deployment de Production não ocorreu**: o status `Vercel` do commit ficou `failure` com a mensagem "Deployment rate limited — retry in 24 hours." (segunda retenção seguida, depois do PR #186); a produção segue no deployment `8574180264` (`ddc6099`), e os PRs #186 e #187 só mudam teste e documento. Total do CI do PR = base do `main` (2755) + 0. "Database Contract" success no CI do PR: pgTAP com 18 arquivos, 562 testes (559 + 3), `Result: PASS`; "Database Types" success. Nada aplicado em staging nem em produção. Sobras nas linhas B-176 e B-177 do plano | Orquestrador |
