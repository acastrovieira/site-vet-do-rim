# Adendo ao runbook da ITER-003: estado real de produção em 2026-12-04

- **Story:** [`OPS-001`](../stories/OPS-001.ligar-o-que-esta-pronto.md), AC5 (tarefa A-05 do [plano de conclusão](../plano-conclusao-2026-12.md)).
- **Runbook principal:** [`iter-003-aplicacao-producao.md`](iter-003-aplicacao-producao.md). Este adendo **não o substitui**: só diz, passo a passo, o que muda porque a produção não está no estado que ele supunha. Onde este adendo não fala nada, vale o runbook como está escrito.
- **Autor:** @devops, 2026-12-04. **Revisão:** @data-engineer (seção 5) — ver "Registro de revisão" no fim.
- **Quem executa:** só o dono. Nenhum agente recebe credencial nem executa em produção (invariante 6). Cada passo 🔒 exige confirmação escrita do dono na conversa.
- **Como conduzir (pedido do dono, 2026-12-05):** quem conduz entrega cada SQL **na conversa**, pronto para copiar e colar, **um por vez e na ordem**, e só manda o seguinte depois de receber a saída do anterior. Não pedir ao dono que abra arquivo de migration ou de runbook para copiar. Para os blocos somente leitura, entregar só o `SELECT` (é o que o runbook §0.2 manda destacar), para ele colar e clicar em *Run*.
- **Dados pessoais e segredos:** valem as regras do runbook §0.4. Nada de chave, senha, pepper, e-mail, nome de pessoa ou de clínica na conversa ou em arquivo.

## 1. O que o runbook supunha e o que é verdade

Evidências: `docs/STATUS.md` §2.1, linhas V-03 e P-11 (2026-12-04), e §3.2.

| Suposição do runbook | Estado real | Efeito |
|---|---|---|
| O PR da ITER-003 ainda está aberto; o app em produção é o antigo | O `main` contém a ITER-003 desde `525aaa3` (2026-12-02) e a Vercel publica o `main`: produção está em `dd392a3` | O app novo **já está no ar** sobre um banco sem a ITER-003: criar ou editar tutor e paciente falha; links de e-mail e login por provedor externo respondem 503 (leitura pelo código, não testada em produção) |
| ITER-002 não aplicada (ou aplicada em janela registrada) | `iter002 = 6`, **sem registro** de quem aplicou nem da verificação pós-aplicação | Rodar a verificação do runbook [ITER-002 §3](iter-002-aplicacao-producao.md) antes de seguir (o runbook ITER-003 §1.3 exige isso) |
| 13 migrations pendentes; o `db push` lista 7 depois da ITER-002 | 8 pendentes: 7 da ITER-003 e 1 do peso (`20261204120000`) | O `db push` a partir do `main` listaria 8. Ver seção 5 deste adendo |
| Há um Preview do PR para validar o pepper e a CSP antes do merge | Não há PR aberto; o código já está em *Production* | Validação feita em *Production*, antes do `db push`. Ver seção 4 |
| O deploy do app vem logo depois do `db push` | O app já está publicado | Não há merge nem deploy novo no passo 6; só as conferências do 6.2 (e *Redeploy* se alguma variável foi criada depois do último deploy) |

**Consequência prática:** a janela fica mais simples (o app não muda) e mais urgente (o defeito já está no ar). Não há "app antigo sobre banco novo" em nenhum momento desta janela.

## 2. Ordem desta janela

| # | Passo | Onde no runbook | Escreve em produção? |
|---|---|---|---|
| E1 | Verificação pós-aplicação da ITER-002 | ITER-002 §3 | não (a consulta só lê); o *Run* do cron, se for preciso, **escreve** 🔒 (seção 3) |
| E2 | Pré-checagens: `09-iter003-blindagem.sql` e bloco P2 | ITER-003 §2.2 e §2.3 | não |
| E3 | D14: identificar as memberships | ITER-003 §3.0 | não |
| E4 | Conferir os nomes das variáveis na Vercel e dos segredos da Edge Function | ITER-003 §4.1 e §4.2 | não |
| E5 🔒 | Criar as variáveis que faltarem e fazer *Redeploy* de *Production* | ITER-003 §4.1; seção 4 deste adendo | sim (config) |
| E6 | Validar o pepper em *Production* pelo log | seção 4 deste adendo | não |
| E7 🔒 | Promover a membership escolhida (bloco P3) | ITER-003 §3.1 a §3.3 | sim, 1 linha |
| E8 🔒 | Aplicar **exatamente 7** migrations pelo SQL Editor, com o bloco gerado | ITER-003 §5; seção 5 deste adendo | sim (estrutura) |
| E9 | Conferências do app | ITER-003 §5.3 e §6.2 | não (o 6.2 item 3 cria registros sintéticos, se o dono quiser) |
| E10 🔒 | Deploy da Edge Function `parse-laudo` (**fora desta janela**, ver seção 5.4) | ITER-003 §7 | sim |
| E11 | Pós-checagens | ITER-003 §12.1 | não |

