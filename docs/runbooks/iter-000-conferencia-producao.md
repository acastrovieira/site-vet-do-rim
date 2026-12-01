# Runbook ITER-000 — Conferência do que está em produção

**Story:** `docs/stories/ITER-000.verdade-producao-base-documental.md` (AC1, AC2, AC9)
**Para quem:** o dono do produto (não precisa saber SQL).
**Tempo estimado:** 20 a 30 minutos.
**Onde registrar o resultado:** cole tudo de volta na conversa com o orquestrador; ele transcreve para `docs/STATUS.md`.

---

## 0. Antes de começar: o que é garantido e o que fazer se algo sair do normal

**Só leitura.**
- O trecho que você vai destacar em cada arquivo é **uma única consulta** (`SELECT`). Uma consulta só lê; ela não cria, não altera e não apaga nada, mesmo rodando sozinha, sem o `BEGIN`/`ROLLBACK` do começo e do fim do arquivo.
- Cada trecho foi revisado linha a linha (pela equipe de dados e pela revisão de segurança).
- **Não edite o texto no Editor.** Cole como está; se mudar uma letra, a revisão deixa de valer.
- O teste automático do repositório confere o **arquivo inteiro**; ele não acompanha o que você destaca na tela. Por isso o cuidado de destacar exatamente entre os marcadores.

**Pare imediatamente se:**
- **O Supabase mostrar um aviso de "operação destrutiva"** (*destructive operation*) ou pedir para confirmar algo: clique em **Cancelar** e pare. Isso não deveria acontecer com estas consultas.
- **A consulta passar de 30 segundos rodando:** cancele, anote qual arquivo era e pare.
- **Aparecer um erro (texto vermelho):** **não** use o botão de IA do Supabase (*Debug with Assistant* / *Fix with Assistant*) e **não** aceite nenhum SQL que ele sugerir. Copie a mensagem de erro inteira, cole na conversa e pare.

**Dados pessoais.**
- As consultas foram feitas para devolver só nomes de objetos do banco (tabelas, funções, regras de acesso), `true/false` e **contagens**. Elas não leem nomes de tutores, pets, clínicas ou veterinários, e-mails, CPF, telefones, caminhos de arquivo nem conteúdo de laudo.
- Mesmo assim, **antes de colar**, dê uma olhada nas linhas **P-07.3**, **P-09.3 a P-09.6** e no resultado do arquivo **02**. Se algo parecer e-mail, telefone, CPF, nome de pessoa ou de clínica, ou um código longo e aleatório (por exemplo, que comece com `eyJ` ou `sk_`), troque esse pedaço por `<oculto>` antes de colar.

**Quais arquivos rodar.**
- Rode só os indicados na seção 3 (06, 07, 08, 04 e o bloco do 02).
- **NÃO rode** o `05-role-escalation-audit.sql`: ele foi feito para outra finalidade e mostra e-mails e IDs.
- `01` e `03` não são necessários aqui: o que eles verificam já está coberto por `06`, `07` e `08`.

## 1. Abrir o SQL Editor do projeto de PRODUÇÃO

1. Entre em <https://supabase.com/dashboard> com a conta dona do projeto.
2. Clique no projeto que atende o site **vetdorim.com.br** (produção). Se houver mais de um projeto, confira a URL do navegador: ela termina em `/project/<ref>`. Anote esse `<ref>` — é o item **S-01** do checklist (seção 4).
3. No menu da esquerda, clique em **SQL Editor**.
4. Clique em **+ New query** (nova consulta). Vai abrir uma área de texto vazia.

## 2. Como rodar cada arquivo (mesmo procedimento para todos)

O SQL Editor do Supabase mostra **apenas o resultado do último comando**. Como o último comando de cada arquivo é `ROLLBACK`, rodar o arquivo inteiro mostraria só “Success. No rows returned”. Por isso usamos **Run selected** (rodar só o trecho destacado):

