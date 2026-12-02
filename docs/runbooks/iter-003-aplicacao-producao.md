# Runbook ITER-003: aplicação em produção da blindagem e do isolamento (Sprint 3)

**Story:** [`docs/stories/ITER-003.blindagem-e-isolamento.md`](../stories/ITER-003.blindagem-e-isolamento.md) (AC26; também AC16, AC18, AC21, AC25 e AC27)
**Para quem:** o dono executa. O @devops (Gage) acompanha, explica cada passo e confere as saídas. Nenhum agente tem credencial de produção nem executa nada aqui.
**Escrito por:** @devops (Gage), 2026-12-02, a partir dos insumos do @data-engineer (Onda 1), do registro do @dev (Onda 2) e do threat model.
**Insumos que este runbook usa (não rode nenhum arquivo inteiro):**

| Arquivo | O que é |
|---|---|
| [`docs/runbooks/iter-003-producao.sql`](iter-003-producao.sql) | Blocos SQL **P1** a **P10**, um por passo |
| [`docs/runbooks/iter-003-rollback.sql`](iter-003-rollback.sql) | Volta atrás de banco, aplicada como migration nova (seção 13) |
| [`web/scripts/staging-audit/sql/09-iter003-blindagem.sql`](../../web/scripts/staging-audit/sql/09-iter003-blindagem.sql) | Verificador somente leitura, checagens **I3-01** a **I3-15** |
| `web/scripts/staging-audit/sql/06`, `07`, `08` | Pacote de conferência da ITER-000, rodado como em [`iter-000-conferencia-producao.md`](iter-000-conferencia-producao.md) |
| [`docs/runbooks/iter-002-aplicacao-producao.md`](iter-002-aplicacao-producao.md) | Runbook da ITER-002, dependência do passo 1 |
| [`docs/runbooks/observabilidade-alertas-seguranca.md`](observabilidade-alertas-seguranca.md) | Eventos e limiares do alerta (passo 9) |
| [`docs/security/ITER-003-threat-model.md`](../security/ITER-003-threat-model.md) | Por que a ordem é esta (§6.5) |

> **Pré-condição absoluta (passo 0).** (a) A story ITER-003 está `Done`, com o QA gate registrado em "QA Results"; (b) o PR foi revisado e está **aprovado, mas ainda não mesclado** (o merge é o deploy do app, passo 6); (c) o dono escreveu, na conversa, a confirmação da janela: *"Confirmo a aplicação da ITER-003 em produção na janela de <data/hora>"*. Sem as três, nada deste runbook é executado.
>
> **Antes de cada bloco marcado com 🔒** o @devops pergunta e o dono responde "confirmo o passo N". Sem a resposta, o passo não começa.

---

## 0. Como usar este runbook

### 0.1 Onde cada coisa é feita

| Lugar | Como chegar | Usado nos passos |
|---|---|---|
| **SQL Editor do Supabase** | painel do Supabase → projeto de produção → *SQL Editor* → *New query* | 1, 2, 3, 11, 12 |
| **Terminal** do computador do dono, na pasta do repositório | o @devops dita os comandos; senha do banco e logins são digitados só pelo dono | 5, 7 |
| **Painel da Vercel** | vercel.com → projeto do site → *Settings* / *Deployments* | 4, 6, 8, 9, 10, 11 |
| **Painel do Supabase, fora do SQL** | *Authentication*, *Edge Functions*, *Storage*, *Advisors*, *Settings* | 4, 7, 8, 9, 10, 11, 12 |
| **GitHub** | repositório → *Settings* → *Secrets and variables* → *Actions*; aba *Actions* | 10 |

Os nomes de menu dos painéis mudam com o tempo. Se um caminho escrito aqui não existir, **pare e avise o @devops**; não procure uma opção parecida por conta própria.

### 0.2 Como rodar um bloco SQL

O SQL Editor mostra **só o resultado do último comando** executado. Por isso:

- **Blocos somente leitura** (P1, P2, P5, P9 item 9.1, P10 e o verificador `09`): cada um vem entre `BEGIN TRANSACTION READ ONLY;` e `ROLLBACK;`. Cole o bloco inteiro no editor, **destaque só o `SELECT`** (do `SELECT` até o `;` que vem antes do `ROLLBACK`) e use *Run selected*. No `09`, destaque exatamente entre `>>> SELECIONE DAQUI` e `<<< ATE AQUI`. Um `SELECT` só lê: mesmo rodando sozinho, ele não cria, não altera e não apaga nada.
- **Blocos que escrevem** (só P3 e, se confirmado, P9 item 9.3): o passo diz exatamente o que destacar.
- **Não edite** o texto dos blocos, exceto onde há marcador `<...>` para preencher. Se mudar qualquer outra letra, a revisão deixa de valer.

### 0.3 Pare imediatamente se

- O Supabase mostrar aviso de **operação destrutiva** (*destructive operation*) num passo que não é o P9.3: clique em **Cancelar** e pare.
- Uma consulta passar de **30 segundos**: cancele e pare.
- Aparecer **erro (texto vermelho)**: **não** use o botão de IA do Supabase (*Debug/Fix with Assistant*) e não aceite SQL sugerido por ele. Copie só o código do erro e a primeira linha da mensagem para o @devops e pare.
- Qualquer resultado for diferente do "Esperado" do passo.

### 0.4 Dados pessoais e segredos

- As consultas devolvem só contagens, `true`/`false` e nomes de objetos do banco (tabelas, funções, policies, buckets).
- **Nunca cole na conversa, em arquivo ou em ticket:** chaves (`eyJ…`, `sb_secret_…`, `sk_…`), senhas, `CRON_SECRET`, o pepper, e-mails, nomes de pessoas ou de clínica, CPF, telefone, IDs de usuário ou de clínica, caminhos de arquivo. Os IDs do passo 3 são digitados só no SQL Editor e não são salvos.
- Se uma saída parecer conter algo assim, troque o trecho por `<oculto>` antes de colar.

### 0.5 Resumo da ordem

| Passo | O quê | Escreve em produção? | Dá para voltar atrás? |
|---|---|---|---|
| 1 | Dependência: ITER-002 aplicada (ou na mesma janela) | não (só confere) | — |
| 2 | Pré-checagens somente leitura | não | — |
| 3 🔒 | **PROD-2**: promover o dono a `clinic_admin` | sim, 1 linha | sim |
| 4 🔒 | Variáveis de ambiente novas (Vercel; conferência na Edge Function) | sim (config) | sim |
| 5 🔒 | `supabase db push` (7 migrations da ITER-003, mais as da ITER-002 pendentes) | sim (estrutura) | parcial (seção 13) |
| 6 🔒 | Deploy do app **logo em seguida** | sim | sim |
| 7 🔒 | Deploy da Edge Function `parse-laudo` | sim | sim |
| 8 🔒 | Painel do Auth (obrigatório) e opcionais D7, D8, D9; CSP de transição → imposta | sim (config) | sim |
| 9 🔒 | Log drain e alerta (D11), com teste ponta a ponta | sim (config) | sim |
| 10 🔒 | Tirar a service role do GitHub; rotação da chave (D13) | sim | remoção: sim; rotação: **não** |
| 11 🔒 | Destrutivos: PROD-3, PROD-4, V-02 | sim | **não** |
| 12 | Pós-checagens e conferência no painel | não | — |
| 13 | Rollback (só em incidente) | sim | — |

Os passos 1 a 7 acontecem **na mesma janela**, sem pausa entre 5, 6 e 7. Os passos 8 a 11 podem ficar para outro dia, nesta ordem, desde que os anteriores estejam completos. As decisões do dono que condicionam passos estão na seção 15.

---

## 1. Dependência: ITER-002 em produção

**Por quê.** O `supabase db push` aplica **todas** as migrations pendentes, em ordem de data. As sete da ITER-003 (`20261202120000`–`20261202120600`) vêm depois das seis da ITER-002 (`20261201120000`–`20261201120500`). Até 2026-12-02 o `docs/STATUS.md` não registra a aplicação da ITER-002 em produção (a última atestada é `20261119120000`, P-01). Se ela não estiver aplicada, ela sobe junto.