E1 a E4 podem ser feitos em qualquer horário, antes do dia da janela. E5 e E6 também: o *Redeploy* não piora nada, porque as rotas afetadas já falham hoje. **E7 a E9 são a janela**, sem pausa entre E8 e E9, fora do expediente da clínica e com os dois veterinários avisados (runbook §5.1).

**Logo depois da E11, na mesma sessão:** runbook do peso ([`lab-fix-001-aplicacao-producao.md`](lab-fix-001-aplicacao-producao.md), pelo bloco gerado `sql/ops-001-peso-1-migration.sql` no SQL Editor, em uma colagem: o próprio bloco fotografa contagem de pacientes, contagem com peso, soma em gramas e permissões da coluna antes e depois do `ALTER` e aborta se mudarem, que é a comparação LF-01 antes/depois; uma view sobre a coluna, caso do LF-02, faz o `ALTER` falhar e a transação voltar; a trava de ordem substitui o `--dry-run`). Motivo: o app publicado aceita 3 casas no peso, e depois da E8 a gravação passa a funcionar, mas a coluna segue com 2 casas até essa migration; nesse intervalo o banco **arredonda sem avisar** (4,125 vira 4,13). Se o peso não puder ser aplicado na mesma sessão, avise os dois veterinários para não digitarem a terceira casa até lá.

Depois, em outro momento e nesta ordem: painel do Auth (ITER-003 §8.1), CSP (seção 6 deste adendo) e os passos 9 a 11 do runbook.

## 3. E1: o que fazer se a verificação da ITER-002 não bater

A consulta é a do runbook ITER-002 §3 (somente leitura; devolve contagens e `true`/`false`). Esperado: tabela daquele §3.

- As colunas `claims_vencidos_esperado_0_apos_cron` e `prod1_preso_esperado_0_apos_cron` dependem de o cron `recover-laudo-claims` já ter rodado (agendado para 06:30 UTC; a rota existe no app publicado). Se vierem diferentes de `0` e o resto estiver conforme: 🔒 com confirmação escrita do dono, ele usa *Run* em *Cron Jobs* na Vercel (ITER-002 §2.1(d)) e repete a consulta. **O *Run* escreve em produção:** recupera reservas vencidas, devolve cota e passa o laudo preso (PROD-1) para `erro`, reenviável.
- `falhas_reaper_24h_esperado_0` maior que `0`: **pare**; é incidente (ITER-002 §3), chame o @data-engineer.
- Qualquer outra coluna fora do esperado: **pare** e chame o @data-engineer. Não siga para a E8.

## 4. E5 e E6: variáveis e validação do pepper sem Preview

**E5.** Depois da E4, o dono cria só o que faltar, conforme a tabela do runbook §4.1 (em especial `RATE_LIMIT_IP_PEPPER` e `CRON_SECRET`, que faltavam em 2026-12-05, V-04; valores de 64 caracteres hexadecimais gerados no navegador do dono pelo botão da página da seção 5.2, ou com `openssl rand -hex 32`, e colados direto no painel). Como variáveis da Vercel só valem para deploys feitos depois de salvas, em seguida: Vercel → *Deployments* → o deploy *Production* atual → *Redeploy*. Se nenhuma variável foi criada ou alterada, não há *Redeploy*.

**E6.** O runbook §4.5 item 3 descreve a prova para um Preview que aponta para um banco ainda sem a migration M6: a página de indisponibilidade é esperada e a prova vem do log. Produção está exatamente nesse estado até a E8, então a mesma prova serve em *Production*:

1. Abrir `https://<domínio-do-site>/auth/confirmar?token_hash=teste-runbook-0000&type=recovery` e clicar no botão **uma vez** (link inválido: nada é consumido). O valor precisa ter de 8 a 512 caracteres entre letras, números, `_` e `-` (`TOKEN_HASH_PATTERN` em `web/src/lib/auth-email-confirmation.ts`); com `token_hash=teste`, como estava escrito no runbook, a página mostra "Link inválido" **sem botão** e o teste não acontece. O runbook principal foi corrigido nos três lugares (§4.4, §4.5 e §6.2).
2. Esperado **antes da E8**: a página "Acesso temporariamente indisponível".
3. Vercel → *Deployments* → o deploy *Production* → *Logs*: procurar `event=distributed_rate_limit_unavailable` e ler o campo `code`.
   - `RATE_LIMIT_UNAVAILABLE`: o pepper existe e tem tamanho válido (o app chegou a chamar o contador, que ainda não existe). **OK, siga.**
   - `RATE_LIMIT_PEPPER_MISSING`: pepper ausente ou com menos de 32 caracteres em *Production*. **Pare**, refaça a E5.