1. Abra o arquivo no GitHub, na branch `claude/practical-albattani-qnh8nn` (enquanto ela não for mesclada na `main`), ou no seu editor, selecione **todo** o conteúdo e copie (Ctrl+C / Cmd+C).
2. Cole na área de texto do SQL Editor (Ctrl+V / Cmd+V), apagando o que houver antes.
3. Procure a linha `-- >>> SELECIONE DAQUI`. Com o mouse, clique logo **abaixo** dela e arraste até a linha **acima** de `-- <<< ATE AQUI`, deixando o trecho destacado (azul).
   - Dica: não destaque as linhas `BEGIN ...`, `SET LOCAL ...` nem `ROLLBACK;`.
4. Clique no botão **Run** — quando há texto destacado, ele vira **Run selected** (ou use Ctrl+Enter / Cmd+Enter).
5. Embaixo aparece uma tabela com as colunas `check_id | verificacao | resultado | esperado | status`.
6. Para copiar o resultado: use o botão de exportar/copiar do painel de resultados (**Copy as CSV** ou **Download CSV**; o nome exato pode variar). Se não achar, selecione as linhas da tabela com o mouse e copie.
7. Cole na conversa indicando o arquivo (ex.: “Resultado do 06:”).

Como ler a coluna `status`:

| status | Significado |
|---|---|
| `OK` | Bate com o esperado |
| `INFO` | Só informativo (números para registrar) |
| `ATENCAO` | Diferente do esperado; vira item de análise, **não** é emergência |
| `FALHA` | Objeto ausente ou consulta sem acesso; vira item de análise |

Nenhum resultado exige ação sua agora: só copiar e colar.

## 3. Arquivos, na ordem

Todos ficam em `web/scripts/staging-audit/sql/`.

### 3.1 Arquivo 06 — migrations aplicadas e objetos novos (P-01, P-02, P-03)

Arquivo: `06-producao-migrations-objetos.sql`. Saída: até ~47 linhas.

| ID | O que confere | Resultado “ok” |
|---|---|---|
| P-01.1 | Existe o histórico de migrations do Supabase | `true` |
| P-01.2 | Quantas das 31 migrations do repositório constam como aplicadas | `31 de 31` |
| P-01.3 | Uma linha por migration que **falta** em produção (só aparece se faltar) | nenhuma linha |
| P-01.4 | Migrations aplicadas em produção que não existem no repositório | `0` |
| P-01.5 | Última migration aplicada | `20261119120000` |
| P-02.1 a P-02.6 | Marcadores da blindagem `20261118120000` (FORCE RLS em `profiles`; `clinic_id` NOT NULL nas 6 tabelas; policy `profiles_select_own`; `authenticated` sem escrita direta em `laudos_pdf`; índices/constraint de `storage_path` e e-mail de colaborador; trigger que impede óbito direto) | todos `OK` |
| P-03.1 a P-03.6 | Objetos do fluxo de óbito `20261119120000` (`pet_death_events`, RLS forçada, `record_pet_death` público e privado, só `service_role` executa, trigger append-only e policy de leitura, `authenticated` sem INSERT) | todos `OK` |

### 3.2 Arquivo 07 — cota de IA, laudos e claims (P-04, P-05, P-06)

Arquivo: `07-producao-laudos-cota.sql`. Saída: 17 linhas.

| ID | O que confere | Resultado “ok” |
|---|---|---|
| P-04.0 | O usuário do SQL Editor enxerga todas as linhas (senão as contagens saem zeradas) | `true` |
| P-04.1 | Total de perfis e de perfis vet/admin | informativo |
| P-04.2 | Perfis com `ai_quota_reset_date` nulo (cota nunca renova — P0-5) | `0 \| 0` (diferente de zero confirma P0-5) |
| P-04.3 | Perfis com cota esgotada | informativo |
| P-04.4 | Cota esgotada **e** sem data de renovação (bloqueio permanente) | `0` |
| P-04.5 | Perfis sem cota configurada | `0` |
| P-04.6 | Perfis com ciclo vencido (renova no próximo uso) | informativo |
| P-05.1 | Laudos por status (total, pendente, processando, concluído, erro, abandonado, outros) | `outros = 0` |
| P-05.2 | Laudos em `processando` parados há mais de 30 min | `0` |
| P-05.3 | Laudos em `erro` | informativo |
| P-06.1 / P-06.2 | Claims de IA por `state` e por `quota_state` | informativo |
| P-06.3 | Claims `processing` com cota reservada e lease vencida (cota presa — P0-4) | `0` |
| P-06.4 | Claims `retryable_error` com cota reservada e lease vencida / sem lease | `0 \| 0` |
| P-06.5 | Idade, em horas, da reserva de cota aberta mais antiga | `0` ou `1` |
| P-06.6 | Função `recover_expired_laudo_claims()` existe (privada e pública) | `true \| true` |
| P-06.7 | Jobs agendados (pg_cron) que chamam a recuperação | informativo (`0` ou “ausente” confirma P0-4) |

