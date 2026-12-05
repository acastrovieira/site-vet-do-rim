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
| E8 🔒 | `supabase db push` com **exatamente 7** migrations | ITER-003 §5; seção 5 deste adendo | sim (estrutura) |
| E9 | Conferências do app | ITER-003 §5.3 e §6.2 | não (o 6.2 item 3 cria registros sintéticos, se o dono quiser) |
| E10 🔒 | Deploy da Edge Function `parse-laudo` | ITER-003 §7 (contingência manual) | sim |
| E11 | Pós-checagens | ITER-003 §12.1 | não |

E1 a E4 podem ser feitos em qualquer horário, antes do dia da janela. E5 e E6 também: o *Redeploy* não piora nada, porque as rotas afetadas já falham hoje. **E7 a E10 são a janela**, sem pausa entre E8, E9 e E10, fora do expediente da clínica e com os dois veterinários avisados (runbook §5.1).

**Logo depois da E11, na mesma sessão:** runbook do peso ([`lab-fix-001-aplicacao-producao.md`](lab-fix-001-aplicacao-producao.md), caminho 1, a partir do `main`, `--dry-run` com exatamente 1 migration). Motivo: o app publicado aceita 3 casas no peso, e depois da E8 a gravação passa a funcionar, mas a coluna segue com 2 casas até essa migration; nesse intervalo o banco **arredonda sem avisar** (4,125 vira 4,13). Se o peso não puder ser aplicado na mesma sessão, avise os dois veterinários para não digitarem a terceira casa até lá.

Depois, em outro momento e nesta ordem: painel do Auth (ITER-003 §8.1), CSP (seção 6 deste adendo) e os passos 9 a 11 do runbook.

## 3. E1: o que fazer se a verificação da ITER-002 não bater

A consulta é a do runbook ITER-002 §3 (somente leitura; devolve contagens e `true`/`false`). Esperado: tabela daquele §3.

- As colunas `claims_vencidos_esperado_0_apos_cron` e `prod1_preso_esperado_0_apos_cron` dependem de o cron `recover-laudo-claims` já ter rodado (agendado para 06:30 UTC; a rota existe no app publicado). Se vierem diferentes de `0` e o resto estiver conforme: 🔒 com confirmação escrita do dono, ele usa *Run* em *Cron Jobs* na Vercel (ITER-002 §2.1(d)) e repete a consulta. **O *Run* escreve em produção:** recupera reservas vencidas, devolve cota e passa o laudo preso (PROD-1) para `erro`, reenviável.
- `falhas_reaper_24h_esperado_0` maior que `0`: **pare**; é incidente (ITER-002 §3), chame o @data-engineer.
- Qualquer outra coluna fora do esperado: **pare** e chame o @data-engineer. Não siga para a E8.

## 4. E5 e E6: variáveis e validação do pepper sem Preview

**E5.** Depois da E4, o dono cria só o que faltar, conforme a tabela do runbook §4.1 (em especial `RATE_LIMIT_IP_PEPPER`, em Production e Preview, gerado com `openssl rand -hex 32` e colado direto no painel). Como variáveis da Vercel só valem para deploys feitos depois de salvas, em seguida: Vercel → *Deployments* → o deploy *Production* atual → *Redeploy*. Se nenhuma variável foi criada ou alterada, não há *Redeploy*.

**E6.** O runbook §4.5 item 3 descreve a prova para um Preview que aponta para um banco ainda sem a migration M6: a página de indisponibilidade é esperada e a prova vem do log. Produção está exatamente nesse estado até a E8, então a mesma prova serve em *Production*:

1. Abrir `https://<domínio-do-site>/auth/confirmar?token_hash=teste-runbook-0000&type=recovery` e clicar no botão **uma vez** (link inválido: nada é consumido). O valor precisa ter de 8 a 512 caracteres entre letras, números, `_` e `-` (`TOKEN_HASH_PATTERN` em `web/src/lib/auth-email-confirmation.ts`); com `token_hash=teste`, como estava escrito no runbook, a página mostra "Link inválido" **sem botão** e o teste não acontece. O runbook principal foi corrigido nos três lugares (§4.4, §4.5 e §6.2).
2. Esperado **antes da E8**: a página "Acesso temporariamente indisponível".
3. Vercel → *Deployments* → o deploy *Production* → *Logs*: procurar `event=distributed_rate_limit_unavailable` e ler o campo `code`.
   - `RATE_LIMIT_UNAVAILABLE`: o pepper existe e tem tamanho válido (o app chegou a chamar o contador, que ainda não existe). **OK, siga.**
   - `RATE_LIMIT_PEPPER_MISSING`: pepper ausente ou com menos de 32 caracteres em *Production*. **Pare**, refaça a E5.