4. Depois da E8, o runbook §6.2 item 5 repete o teste; aí o esperado passa a ser a página de link expirado ou inválido.

A conferência do IP do visitante (runbook §4.4) só é possível depois da E8, em produção (§6.2 item 6).

## 5. E8: aplicação pelo SQL Editor, com blocos gerados

**Por que não é `supabase db push`.** A consulta a `supabase_migrations.schema_migrations` (2026-12-05) mostrou 37 linhas, com as mesmas versões das 37 primeiras migrations do repositório, todas com `statements` vazio e `name` preenchido: até hoje tudo foi aplicado colando SQL no painel e registrando `(version, name)` à mão. O dono não tem a CLI nem o repositório clonado. A janela mantém esse caminho e tira dele o que dependia de atenção humana.

### 5.1 O que é colado

Arquivos em [`sql/`](sql/), gerados por [`sql/ops-001-gerar-blocos.py`](sql/ops-001-gerar-blocos.py) a partir de `git show dd392a3:supabase/migrations/…` (não editar à mão; para regerar: `python3 docs/runbooks/sql/ops-001-gerar-blocos.py . <pasta> dd392a3`):

| Arquivo | Conteúdo |
|---|---|
| `ops-001-iter003-7-migrations.sql` | As 7 da ITER-003 em sequência, cada uma na sua transação, e a conferência no fim (esperado `iter003_aplicadas = 7`, `ultima_migration = 20261202120600`) |
| `ops-001-iter003-m1…m7-*.sql` | As mesmas 7, uma por arquivo. Só para o caso de o painel recusar o bloco único por tamanho |
| `ops-001-peso-1-migration.sql` | A migration do peso e a conferência (esperado `20261204120000`, `6`, `3`) |

Cada bloco, dentro de uma transação e antes de aplicar qualquer coisa:

1. **pula** a migration se ela já estiver registrada (colar o mesmo bloco de novo retoma de onde parou);
2. **aborta** se a última migration registrada não for exatamente a anterior (ordem);
3. nos blocos M1 e M2, **aborta** se houver clínica ativa sem `clinic_admin` ativo (E7 não feita);
4. **aborta** se o sha256 do texto colado não for o do arquivo do repositório (colagem cortada ou alterada);
5. executa o corpo da migration (o que está entre o `BEGIN;` e o `COMMIT;` do arquivo, byte a byte) e registra `(version, name)`, copiando `statements` da linha anterior;
6. usa `lock_timeout` de 5 s: tabela presa faz a migration abortar inteira em vez de travar as leituras do app.

O corpo vai em **base64**. Motivo: a `20261202120600` tem caracteres Unicode invisíveis (U+00A0, U+2028, U+FEFF e outros) dentro da regex de `private.tenant_payload_text`; navegador, chat ou editor podem trocá-los ao colar, e a migration aplicaria **sem erro** com a função quebrada (achado da segunda revisão do @data-engineer). Em base64 só trafega ASCII, e o item 4 pega qualquer alteração.

### 5.2 Como o dono recebe

Página privada com um botão "Copiar" por passo, montada por [`sql/ops-001-montar-pagina.py`](sql/ops-001-montar-pagina.py) a partir dos mesmos arquivos (o montador confere que o texto embutido é igual ao dos arquivos). O bloco P3 (E7) **não** está na página: leva os dois identificadores da D14 e é entregue só na conversa. Os blocos somente leitura (verificador `09`, P5, LF-01, LF-02) vão sem `BEGIN`/`ROLLBACK`, só o `SELECT`, porque o SQL Editor mostra o resultado do último comando.

### 5.3 Se parar no meio

A migration que falhou é desfeita por inteiro; as anteriores ficam aplicadas e registradas; as seguintes não rodam (ou abortam em cadeia na trava de ordem). O dono cola o erro na conversa e **não repete o passo** por conta própria. Resolvida a causa com o @data-engineer, cola o **mesmo bloco** de novo.

