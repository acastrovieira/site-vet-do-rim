# Runbook — backup lógico automático do Supabase (OPS-002 / E-06)

**Estado:** workflows no `main` (PR #127). A primeira execução (`teste-drive`) falhou na cifra: o `age` 1.2.1 do apt não abre chave `age1pq`. O workflow passa a usar o age **1.4.0**. Ainda falta uma execução verde e a restauração de verdade (seções 4 e 7). Este documento não atesta backup nem restore como concluídos.

## 1. O que roda e quando

| Workflow | Quando (America/Sao_Paulo) | O que faz |
|---|---|---|
| `backup-supabase.yml` | todo dia, 03:17 (cron `17 6 * * *`, em UTC) | dump lógico (roles, schema, dados) + cópia do bucket `laudos` + compacta + cifra com `age` + envia ao Google Drive + confere o hash + retenção 7 diários / 4 semanais / 6 mensais |
| `backup-restore-test.yml` | dia 5 de cada mês, 04:43 (cron `43 7 5 * *`) | gera um dump novo, restaura num Postgres temporário do runner e confere a contagem de linhas. Opcional |

Fluxo do backup: `supabase db dump` (CLI 2.107.0 fixada) → `roles.sql`, `schema.sql`, `data.sql` (COPY) → `rclone copy` do bucket `laudos` pela API S3 do Supabase → `tar.gz` → `age` **1.4.0** (`-r` com a chave pública) → `rclone copyto` para `VetDoRim-Backups/daily/` → `rclone check` (hash) → cópia dentro do Drive para `weekly/` (domingo) e `monthly/` (dia 01) → retenção (`web/scripts/backup/retention.mjs`).

O runner não usa o `age` do apt. Baixa o release oficial **1.4.0** e confere o SHA-256, no mesmo modelo do rclone. O `age-keygen` 1.4 ou mais novo gera por padrão uma chave pós-quântica híbrida (`age1pq...`, uma linha de cerca de 2000 caracteres). O age 1.4.0 cifra essa chave sem plugin.

Nome do arquivo: `vetdorim-supabase_AAAA-MM-DDTHHMMSSZ.tar.gz.age` (hora em UTC).

**Falha visível:** cada passo usa `set -euo pipefail`; qualquer erro deixa o workflow vermelho, cria uma anotação `BACKUP FALHOU` e o GitHub envia e-mail (seção 5).

**O que o backup cobre e o que não cobre**

| Cobre | Não cobre (guarde por outros meios) |
|---|---|
| Todas as tabelas, funções, policies e dados dos schemas do projeto (inclui `auth.users` e metadados de `storage.objects`) | Código das Edge Functions (está no repositório: `supabase/functions/`, deploy por `deploy-edge-function.yml`) |
| Roles do banco | Segredos das Edge Functions e variáveis da Vercel (guarde no gerenciador de senhas) |
| Arquivos do bucket `laudos` | Configuração do Auth (SMTP, provedores, URLs de redirecionamento) e chaves de API do projeto |
| | Extensões habilitadas e configurações do painel (anote-as; a restauração pede que estejam iguais) |

## 2. Segurança (o repositório é PÚBLICO)

- O dump **nunca** vira artefato, cache, commit nem saída de log. Só o arquivo já cifrado sai do runner. Testes em `web/tests/unit/guardrails/backup-workflows.test.ts` reprovam o CI se alguém adicionar `upload-artifact`, `set -x` ou impressão de `.sql`.
- Mensagens de erro do `pg_dump`/`psql` passam por um filtro que mascara URL, host, IP e o identificador de 20 caracteres do projeto. Mesmo assim, **não** rode o workflow com `ACTIONS_STEP_DEBUG` ligado.
- A chave **privada** do `age` nunca entra no GitHub nem no Drive. Se alguém colar a privada no segredo por engano, o script recusa (`AGE-SECRET-KEY-`).
- Segredos só entram por `env:` (regra já testada no CI). Em PR de fork o GitHub não entrega segredos.
- O escopo do Google Drive é `drive.file`: o app só enxerga os arquivos que ele mesmo criou, nunca o resto do seu Drive.
- Os arquivos do bucket `laudos` contêm dados de pacientes/tutores: o Drive precisa ser de uma conta sua com verificação em duas etapas. Os arquivos já ficam cifrados.

## 3. Segredos do GitHub (só nomes; cole os valores direto no GitHub)

Onde criar: repositório → **Settings → Secrets and variables → Actions → New repository secret** (aba *Secrets*, não *Variables*).

| Segredo | O que é | Como obter |
|---|---|---|
| `SUPABASE_DB_URL` | Conexão do banco pelo **Session pooler** (IPv4, porta 5432) | Supabase → projeto → **Connect** → *Session pooler* → copie a URI e troque `[YOUR-PASSWORD]` pela senha do banco. Não serve a conexão direta (`db.<ref>.supabase.co`): o runner do GitHub só tem IPv4. Esqueceu a senha? *Project Settings → Database → Reset database password* (anote antes onde a senha atual é usada) |
| `SUPABASE_STORAGE_S3_ENDPOINT` | Endereço da API S3 do Storage | Supabase → **Storage → Settings → S3 Connection** → copie o campo *Endpoint* exatamente como aparece |
| `SUPABASE_STORAGE_S3_REGION` | Região do projeto | Mesma tela (campo *Region*, ex.: `sa-east-1`) |
| `SUPABASE_STORAGE_S3_ACCESS_KEY_ID` e `SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY` | Par de chaves S3 | Mesma tela → **New access key** → copie os dois valores (o secreto só aparece uma vez). Essa chave ignora RLS e lê todos os buckets: só no segredo do GitHub |
| `BACKUP_AGE_RECIPIENT` | Chave **pública** do `age` (começa com `age1`; no `age-keygen` 1.4+ o padrão é `age1pq`) | No seu computador, com age 1.4.0: `age-keygen -o chave-backup-vetdorim.txt`. O comando mostra `Public key: age1pq...` (uma linha longa, cerca de 2000 caracteres). Cole a linha inteira no segredo, sem cortar. O arquivo `chave-backup-vetdorim.txt` (a chave **privada**) vai para o gerenciador de senhas **e** uma cópia offline (pendrive/papel). **Perdeu a chave privada = perdeu todos os backups** |
| `GDRIVE_CLIENT_ID` e `GDRIVE_CLIENT_SECRET` | Cliente OAuth próprio para o Drive | Google Cloud Console → crie um projeto → *APIs e serviços → Biblioteca* → ative **Google Drive API** → *Tela de consentimento OAuth* → tipo Externo → depois de preencher, clique **Publicar app** (status *Em produção*; no modo *Teste* o token expira em 7 dias e o backup para) → *Credenciais → Criar credenciais → ID do cliente OAuth → App para computador* → copie ID e segredo |
| `GDRIVE_TOKEN` | Token OAuth (JSON) gerado pelo rclone | No seu computador, com o rclone instalado: `rclone config` → *n* (new remote) → nome `gdrive` → tipo `drive` → cole client_id e client_secret → `scope` = `3` (drive.file) → deixe o resto em branco → abra o link e autorize com a conta do Drive de destino. Depois `rclone config show gdrive` e copie **só o valor de `token`** (o JSON entre chaves) para o segredo. Apague essa configuração local depois (`rclone config delete gdrive`) |
| `HEALTHCHECK_PING_URL` (opcional) | Monitor externo "dead-man switch" | Crie um check em healthchecks.io com período de 1 dia e margem de 6 h; cole a URL de ping. Avisa também quando o workflow **nem roda** (por exemplo, agendamento desativado) |

Conta de serviço do Google **não serve** aqui: contas de serviço não têm cota própria no "Meu Drive" e o upload falha com `storageQuotaExceeded`; só funcionam com Drive Compartilhado (Google Workspace). Se o Anderson tiver Workspace, dá para trocar o passo do Drive por uma conta de serviço apontando para um Drive Compartilhado.

A pasta `VetDoRim-Backups` é criada pelo próprio rclone na raiz do Drive, na primeira execução. **Não mova nem renomeie** a pasta: com o escopo `drive.file` o app só a reencontra pelo nome, na raiz.

## 4. Primeira execução (teste de ponta a ponta)

1. Crie os segredos da seção 3.
2. **Actions → Backup Supabase → Run workflow → modo `teste-drive`.** Envia um arquivo cifrado de mentira ao Drive, confere o hash e apaga. Valida `BACKUP_AGE_RECIPIENT` + as três credenciais do Drive, sem tocar no banco.
3. Rode de novo no modo `completo`. Confira: passos verdes, resumo do job com o tamanho, e o arquivo em `VetDoRim-Backups/daily/` no Drive.
4. **Baixe o arquivo do Drive e restaure-o de verdade** num projeto vazio ou no Postgres local (seção 7). Só depois disso o backup conta como válido.
5. Anote a data e o tamanho em `docs/STATUS.md` (S-05).
6. Confira, no dia seguinte, que o agendamento das 03:17 rodou (o GitHub pode atrasar execuções agendadas em horas de pico).

Pontos que dependem do formato real do `supabase db dump` e que o passo 3 confirma: as verificações de sanidade (`CREATE TABLE` e `COPY` das 7 tabelas centrais) e a contagem de linhas. Se alguma reprovar sem motivo real, ajuste `web/scripts/backup/dump-supabase.sh`.

## 5. Alertas

- GitHub → foto do perfil → **Settings → Notifications → Actions**: marque e-mail e **"Send notifications for failed workflows only"**. Atenção: o aviso de um workflow agendado vai para quem **editou por último o `cron`** do arquivo; se outra pessoa mexer nele, o aviso muda de destinatário.
- Opcional e recomendado: `HEALTHCHECK_PING_URL` (seção 3), que também avisa quando o workflow não roda.
- Repositório público: o GitHub **desativa workflows agendados após 60 dias sem atividade no repositório**. Commits normais mantêm ativo; se o projeto parar, reative em *Actions*.

## 6. Custos e limites

- Repositório público: minutos de Actions em runner padrão são gratuitos. Se o repositório virar **privado**, o plano Free dá 2.000 minutos/mês; estimativa de uso: de 3 a 10 min/dia (≈90 a 300 min/mês) mais o teste mensal. **Não medido ainda**: veja a duração real na primeira execução.
- Espaço no Drive: uma conta gratuita tem 15 GB. Com retenção 7 + 4 + 6 = 17 arquivos, o consumo é 17 × tamanho do backup (meça no passo 4.3).
- O Supabase Free **não** tem backup automático (S-05); o plano Pro (US$ 25/mês) inclui backups diários por 7 dias, mas continua valendo ter uma cópia fora do provedor.
- RPO (perda máxima de dados): até 24 h. RTO (tempo para voltar): horas, dominado pelo tamanho do `data.sql` e pelo reenvio dos arquivos do Storage.

## 7. Como restaurar

Faça num **projeto novo ou no Postgres local**, nunca por cima da produção sem decisão explícita do dono.

1. Baixe o `.tar.gz.age` do Drive (`daily/`, `weekly/` ou `monthly/`).
2. Decifre com a chave privada: `age -d -i chave-backup-vetdorim.txt -o backup.tar.gz vetdorim-supabase_...tar.gz.age`. Chave `age1pq` (padrão do `age-keygen` 1.4+) só abre com **age 1.3 ou mais novo**. No Windows do dono, use o age 1.4.0, a mesma versão do workflow.
3. Descompacte: `tar xzf backup.tar.gz && cd vetdorim-supabase_...` (confira com `sha256sum -c` os hashes do `MANIFEST.txt`).
4. Crie o projeto novo no Supabase (mesma região, Postgres 17) e habilite as mesmas extensões do projeto antigo. No Postgres local use `supabase db start` na raiz do repositório.
5. Restaure (ordem e flags da documentação oficial do Supabase):

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql \
     --dbname "<string do Session pooler do projeto NOVO>"
   ```

6. Arquivos do Storage (a pasta `storage/` do pacote): reenvie ao projeto novo com `rclone copy storage/laudos <remoto-s3-novo>:laudos`, usando chaves S3 do projeto novo. Os metadados (`storage.objects`) já vieram no `data.sql`.
7. Reconfigure o que o backup não cobre (seção 1): deploy das Edge Functions, segredos delas, Auth (SMTP, URLs), variáveis da Vercel (`NEXT_PUBLIC_SUPABASE_URL`, chaves anon e service role do projeto novo) e `RATE_LIMIT_IP_PEPPER`.
8. Confira: contagens das tabelas (`row-counts.tsv` do pacote), login de um usuário de teste, abrir um laudo.

O teste mensal (`backup-restore-test.yml`) exercita os passos 4 e 5 e a conferência de contagem num banco temporário.

## 8. Rotação e emergências

- Vazou `SUPABASE_DB_URL`, chave S3 ou token do Drive: gere outro (reset da senha do banco, nova chave S3, revogar o acesso em myaccount.google.com → Segurança → Acesso de terceiros) e atualize o segredo.
- Vazou a chave **privada** do `age`: gere um par novo, troque `BACKUP_AGE_RECIPIENT` e apague os backups antigos do Drive (eles ficam legíveis para quem tem a chave vazada).
- Trocar o cron: edite o `cron` em `.github/workflows/backup-supabase.yml` (lembre: é UTC; BRT = UTC − 3).

## 9. Problemas conhecidos

- **`age-plugin-pq: executable file not found in $PATH`** no passo "Compactar e cifrar com age": o age 1.2.1 do apt viu a chave `age1pq` e tentou chamar um plugin que não está no runner. O workflow não instala mais o age pelo apt: baixa o **1.4.0** oficial, que cifra `age1pq` sozinho. Se o erro voltar, o passo "Instalar age e rclone" tem de mostrar `v1.4.0` em `age --version`.

## 10. Verificação do cadastro (ITER-003), somente leitura

`docs/runbooks/sql/verificar-iter003-somente-leitura.sql` mostra se as 7 migrations (e a do peso) estão aplicadas no banco: colar no SQL Editor; só tem `SELECT`.
