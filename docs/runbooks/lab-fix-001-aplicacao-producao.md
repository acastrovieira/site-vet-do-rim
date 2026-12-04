# Runbook LAB-FIX-001 — Aplicação em produção da migration do peso com 3 casas

**Story:** [`docs/stories/LAB-FIX-001.peso-do-paciente-virgula-e-tres-casas.md`](../stories/LAB-FIX-001.peso-do-paciente-virgula-e-tres-casas.md) (AC8)
**Migration:** `supabase/migrations/20261204120000_pets_peso_tres_casas.sql` (já no `main` pelo PR #36)
**Para quem:** o dono executa; o @devops (Gage) acompanha e confere as saídas. Nenhum agente tem credencial de produção.
**Escrito em:** 2026-12-04, pela sessão que abriu o PR #36. Revisão do @devops e do @data-engineer pendente.
**Revisto em:** 2026-12-04, com os achados DOC-LF-07, DOC-LF-08 e DOC-LF-09 do [gate do @qa](../qa/gates/LAB-FIX-001-peso-do-paciente.yml).

> **Pré-condição absoluta:** o dono escreveu, na conversa, a confirmação da janela e do caminho escolhido na seção 2 (*"Confirmo o runbook LAB-FIX-001, caminho 1"*, ou o equivalente). Sem isso, nada daqui é executado. Cole no `docs/STATUS.md` **só** contagens, booleanos e nomes de objetos, nunca dados de pacientes, tutores ou chaves.

## 0. O que muda no banco

Uma única instrução:

```sql
ALTER TABLE public.pets ALTER COLUMN peso_atual TYPE numeric(6,3);
```

| Antes | Depois | Efeito |
|---|---|---|
| `numeric(5,2)` | `numeric(6,3)` | A terceira casa (gramas) deixa de ser arredondada. 4,125 é gravado como 4,125 (antes virava 4,13) |

A faixa aceita (0,01 a 250 kg) **não muda**: ela está nas RPCs `create_pet` e `update_pet` (migration `20261202120300`).

**Medido num Postgres 16.15 local descartável (2026-12-04), com 1.000 linhas e um índice em `peso_atual`:**

| Pergunta | Resultado |
|---|---|
| A tabela é reescrita? | **Sim.** O `relfilenode` mudou. A tabela é travada (`ACCESS EXCLUSIVE`) durante a reescrita e o índice sobre a coluna é refeito |
| Os valores já gravados mudam? | **Não.** Contagem e soma idênticas antes e depois |
| Os `GRANT` por coluna sobrevivem? | **Sim.** `attacl` de `peso_atual` ficou igual |
| Uma view que usa a coluna? | O `ALTER` **falha** (`cannot alter type of a column used by a view or rule`) e nada é alterado |

**Não verificado:** a versão do Postgres de produção (a conferência abaixo mostra); o tempo real da reescrita em produção (o repositório não registra quantos pacientes existem; o STATUS só registra perfis, clínicas e laudos). Com a operação piloto atual a tabela deve ser pequena, mas **a contagem da seção 3 é que manda**. Não rode o `pgTAP` nem o teste local contra produção.

## 1. Pré-condições

| # | Condição | Como conferir |
|---|---|---|
| 1 | PR #36 mesclado no `main` | `git log origin/main` contém o commit do PR #36 |
| 2 | CI do PR #36 verde, incluindo "Database Contract" (roda o pgTAP `supabase/tests/pets_peso_tres_casas_test.sql`) | Verde no commit `e82ab4c` em 2026-12-04, conferido por `gh api` |
| 3 | `check:migrations` com **45** migrations e a nova no manifesto | `npm run check:migrations` |
| 4 | Backup do dia existe, ou o dono aceita o risco por escrito | No plano Free **não há backup acessível ao dono** (STATUS, S-05). Como a operação **não apaga nem altera valores**, o risco é de bloqueio, não de perda; mesmo assim, o dono decide. Não crie tabelas de cópia no banco |
| 5 | Janela de baixo uso; os 2 veterinários avisados de que não devem cadastrar ou editar paciente por alguns minutos | — |

## 2. Dependência: a ordem das migrations (decida antes)

**O `supabase db push` aplica todas as migrations pendentes, em ordem de data** (mesma regra do runbook da ITER-003, seção 1). O STATUS atesta **31** migrations em produção (a última, `20261119120000`) e o repositório tem **45**. Ou seja, **esta é a 14ª pendente**: antes dela estão as 6 da ITER-002 e as 7 da ITER-003, que **ainda não foram aplicadas** e têm suas próprias janelas, pré-condições e decisões (D14 pendente). Um `db push` feito só "para o peso" aplicaria as 14.

Há ainda uma dependência de código, não só de banco: `web/src/app/api/pets/route.ts` grava o paciente pela RPC `create_pet`, que **só existe depois da migration `20261202120300` (ITER-003)**. O STATUS registra como **não verificado** qual commit está publicado na Vercel. Se o app novo já estiver no ar sem a ITER-003 aplicada, o cadastro de paciente falha por esse motivo, **independentemente do peso**. O passo 1.2 do runbook da ITER-003 faz essa conferência.

| Caminho | O que é | Quando usar | Riscos |
|---|---|---|---|
| **1 (recomendado)** | Aplicar depois das janelas da ITER-002 e da ITER-003, no fim da fila. O `--dry-run` deve listar **exatamente 1** migration | Sempre que o peso puder esperar essas janelas | Nenhum novo. Depende da D14 da ITER-003 (qual membership vira `clinic_admin`), ainda pendente do dono |
| **2 (só por decisão explícita do dono)** | Aplicar só esta migration antes das outras, fora do `db push` (SQL Editor com o `ALTER` acima) e registrar com `supabase migration repair --status applied 20261204120000` | Se o dono não quiser esperar a ITER-002/003 | A migration fica **mais nova** que as 13 pendentes. O CLI costuma recusar o `db push` que insere migrations anteriores à última do remoto, pedindo `--include-all`; os runbooks da ITER-002/003 não preveem isso e precisariam ser revistos. **Não verifiquei esse comportamento** (CLI do Supabase não instalado nesta sessão): confirme com `supabase db push --dry-run` e `supabase migration repair --help` antes. Também escreve fora do fluxo do `ADR-002` |

Mesmo no caminho 2, o cadastro de paciente só funciona de ponta a ponta quando a ITER-003 estiver aplicada (parágrafo acima).

## 3. Pré-checagens (somente leitura)

No SQL Editor de **produção**. Cada bloco é uma transação somente leitura e devolve contagens e nomes de objetos, nenhum dado identificável. Guarde as saídas: as da seção 5 são comparadas com elas. (Os blocos foram testados num Postgres local; **não** foram executados em produção.)

**Como rodar cada bloco** (mesma regra do runbook da ITER-003, §0.2; vale também para o bloco da seção 6). O SQL Editor mostra **só o resultado do último comando** executado. Colado e rodado inteiro, o bloco mostraria o resultado do `ROLLBACK`, sem linhas. Por isso: cole o bloco inteiro, **destaque só o `SELECT`** (do `SELECT` até o `;` que vem antes do `ROLLBACK`) e use *Run selected*. Um `SELECT` só lê: mesmo rodando sozinho, ele não cria, não altera e não apaga nada. **Não edite** o texto dos blocos. Esse comportamento do SQL Editor vem do runbook da ITER-003; não foi testado nesta sessão. Se o resultado vier vazio ou sem as colunas esperadas, **pare** e avise o @devops.

**LF-01 — estado atual.**

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version = '20261204120000') AS lab_fix_001_ja_aplicada,
  (SELECT pg_catalog.format_type(a.atttypid, a.atttypmod) FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual' AND NOT a.attisdropped) AS tipo_atual,
  (SELECT count(*) FROM public.pets) AS pets_total,
  (SELECT count(*) FROM public.pets WHERE peso_atual IS NOT NULL) AS pets_com_peso,
  (SELECT (coalesce(sum(peso_atual), 0) * 1000)::bigint FROM public.pets) AS soma_pesos_em_gramas,
  (SELECT a.attacl::text FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual' AND NOT a.attisdropped) AS grants_da_coluna,
  current_setting('server_version') AS versao_postgres;
ROLLBACK;
```

| Coluna | Esperado | Se não for |
|---|---|---|
| `ultima_migration` | caminho 1: a última da ITER-003 (`20261202120600`); caminho 2: `20261119120000` ou a que já estiver aplicada | **Pare** se for inesperada: produção não está onde o repositório supõe |
| `lab_fix_001_ja_aplicada` | `0` | **Pare**: alguém já aplicou; vá direto à seção 5 |
| `tipo_atual` | `numeric(5,2)` | **Pare**: se já for `numeric(6,3)`, só falta registrar; qualquer outro tipo, chame o @data-engineer |
| `pets_total` | pequeno (a operação é piloto) | Se for grande (milhares ou mais), **pare** e discuta a janela: a reescrita trava a tabela |
| `soma_pesos_em_gramas` | anote o valor | É comparado na seção 5. É a soma dos pesos em gramas, como número inteiro: assim o texto fica idêntico antes e depois (a soma em kg mudaria de `…,28` para `…,280` sem mudar de valor) |
| `grants_da_coluna` | anote o valor | É comparado na seção 5 |

**LF-02 — o que depende da coluna.**

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT d.deptype, pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid) AS objeto
FROM pg_catalog.pg_depend AS d
WHERE d.refobjid = 'public.pets'::regclass
  AND d.refobjsubid = (SELECT a.attnum FROM pg_catalog.pg_attribute a
                       WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual' AND NOT a.attisdropped)
ORDER BY 2;
ROLLBACK;
```

| Linha | Significa | Ação |
|---|---|---|
| **nenhuma linha** | Nada depende da coluna. É o **esperado**: nenhuma migration do repositório cria índice, view, constraint ou trigger sobre `peso_atual` | Normal, siga |
| `index …` | Existe um índice sobre a coluna, criado fora do repositório; ele seria refeito junto | Não impede o `ALTER`, mas é objeto fora do repositório: anote o nome e avise o @data-engineer antes de seguir |
| `rule _RETURN on view …` | **Há uma view usando a coluna; o `ALTER` falharia** | **Pare** e chame o @data-engineer (é preciso uma migration que recrie a view). Nenhuma migration do repositório cria essa view, então seria objeto fora do repositório (lembre do `public.subscriptions` e do legado, PROD-3) |
| qualquer outra | Constraint, trigger ou política que referencia a coluna | **Pare** e investigue |

Também confira a **versão do app publicado**, pelo passo 1.2 do runbook da ITER-003, antes de cravar o caminho (seção 2).

## 4. Aplicação

**Caminho 1** (terminal do dono, na raiz do repositório, com a CLI do Supabase na mesma versão do CI):

```bash
git fetch origin
git checkout <commit-do-main-aprovado>      # o @devops informa o hash
supabase link --project-ref <ref-de-produção>
supabase migration list                      # confere o que está pendente
supabase db push --dry-run                   # mostra o que seria aplicado, sem aplicar
```

Esperado no `--dry-run`: **exatamente 1** migration, `20261204120000`. Qualquer outra lista (inclusive alguma `20261201…` ou `20261202…`): **pare** e volte à seção 2.

🔒 *O @devops pergunta e o dono responde "confirmo o passo 4".* Só então:

```bash
supabase db push
```

A senha do banco é digitada só pelo dono. Se o comando falhar, a transação é desfeita e a coluna continua `numeric(5,2)`: rode o LF-01 de novo, cole o resultado e chame o @data-engineer. Não tente de novo em loop.

**Caminho 2:** só com a decisão da seção 2. O @devops conduz com o dono, passo a passo, e acrescenta ao STATUS o que foi feito fora do `db push`.

## 5. Verificação pós-aplicação (somente leitura)

Rode o **LF-01** de novo e compare com o de antes:

| Coluna | Esperado |
|---|---|
| `tipo_atual` | `numeric(6,3)` |
| `lab_fix_001_ja_aplicada` | `1` |
| `pets_total`, `pets_com_peso`, `soma_pesos_em_gramas` | **iguais** aos da seção 3, caractere por caractere (se algum paciente foi cadastrado ou editado durante a janela, a diferença tem que ser explicada por isso) |
| `grants_da_coluna` | **igual** ao da seção 3 |

Se `soma_pesos_em_gramas` ou `grants_da_coluna` mudaram sem explicação: **pare**, não libere o uso e chame o @data-engineer.

**Conferência no celular (AC7 da story, do dono):** depois do deploy do app, abrir `/lab/pacientes/novo` e digitar "4,5" e "4.5" (os dois devem ser aceitos), "4,2501" (deve ser recusado com mensagem no campo) e "4,250" (deve gravar). **Atenção:** cadastrar grava de verdade. Não criei nem recomendo paciente de teste em produção sem decisão do dono; se ele preferir verificar sem gravar, o que existe é a conferência de tipo acima mais o teste automatizado do CI.

## 6. Rollback

**Normalmente não é necessário:** a mudança só alarga a coluna. Reverter para `numeric(5,2)` **arredonda para duas casas qualquer peso com terceira casa** (testado: 4,125 virou 4,13) e perde esse dado. Só reverta se a migration causou um problema real.

1. Antes, conte quantos pesos têm terceira casa (somente leitura):

```sql
BEGIN TRANSACTION READ ONLY;
SELECT count(*) FILTER (WHERE peso_atual <> round(peso_atual, 2)) AS com_terceira_casa FROM public.pets;
ROLLBACK;
```

2. Se `com_terceira_casa` for maior que 0, avise o dono: reverter perde esses gramas. Ele decide.
3. A reversão entra como **migration nova** (a regra de migrations append-only, invariante 1, vale também aqui): `ALTER TABLE public.pets ALTER COLUMN peso_atual TYPE numeric(5,2);`, com entrada no `supabase/migration-integrity.json`, PR, revisão e `db push`. **Nunca** solta no SQL Editor (mesma regra do runbook da ITER-003, seção 13). Enquanto isso não for feito, o app continua aceitando 3 casas e o banco arredonda para 2.

## 7. Evidências a colar no STATUS

Só contagens, booleanos, tipo e nomes de objetos.

| ID | Verificação | Resultado esperado | Resultado |
|---|---|---|---|
| LF-01a | LF-01 antes | `numeric(5,2)`, `lab_fix_001_ja_aplicada=0` | PENDENTE |
| LF-02 | Dependentes da coluna | nenhuma linha | PENDENTE |
| LF-03 | `--dry-run` | 1 migration | PENDENTE |
| LF-01b | LF-01 depois | `numeric(6,3)`, contagens e `soma_pesos_em_gramas` iguais, `grants_da_coluna` igual | PENDENTE |
| LF-04 | AC7, no celular | "4,5" e "4.5" aceitos; "4,2501" recusado; "4,250" gravado | PENDENTE |

## 8. O que este runbook não faz

- Não aplica nada: é um roteiro, e nenhuma credencial de produção foi usada ou vista.
- Não aplica as migrations da ITER-002 e da ITER-003 (cada uma tem o seu runbook e as suas decisões).
- Não decide a D14 nem o destino do `public.subscriptions` e do bucket `assets`.
- Não trata do peso mínimo abaixo de 0,01 kg nem dos demais campos do follow-up CLIN-009.