| Parou em | Estado do app publicado (leitura pelo código, não testado) |
|---|---|
| M1 a M3 | Igual ao de hoje (cadastro de tutor e paciente continua falhando) |
| M4 | M1 a M3 aplicadas; mesmo sintoma |
| M5 ou M6 | Cadastro de tutor e paciente já funciona (M4); links de e-mail seguem 503 até a M6 |
| M7 | M1 a M6 aplicadas: cadastro e links de e-mail funcionam; falta só a correção da revisão adversarial |

### 5.4 E10 (Edge Function) fica fora desta janela

Sem CLI no computador do dono, a contingência manual do runbook §7 não se aplica. A função publicada hoje segue compatível com o banco novo (o que muda na ITER-003 é o contador passar a falhar fechado; runbook §13.1). A publicação fica para o workflow *Deploy Edge Function parse-laudo* (ITER-004, AC17; tarefa A-09) ou para outro caminho combinado com o dono. **Não verificado:** qual versão da função está publicada hoje; se `SUPABASE_ANON_KEY` aparece nos segredos da função (runbook §4.2).

### 5.5 Ensaio local (2026-12-05)

Postgres 16 local, com `auth`, `storage`, papéis e `supabase_migrations` simulados, as 37 migrations de base aplicadas (o `MAINTAIN` da `20260717114916` foi retirado só no ensaio, por existir apenas a partir do PG17) e dados sintéticos (1 clínica ativa, 2 memberships `vet`, 3 pacientes).

| Ensaio | Resultado |
|---|---|
| Referência (7 arquivos via `psql -f`) × bloco único enviado como **uma** consulta | `pg_dump -s` idêntico; md5 agregado de corpo, permissões, dono e configuração das 66 funções de `public` e `private` idêntico; registro em `schema_migrations` idêntico |
| `private.tenant_payload_text` | `md5(prosrc)` = `25fdf9499b00f1b092e4f36d00a73ef9` nos dois bancos (valor calculado à parte pelo @data-engineer a partir do arquivo) |
| Sem a E7 | Aborta com `ops001_precondicao`; nada aplicado |
| Um caractere trocado na M7 | M1 a M6 aplicadas; M7 aborta com `ops001_integridade`; colar o bloco correto completa as 7 |
| Colagem cortada | Erro de sintaxe; nada aplicado |
| Execução comando a comando com a M3 alterada | M1 e M2 aplicadas; M3 aborta; M4 a M7 abortam com `ops001_ordem` |
| Peso antes da ITER-003; blocos individuais fora de ordem | Abortam com `ops001_ordem` |
| Blocos individuais em ordem | Esquema idêntico ao de referência |
| Depois: `09`, P5, LF-01, LF-02, peso, LF-01 | Conforme o esperado dos runbooks; soma dos pesos igual antes e depois; colar o peso de novo só avisa que já está registrada |
| Página | Em navegador automatizado, o texto copiado por cada botão é igual, byte a byte, ao arquivo |

**Limites do ensaio (não verificado em produção):** PG17 e extensões reais do Supabase (em especial se o `supautils` trata de outro jeito comandos executados por `EXECUTE`; se tratar, o efeito é erro e a transação volta inteira); como o SQL Editor envia o texto (uma consulta só ou comando a comando: os dois modos foram ensaiados); limite de tamanho do SQL Editor (o bloco único tem 83 KB; há os blocos individuais); `statements` com restrição diferente da simulada.

### 5.6 Alternativa pela CLI

Se um dia a aplicação for feita pela CLI: `git checkout f7403e3` (último commit do `main` antes da migration do peso; 44 migrations), `supabase migration list` com 37 iguais e 7 só em Local, `supabase db push --dry-run` com **exatamente 7**, e o restante do runbook §5.2. Não misturar os dois caminhos na mesma janela.

## 6. CSP: a fase de transição não aconteceu

O runbook previa o primeiro deploy com `CSP_REPORT_ONLY=1` e a troca para a política imposta no §8.4. Se essa variável **não existir** em *Production* (a E4 mostra), a política com nonce da área logada e de `/auth` já está **imposta** desde que o app da ITER-003 foi publicado.

- Variável ausente: **não criar**. Fazer direto a conferência do §8.4 itens 1 e 2 (console do navegador sem mensagens de "Content Security Policy" nas páginas listadas). Console limpo: o §8.4 está cumprido; registrar "CSP imposta desde a publicação, sem fase de transição". Com mensagens: criar `CSP_REPORT_ONLY=1`, *Redeploy* (é o primeiro recurso do §13.1) e passar ao @devops só o nome da diretiva e o domínio bloqueado.
- Variável presente com valor `1`: seguir o §8.4 como está escrito.
- Variável presente com qualquer outro valor (por exemplo `true`): o app só liga a transição com o valor exato `1`; trate como ausente.

