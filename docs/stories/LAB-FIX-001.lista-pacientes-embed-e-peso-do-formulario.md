# Story LAB-FIX-001: Lista de pacientes do `/lab` que não carrega (embed ambíguo) e formulário de paciente que recusa pesos válidos

## Status

Ready

**Executor:** @dev (consulta da lista, formulário, testes); @data-engineer só se o @dev optar por um teste de contrato que leia o catálogo do banco (sem migration, nenhuma alteração de schema).
**Quality gate:** @qa (`*qa-gate`), diferente do executor. CodeRabbit: a CLI só roda em WSL; se indisponível, o @qa registra revisão manual em QA Results.
**Publicação:** @devops (push/PR), com a decisão de processo registrada em "Decisões" (D3).
**Origem:** decisão do @po de 2026-12-02, registrada no Change Log 0.12, na "Validação do PO" e nos itens B1 e B2 de "@dev — correções do axe (Onda 4)" do Dev Agent Record de `docs/stories/ITER-005.acessibilidade-e-ux.md` (ver também "Defeitos pré-existentes achados pelo ciclo `lab-crud`" no AC27 e "Fora de escopo" da mesma story).
**Fora de sprint:** correção urgente, fora das sprints de `docs/plano-iteracao-2026-12.md`.

## Story

**Como** veterinário que usa o `/lab`,
**quero** ver a lista de pacientes da minha clínica e cadastrar um paciente com qualquer peso que o sistema aceita (por exemplo 12,4 kg),
**para que** eu não fique sem a lista e não seja barrado pelo navegador por uma regra que o servidor não tem.

## Contexto verificado

Fatos conferidos no código em 2026-12-02 (arquivo:linha).

### B1 — a lista de pacientes não carrega

- **Consulta.** `web/src/app/lab/pacientes/page.tsx:46-48` seleciona `pets` com o embed `tutores(nome)`: `.select('id, nome, especie, raca, status_paciente, criado_em, tutores(nome)', { count: 'exact' })`. O erro da consulta leva a página a mostrar "Não foi possível carregar os pacientes" (relato do @dev; o texto da mensagem não foi relido nesta redação).
- **Duas FKs de `pets` para `tutores`:**
  - `pets_tutor_id_fkey`: `tutor_id → tutores(id)`, FK **inline sem nome** em `supabase/migrations/20260531000000_full_schema_setup.sql:89` (`tutor_id uuid NOT NULL REFERENCES public.tutores(id) ON DELETE CASCADE`); o nome é o padrão do Postgres e aparece em `web/src/types/database.generated.ts:536-537` e na reprodução do @dev.
  - `fk_pets_tutor_same_clinic`: `(clinic_id, tutor_id) → tutores(clinic_id, id)`, `ON DELETE CASCADE NOT VALID`, criada de forma condicional em `20260718100000_tenancy_expand.sql:337-347` (nome em `:340`, definição em `:343-346`) e repetida de forma idempotente em `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:299-308` (mesmo nome; não cria uma terceira). Também em `database.generated.ts:528-534`.