4. Depois da E8, o runbook §6.2 item 5 repete o teste; aí o esperado passa a ser a página de link expirado ou inválido.

A conferência do IP do visitante (runbook §4.4) só é possível depois da E8, em produção (§6.2 item 6).

## 5. E8: de qual commit rodar o `db push`

O runbook §5.2 manda `git checkout <commit-aprovado-do-PR>`. Com a migration do peso no `main`, o commit certo é o **último do `main` antes dela**:

```bash
git fetch origin
git checkout f7403e3
supabase link --project-ref <ref-de-produção>
supabase migration list
supabase db push --dry-run
```

- `f7403e3` é o merge do PR #35, pai do merge do PR #36 (que trouxe o peso). Tem **44** migrations. A diferença de `supabase/` entre `f7403e3` e `dd392a3` é só a migration `20261204120000`, o teste dela e a linha dela no manifesto (conferido com `git diff --stat f7403e3 dd392a3 -- supabase/` em 2026-12-04).
- Esperado no `supabase migration list`: 44 linhas locais; **37** com as colunas Local e Remote iguais; **7** só em Local (`20261202120000` a `20261202120600`); **nenhuma** só em Remote. O número 37 é dedução do bloco P1 (que só lê a última versão e as contagens das duas faixas), e o banco é compartilhado com o app legado (S-02): se aparecer versão só em Remote ou outra contagem, **pare** e cole a lista (só números de versão).
- Esperado no `--dry-run`: **exatamente 7** migrations, `20261202120000` a `20261202120600`. Se aparecer `20261204120000`, alguma `20261201…` ou qualquer outra lista: **pare**.
- Só então `supabase db push`, com as regras do runbook §5.2 (senha digitada só pelo dono; o que fazer se M1, M3 ou M7 abortarem).
- **Pré-condição inalterada:** D14 decidida e E7 concluída (`ativas_sem_admin = 0`).

**Se o `db push` abortar no meio.** A migration que falhou é desfeita por inteiro; as anteriores ficam aplicadas. Não siga para a E9 nem para a E10 por conta própria: rode o `09` (I3-01, I3-04, I3-06), cole o resultado e chame o @data-engineer.

| Abortou em | Estado do app publicado |
|---|---|
| M1 ou M3 | Igual ao de hoje (cadastro de tutor e paciente continua falhando); M1 e M2 não mudam o comportamento |
| M7 | M1 a M6 aplicadas: o cadastro de tutor e paciente e os links de e-mail já funcionam; falta só a correção da revisão adversarial |

Na nova tentativa, o `--dry-run` lista **só as migrations que faltam** (menos de 7); a regra "exatamente 7" vale para a primeira tentativa. A E10 (Edge Function) não depende das migrations da ITER-003 e continua segura mesmo se a E8 abortar; ainda assim, só com o @data-engineer de acordo.

Para a E10 (Edge Function), volte ao `main`: `git checkout main && git pull`, confira que `git rev-parse --short HEAD` mostra o commit publicado (`dd392a3` ou posterior) e rode a contingência manual do runbook §7. A função mudou na ITER-003 (`contracts.ts` e `index.ts`); antes do deploy vale a conferência do §4.2 (`SUPABASE_ANON_KEY` presente).

**Não verificado:** a versão da CLI do Supabase instalada no computador do dono (o runbook pede 2.107.0); qual versão da Edge Function está publicada hoje.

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
| 2026-12-04 | @data-engineer | Revisão somente leitura (git, migrations, código e runbooks). Confirmado sem achado: `f7403e3` tem 44 migrations e as 13 da ITER-002 e da ITER-003 são idênticas às de `dd392a3`; só M1, M3 e M7 abortam com dado existente; o app `dd392a3` não grava direto nas tabelas fechadas pela M5; os parâmetros das rotas batem com as funções da M4; o bloco P3 funciona no estado atual. Seis correções pedidas (URL de teste sem botão, arredondamento do peso entre as janelas, rollback, esperado do `migration list`, aborto no meio do `db push`, cron que escreve) e uma sugestão (valor da `CSP_REPORT_ONLY`): **todas aplicadas** nesta versão. **Não verificado pela revisão:** a lista real de `schema_migrations` em produção; o comportamento da CLI 2.107.0; se o PostgREST recarrega o cache de esquema sozinho depois do push (se a E9 der "function not found", é essa a causa); o comportamento da Vercel em *Redeploy* e *Instant Rollback* |