**1.1 Contagem (somente leitura).** No SQL Editor, cole o bloco **P1** de `iter-003-producao.sql` e rode só o `SELECT`.

| Coluna | Esperado | Se não for |
|---|---|---|
| `iter002` | `0` (ainda não aplicada) ou `6` (já aplicada) | **1 a 5: pare.** Aplicação parcial anterior; chame o @data-engineer |
| `iter003` | `0` | **Pare.** Alguém já aplicou parte da ITER-003 |
| `ultima_migration` | `20261119120000` (se `iter002 = 0`) ou `20261201120500` (se `iter002 = 6`) | **Pare**: produção não está no estado que o repositório supõe |

**1.2 Qual código está publicado na Vercel (conferência visual).** Vercel → projeto do site → *Deployments* → a linha marcada *Production* → anote o **commit** (7 caracteres). O `main` remoto passou a conter o código da ITER-002 em 2026-12-01 (merge do PR #29, `34a5e17`). Se a Vercel publica o `main` automaticamente (**não verificado**; a evidência V-01 sugere que sim), o app da ITER-002 pode já estar no ar **sem** as migrations dela. Nesse caso o runbook da ITER-002 descreve os sintomas (linha "App novo + banco antigo": lançamento manual e revisão respondem erro). Informe o commit ao @devops antes de seguir.

**1.3 Decisão de janela (com o @devops).**

- **Caminho A (preferido):** se `iter002 = 0`, aplique primeiro a ITER-002 **pelo runbook dela, em janela própria**, a partir de um commit do `main` **anterior** ao merge da ITER-003, com as pré e pós-checagens dela. Depois volte aqui com `iter002 = 6`. Assim cada janela tem um só conjunto de mudanças e um rollback simples. Ao seguir aquele runbook, **pule** o item "Backup" da pré-checagem dele: no plano Free não há backup acessível pelo painel (STATUS S-05); guarde em vez disso as saídas das pré-checagens (só contagens).
- **Caminho B (mesma janela):** se o dono preferir uma janela só, rode as pré-checagens das seções 1 e 3 (até antes da "Ordem de aplicação") do runbook da ITER-002 **além** das deste runbook. Ajustes que valem nesse caso:
  - no passo 5, a lista de pendentes terá **13** migrations, não 6 (o runbook da ITER-002 diz "só essas 6"; aqui o esperado são as 13: 6 da ITER-002 + 7 da ITER-003);
  - nos passos 6 e 7, **inverta a ordem**: Edge Function primeiro (leva cerca de 1 minuto) e o app logo depois, como exige a tabela de compatibilidade do runbook da ITER-002 ("suba a Edge Function antes do app");
  - depois do passo 7, rode também a verificação pós-aplicação da ITER-002 (seção 3 dela).
- `iter002 = 6`: siga direto para o passo 2.

---

## 2. Pré-checagens (somente leitura)

**2.1 Pacote da ITER-000.** Rode `06`, `07` e `08` como na seção 3 do runbook [`iter-000-conferencia-producao.md`](iter-000-conferencia-producao.md). Compare com `docs/STATUS.md` (P-04 a P-10.b): nada pode ter mudado de forma inesperada. Em especial, `P-08.3` (clínicas ativas sem `clinic_admin`) deve dar `1`, o que o passo 3 resolve.

**2.2 Verificador da ITER-003.** Rode `09-iter003-blindagem.sql` (destaque entre os marcadores). A saída tem uma linha por checagem.

| Checagem | Esperado antes | Se não for |
|---|---|---|
| **I3-01** policies de `storage.objects` e helper de storage = aprovados | `nenhuma divergencia`, status `OK` | **Pare.** As migrations M1 e M7 comparam o texto completo das duas policies aprovadas (`reserved_upload_laudos`, `reserved_read_laudos`) e a M7 também a assinatura do helper `private.can_access_reserved_laudo_object` (corpo, `SECURITY DEFINER`, `search_path`, EXECUTE); qualquer policy extra, ausente, com texto diferente ou helper diferente **aborta o `db push`**. O resultado traz só nomes, com prefixo `unexpected:`, `missing:`, `altered:` ou `rls_disabled:`. Não mexa na policy pelo painel: chame o @data-engineer |
| **I3-02** policies em outras tabelas do schema `storage` | `nenhuma` | **Pare** e chame o @data-engineer (não aborta a migration, mas é regra do D2) |
| **I3-03** clínicas ativas sem `clinic_admin` | `1 de 1 ativas`, status `FALHA` (é o PROD-2) | Valor **esperado** antes do passo 3. Se for outro número, pare |
| **I3-04** linhas acima dos limites de tamanho | `nenhuma`, status `OK` | **Pare.** A migration M3 abortaria. O resultado mostra só `tabela.coluna=quantidade`. Os registros são corrigidos pelo app, não por SQL |
| I3-05 | `0 de 6` ou `6 de 6` (igual ao passo 1) | Pare se diferente do passo 1 |
| I3-06 | `0 de 7` | Pare |
| I3-07 | lista de privilégios de escrita direta (status `INFO`) | Informativo: a M5 os remove |
| I3-08, I3-09, I3-10, I3-10b | `0` | Informativo |
| I3-11, I3-12, I3-13 | `sim`, `sim`, `existe=1, publico=1, objetos=0` (estado de P-09/S-06) | Informativo (passo 11). Se I3-13 mostrar `objetos` > 0, anote: o passo 11.2 vai parar |
| I3-14, I3-15 | nomes de objetos que dependem dos itens do legado | Anote para o passo 11.1 |

**2.3 Bloco complementar.** Rode o `SELECT` do bloco **P2** de `iter-003-producao.sql`.

| Coluna | Esperado antes do passo 3 | Se não for |
|---|---|---|
| `clinicas_ativas` | `1` | Pare |
| `ativas_sem_admin` | `1` (vai a `0` no passo 3) | Pare se for outro valor |
| `recepcao_ativas` | qualquer | Informativo: contas `recepcao` perdem a escrita direta de tutor/paciente pela Data API (consequência da decisão D1; o app nunca aceitou `recepcao` nessas telas) |
| `policies_storage_objects` | `2` | Pare (confere com I3-01) |
| `helper_storage_existe` | `true` | Pare |
| `clinical_actor_role_existe` | `true` se a ITER-002 já foi aplicada; `false` se ela vem no mesmo push (caminho B) | Pare se for `false` com `iter002 = 6` |
| `tabela_rate_limit_anonimo_ja_existe`, `rpc_create_tutor_ja_existe` | `false` | Pare |

**Critério para seguir:** I3-01, I3-02 e I3-04 `OK`; I3-03 = `1 de 1`; tabela 2.3 conforme. Cole as saídas (só contagens e nomes de objetos) na conversa.

---

## 3. 🔒 PROD-2: promover o dono a `clinic_admin` (decisão D14)

**Por quê agora.** A migration M2 cria a regra "clínica ativa exige pelo menos um `clinic_admin` ativo". Ela não aborta o push, mas depois dela qualquer alteração na clínica ou nas memberships de uma clínica sem admin passa a falhar. Por isso o admin vem **antes** do `db push`. Promover continua possível depois da M2 (está provado no teste `active_clinic_admin_test.sql`), caso a ordem precise ser refeita.

**O que muda:** uma linha de `clinic_memberships`, papel `vet` → `clinic_admin`, na mesma clínica, para a membership **já ativa** do dono. Nada é criado. A decisão D14 (qual membership) é do dono; o esperado é a do próprio dono.

**3.1 Obter os dois identificadores (só na tela, não salvar, não colar na conversa).**
- `<OWNER_USER_ID>`: *Authentication* → *Users* → a sua conta → copie o **User UID**.
- `<CLINIC_ID>`: *Table Editor* → tabela `clinics` → há uma linha só (P-08) → copie a coluna `id`.
  (O bloco P3 diz que o `clinic_id` sai da "consulta 08"; a `08` não devolve IDs, por desenho. Use o Table Editor.)

**3.2 Executar.** Cole o bloco **P3** inteiro no SQL Editor. Substitua `<CLINIC_ID>` e `<OWNER_USER_ID>` (mantenha as aspas simples). Destaque **do `BEGIN;` até o `COMMIT;`** e rode.
- A guarda do bloco exige que **exatamente uma** linha mude; se não, ele dá erro `prod2_membership_vet_ativa_nao_encontrada` ou `prod2_clinica_nao_ativa` e **nada é gravado** (a transação inteira é desfeita).
- Como o editor mostra só o último comando, a contagem intermediária do bloco não aparece na tela. A conferência é o item 3.3.
- Depois de rodar, **apague os identificadores do editor** (feche a aba sem salvar a query).

**3.3 Conferir.** Rode de novo o `SELECT` do bloco **P2** e a linha I3-03 do `09`.

| Item | Esperado | Se não for |
|---|---|---|
| `ativas_sem_admin` (P2) | `0` | Pare. Volta: rollback abaixo |
| I3-03 | `0 de 1 ativas`, `OK` | Pare |
| `08` P-08.2 (opcional) | `clinic_admin` ativo = 1; `vet` ativo = 1 | Informativo |

**Rollback do passo 3** (só antes do passo 5, ou depois dele se houver outro admin ativo): o `UPDATE` comentado no fim do bloco P3, com os mesmos dois identificadores. Depois da M2, rebaixar o último admin é recusado por desenho.

> **Revisão @devops:** o bloco P3 foi escrito para conferir a contagem e então decidir entre `COMMIT` e `ROLLBACK`, mas o SQL Editor não mantém transação aberta entre execuções. A segurança vem da guarda de "exatamente 1 linha" e da conferência 3.3. Sugestão ao @data-engineer (sem bloquear): mover a conferência `ativas_sem_admin = 0` para dentro do `DO`.

---

## 4. 🔒 Variáveis de ambiente, ANTES dos deploys

Variáveis da Vercel só valem para deploys **feitos depois** de salvas. Por isso este passo vem antes do 6. Cadastre os valores **direto no painel**; não copie valores para arquivo, chat ou ticket.

### 4.1 Vercel → projeto do site → *Settings* → *Environment Variables*

Ambiente: **Production**, e também **Preview** onde a coluna "Ambientes" disser.

| Variável | Ambientes | Ação | Valor / regra | Se faltar ou estiver errada |
|---|---|---|---|---|
| `RATE_LIMIT_IP_PEPPER` | Production **e** Preview | **criar** (nova), **antes** do deploy | Segredo **só do servidor**: o nome nunca pode começar com `NEXT_PUBLIC_`. **Pelo menos 32 caracteres** (`MIN_RATE_LIMIT_PEPPER_LENGTH` em `web/src/lib/distributed-ip-rate-limit.ts`). Gere no terminal do dono com `openssl rand -hex 32` (64 caracteres) e cole direto no painel; use valores **diferentes** em Production e Preview. Trocar o valor depois só zera as janelas de contagem (efeito de 60 s) | Sem ela, ou com menos de 32 caracteres, `/auth/callback` (login com Google e retorno de links) e `/auth/confirmar/verificar` (botão do link de e-mail) respondem **503** (falha fechada; evento `distributed_rate_limit_unavailable`, código `RATE_LIMIT_PEPPER_MISSING`) |
| `CSP_REPORT_ONLY` | Production (Preview opcional) | **criar** com valor `1` | Fase de transição da CSP (D12). Sai no passo 8.4. Enquanto existir em Production, o app emite a cada 15 min o aviso `csp_report_only_active` (log `warn`, alerta `high` no `/api/health/security`; revisão adversarial ADV-05): **esperado** até o 8.4, esquecimento depois dele | Sem ela, a CSP nova já entra imposta no primeiro deploy (sem a fase de observação) |
| `SUPABASE_SERVICE_ROLE_KEY` | Production e Preview | **só conferir** que existe (não mudar; rotação é o passo 10) | Com a ITER-003 ela passa a ser exigida **também** pelas rotas de autenticação (contador sem login) e pelas de tutor/paciente (gravação pelas funções novas) | Ausente: rotas de autenticação respondem **503**; salvar tutor/paciente responde **500**. Chave errada/sem permissão: salvar tutor/paciente responde 500 e gera o evento crítico `privileged_rpc_denied` |
| `NEXT_PUBLIC_SUPABASE_URL` | Production | **só conferir** | deve ser exatamente `https://<ref-de-produção>.supabase.co` (ref em `docs/STATUS.md`, S-01), sem barra no fim | A CSP passa a liberar só esse host exato. Valor inválido ⇒ a CSP sai **sem** o Supabase ⇒ login e `/lab` param de funcionar |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production | **só conferir** que existe | — | — |
| `CRON_SECRET` | Production | **só conferir** | pelo menos 32 caracteres (regra já usada pelos crons) | crons e o teste de alerta do passo 9 respondem 503 |
| `NEXT_PUBLIC_CAPTCHA_PROVIDER`, `NEXT_PUBLIC_CAPTCHA_SITE_KEY` | — | **não criar agora** | só no passo 8.3, se o dono decidir D7 | Sem elas o captcha fica dormente (comportamento atual) |
| `VERCEL`, `VERCEL_ENV` | (sistema) | **não criar**; só conferir a premissa do 4.4 | A Vercel as define sozinha. O app usa `VERCEL=1` para confiar no IP do visitante e `VERCEL_ENV` na CSP | ver 4.4 |

Nenhuma outra variável nova foi criada pelos blocos 2a e 2c (registro do @dev na story, conferido por `grep` em `web/src` em 2026-12-02).

### 4.2 Supabase → *Edge Functions* → *Secrets* (conferir ANTES do passo 7)

| Segredo | Ação | Por quê |
|---|---|---|
| `SUPABASE_ANON_KEY` | **conferir que aparece na lista**. Normalmente a plataforma a injeta sozinha em toda Edge Function (**não verificado** neste projeto). Se não aparecer: **pare** e combine com o @devops cadastrá-la (valor = a chave pública *anon* do projeto, colada só no painel) antes do passo 7 | Agora é **obrigatória**: sem ela, toda análise de laudo por IA responde **503** (antes, a função pulava o contador e seguia) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | conferir que aparecem | já usados hoje |
| `GEMINI_API_KEY`/`GEMINI_MODEL` ou `OPENAI_API_KEY`/`OPENAI_MODEL`, `PARSE_LAUDO_EXTRA_ORIGINS`, `PARSE_LAUDO_INTERPRETATION` | sem mudança | — |

A função não ganhou nenhum segredo novo na ITER-003 (registro do @dev; `Deno.env.get` conferido em `supabase/functions/parse-laudo/` em 2026-12-02).

### 4.3 O que **nunca** vai para variável do app

O `secret` do captcha (D7) e a senha do SMTP (D9) vão **só** para o painel do Supabase Auth (passo 8). Os nomes `SUPABASE_AUTH_CAPTCHA_SECRET` e `SUPABASE_AUTH_SMTP_PASSWORD` que aparecem em `supabase/config.toml` servem só ao ambiente local.

### 4.4 Premissa do IP do visitante (fazer ANTES do dia da janela)

O contador de tentativas sem login separa os visitantes pelo IP, guardando só um código derivado dele (HMAC com o pepper), nunca o IP. O código (`web/src/lib/client-ip.ts`) só confia no IP quando roda na Vercel (`VERCEL=1`) e, ali, lê **apenas** o cabeçalho `x-real-ip`, que a borda da Vercel preenche com o IP real de quem conectou. Essa premissa **não foi verificada** na documentação da Vercel (o acesso estava bloqueado na sessão do @dev).

**Sintoma se a premissa falhar:** todos os visitantes caem no mesmo "balde", e a produção registra o evento crítico `client_ip_unresolved` (sem IP; runbook de alertas §4 item 8; revisão adversarial ADV-04). Endereços IPv6 são agrupados pelo prefixo /64 (um assinante = um balde), IPv4 pelo endereço inteiro. O site inteiro passa a ter um limite global de **10 confirmações de link de e-mail por minuto** (`/auth/confirmar/verificar`) e **20 retornos de login por minuto** (`/auth/callback`, usado pelo login com Google e pelos links). Com 2 veterinários isso dificilmente aparece; com mais usuários, aparece como "Too many requests" (HTTP 429) para quem não abusou. Os limites em memória de crons e de `/api/health` usam o mesmo resolvedor e também ficariam globais por servidor.

Conferência (o @devops conduz; o dono só precisa de dois aparelhos em **redes diferentes**, por exemplo o computador no Wi-Fi e o celular no 4G, com o Wi-Fi desligado):
1. Vercel → *Settings* → *Environment Variables*: a opção de expor as variáveis de sistema (*Automatically expose System Environment Variables*) está **ligada** (nome do menu: **não verificado**). Sem ela, `VERCEL` pode não existir em tempo de execução.
2. Onde conferir: um deploy de **Preview** do PR, **somente se** o Preview usar um banco Supabase que já tenha a M6 (se o Preview aponta para o banco de produção, que ainda não tem a M6, a rota responde 503 e a conferência não serve). Nesse caso, faça a conferência em produção **logo depois do passo 6**. Previews com proteção de acesso da Vercel exigem estar logado na Vercel no navegador.
3. No computador (rede 1), abra um link de confirmação **inválido** do próprio site, por exemplo `https://<endereço-do-deploy>/auth/confirmar?token_hash=teste&type=recovery`, e clique no botão **11 vezes em menos de 1 minuto** (volte à página a cada vez). Esperado: da 1ª à 10ª, a página de "link expirado/inválido"; na **11ª**, "Too many requests". Nada é gravado além do contador (só códigos derivados). As 10 tentativas inválidas geram 10 eventos `auth_confirm_failed`, que atingem o limiar desse alerta (passo 9) se ele já estiver ligado: avise antes quem recebe o alerta.
4. Ainda dentro do mesmo minuto, no celular (rede 2), faça o mesmo **uma vez**. Esperado: a página de "link expirado/inválido", **não** "Too many requests". Se der "Too many requests", a premissa falhou: **pare** e avise o @devops (não abre brecha de segurança, mas transforma o limite em global; vira story de correção antes de ampliar o uso).
5. Opcional, com o @devops: forjar o cabeçalho (`curl -X POST -H "x-real-ip: 203.0.113.<n>" -H "Origin: https://<endereço-do-deploy>" …` com `n` diferente a cada chamada). Esperado: **429 na 11ª** mesmo assim (a Vercel ignora o valor enviado pelo cliente).

**Critério para seguir:** `RATE_LIMIT_IP_PEPPER` salva em Production e Preview; `CSP_REPORT_ONLY` salva em Production; conferências 4.1 e 4.2 OK; 4.4 feita em Preview com resultado esperado, ou marcada para logo depois do passo 6.

---

## 5. 🔒 `supabase db push`

**O que sobe** (nenhuma migration escreve dado; todas só mudam estrutura):

| # | Migration | O que faz | Para o `db push` se… |
|---|---|---|---|
| M1 | `20261202120000_iter003_storage_policy_preflight.sql` | Função que compara as policies de `storage.objects` com a lista aprovada; **aborta** se houver diferença | erro `storage_policy_drift` (DETAIL com os nomes) |
| M2 | `20261202120100_iter003_active_clinic_requires_admin.sql` | Regra "clínica ativa exige `clinic_admin`" (trigger adiável) | — (não aborta sobre dado existente) |
| M3 | `20261202120200_iter003_tenant_text_limits.sql` | 20 limites de tamanho de texto (`CHECK`) nas 5 tabelas | erro `check_violation` (linha acima do limite) |
| M4 | `20261202120300_iter003_tutores_pets_write_rpc.sql` | Funções `create_tutor`, `update_tutor`, `create_pet`, `update_pet`, só para o servidor | — |
| M5 | `20261202120400_iter003_revoke_direct_writes.sql` | **Fecha a escrita direta** em `tutores`, `pets`, `triagens`, `follow_ups`, `colaboradores` | — |
| M6 | `20261202120500_iter003_anonymous_rate_limit.sql` | Contador de tentativas sem login (só hashes, nunca IP) e escopo novo do contador com login | — |
| M7 | `20261202120600_iter003_adversarial_review_fixes.sql` | Correções da revisão adversarial: regra de admin resistente a corrida em `REPEATABLE READ` (tabela de guarda `private.clinic_admin_guard`), drift de storage sem ignorar espaço dentro de literal e conferindo o helper, nome obrigatório invisível recusado, `unknown_field` sem eco da chave | erro `storage_policy_drift` (mesmo resultado da I3-01 na pré-checagem) |

Locks: todos breves; as tabelas são pequenas (operação piloto, STATUS §2). Mesmo assim, use a janela de baixo uso do passo 6.

**5.1 Avisar os usuários.** São 2 veterinários (P-08). Peça que não cadastrem nem editem tutor/paciente e não enviem laudo durante a janela (estimativa: 15 minutos).

**5.2 Comandos (terminal do dono, na raiz do repositório, CLI do Supabase 2.107.0, a mesma do CI):**

```bash
git fetch origin
git checkout <commit-aprovado-do-PR>      # o @devops informa o hash
supabase link --project-ref <ref-de-produção>
supabase migration list                    # confere o que está pendente
supabase db push --dry-run                 # mostra o que seria aplicado, sem aplicar
```

Esperado no `--dry-run`: **7** migrations (`20261202120000` a `20261202120600`) ou **13** no caminho B do passo 1 (as seis `20261201…` antes). Qualquer outra lista: **pare**.

```bash
supabase db push
```

- A senha do banco é digitada só pelo dono.
- **Se a M1 ou a M7 abortarem** (`storage_policy_drift`) ou **a M3 abortar** (`check_violation`): a migration que falhou é desfeita por inteiro; as anteriores a ela ficam aplicadas. **Não faça o passo 6.** Rode o `09` de novo (I3-01, I3-04, I3-06), cole o resultado e chame o @data-engineer. As migrations anteriores à M4 não mudam o comportamento do app atual (só acrescentam verificação e limites iguais aos das telas).
- **Se o push parar numa migration da ITER-002** (caminho B): siga o runbook da ITER-002 para esse caso.

**5.3 Conferência rápida.** Linhas I3-05 a I3-10 do `09`: I3-06 = `7 de 7`; I3-07 = `nenhum`; I3-08 = `2`; I3-09 = `20`; I3-10 = `5`; I3-10b = `2`. Siga **imediatamente** para o passo 6.

---

## 6. 🔒 Deploy do app, IMEDIATAMENTE depois do `db push`

**Por que não pode esperar.** A M5 fecha a escrita direta e o app atual grava tutor e paciente por esse caminho. Entre o fim do `db push` e o fim do deploy:

- **Sintoma:** "Salvar" em cadastro ou edição de tutor/paciente mostra erro. **Nenhum dado é corrompido ou perdido**: a gravação simplesmente é recusada. O resto do app funciona.
- Fazer o deploy **antes** do push também não serve: o app novo chamaria funções que ainda não existem (mesmo sintoma) e as rotas de link de e-mail chamariam um contador que ainda não existe (resposta 503).
- **Escolha de horário:** fora do expediente da clínica (noite ou fim de semana), combinado com os 2 veterinários. O tempo de janela é o tempo de build da Vercel (alguns minutos).

**6.1 Executar.** O PR aprovado é mesclado no `main` (pelo dono no GitHub, ou pelo @devops se o dono autorizar na conversa). A Vercel publica o `main` em produção (publicação automática a partir do `main`: **não verificada**; se não acontecer em 2 minutos, Vercel → *Deployments* → deploy do commit mesclado → *Promote to Production*).

**6.2 Conferir (sem dado real):**
1. Vercel → *Deployments*: o deploy *Production* é o commit mesclado, status *Ready*.
2. Abrir o site e entrar em `/lab` com a conta do dono: a lista de pacientes abre.
3. **Recomendado:** cadastrar um tutor e um paciente **sintéticos** (por exemplo, nome "TESTE RUNBOOK", sem CPF, telefone fictício) e editar o paciente. Isso prova o caminho novo de gravação. Depois, marque o paciente como `inativo`. (Esses registros ficam no banco: o app não apaga cadastros. Se o dono preferir não criar, registre "gravação não testada" nas evidências.)
4. Abrir `/auth/confirmar` sem parâmetros: a página carrega (não precisa fazer nada nela).
5. Testar o contador sem login: abrir `https://<domínio-do-site>/auth/confirmar?token_hash=teste&type=recovery` e clicar no botão **uma vez**. Esperado: página de link expirado/inválido. Se aparecer "Service unavailable" (HTTP 503), o pepper (4.1) ou a service role faltam no ambiente Production: corrija no painel e faça *Redeploy* (a janela continua aberta até isso).
6. Se a conferência 4.4 não pôde ser feita em Preview, faça-a agora, em produção.

---

## 7. 🔒 Deploy da Edge Function `parse-laudo`

No caminho B do passo 1, este passo vem **antes** do 6.

```bash
supabase functions deploy parse-laudo --project-ref <ref-de-produção>
```

- Antes do deploy: conferência 4.2 (`SUPABASE_ANON_KEY` presente). Sem ela, **toda** análise por IA responde 503.
- Mudança da ITER-003 na função (AC19): a decisão do contador saiu para a função pura `decideDistributedRateLimit` em `supabase/functions/parse-laudo/contracts.ts`. Se `SUPABASE_ANON_KEY` faltar, se o contador `consume_clinical_rate_limit` devolver erro ou exceção, ou se a resposta vier vazia ou malformada, a função registra `[parse-laudo] event=distributed_rate_limit_unavailable` e responde **503** com mensagem genérica ("Serviço temporariamente indisponível…"), **antes** de ler o pedido, de procurar o laudo, de reservar a cota (`claim_laudo_ia`), de baixar o PDF e de chamar o provedor de IA. Antes, ela seguia em frente sem limite. Nenhuma cota é consumida nesse caso.
- O limite continua 5 análises por minuto por usuário (`laudo_ai_parse`), mais o limite local por instância.
- `verify_jwt = true` continua (conferido por `npm run check:edge`).

**Conferir:** Supabase → *Edge Functions* → `parse-laudo` → a versão tem a data de hoje. Em *Logs*, depois de uma leitura por IA de um PDF **sintético** (opcional; consome 1 análise da cota): nenhum `event=distributed_rate_limit_unavailable` nem `event=missing_backend_configuration`.

**Fim da janela obrigatória.** Avise os veterinários que podem voltar a usar o sistema.

---

## 8. 🔒 Painel do Supabase Auth (só depois do passo 6)

**Antes de mudar qualquer valor, anote o valor atual** (só valores de configuração, nunca segredos) numa nota fora do repositório. É o que permite voltar atrás. Para os templates, copie o texto atual de cada um para um arquivo local fora do repositório.

### 8.1 Obrigatório (decisão D5, já tomada)

| Onde (Supabase → *Authentication*) | Ajuste | Valor |
|---|---|---|
| *Sign In / Providers* → *Email* | Confirmar e-mail (*Confirm email*) | **ligado** (S-04 diz que já está; conferir) |
| *Sign In / Providers* → *Email* | Troca de e-mail e de senha seguras (*Secure email change*, *Secure password change*) | **ligadas** |
| *Sign In / Providers* → *Email* | Expiração do link/OTP de e-mail (*Email OTP Expiration*) | **1800** segundos (30 minutos) |
| *Policies* ou *Sign In / Providers* → senha | Tamanho mínimo da senha | **10** |
| idem | Requisitos da senha | **letras minúsculas, maiúsculas e dígitos** (equivale a `lower_upper_letters_digits`) |
| *URL Configuration* → *Site URL* | endereço do site | `https://<domínio-do-site>`, exatamente o domínio que os usuários usam (com ou sem `www`, conforme a Vercel), sem barra no fim |
| *URL Configuration* → *Redirect URLs* | lista de retorno permitida | `https://<domínio-do-site>/auth/callback` e `https://<domínio-do-site>/auth/confirmar`; **remover** `localhost`, `127.0.0.1` e curingas amplos como `/**` ou `*.vercel.app` |
| *Rate Limits* | limite de e-mails | **não aumentar** antes do SMTP próprio (8.3, D9) |

Efeito para os usuários (avise os veterinários): senhas **novas ou trocadas** passam a exigir 10 caracteres com maiúscula, minúscula e dígito; links de e-mail valem 30 minutos. Se as senhas atuais continuam valendo até a próxima troca: **não verificado** (comportamento do Supabase Auth).

Redirect com parâmetro: o login com Google envia `…/auth/callback?next=…`. Se a lista exata recusar esse endereço (**não verificado**), o Supabase devolve o usuário à *Site URL* e o app ainda conclui o login (o proxy encaminha o `code` para o callback), só sem voltar à página de origem. Se isso incomodar, troque a entrada por `https://<domínio-do-site>/auth/callback*`, nunca por `/**`.

**Templates de e-mail** (*Emails* → *Templates*), **só depois do passo 6**: nunca o contrário, porque o link novo aponta para `/auth/confirmar`, que só existe no app novo. Para cada um, o assunto é o do `supabase/config.toml` e o corpo é o conteúdo do arquivo, no commit aprovado:

| Template no painel | Arquivo | Assunto |
|---|---|---|
| *Confirm signup* | `supabase/templates/confirmation.html` | Confirme seu e-mail — Vet do Rim |
| *Reset password* | `supabase/templates/recovery.html` | Redefina sua senha — Vet do Rim |
| *Magic link* | `supabase/templates/magic_link.html` | Seu link de acesso — Vet do Rim |
| *Invite user* | `supabase/templates/invite.html` | Convite de acesso — Vet do Rim |
| *Change email address* | `supabase/templates/email_change.html` | Confirme a alteração de e-mail — Vet do Rim |

Links antigos, já enviados com o formato `/auth/callback?token_hash=…`, continuam funcionando: o app novo os leva à mesma página de confirmação (AC18).

**Teste (dono, com a própria conta):** em `/auth/recuperar-senha`, peça a recuperação. O e-mail chega com o assunto novo; o link abre uma página com um **botão**; só ao clicar o link é consumido e aparece a tela de nova senha. Defina uma senha que atenda à regra nova. Esperado: entra normalmente. Se o link disser "expirado" logo ao abrir, **pare**: o template ainda aponta para o formato antigo ou o deploy não é o novo.

### 8.2 Opcional: proteção contra senha vazada (decisão D8)

Onde: *Authentication* → *Policies*/*Password security* → "impedir senhas vazadas" (*Prevent use of leaked passwords*). Disponibilidade no plano Free: **não verificada**.
- Disponível e o dono decide ligar: ligue e registre "ativa".
- Indisponível: registre em `docs/STATUS.md` §4 "D8: indisponível no plano atual; risco aceito pelo dono, mitigado pela regra de senha (D5)".
- **Se não decidir agora, pule.** Nada no código depende disso.

### 8.3 Opcional: captcha (D7) e SMTP próprio (D9)

**Captcha (D7: Turnstile ou hCaptcha).** Se não decidir agora, pule: o código fica dormente e nada muda. Se decidir, a ordem importa (captcha ligado no Supabase antes de o app enviar o token derruba login, cadastro e recuperação):
1. Criar a conta no provedor escolhido e obter a **chave pública** (*site key*) e o **segredo** (*secret*).
2. Vercel (Production): `NEXT_PUBLIC_CAPTCHA_PROVIDER` = `turnstile` ou `hcaptcha`, e `NEXT_PUBLIC_CAPTCHA_SITE_KEY` = chave pública. As duas juntas, ou nenhuma. São gravadas no build: faça **Redeploy** do deploy de produção.
3. Conferir no site: login, cadastro e recuperação mostram o desafio. O Supabase ainda não exige o token: o login continua funcionando (que o Auth ignore o token enquanto o captcha está desligado: **não verificado**; teste com a conta do dono).
4. Supabase → *Authentication* → *Attack Protection* → ligar captcha, escolher o mesmo provedor, colar o **secret** (só ali).
5. Testar login, cadastro (conta de teste) e recuperação. Falhou: desligue o captcha no painel primeiro, depois remova as duas variáveis e faça redeploy.

A CSP libera os domínios do provedor só quando as variáveis existem (já está no código). Captcha com chave real **não foi testado** em navegador (pendência registrada pelo @dev).

**SMTP próprio (D9).** Se não decidir agora, pule: os e-mails continuam saindo pelo servidor padrão do Supabase, com limite baixo de envio.
1. Escolher o provedor e o domínio remetente.
2. **Pré-requisito no DNS do domínio:** registros SPF, DKIM e DMARC indicados pelo provedor; confirmar no painel do provedor que estão válidos.
3. Supabase → *Authentication* → *Emails* → *SMTP Settings*: host, porta, usuário, remetente e senha (a senha só ali).
4. Testar com a recuperação de senha do 8.1.
5. Só **depois** de o envio funcionar: em *Rate Limits*, elevar o limite de e-mails para um valor moderado combinado com o @devops. Nunca antes do SMTP próprio.

### 8.4 CSP: transição → imposta

O primeiro deploy saiu com `CSP_REPORT_ONLY=1`: a política nova só **relata** violações, sem bloquear.
1. No navegador (computador), abra o console (tecla F12 → aba *Console*) e visite: `/`, `/blog`, uma página de `/ferramentas`, `/auth/login`, `/auth/cadastro`, e `/lab` depois do login, incluindo a tela de envio de laudo (a leitura local de PDF e de foto usa WebAssembly).
2. Esperado: **nenhuma** mensagem com "Content Security Policy" ou "Content-Security-Policy-Report-Only".
3. Sem mensagens: Vercel → *Environment Variables* → **apague** `CSP_REPORT_ONLY` → *Deployments* → *Redeploy* da produção. Repita o item 1: as páginas funcionam e o console continua limpo.
   Conferência do cabeçalho real (somente leitura): `curl -sI https://<domínio-do-site>/ | grep -i '^content-security-policy'`. Esperado: **uma** linha `Content-Security-Policy` com `'nonce-…'` em `script-src` e **sem** `'unsafe-inline'` em `script-src` (o `'unsafe-inline'` de `style-src` é esperado), e nenhuma linha `Content-Security-Policy-Report-Only`. O aviso `csp_report_only_active` para de aparecer no log drain em até 15 min.
4. Com mensagens: copie só o nome da diretiva (por exemplo `script-src-elem`) e o domínio bloqueado para o @devops; mantenha a transição e abra story de correção.

Custo aceito pelo dono (D12): as páginas públicas deixam de ser estáticas e passam a ser geradas a cada visita (registro do @dev: 16 páginas). Se o site ficar lento ou o uso da Vercel subir, avise o @devops.

---

## 9. 🔒 Log drain e alerta (decisão D11)

Hoje os eventos de segurança só ficam no log de cada servidor da Vercel e somem em pouco tempo. O alerta real exige mandar esses logs a um serviço que conta eventos e avisa o dono (*log drain*). **Se o dono não decidir D11 agora, pule este passo**: os eventos continuam sendo registrados, sem alerta.

**9.1 Decidir (dono):** o serviço de destino (conta, custo, quem recebe o aviso: e-mail ou celular). Disponibilidade de *Log Drains* no plano atual da Vercel: **não verificada** (pode exigir plano pago). Log drain do Supabase (logs da Edge Function): **não verificado** no plano Free.

**9.2 Configurar:** Vercel → *Settings* → *Log Drains* (ou *Drains*) → adicionar o destino, ambiente **Production**, fontes das funções/rotas do app. As credenciais do destino ficam só no painel da Vercel e no destino.

**9.3 Regras de alerta:** no destino, uma regra por evento conforme a tabela da seção 5 de [`observabilidade-alertas-seguranca.md`](observabilidade-alertas-seguranca.md) (texto a procurar, limiar em 15 minutos, severidade). Os eventos da Edge Function (`[parse-laudo] event=…`) só chegam se houver drain do Supabase; sem ele, o dono confere *Edge Functions* → `parse-laudo` → *Logs* uma vez por semana procurando `distributed_rate_limit_unavailable`.

**9.4 Teste ponta a ponta (obrigatório depois de ligar o alerta):**
1. No navegador, abra **6 vezes seguidas** `https://<domínio-do-site>/api/cron/keep-alive` (sem estar logado e sem segredo). Cada abertura deve mostrar uma resposta de "não autorizado" (HTTP 401). Isso gera 6 eventos `cron_auth_failed`, acima do limiar de 5 em 15 minutos. Nada é executado no banco.
2. Esperado: o alerta "cron_auth_failed" chega ao destino escolhido em poucos minutos.
3. Registre: "alerta recebido: sim/não; minutos até chegar". Não chegou em 30 minutos: confira a regra no destino com o @devops.

---

## 10. 🔒 Keep-alive: tirar a service role do GitHub e rotacionar a chave (decisão D13)

**10.1 Confirmar o workflow novo.** Depois do merge (passo 6): GitHub → aba *Actions* → *Supabase Keep-Alive* → *Run workflow*. Esperado: verde. O workflow novo usa só `CRON_SECRET` (e `SITE_URL`, se existir) e chama o site, que faz a consulta real ao banco.

**10.2 Remover o segredo.** GitHub → *Settings* → *Secrets and variables* → *Actions* → `SUPABASE_SERVICE_ROLE_KEY` → *Remove*. **Não remova** `CRON_SECRET`. Rode o workflow de novo: verde. Vermelho: confira `CRON_SECRET` (mesmo valor da Vercel); não recoloque a service role.

**10.3 Rotacionar a service role (D13; IRREVERSÍVEL depois de revogar a antiga).** A chave antiga esteve guardada no cofre cifrado do GitHub, sem indício de vazamento; a rotação é preventiva. **Se não decidir agora, pule.**

Quem usa a service role hoje (conferido no repositório):
- Vercel, variável `SUPABASE_SERVICE_ROLE_KEY` (servidor do app: `web/src/lib/supabase/service.ts`, usado pelas rotas de tutor/paciente, pelo contador das rotas de autenticação e pelos crons, e a rota de keep-alive), em Production **e** Preview;
- Edge Function `parse-laudo` (segredo padrão `SUPABASE_SERVICE_ROLE_KEY`, injetado pela plataforma);
- **possivelmente** o projeto legado na Vercel (mesmo banco, S-02): confira no passo 11.3 se ele tem variáveis do Supabase (só se existem, não os valores);
- qualquer `.env` local do dono.

Ordem segura (nunca revogue a antiga antes de os consumidores usarem a nova):
1. Supabase → *Settings* → *API Keys*: veja qual sistema de chaves o projeto usa (**não verificado**).
   - **Chaves novas** (*secret keys* `sb_secret_…`): crie uma secret key nova. Compatibilidade da versão do SDK usada pelo app (`@supabase/supabase-js` 2.105.4) com esse formato: **não verificada**; o @devops confere antes da janela.
   - **Só chaves legadas** (`service_role` em formato `eyJ…`): rotacionar significa trocar o segredo JWT do projeto, o que **troca também a anon key e desloga todo mundo**. Exige atualizar `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` na Vercel e fazer redeploy na mesma hora. Faça só em janela própria, com o @devops.
2. Vercel → `SUPABASE_SERVICE_ROLE_KEY` = chave nova (colada direto no painel) → *Redeploy*.
3. Conferir: Vercel → *Cron Jobs* → `/api/cron/keep-alive` → *Run* → resposta 200; abrir `/lab` e salvar o paciente sintético do 6.2 (chave errada aparece como erro 500 e evento `privileged_rpc_denied`); repetir o item 5 do 6.2 (link inválido → página de link expirado, não 503); uma leitura por IA de PDF sintético (opcional), para a Edge Function.
4. Só então **revogar** a chave antiga no painel do Supabase.
5. Se algo quebrar entre 2 e 4: volte a variável da Vercel para a chave antiga (ainda válida) e redeploy.

---

## 11. 🔒 Passos destrutivos e irreversíveis (decisão D15, confirmação por passo)

Cada item exige uma confirmação própria do dono, escrita na conversa: *"confirmo o passo 11.N, sei que não tem volta"*. Se uma checagem falhar, **pare aquele item**; os outros podem seguir.

Recomendação de ordem: faça o **11.3 (V-02) antes ou na mesma sessão do 11.1**. O banco é compartilhado com o app legado (S-02) e a hipótese mais provável é que o legado tenha recriado a função removida; sem desligar o legado, a remoção pode não durar. Arquive também o repositório legado (decisão #6 do STATUS, feita pelo dono no GitHub → *Settings* → *Danger Zone*).

### 11.1 PROD-3: `public.subscriptions` e `public.current_user_is_admin()` (bloco P9)

1. **Dependências (somente leitura):** rode o `SELECT` do item 9.1 do bloco **P9** e as linhas I3-14 e I3-15 do `09`.
   - Aceitável: `subscriptions_policies` com a policy da própria tabela (some junto com ela); `current_user_is_admin_existe` = `true`; e, se a policy da própria `subscriptions` usar a função, ela aparece em `policies_que_citam_public_current_user_is_admin`; isso também é aceitável, porque o `DROP TABLE` vem antes do `DROP FUNCTION` e leva a policy junto.
   - **Pare** se aparecer qualquer outra coisa: FK de outra tabela (`subscriptions_fks_entrando`), view, policy de **outra** tabela, ou função que cite `subscriptions` ou `current_user_is_admin` (fora a própria). Cole os nomes para o @data-engineer.
2. **Exportar a linha** (não há backup no plano Free, S-05): *Table Editor* → `subscriptions` → *Export* → *CSV*. Guarde o arquivo **fora do repositório** (pasta pessoal). Ele pode conter dado pessoal do legado: não envie a ninguém.
3. **Remover:** o @devops envia na conversa o texto do item 9.3 do bloco P9 **sem os `-- ` do começo das linhas** (é só o SQL do arquivo, sem segredo). Cole no SQL Editor, destaque do `BEGIN;` ao `COMMIT;` e rode. Erro `prod3_subscriptions_tem_fk_entrando` ou "cannot drop … because other objects depend on it": nada foi removido; pare. O Supabase pode avisar "destructive operation": aqui é esperado; confirme.
4. **Conferir:** `09` I3-11 e I3-12 = `nao`, `OK`. Repita o `09` uma semana depois: se a função reaparecer, o legado a recriou (volte ao 11.3).
5. **Volta atrás: não há.** Só recriação manual da tabela a partir do CSV, sem as policies do legado.

### 11.2 PROD-4: bucket público `assets` (bloco P10)

1. Rode o `SELECT` do bloco **P10**. Esperado: `bucket_assets_existe = 1`, `objetos_em_assets = 0`, `policies_citando_assets = 0`. **Objetos > 0 ou alguma policy: pare** (não apague nada).
2. Supabase → *Storage* → `assets` → menu do bucket → *Delete bucket* → confirme o nome. **Nunca** apague por SQL em tabela do schema `storage`.
3. Conferir: `09` I3-13 = `existe=0`, `OK`.
4. Volta atrás: só criar um bucket vazio de mesmo nome (o conteúdo antigo, uma logo, já tinha sido excluído pelo dono, S-06).

### 11.3 V-02: excluir o projeto legado na Vercel

1. Vercel → projeto legado (o nome está em `docs/STATUS.md`, V-02) → conferir: *Settings* → *Domains* **sem** domínio; *Deployments* **sem** implantação *Production*; *Environment Variables*: anote só **se** há variáveis do Supabase (informa o passo 10.3).
2. Tem domínio ou produção: **pare** e avise o @devops.
3. *Settings* → *General* (ou *Advanced*) → *Delete Project* → digite o nome pedido.
4. Conferir: o projeto some da lista; resta só o projeto do site.
5. **Volta atrás: não há** (o código continua no GitHub, arquivado).

---

## 12. Pós-checagens (somente leitura) e conferência no painel

**12.1 Banco.** Rode o `09` inteiro e o `SELECT` do bloco **P5**.

| Item | Esperado |
|---|---|
| I3-01, I3-02, I3-03, I3-04 | `OK` (I3-03 = `0 de 1 ativas`) |
| I3-05 / I3-06 | `6 de 6` / `7 de 7` |
| I3-07 | `nenhum` |
| I3-08 / I3-09 / I3-10 / I3-10b | `2` / `20` / `5` / `2` |
| I3-11, I3-12, I3-13 | `OK` só se o passo 11 foi feito; senão `ATENCAO` (registre como pendente) |
| P5 `storage_drift` | `0` |
| P5 `ativas_sem_admin` | `0` |
| P5 `authenticated_executa_create_tutor`, `anon_executa_rate_limit`, `authenticated_insere_tutores` | `false`, `false`, `false` |
| P5 `janelas_rate_limit_anonimo` | qualquer número (só hashes; informativo) |

**12.2 Advisors de segurança.** Supabase → *Advisors* → *Security Advisor* → *Refresh*. Meta: nenhum aviso. Avisos que podem continuar por decisão do dono (nomes conforme o painel; **não verificados** neste projeto):
- MFA insuficiente: esperado, pela decisão "Sem MFA" (STATUS §4); registre como risco aceito.
- Proteção contra senha vazada desligada: esperado enquanto D8 não for ativada.
- Avisos sobre `public.current_user_is_admin()` ou `public.subscriptions`: esperados enquanto o passo 11.1 não for feito.
Qualquer **outro** aviso: copie só o título e o nome do objeto para o @devops; vira story.

**12.3 Conferência visual (critério de pronto do plano: "itens verificados também no painel de produção").**

| Onde | O que conferir |
|---|---|
| Supabase → *Authentication* | os valores do 8.1 salvos; 5 templates com link `/auth/confirmar`; captcha e SMTP conforme D7/D9 (ou registrados como não ativados) |
| Supabase → *Edge Functions* | `parse-laudo` com a data do deploy |
| Supabase → *Storage* | só o bucket `laudos` (se o 11.2 foi feito) |
| Vercel → projeto do site | deploy de produção = commit mesclado; `RATE_LIMIT_IP_PEPPER` presente; `CSP_REPORT_ONLY` ausente depois do 8.4 (e o `curl -sI` do 8.4 item 3 sem `'unsafe-inline'` em `script-src`); nenhum `csp_report_only_active` nem `client_ip_unresolved` no log drain |
| Vercel → lista de projetos | só o projeto do site (se o 11.3 foi feito) |
| GitHub → *Secrets* de Actions | sem `SUPABASE_SERVICE_ROLE_KEY`; workflow *Supabase Keep-Alive* verde |
| Navegador | login; recuperação de senha pelo link com botão; `/lab` abre; console sem violação de CSP |

---

## 13. Rollback

**Preferência:** corrigir para a frente (story nova). Reverter também exige confirmação do dono.

### 13.1 App e Edge Function (sem tocar no banco)

| O que voltar | Como | Efeito com o banco novo |
|---|---|---|
| Só a CSP | Vercel: criar `CSP_REPORT_ONLY=1` e *Redeploy* | Volta à fase de transição (sem bloquear). Primeiro recurso para problema de página |
| App inteiro | Vercel → *Deployments* → deploy anterior → *Instant Rollback* / *Promote to Production* | **Cadastro e edição de tutor/paciente param** (o app antigo grava direto e a M5 fechou esse caminho), até aplicar o 13.2. Links de e-mail com templates novos dão "página não encontrada" (o app antigo não tem `/auth/confirmar`): volte também os templates (13.3). Por isso app antigo só **junto** com 13.2 e 13.3 |
| Edge Function | `git checkout <commit-anterior> -- supabase/functions/parse-laudo` numa cópia de trabalho e `supabase functions deploy parse-laudo --project-ref <ref-de-produção>` | Volta a seguir em frente quando o contador falha ou falta `SUPABASE_ANON_KEY` (comportamento antigo, falha aberta). Compatível com o banco novo |

### 13.2 Banco: [`iter-003-rollback.sql`](iter-003-rollback.sql)

Aplicado como **migration nova** (copiar para `supabase/migrations/<timestamp>_iter003_rollback.sql`, registrar no manifesto, revisar, PR, `db push`), nunca solto no SQL Editor. Antes, volte o app (13.1). Depois, `09`: I3-07 volta a listar a escrita direta, I3-08 = `0`, I3-10 = `0`, I3-10b = `1`. **Atenção: o rollback reabre a escrita direta pela Data API (achado P1) e a PROD-2 deixa de ser imposta pelo banco**; o arquivo traz também a opção de reverter só a M5. Testado localmente pelo @data-engineer (2026-12-02, também com a M7).

| Migration | Revertida? | O que fica |
|---|---|---|
| M6 contador sem login | sim: funções removidas; `consume_clinical_rate_limit` restaurada | a tabela `private.anonymous_rate_limit_windows` (só hashes, sem acesso de cliente) |
| M5 fechamento da escrita direta | sim: as permissões por coluna voltam | — |
| M4 funções de gravação | sim: removidas | tutores/pacientes gravados por elas (linhas normais) |
| M3 limites de tamanho | **não**, por desenho | os 20 `CHECK` (mesmos limites das telas antigas; não quebram o app antigo) |
| M2 clínica ativa exige admin | sim: triggers e função removidas | — |
| M7 correções da revisão adversarial | sim: as funções que ela substituiu saem com M4/M2/M1; normalizador removido | a tabela `private.clinic_admin_guard` (sem acesso de cliente, sem dado de negócio) |
| M1 verificação de policies | sim: funções removidas | — |

### 13.3 Painel e configuração

| Item | Reversível? | Como |
|---|---|---|
| PROD-2 (passo 3) | sim, enquanto houver outro admin ou antes do passo 5 | `UPDATE` comentado no bloco P3 |
| Valores do Auth (8.1) | sim | colar os valores anotados antes da mudança |
| Templates de e-mail | sim | colar os textos antigos guardados no início do passo 8 |
| Captcha (D7) | sim | desligar no painel **primeiro**, depois remover as variáveis e redeploy |
| SMTP (D9) | sim | desligar o SMTP próprio; antes, voltar o limite de e-mails ao valor anterior |
| Log drain (9) | sim | remover o drain na Vercel |
| Segredo do GitHub (10.2) | tecnicamente sim, mas **não recoloque** (é o objetivo do AC25) | — |
| Rotação da service role (10.3) | **não**, depois de revogar a antiga | só gerar outra chave |
| PROD-3 (11.1) | **não** | recriação manual pelo CSV, sem as policies do legado |
| PROD-4 (11.2) | **não** (conteúdo já estava vazio) | criar bucket vazio |
| V-02 (11.3) | **não** | — |

---

## 14. Evidências a colar em `docs/STATUS.md`

Só contagens, booleanos, nomes de objetos, datas e commits. **Nunca** PII, chaves, e-mails, IDs ou caminhos de arquivo. Só depois desta tabela preenchida os itens de produção (PROD-2, PROD-3, PROD-4, V-02) e a ITER-003 em produção podem ser marcados como encerrados no STATUS.

| ID sugerido | Evidência | Origem | Exemplo do formato |
|---|---|---|---|
| I3-P1 | ITER-002 e ITER-003 antes da janela | passo 1 (P1) | `iter002=0, iter003=0, ultima=20261119120000` |
| I3-P2 | Pré-checagem | passo 2 (`09` I3-01..I3-04; P2) | `I3-01 OK; I3-02 OK; I3-03 1 de 1; I3-04 OK; policies_storage_objects=2` |
| I3-P3 | PROD-2 | passo 3 | `ativas_sem_admin 1→0; clinic_admin ativo=1` |
| I3-P4 | Variáveis criadas/conferidas | passo 4 | `RATE_LIMIT_IP_PEPPER: Production sim, Preview sim; CSP_REPORT_ONLY: sim; SUPABASE_ANON_KEY (função): sim; premissa de IP (4.4): ok / falhou / não testada` (nunca valores) |
| I3-P5 | `db push` | passo 5 | `7 (ou 13) aplicadas; I3-06 7 de 7; I3-08=2; I3-09=20; I3-10=5; I3-10b=2` |
| I3-P6 | Deploy do app | passo 6 | `commit <7 caracteres>; gravação sintética: ok / não testada; link inválido sem 503: ok` |
| I3-P7 | Edge Function | passo 7 | `parse-laudo publicada em <data>` |
| I3-P8 | Auth | passo 8 | `confirmação: on; senha: 10 + requisitos; OTP 1800 s; redirect URLs: 2 exatas; templates: 5 novos; D7: ativo/pendente; D8: ativo/indisponível/pendente; D9: ativo/pendente; CSP imposta: sim/não` |
| I3-P9 | Alerta | passo 9 | `D11: destino escolhido sim/não; teste ponta a ponta: recebido em N min / não executado` |
| I3-P10 | Keep-alive | passo 10 | `segredo removido do GitHub: sim; workflow verde: sim; rotação: feita/pendente` |
| I3-P11 | Destrutivos | passo 11 | `PROD-3: removido/pendente; PROD-4: removido/pendente; V-02: excluído/pendente; repositório legado arquivado: sim/não` |
| I3-P12 | Pós-checagem | passo 12 | `09 I3-01..04 OK; P5 storage_drift=0, ativas_sem_admin=0, 3 booleanos false; advisors: N avisos (títulos)` |

---

## 15. Decisões do dono que este runbook espera

| Decisão | Passo | Se não decidir |
|---|---|---|
| Confirmação da janela (passo 0) e caminho A ou B da ITER-002 | 0, 1 | nada é aplicado |
| D14: qual membership vira `clinic_admin` | 3 | **bloqueia** o passo 5 |
| D12: aceitar o custo de páginas dinâmicas e a troca da CSP de transição para imposta | 6, 8.4 | o 8.4 fica em transição (sem bloqueio) |
| D8: proteção contra senha vazada | 8.2 | pule; risco registrado |
| D7: captcha | 8.3 | pule; código dormente |
| D9: SMTP próprio | 8.3 | pule; limites de e-mail não sobem |
| D11: destino do log drain e do alerta | 9 | pule; sem alerta real |
| D13: rotação da service role | 10.3 | pule; o segredo sai do GitHub mesmo assim (10.2) |
| D15: PROD-3, PROD-4, V-02 (cada um) | 11 | pule o item; fica `ATENCAO` no `09` |
| D6 (produto): a recepção deve cadastrar tutor/paciente pelo app? | — | sem efeito neste runbook |

## 16. O que este runbook não faz

- Não contém credenciais, ref de projeto, e-mails nem IDs; os marcadores `<...>` são preenchidos na hora e não são salvos.
- Não reaproveita nem altera `sprint-3-release-privacy-backup.md` (plano anterior, mantido só por dependência de teste).
- Não corrige dados por SQL, além da linha do PROD-2.
- Não habilita MFA (decisão do dono).