- **Efeito.** Com duas relações possíveis entre as mesmas tabelas, o PostgREST recusa o embed sem desambiguação (`PGRST201`). O @dev reproduziu o erro no stack Supabase local com as 44 migrations (Dev Agent Record da `ITER-005`, B1). Experimento do @dev, depois revertido: `tutores!pets_tutor_id_fkey(nome)` resolve (não é o desenho final; a escolha da FK é decisão do @dev, ver D1).
- **Produção: provavelmente quebrado, não verificado.** As migrations envolvidas (`20260531000000`, `20260718100000`, `20260830000000`) estão entre as 31 atestadas como aplicadas em produção (`docs/STATUS.md`, P-01, linha 18 e linha 27). Se o schema de produção for igual ao local, a lista de pacientes está quebrada hoje. **Ninguém verificou em produção** e nenhum agente tem credencial para isso. Esta story não depende dessa verificação.
- **Estado da produção, registrado (com o que não foi verificado).** O `main` remoto (`a67c640`, PR #31) já contém o código das `ITER-002`, `ITER-003` e `ITER-004` e as 44 migrations no repositório. **Não verificado** qual commit a Vercel publica hoje: a última implantação atestada é o merge do PR #26 (`docs/STATUS.md`, V-01), e se a Vercel publica o `main` automaticamente (a V-01 sugere que sim; `docs/runbooks/iter-003-aplicacao-producao.md` §1.2 diz "não verificado"), a produção roda o app do `main` **sem** as 13 migrations das `ITER-002`/`ITER-003` (só 31 atestadas; `docs/STATUS.md:18`). A correção de B1 **não depende** delas: as duas FKs existem desde antes, e a consulta corrigida só lê `pets` e `tutores`. (Correção do @po na validação: a redação 0.1 afirmava que a produção "roda o app das `ITER-003`/`ITER-004`"; é inferência, não fato.)
- **Desde quando existe.** O embed `tutores(nome)` entra no histórico em `7f6be63` (2026-07-06, `git log -S "tutores(nome)"`; o arquivo atual é `web/src/app/lab/pacientes/page.tsx`, que também foi tocado depois por `dea087e`, `6285415` e `79ed357`). A segunda FK entra com a migration `20260718100000_tenancy_expand.sql` (arquivo adicionado no commit `ac02984`, 2026-07-20). Logo o defeito só pode existir **depois** da segunda FK: desde a aplicação de `20260718100000` no banco, e não desde a data do commit do embed. A data exata de aplicação em produção não foi verificada. O `-S` só prova quando a string mudou de contagem nos caminhos consultados; o `7f6be63` pode ser de outro caminho de arquivo, ver "Não verificado".
- **Mesmo padrão em outros lugares.** Busca em `web/src` e `supabase/functions` (`.select(` com embed `tabela(coluna)`, `!inner`, `*_fkey`, `select=` em URL REST): **a única ocorrência de embed é `page.tsx:48`**. As demais referências a `*_fkey` estão só em `web/src/types/database.generated.ts` (tipo gerado, não é consulta). `web/src/app/lab/tutores/[id]/page.tsx:77` seleciona `pets` sem embed. `web/src/app/api/cron/keep-alive/route.ts:93` usa `select=id` sem embed. Nenhuma Edge Function usa embed. O AC3 exige que o @dev refaça a busca antes de fechar (a lista acima é do @sm, por busca textual).
- **Por que nenhum teste pegou.**
  - `web/tests/e2e/lab-crud.spec.ts:74-77` exercita a lista (`/lab/pacientes`, tabela "Lista de pacientes", nome do pet e do tutor), mas esse spec está nos grupos autenticados (`web/tests/e2e-groups.json:34-38` e `:44`), que só rodam com credenciais; o ciclo `web/scripts/e2e-lab-crud-cycle.mjs --local` só roda no CI com `vars.E2E_AUTH_LOCAL_ENABLED` (`.github/workflows/ci.yml:427-447`), e esse CI está dormente. Antes da `ITER-005` o fixture do ciclo também quebrava (clínica criada sem o admin sintético; AC27 da `ITER-005`), então o spec ficou sem rodar desde a `ITER-003`.
  - O pgTAP (`supabase/tests/`) executa SQL, não o PostgREST; nada nele monta o embed.
  - Os testes unitários (`web/tests/unit`) não leem as FKs das migrations; `database.generated.ts` já lista as duas relações, e nenhum teste cruza isso com os `select` do código.
  - O axe do `lab-acessivel-axe` deu verde em `/lab/pacientes` porque mediu a tela de erro (relato do @dev na `ITER-005`).

### B2 — o formulário recusa pesos válidos

- **Campo.** `web/src/app/lab/pacientes/novo/PacienteForm.tsx:332-345` (observação: o arquivo **não** está em `web/src/components/lab/`, e sim em `web/src/app/lab/pacientes/novo/`): `<input name="peso_atual" type="number" min={0.01} max={250} step={0.1}>` (`:338-340`).
- **Regra do navegador.** A validação nativa de `type="number"` aceita só `min + n × step`: 0,01; 0,11; 0,21; … ; 12,31; 12,41. Um peso como **12,4** é recusado ("Insira um valor válido") antes de o formulário ser enviado. O envio converte com `Number()` (`PacienteForm.tsx:118`, `:126`).
- **O servidor aceita de 0,01 a 250, sem passo.**
  - `web/src/app/api/pets/route.ts:72` e `web/src/app/api/pets/[id]/route.ts:106`: `optionalNumber(body.peso_atual, 'Peso atual', 0.01, 250)`; `web/src/lib/api-validation.ts:206-224` recusa não numérico, não finito, `< min` e `> max` (sem exigir inteiro nem número de casas).
  - RPCs: `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:587` (`create_pet`) e `:725-727` (`update_pet`) usam `private.tenant_payload_number(p_payload, 'peso_atual', 0.01, 250, false)` (`:149-182`: recusa tipo diferente de número, `< 0,01` e `> 250`; sem passo). Comentário do contrato: `:533`.
  - Coluna: `peso_atual numeric(5,2)` (`20260531000000_full_schema_setup.sql:95`). Busca por `CHECK` ligado a `peso` nas migrations: **nenhum**. Pelo comportamento documentado do Postgres, `numeric(5,2)` arredonda para 2 casas na gravação (12,345 vira 12,35) **sem erro**; isso **não foi verificado** neste banco (o @dev confirma no stack local, só leitura de resultado, ver D4). Consequência: o conjunto que o sistema **grava sem alterar** é 0,01 a 250 com no máximo 2 casas.
- **Linhas no `main`.** As linhas de `PacienteForm.tsx` citadas aqui são as da branch da `ITER-005`, que reescreveu o arquivo; no `main` (`a67c640`) o mesmo par está em `:297-299` (`min={0.01}`, `step={0.1}`). `page.tsx:48` é igual nos dois.
- **Mesmo par `min`/`step` incoerente em outros campos numéricos.**
  - `/lab`: `PacienteForm.tsx:304-306` (`idade_anos`, `min=0`, `step=1`) e `:321-323` (`idade_meses`, `min=0`, `step=1`) são coerentes (o mínimo é múltiplo do passo). **Só o peso é incoerente no lab.** `ManualExamForm.tsx` e `ReviewFields.tsx` usam `inputMode="decimal"` (sem `min`/`step`); `TutorPetActions.tsx:293` só tem `min` de data.
  - Ferramentas **ativas**: `ControlePesoTool.tsx:385-387` (`step="0.05"`, `min="0.1"`, `max="200"`): **coerente** (0,1 é múltiplo de 0,05; aceita 0,10; 0,15; …). Recusa pesos fora do passo de 0,05 (por exemplo 8,53), mas isso é desenho do passo, não o defeito do B2; não se amplia aqui. `IRACalculator.tsx:256` e `:314` (`step="0.01"`, `min="0.1"`): coerente. `IRISStagingModel.tsx:277` (`min="0"`, `step="0.01"`): coerente.
  - Ferramentas **contidas** (fora de escopo, `git diff` vazio exigido pela `ITER-005`): `DietaRenalCalculator.tsx:299` (`step="0.05"`, `min="0.1"`, coerente), `FluidoterapiaCalculator.tsx:354` (`step="0.1"`, `min="0.1"`, coerente) e `:421` (`step="0.1"`, `min="0"`, coerente), `ReposicaoEletroliticaCalculator.tsx:89`, `:92`, `:211`, `:274`, `:323`, `:381` (`step="0.1"`, `min="0.5"`, coerente, 0,5 é múltiplo de 0,1) e `:208` (`step="0.1"`, `min="1"`, coerente). Nenhuma é alterada.
  - Resultado: **`min={0.01}` com `step={0.1}` em `PacienteForm.tsx:338-340` é o único par incoerente achado.** (Busca textual por `min=`/`step=`/`min:`/`step:` em `web/src/**/*.tsx`; a verificação por aritmética foi feita pelo @sm, não por teste.)
- **Por que nenhum teste pegou.** `lab-crud.spec.ts:65` preenche `12.4` no formulário, ou seja, o teste certo existe, mas está no grupo autenticado dormente (mesma razão de B1) e ainda não rodou com o formulário atual. O PATCH do mesmo spec envia `13.1` direto à API (`:79-92`), caminho que não passa pelo navegador.
- **Anterior à `ITER-005`.** Segundo a Onda 4 da `ITER-005`, `min`/`step` e o `reportValidity` já existiam antes da Onda 1.

## Restrições explícitas

- **Mudança de B1 só de leitura.** Nenhuma alteração de dados, RLS, policies, FKs ou migrations. Migrations são append-only; se o @dev concluir que precisa de migration, **para** e devolve ao @po.
- **Servidor (com o banco) é a fonte de verdade em B2.** O formulário passa a aceitar exatamente o que o sistema aceita **e grava sem alterar**: 0,01 a 250, com no máximo 2 casas (D4, decidida pelo @po). A única diferença deliberada em relação ao servidor é recusar mais de 2 casas, que o servidor aceita e o banco arredondaria em silêncio. Nenhuma mudança na regra do servidor (`optionalNumber`, `tenant_payload_number`) nem no banco.
- **Nada em produção por agentes.** Sem credenciais de produção. O **merge no `main` provavelmente publica em produção automaticamente (Vercel; V-01 sugere, não verificado)**, e publica **o `main` inteiro**, não só esta correção; essa publicação é do @devops, com confirmação do dono.
- **Sem PII** em logs, fixtures, testes e relatórios (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico); fixtures sintéticas.
- **Sem alterar** calculadoras contidas, valores clínicos, cota, nem a lógica de laudo.
- **Autoridade:** `git push`/PR só com o @devops; esta story só vira `Ready` pelo @po.

## Dependências

- **Independe da `ITER-005`** e deve poder ser mesclada **antes** dela (a `ITER-005` está bloqueada por decisões do dono; D5 e o texto do aviso IRIS). A `ITER-005` depende desta story só para o estado `/lab/pacientes` do AC27 (hoje "não verificado" no QA gate dela).
- **Independe das migrations das `ITER-002`/`ITER-003`** (as FKs existem desde as 31 migrations já atestadas).
- **Ambiente de teste local:** stack Supabase local (Docker, CLI do Supabase) para o AC4; sem ele o AC4 fica "não executado" e o @qa registra (como na `ITER-005`, AC27).

## Critérios de aceitação

### B1 — lista de pacientes

1. **A lista carrega.** A consulta de `web/src/app/lab/pacientes/page.tsx` passa a resolver o embed de `tutores` **pelo nome da FK** (no formato do PostgREST `tutores!<nome_da_fk>(nome)`; a FK escolhida e o motivo ficam registrados na D1). Dado um paciente cadastrado, quando abro `/lab/pacientes`, então a linha do paciente e o nome do tutor aparecem e a mensagem "Não foi possível carregar os pacientes" **não** aparece. A consulta continua filtrada por `clinic_id` da clínica ativa, com a mesma ordenação, paginação, contagem e busca por nome. *Rastreia: B1; requisito do @po.*
2. **Só leitura, sem tocar no banco.** `git diff` vazio em `supabase/` (inclui `supabase/migrations/` e `supabase/migration-integrity.json`); nenhuma alteração de RLS, policy, FK, dado ou política de acesso; o resultado da lista **não** passa a depender de service role. `npm run check:migrations` passa sem mudança no manifesto. *Rastreia: B1; invariantes 1 e 2.*
3. **Mesmo padrão procurado e corrigido onde existir.** O @dev refaz a busca por embeds em `web/src` e `supabase/functions` entre tabelas com mais de uma FK entre si (a partir das FKs declaradas nas migrations e em `database.generated.ts`, não só por textos conhecidos) e registra no Dev Agent Record cada ocorrência: arquivo:linha, par de tabelas, FKs envolvidas, corrigida ou não ambígua. Achado do @sm: **somente `page.tsx:48`**. Qualquer outra ocorrência ambígua achada pelo @dev é corrigida da mesma forma, ainda só de leitura. *Rastreia: requisito do @po ("procurar e corrigir o mesmo padrão").*
4. **Teste que executa a consulta contra o banco local.** Existe verificação que **executa** a consulta da lista contra o PostgREST do stack local (pgTAP não cobre PostgREST). A forma é decisão técnica do @dev/@qa (D2); no mínimo uma destas, e a escolha é registrada:
   - (a) etapa no ciclo `web/scripts/e2e-lab-crud-cycle.mjs --local` / `lab-crud.spec.ts` que cria o paciente sintético, abre `/lab/pacientes` e exige a linha do paciente e o nome do tutor visíveis e a mensagem de erro ausente; e/ou
   - (b) teste de contrato que **detecta embed ambíguo estaticamente**: lê as FKs declaradas nas migrations (ou o catálogo, ou `database.generated.ts`), varre os `select` com embed em `web/src` e `supabase/functions` e falha quando um embed `tabela(...)` não tem desambiguação e as duas tabelas têm mais de uma FK entre si. Prova de mutação: o teste **falha** com `tutores(nome)` sem desambiguação e **passa** com a correção (o @dev registra os dois resultados).
   Por serem os E2E autenticados dormentes, o (b) é o único que roda no `npm test` sem credencial; o (a) é a prova contra o PostgREST real. *Rastreia: B1; requisito do @po.*
5. **Os specs `lab-crud` e `lab-acessivel-axe` veem a lista renderizada.** Com a correção, `lab-crud.spec.ts` (`:74-77`) e `lab-acessivel-axe.spec.ts` passam a afirmar que a linha do paciente sintético está visível e que a mensagem "Não foi possível carregar os pacientes" não aparece (o axe não pode mais dar verde sobre a tela de erro). O trecho do AC27 da `ITER-005` que depende disso (`/lab/pacientes`) passa a poder ser verificado. **Escopo por opção da D3 (@po, 2026-12-02):** `lab-acessivel-axe.spec.ts` só existe na branch da `ITER-005` (não está no `main`); na opção (1) o AC5 vale só para `lab-crud.spec.ts`, e a afirmação no spec do axe fica para a `ITER-005`; na opção (2) vale para os dois. Este AC exige só que os specs afirmem a lista renderizada; **0 violações** do axe em `/lab/pacientes` é do AC27 da `ITER-005`, não desta story (ver N1 em "Fora de escopo"). **Coordenação:** a `ITER-005` e os arquivos de teste estão sendo editados pelo @dev em paralelo; o @dev desta story reconcilia por `git`, sem sobrescrever o trabalho da `ITER-005` (D3). *Rastreia: AC27 da `ITER-005`.*

### B2 — peso no formulário

6. **O formulário aceita exatamente o que o servidor aceita.** `PacienteForm.tsx:338-340` deixa de recusar pesos válidos: dado `12,4` (digitado como `12.4`), quando envio o formulário, então o navegador **não** bloqueia e o valor segue ao servidor. **Limites iguais aos do servidor:** `0,01` e `250` aceitos; `0` (e qualquer valor `< 0,01`), valores `> 250` e negativos continuam recusados. **Casas decimais (D4, decidida pelo @po):** até 2 casas aceitas (`12,34`); dado `12,345`, quando envio, então o formulário **recusa** com mensagem própria em português, associada ao campo (por exemplo "Use no máximo 2 casas decimais"), e nada é enviado; o valor **nunca** chega ao banco para ser arredondado em silêncio. `step="any"` **não** atende este AC. Mecanismo sugerido: `min={0.01}`, `max={250}`, `step={0.01}` mais a mensagem própria; a forma de exibir a mensagem (`Field`, `setCustomValidity` ou validação própria) é do @dev. Sem mudar o servidor nem o banco. *Rastreia: B2; requisito do @po; D4.*
7. **Teste que prova o aceito e os limites.** Teste que **executa** a lógica (função pura ou componente renderizado; a forma é do @dev), no `npm test`, prova: `12.4` e `12.34` são aceitos; `0.01` e `250` são aceitos; `0`, `0.009`, `250.01` e negativo continuam recusados; `12.345` é recusado com a mensagem própria de casas decimais (D4); e que os limites do formulário **são os mesmos** das constantes/validações do servidor (de preferência a partir de uma constante única ou de um teste que as compare). Regex sobre o fonte não vale como evidência. O `lab-crud.spec.ts:65` (preenche `12.4` e salva) é o E2E correspondente e **deve passar** no ciclo local (AC9). *Rastreia: B2; requisito do @po.*
8. **Sem mudança de regra do servidor nem do banco.** `git diff` vazio em `web/src/lib/api-validation.ts`, `web/src/app/api/pets/**`, `supabase/**`. Nenhum valor clínico, limite de peso ou regra de validação do servidor é alterado. *Rastreia: B2; invariantes.*

### Gates e fechamento

9. **Gates verdes.** `npm run lint`, `npm run typecheck`, `npm test` (com o piso de cobertura, sem baixar nenhum piso), `npm run check:predeploy` e `npm run check:migrations` verdes na raiz; e o ciclo `node web/scripts/e2e-lab-crud-cycle.mjs --local` **verde** no stack local, ou "não executado", com o passo que falhou e o motivo, registrado pelo @qa. O ciclo depende de duas correções **de teste** que hoje estão na branch da `ITER-005`: o fixture de `web/scripts/e2e-lab-crud-cycle.mjs` (clínica nasce `suspended`, recebe admin sintético, vira `active`; regra M2 da `ITER-003`, que já está no `main`) e o B3 em `web/tests/e2e/lab-crud.spec.ts` (link pelo texto atual). Depende também do **B4 (teste), que é desta story** (@po, 2026-12-02): o mesmo spec espera `422` no `PATCH /api/pets/[id]` com `status_paciente: 'obito'` (`lab-crud.spec.ts:129` na branch, `:124` no `main`), mas o contrato vigente desde `925dee7` (`ITER-003`, já no `main`) é **`409` com `code: 'DEATH_WORKFLOW_UNAVAILABLE'`** (`web/src/app/api/pets/[id]/route.ts:111-119`; mesmo mapeamento do token `death_workflow_required` do RPC em `web/src/lib/tenant-write-rpc.ts:94-99`; afirmado em `web/tests/unit/iter003-tutores-pets-routes.test.ts:340-341` e `:388`). O spec passa a afirmar `409` **e** `code === 'DEATH_WORKFLOW_UNAVAILABLE'` (sem afrouxar para "qualquer 4xx"); a rota não muda. O defeito só aparece depois de B1 e B2, porque o spec para antes. Conforme a D3:
   - **Opção (1), PR próprio a partir do `main`:** o fixture corrigido e o B3 entram neste PR **como correção de teste**, trazidos da `ITER-005` por cherry-pick **somente desses trechos** (nenhum código de produto da `ITER-005`, nenhum outro trecho dos specs); registrados na File List como "trazido da `ITER-005`". O B4 é escrito neste PR sobre o `main`. Quando a `ITER-005` for mesclada depois, ela reconcilia por `git` (conteúdo igual, sem conflito de intenção).
   - **Opção (2), junto com a `ITER-005`:** o fixture e o B3 já estão na branch; o ciclo roda sobre a árvore comum, e o @dev desta story não os altera; o B4 é feito por esta story na mesma árvore (se a `ITER-005` já o tiver alterado, reconcilia por `git` e mantém a afirmação `409` + código). O N1 não afeta o AC9 em nenhuma opção: o ciclo `e2e-lab-crud-cycle` roda só `lab-crud.spec.ts` (`web/scripts/e2e-lab-crud-cycle.mjs:312`), sem axe.
   Em qualquer opção, se o ciclo falhar por defeito **fora** de B1, B2, B3 e B4, o AC9 conta com "não executado/falhou" e o motivo registrado pelo @qa, e o defeito vira item novo ao @po; isso não impede fechar a story. Sem PII em arquivos novos. *Rastreia: gate de saída do projeto; requisito do @po; D3.*
10. **O dono é informado de B2 (pendência de comunicação, não decisão clínica).** O dono, que é médico veterinário, é informado de que o formulário recusava pesos como 12,4 kg e que passou a aceitar o que o servidor sempre aceitou (0,01 a 250), **com no máximo 2 casas decimais** (a precisão em que o peso sempre foi gravado; mais casas eram arredondadas pelo banco sem aviso, D4). Registrado como pendência "informar" (Tasks, dono). Nenhuma decisão clínica nova é pedida nem tomada: limite, unidade e precisão gravada não mudam. *Rastreia: requisito do @po.*
11. **STATUS.** `docs/STATUS.md` ganha, na hora da publicação (@devops), o registro de B1 como "provavelmente quebrado em produção, não verificado" e a correção como "no `main` / aplicada" **somente depois** da publicação e da verificação humana; esta story não marca nada de produção como feito. *Rastreia: invariante 6.*

## Definição de pronto

- AC1 a AC11 atendidos e evidenciados no Dev Agent Record (saídas dos gates, nomes dos testes, resultado do ciclo local ou "não executado" com motivo, mutação do AC4(b) se for o caso).
- D1 e D2 registradas pelo @dev antes de implementar, e o mecanismo da mensagem da D4 (decidida pelo @po); D3 e D5 registradas pelo @po/@devops/dono quando decididas (D3 **não bloqueia o Done**).
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **Fora do Done:** o merge/deploy em produção, a verificação em produção de B1 e a comunicação ao dono (AC10 é pendência registrada, não bloqueio do gate).

## Fora de escopo

- Qualquer alteração em `supabase/` (migrations, RLS, policies, FKs, funções, manifesto).
- Mudar a regra de peso do servidor (0,01 a 250), do RPC ou da coluna `numeric(5,2)`. **Débito registrado (D4):** a API e o RPC aceitam mais de 2 casas e o banco arredonda em silêncio; alinhar o servidor (recusar ou documentar) vira story própria do @po/@data-engineer.
- Outros campos numéricos: `idade_anos`, `idade_meses` e os das ferramentas ativas já são coerentes; os das calculadoras contidas ficam intocados (`git diff` vazio, `ITER-005` D3).
- Outros defeitos do `lab-crud`: o B3 da `ITER-005` (link `/Analisar laudo/`, `lab-crud.spec.ts:99`) é da `ITER-005` (AC27), não desta story (na opção (1) da D3 entra só por cherry-pick, AC9). O B4 (óbito `422` → `409`) **é** desta story (AC9).
- **N1 (contraste, @po 2026-12-02):** `web/src/components/lab/ListPagination.tsx:44` e `:71` (`text-slate-500`, 4,48:1 no tema claro) **não** são alterados aqui, em nenhuma opção da D3. É ajuste da `ITER-005`, condicionado a B1: a correção usa o token `text-muted`, que só existe na `ITER-005`, e o axe autenticado (`lab-acessivel-axe.spec.ts`) também só existe lá; o axe só alcança a paginação quando a lista renderiza. Na opção (1), esta story sai antes e a `ITER-005` corrige o N1 depois, sobre a lista já funcionando; na opção (2), a `ITER-005` corrige o N1 na mesma branch. O arquivo entra na lista do D1 da `ITER-005` por decisão do @po, repassada ao @qa pelo coordenador (esta story não edita a `ITER-005`).
- Verificar ou corrigir o schema de produção; aplicar migrations; deploy; mexer em painéis.
- Refatorar a página da lista, o cliente Supabase ou a paginação.

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| D1 | Qual FK usar na desambiguação do embed: `pets_tutor_id_fkey` (simples, `tutor_id → tutores(id)`) ou `fk_pets_tutor_same_clinic` (composta, `(clinic_id, tutor_id) → tutores(clinic_id, id)`, a que aplica a regra de mesma clínica). O experimento do @dev usou `tutores!pets_tutor_id_fkey(nome)`. Atenção: a segunda é `NOT VALID` em `20260718100000:346` e `20260830000000:307` e **não foi verificado** se foi validada depois; o PostgREST resolve pelo nome, mas o @dev confirma que a escolha não altera o resultado | @dev | Dev Agent Record | AC1 |
| D2 | Forma do teste do AC4: (a) ciclo local `e2e-lab-crud-cycle` / spec; (b) teste de contrato estático de embed ambíguo; ou os dois. **Deixado ao @dev/@qa** pelo @po. Recomendação do @sm: (b) pelo baixo custo e por rodar no `npm test`, mais (a) por ser a única prova contra o PostgREST real | @dev com @qa | Dev Agent Record | AC4 |
| D3 | **Caminho de publicação (processo).** Esta sessão só pode publicar na branch `claude/vigilant-ride-mvsuc5`; branch/PR separada exige autorização do dono. Duas opções, **não decididas aqui**: **(1)** PR próprio a partir do `main`, com só esta story (pode sair antes da `ITER-005`, que está bloqueada por decisões do dono; exige autorização do dono para a branch/PR separada); **(2)** seguir junto com a `ITER-005` na mesma branch (o merge fica atrelado ao desbloqueio das decisões do dono e à aprovação do aviso IRIS). Em qualquer caso, **o merge no `main` provavelmente publica em produção automaticamente (Vercel; V-01 sugere, não verificado) e publica o `main` inteiro**; não verificado qual commit roda hoje em produção, e as 13 migrations das `ITER-002`/`ITER-003` não têm evidência de aplicação (ver Riscos); a correção de B1 é independente disso. O que o AC9 exige em cada opção (fixture e B3 da `ITER-005`) está definido no próprio AC9 (@po, 2026-12-02): na (1), cherry-pick só dos trechos de teste; na (2), a árvore comum | @devops e dono (autorização) | Esta seção; PR; `docs/STATUS.md` | A publicação (não bloqueia o Done) |
| D4 | **Decidida (@po, 2026-12-02).** O formulário aceita 0,01 a 250 com **no máximo 2 casas** e recusa mais casas com mensagem própria (AC6). Motivo: `step="any"` aceitaria 12,345, que o servidor aceita e a coluna `numeric(5,2)` gravaria como 12,35 **sem aviso**, alterando em silêncio um dado clínico digitado; `step={0.01}` sozinho recusaria com a mensagem nativa genérica do navegador. A regra "nem mais, nem menos" passa a valer em relação ao que o sistema **grava sem alterar**; a única diferença deliberada em relação ao servidor é a recusa de mais de 2 casas. Não é regra clínica nova (limite, unidade e precisão gravada não mudam) nem cabe ao executor escolher; o dono é **informado** (AC10), não consultado. O @dev registra no Dev Agent Record o mecanismo da mensagem e confirma no stack local o arredondamento de `numeric(5,2)` (sem alterar nada). O servidor continuar aceitando mais de 2 casas pela API é débito fora desta story (ver "Fora de escopo") | @po | Esta seção; Dev Agent Record (mecanismo) | AC6, AC7 |
| D5 | Comunicação ao dono sobre B2 (AC10): como e quando | @po | Pendência registrada em Tasks; `docs/STATUS.md` | — (não bloqueia o Done) |

## Tasks / Subtasks

### @po
- [x] Validar a story (`*validate-story-draft`) e movê-la para `Ready` (GO 9/10, 2026-12-02)
- [x] Decidir D4 (casas decimais do peso; 2026-12-02)
- [ ] Decidir D5 (comunicação ao dono, AC10)

### @dev
- [ ] Registrar D1 e o mecanismo da mensagem da D4 no Dev Agent Record antes de implementar (AC1, AC6); confirmar no stack local o arredondamento de `numeric(5,2)`
- [ ] `page.tsx:48`: desambiguar o embed `tutores` pelo nome da FK (AC1, AC2)
- [ ] Refazer a busca de embeds ambíguos em `web/src` e `supabase/functions`, corrigir o que existir e registrar cada ocorrência (AC3)
- [ ] Teste do AC4 (forma registrada na D2) com prova de mutação, se contrato estático
- [ ] `lab-crud.spec.ts` e `lab-acessivel-axe.spec.ts`: afirmar a linha do paciente visível e a mensagem de erro ausente (AC5), reconciliando por `git` com as edições da `ITER-005`
- [ ] B4: `lab-crud.spec.ts` afirma `409` e `code === 'DEATH_WORKFLOW_UNAVAILABLE'` no PATCH de óbito, sem mudar a rota (AC9)
- [ ] `PacienteForm.tsx:338-340`: alinhar o peso ao servidor (AC6) e teste dos limites e do 12,4 (AC7)
- [ ] `npm run lint`, `typecheck`, `test`, `check:predeploy`, `check:migrations` e o ciclo `e2e-lab-crud-cycle.mjs --local` (AC9)

### @qa
- [ ] Reexecutar os gates do AC9 e conferir AC1 a AC11 com evidência (testes que executam a lógica, não regex)
- [ ] Revisar que `supabase/` e `api-validation.ts`/`api/pets/**` têm `git diff` vazio (AC2, AC8) e a ausência de PII
- [ ] `*qa-gate` e registrar o veredito em QA Results; atualizar o estado `/lab/pacientes` do AC27 da `ITER-005` quando o ciclo local passar

### @devops
- [ ] Após o gate: commit/push/PR conforme a D3 (opção decidida pelo dono)
- [ ] Atualizar `docs/STATUS.md` (AC11) só depois da publicação; **nada em produção** sem runbook e confirmação do dono

### Dono (humano)
- [ ] Decidir a D3 (PR próprio a partir do `main`, ou junto com a `ITER-005`) e autorizar branch/PR separada, se for o caso
- [ ] Ser informado de B2 (AC10; é médico veterinário; sem decisão clínica nova), incluindo o limite de 2 casas (D4) e o risco não verificado do RPC `create_pet` em produção
- [ ] Antes do merge (com o @devops): conferir qual commit está em produção (runbook da `ITER-003`, passo 1.2)
- [ ] Verificar B1 em produção após a publicação (não verificado pelos agentes)

## Riscos

- **Produção hoje possivelmente sem lista de pacientes (B1).** Severidade alta, **não verificado**. Mitigação: story pequena, publicável antes da `ITER-005` (D3).
- **Merge provavelmente publica em produção automaticamente, e publica o `main` inteiro** (V-01 sugere publicação automática; não verificado). Se a produção ainda não estiver no `main` atual, o merge desta story leva junto o código das `ITER-002`/`ITER-003`/`ITER-004` **sem** as 13 migrations delas. Mitigação: só o @devops, com confirmação do dono, e **antes do merge** o @devops/dono conferem qual commit está em produção (passo 1.2 de `docs/runbooks/iter-003-aplicacao-producao.md`); a correção em si é só de leitura e independe dessas migrations.
- **B2 pode não ser o único obstáculo ao cadastro em produção** (não verificado). No `main`, `POST /api/pets` chama o RPC `create_pet`, criado em `20261202120300` (uma das 13 sem evidência de aplicação). Se a produção roda esse código sem a migration, o cadastro falha no servidor mesmo com o formulário corrigido. Fora do escopo desta story; o dono é informado junto com o AC10 e a verificação segue os runbooks.
- **FK escolhida muda o resultado** (a composta é `NOT VALID`). Mitigação: D1 e prova pelo AC4(a) contra o PostgREST.
- **Corrigir só a lista e deixar outro embed ambíguo.** Mitigação: AC3 e, preferencialmente, teste de contrato estático (AC4(b)).
- **Arredondamento silencioso do peso** (`step="any"` deixaria 12,345 virar 12,35 no banco). Mitigação: D4 decidida (máximo 2 casas com mensagem própria) e AC7 comparando os limites com os do servidor; a API continua aceitando mais casas (débito em "Fora de escopo").
- **Conflito com a `ITER-005`** nos mesmos arquivos de teste (`lab-crud.spec.ts`, `lab-acessivel-axe.spec.ts`). Mitigação: reconciliação por `git` e D3.
- **Ciclo local verde depende do B3 e do fixture da `ITER-005`.** Mitigação: o AC9 define o que vai em cada opção da D3 (na (1), cherry-pick só dos trechos de teste, sem código de produto da `ITER-005`); o @qa registra "não executado" com o motivo, se for o caso.
- **E2E autenticado dormente** deixa B1 e B2 sem prova automática no CI. Mitigação: o teste estático do AC4(b) e do AC7 roda no `npm test`; ativar `vars.E2E_AUTH_LOCAL_ENABLED` é decisão do dono, fora desta story.

## Complexidade

S (menos de 1 dia de agente): uma consulta, um atributo de formulário, um teste de contrato ou etapa de ciclo, e ajustes de dois specs. Valor de negócio: devolve a lista de pacientes do `/lab` (provavelmente quebrada em produção, não verificado) e deixa de barrar pesos válidos no cadastro; destrava o AC27 da `ITER-005`.

## Validação do PO

**`*validate-story-draft` (@po Pax, 2026-12-02): GO, 9/10.** Status `Draft → Ready`.

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa | OK: B1 e B2 com arquivo:linha conferidos pelo @po no código (`page.tsx:48`; FKs em `20260531000000:89`, `20260718100000:340-346`, `database.generated.ts:528-537`; `PacienteForm.tsx:338-340`; `optionalNumber` em `api-validation.ts:206-224`; RPC em `20261202120300:587` e `:725-727`) |
| 3 | ACs testáveis | OK após correção: AC6/AC7 tinham a regra de casas decimais em aberto (D4); agora fechada |
| 4 | Escopo IN/OUT | OK |
| 5 | Dependências | OK após correção: o AC9 dependia de itens da `ITER-005` sem dizer como obtê-los no PR próprio; agora definido por opção da D3 |
| 6 | Complexidade | OK (S) |
| 7 | Valor de negócio | OK |
| 8 | Riscos | **Parcial na entrada**: publicação automática afirmada como fato e "produção roda `ITER-003`/`ITER-004`" sem evidência; faltava que o merge publica o `main` inteiro e o risco do RPC `create_pet`. Corrigido |
| 9 | Definição de pronto | OK |
| 10 | Alinhamento | OK com a linha 0.12 e o Dev Agent Record (B1, B2) da `ITER-005`; produção como "provavelmente quebrada, não verificado" |

**Correções feitas pelo @po nesta validação:**
1. Estado da produção reescrito: o `main` (`a67c640`) contém `ITER-002`/`003`/`004`; qual commit roda na Vercel e se a publicação é automática **não foram verificados** (V-01; runbook da `ITER-003` §1.2).
2. Riscos: o merge publica o `main` inteiro, com conferência do commit em produção antes do merge; o cadastro em produção pode falhar também pelo RPC `create_pet` sem migration (não verificado, fora de escopo).
3. D4 decidida pelo @po (máximo de 2 casas, mensagem própria, `step="any"` vetado); AC6, AC7, AC10, Restrições e Fora de escopo ajustados; débito do servidor registrado.
4. AC9: o que entra em cada opção da D3 (cherry-pick só dos trechos de teste, fixture e B3, na opção 1).
5. Linhas do `PacienteForm.tsx` no `main` (`:297-299`) registradas para a opção 1.

**Pendências do dono:** D3 (caminho de publicação); ser informado de B2 com a regra de 2 casas e do risco do `create_pet` (AC10, D5); conferir com o @devops o commit em produção antes do merge; verificar B1 em produção depois da publicação.

**Fora desta story (aviso ao @devops):** `docs/STATUS.md:17` diz que as 7 migrations da `ITER-003` estão "ainda fora do `main`", mas o `main` remoto já tem 44 (PRs #30 e #31). Atualizar na próxima publicação.

## Dev Agent Record

_Vazio. Preenchido pelo @dev._

## QA Results

_Vazio. Preenchido pelo @qa._

## File List

| Arquivo | Ação | Autor |
|---|---|---|
| | | |

## Change Log

| Versão | Data | Autor | Mudança |
|---|---|---|---|
| 0.1 | 2026-12-02 | @sm (River) | Rascunho (`Draft`) a partir da decisão do @po de 2026-12-02 (B1 e B2 da `ITER-005`). Fatos conferidos no código; nada implementado, sem commit |
| 0.2 | 2026-12-02 | @po (Pax) | `*validate-story-draft`: **GO 9/10**, `Draft → Ready`. D4 decidida (até 2 casas, mensagem própria, sem `step="any"`); AC6, AC7, AC9 (por opção da D3), AC10 e Riscos corrigidos; estado da produção e publicação automática rebaixados a "não verificado" |
| 0.3 | 2026-12-02 | @po (Pax) | Achados do fechamento da `ITER-005`: **B4** (E2E de óbito esperava `422`; contrato vigente conferido no código é `409` `DEATH_WORKFLOW_UNAVAILABLE`, desde `925dee7`) entra **nesta story** como correção de teste nas duas opções da D3 (AC9, Tasks). **N1** (`ListPagination.tsx:44,71`, contraste) fica com a `ITER-005`, condicionado a B1, nas duas opções (token `text-muted` e spec do axe só existem lá; o ciclo do AC9 não roda axe). AC5 ganha o escopo por opção (spec do axe ausente no `main`). Status segue `Ready` |