Se **P-04.0** (arquivo 07) ou **P-08.0** (arquivo 08) vier `FALHA`, as contagens desse arquivo não valem (o usuário do Editor não enxerga todas as linhas). Cole assim mesmo e avise.

### 3.3 Arquivo 08 — storage, clínicas e app legado (P-07, P-08, P-09)

Arquivo: `08-producao-tenancy-storage-legado.sql`. Saída: ~15 a 25 linhas.

| ID | O que confere | Resultado “ok” |
|---|---|---|
| P-08.0 | (primeira linha) O usuário do SQL Editor enxerga todas as linhas | `true` — se `FALHA`, veja o aviso da seção 3.2 |
| P-07.1 | RLS ligada em `storage.objects` | `true` |
| P-07.2 | Policies de arquivos: total, fora do padrão (nome, comando, papel ou expressão), esperadas presentes | `2 \| 0 \| 2` |
| P-07.3 | Uma linha por policy de arquivos (comando, papéis e expressão; JWT, UUID, e-mail, textos longos e números longos aparecem mascarados como `<jwt>`, `<uuid>`, `<email>`, `'<lit>'`, `<num>`) | só `reserved_upload_laudos` (INSERT) e `reserved_read_laudos` (SELECT) |
| P-08.1 | Clínicas: total, ativas, suspensas | informativo |
| P-08.2 | Vínculos por papel (ativos/inativos) e usuários distintos | `outros papeis = 0` |
| P-08.3 | Clínicas ativas sem `clinic_admin` ativo | `0` |
| P-08.4 | Clínicas ativas sem nenhum membro ativo | `0` |
| P-08.5 | Perfis vet/admin sem nenhum vínculo ativo com clínica | `0` |
| P-09.1 / P-09.2 | Existe `public.subscriptions` (tabela do app legado)? Quantas linhas e policies? | `false`, `n/a \| 0` |
| P-09.3 | Tabelas/views em `public` que nenhuma migration deste repositório cria (só nomes) | `0` |
| P-09.4 | Colunas extras em `profiles` (só nomes) | `0` |
| P-09.5 | Funções extras em `public` (só nomes) | `0` |
| P-09.6 | Buckets de arquivos além de `laudos` (só nomes) | `0` |

Limitação conhecida: P-09.5 compara funções só pelo **nome**, não pela lista de parâmetros; uma função legada com o mesmo nome de uma deste repositório não aparece ali. O bloco de funções do arquivo 02 (P-10.b) compensa, porque lista todas as funções com seus parâmetros e permissões.