A conferência de cache do §4.6 (cabeçalhos das páginas públicas) passa a ser feita contra o domínio de produção, com os mesmos comandos e os mesmos critérios de parada.

## 7. Enquanto a janela não termina

- **Nenhum merge no `main`.** Cada push no `main` é publicado em produção (V-03). Durante a janela, e até o runbook do peso terminar, nada entra no `main`.
- **Regra daqui em diante, até a tarefa A-09 (CI e staging):** nenhum PR que dependa de migration é mesclado sem a janela de aplicação combinada para o mesmo dia. Foi a falta dessa regra que causou o estado da seção 1.

## 8. Rollback: o que muda em relação ao runbook §13

Preferência continua sendo corrigir para a frente. Se o dono decidir reverter:

- **App (§13.1, "App inteiro").** "Deploy anterior" não serve: os deploys imediatamente anteriores ao atual (`8db8abd`, `131085d` e os demais desde 2026-12-02) também contêm a ITER-003. O alvo é o último deploy *Production* cujo commit é **anterior a `525aaa3`** (o esperado é `34a5e17`; conferir na lista de *Deployments*). **Não verificado:** se o plano da Vercel permite promover um deploy dessa idade e como a Vercel trata os pushes seguintes no `main` depois de um *Instant Rollback*.
- **Banco (§13.2).** A migration de rollback é nova e teria data posterior a `20261204120000`. Com o peso ainda pendente, o `db push` dela aplicaria também o peso: ou o peso já foi aplicado antes, ou o `--dry-run` esperado lista as duas. Além disso, ela **não pode ser mesclada no `main`** antes de o app ter voltado: o push no `main` republica o app da ITER-003 sobre o banco revertido. Aplique a partir de um branch, com o @data-engineer.
- Nada disso é executado sem confirmação escrita do dono, por passo.

## 9. Evidências

As do runbook §14, mais: resultado da E1 (tabela do ITER-002 §3, só contagens e booleanos), o `code` lido na E6, a lista do `--dry-run` da E8 (só nomes de migration) e o resultado da seção 6 (variável presente ou ausente; console limpo ou não). Vão para `docs/STATUS.md` §2.1, registradas pelo @po.

## Registro de revisão

| Data | Quem | Resultado |
|---|---|---|
| 2026-12-04 | @devops | Redação inicial |
| 2026-12-05 | @devops | E7 e E8 executadas pelo dono: `iter003_aplicadas = 7`, `ultima_migration = 20261202120600` (`STATUS.md` P-15). Bloco do peso passa a conferir sozinho os dados antes e depois (ensaiado no Postgres local: `6` e `3`, valores preservados) |
| 2026-12-05 | @devops | Seção 5 refeita: aplicação pelo SQL Editor com blocos gerados; E10 fora da janela; ensaio local (5.5) |
| 2026-12-05 | @data-engineer | Segunda revisão (blocos em texto puro): identidade com as migrations confirmada; **bloqueio** por caracteres Unicode invisíveis na M7; pedidos de retomada, de `statements` e sugestões de `lock_timeout` e de conferência da E7. Todos atendidos pelo gerador refeito. Terceira checagem (gerador com base64, sha256 e `EXECUTE`): decodificou os 8 blocos à parte e confirmou que cada um é o corpo da migration em `dd392a3`; nenhum bloqueio. **Não verificado:** PG17 de produção e `supautils` |
| 2026-12-04 | @data-engineer | Revisão somente leitura (git, migrations, código e runbooks). Confirmado sem achado: `f7403e3` tem 44 migrations e as 13 da ITER-002 e da ITER-003 são idênticas às de `dd392a3`; só M1, M3 e M7 abortam com dado existente; o app `dd392a3` não grava direto nas tabelas fechadas pela M5; os parâmetros das rotas batem com as funções da M4; o bloco P3 funciona no estado atual. Seis correções pedidas (URL de teste sem botão, arredondamento do peso entre as janelas, rollback, esperado do `migration list`, aborto no meio do `db push`, cron que escreve) e uma sugestão (valor da `CSP_REPORT_ONLY`): **todas aplicadas** nesta versão. **Não verificado pela revisão:** a lista real de `schema_migrations` em produção; o comportamento da CLI 2.107.0; se o PostgREST recarrega o cache de esquema sozinho depois do push (se a E9 der "function not found", é essa a causa); o comportamento da Vercel em *Redeploy* e *Instant Rollback* |