`ATENCAO` em P-09 indica que este projeto Supabase provavelmente é **compartilhado** com o app legado `vet-do-rim-analise-laboratorial`. Só anote; a decisão é sua (decisão #6).

### 3.4 Arquivo 04 — resumo de bloqueadores de segurança (P-10)

Arquivo: `04-release-blocker-summary.sql`. Mesmo procedimento (marcadores `>>> SELECIONE DAQUI` / `<<< ATE AQUI`).

- Saída: **uma única célula** com um texto JSON começando por `{"contract": "vetdorim-release-gate-v1", "passed": ...`.
- Copie a célula inteira e cole na conversa como **P-10**.
- “Ok” = `"passed": true`. Se vier `false`, a lista `checks` mostra quais itens (`SEC-001` a `SEC-012`) falharam.

### 3.5 Arquivo 02 — só o bloco de funções (P-10.b)

Arquivo: `02-access-control.sql`. Esse arquivo tem vários comandos; destaque **apenas** o bloco entre os marcadores (lista de funções).

- Saída: uma linha por função dos schemas `public` e `private` (nome, parâmetros, se é SECURITY DEFINER, `search_path` e quem pode executar; outras configurações aparecem como `chave=<oculto>`). Sem dados de usuários.
- Cole como **P-10.b**. “Ok” = nenhuma linha com `public_can_execute = true` junto de `security_definer = true`, e nenhuma com `anon_can_execute = true` nas funções de laudo, óbito, cota ou claims.

## 4. Checklist manual de painéis (sem SQL)

Responda cada item com uma frase curta ou um print **sem** chaves/segredos (não copie valores de variáveis de ambiente, tokens nem senhas).

### Vercel (<https://vercel.com/dashboard>)

- [ ] **V-01 — Projetos e domínios.** Liste os projetos da conta e, para cada um, os domínios em *Settings → Domains*. Qual projeto atende `www.vetdorim.com.br`? E `vetdorim.com.br` (sem www)? Algum redireciona para o outro?
- [ ] **V-02 — App legado.** Algum projeto da Vercel publica o repositório `vet-do-rim-analise-laboratorial` (*Settings → Git* mostra o repositório)? Algum projeto atende o caminho `/lab_evolution` (domínio, rewrite ou redirect)? Teste abrindo `https://vetdorim.com.br/lab_evolution` e anote o que aparece.

### Supabase (<https://supabase.com/dashboard>)

- [ ] **S-01 — Project ref deste site.** O código depois de `/project/` na URL do painel do projeto de produção (ex.: `abcd...`). O ref não é segredo.
- [ ] **S-02 — É o mesmo do legado?** O ref do S-01 é igual a `ycclyzoslirpnnwgzrqx` (o que aparece no `.env.example` do repositório legado)? Responda sim/não. Se houver outro projeto com esse ref na sua conta, anote também o nome dele.
- [ ] **S-03 — Edge Functions.** Menu *Edge Functions*: liste as funções publicadas com a versão de cada uma. Esperado: `parse-laudo` versão 11. A função `drive-manager` **não** deveria existir; se existir, **só anote** — a remoção é decisão sua, feita depois (AC9).
- [ ] **S-04 — Autenticação.** Em *Authentication*:
  - *Sign In / Providers → Email*: “Confirm email” está ligado?
  - *Multi-Factor* (MFA): está habilitado? Quais fatores?
  - Requisitos de senha (tamanho mínimo, exigência de caracteres) e proteção contra senhas vazadas, se aparecer.
  - Quais provedores de login estão ligados (Email, Google, etc.)?
  - *URL Configuration*: Site URL e lista de Redirect URLs (os endereços não são segredo).
- [ ] **S-05 — Backups.** *Database → Backups*: há backups diários? O PITR (Point-in-Time Recovery) está habilitado? Qual o período de retenção?

## 5. O que colar de volta

| ID | Origem | O que colar |
|---|---|---|
| P-01 | Arquivo 06 | Linhas `P-01.*` |
| P-02 | Arquivo 06 | Linhas `P-02.*` |
| P-03 | Arquivo 06 | Linhas `P-03.*` |
| P-04 | Arquivo 07 | Linhas `P-04.*` |
| P-05 | Arquivo 07 | Linhas `P-05.*` |
| P-06 | Arquivo 07 | Linhas `P-06.*` |
| P-07 | Arquivo 08 | Linhas `P-07.*` |
| P-08 | Arquivo 08 | Linhas `P-08.*` |
| P-09 | Arquivo 08 | Linhas `P-09.*` |
| P-10 | Arquivo 04 | A célula JSON inteira |
| P-10.b | Arquivo 02 (bloco de funções) | A tabela de funções |
| V-01 | Painel Vercel | Projetos × domínios |
| V-02 | Painel Vercel | Legado publicado? `/lab_evolution` atende o quê? |
| S-01 | Painel Supabase | Project ref de produção |
| S-02 | Painel Supabase | Igual a `ycclyzoslirpnnwgzrqx`? sim/não |
| S-03 | Painel Supabase | Edge Functions e versões (`drive-manager` existe?) |
| S-04 | Painel Supabase | Confirmação de e-mail, MFA, senha, provedores, redirect URLs |
| S-05 | Painel Supabase | Backups diários / PITR / retenção |

Pode colar de uma vez os **resultados** dos arquivos 06, 07 e 08; o orquestrador separa por ID.
