# Story ITER-004: Testes e CI de verdade (Sprint 4)

## Status

Done — pronto em local/CI; nada ativado pelo dono; nada em produção (QA gate CONCERNS, iteração 2)

**Executor:** @qa para a estratégia de testes e o piso de cobertura (antes de qualquer implementação); @dev para o script de teste por glob e cobertura, lint em `scripts/` e `tests/`, testes que executam handlers, arquivo de guardrails, extração dos motores clínicos e eliminação dos casts; @devops para o workflow único, a lista única de E2E, a geração de tipos com `git diff --exit-code`, staging, proteção da `main`, deploy da Edge Function e checagem de drift de schema.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: não disponível neste ambiente (a CLI só roda em WSL); revisão por @qa, registrada em QA Results (mesmo padrão de `ITER-000` a `ITER-003`).
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (com cobertura e piso), `npm run check:migrations`, `npm run check:edge`, `npm run audit:staging`, `npm run build`, `npm run check:predeploy`; revisão manual de workflows (permissões, segredos só por `env:`).
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 4, linhas 136-156), `docs/relatorios/auditoria-geral-2026-12-01.md` (nota Testes/QA 50 e DevOps/governança 50 na seção 1; achados de Testes e Governança na seção 3: "lista manual de arquivos no script `test`; nenhuma rota de API executada em teste; dieta, fluido e eletrólitos sem teste; E2E autenticados pulados sem credenciais"; "sem staging, sem rollback/backup exercitado, quase sem PRs"; "dois workflows sobrepostos"; seção 4: iteração 4 "Glob + cobertura com piso; rotas executadas em teste; motores extraídos e testados; tipos gerados com checagem de drift; workflow único; staging e PR obrigatório") e `docs/STATUS.md`.

## Story

**Como** dono de uma plataforma clínica veterinária que guarda dados pessoais e clínicos reais,
**quero** que os testes meçam comportamento (e não só leiam código como texto), que a cobertura seja medida e tenha piso, que os tipos do banco sejam gerados e conferidos a cada mudança, e que o caminho até produção passe por um workflow único, um ambiente de staging, uma `main` protegida e um deploy da Edge Function sem passo manual esquecido,
**para que** uma regressão no isolamento, no cálculo clínico ou no schema seja pega antes de chegar a um paciente, e eu publique com rede de proteção em vez de confiança.

## Contexto

Fatos verificados no repositório em 2026-12-02, sobre `main` em `525aaa3` (já contém as Sprints 0 a 3). Formato `arquivo:linha`. O que não pôde ser conferido está marcado "não verificado". Nada foi executado contra produção.

### Testes unitários (itens 1 e 2 do plano)

- **O script `test` é lista manual, mas hoje não deixa nenhum arquivo de fora.** `web/package.json:17` lista **37** arquivos `.test.ts`; `web/tests/unit/` tem **37** `.test.ts` mais a pasta `support/` (38 entradas, a 38ª não é teste). **Divergência do enunciado e do plano:** nenhum teste existente está excluído hoje. O defeito é estrutural: um arquivo novo só entra se alguém lembrar de editar a linha (a `ITER-003` já precisou de um AC só para "incluir testes novos no script `test`"). O gate de saída é `npm test` com 442 testes (STATUS §1).
- **Execução.** `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test <arquivos>` (Node 22.18 fixado em `ci.yml:36` e `engines`). Conferido neste ambiente (Node 22.23.5): `--experimental-test-coverage` funciona junto de `--experimental-strip-types` e imprime tabela de linhas/branches/funções por arquivo (teste com `aki-delta-golden.test.ts`). **Nenhuma ferramenta de cobertura, `c8` ou similar, existe em `web/package.json`;** `web/.gitignore:14` já ignora `/coverage`. Se o glob for processado pelo próprio runner (`node --test "tests/unit/**/*.test.ts"` exige Node >= 21) ou por script, fica para o @dev; **não verificado** neste ambiente que o glob do runner ignore `support/` sem configuração extra.
- **Lint e typecheck.** `web/package.json:14` `lint` = `eslint src/` (só `src/`); `web/eslint.config.mjs` não declara pastas. `scripts/` (22 arquivos `.mjs`/`.js`, mais `scripts/lib` e `scripts/staging-audit`) nunca passam por ESLint nem por `tsc` (só por `node --check`, em `web/scripts/predeploy-check.mjs`, uma entrada por arquivo). `tests/` **já entra no `tsc`** (`web/tsconfig.json:26-34` inclui `**/*.ts`), mas não no ESLint. Quantos erros o ESLint acusa em `scripts/` e `tests/` **não foi medido** (dependências de `web/` não instaladas neste ambiente); o @dev mede antes de decidir o ajuste.
- **O que é "textual" e o que executa código** (heurística por busca, sem contar linha a linha; o @qa refaz o inventário na Onda 0). Dos 37 arquivos: leem fontes com `readFileSync` e **não importam nada de `src/`** (puramente textuais): `auth-email-templates`, `clinical-references`, `iter003-keep-alive-workflow`, `iter003-tenancy-negative-guard`, `sprint0-security-contracts` (15 leituras, 11 testes), `staging-audit-safety`. Mistos e dominados por leitura de texto: `production-safety.test.ts` (42 `readFile` para 45 testes) e `frontend-safety.test.ts` (40 `readFile` para 51 testes). Os que executam lógica de `src/`: `aki-delta-golden`, `photo-intake`, `manual-entry-input`, `local-extraction`, `laudo-reanalysis`, `lab-free-integrity`, `tenancy-context`, `iter003-distributed-rate-limit`, `iter003-tutores-pets-routes`, `clinic-required-routes`, entre outros. A auditoria estimou ~36% textual (seção 1).
- **Handlers de rota executados em teste.** Há **21** `route.ts` em `web/src/app/api/` (cron: 4; health: 3; lab: 3; laudos: 6; pets: 3; tutores: 2). Hoje **4 deles têm o handler executado**: `tutores/route.ts`, `tutores/[id]/route.ts`, `pets/route.ts`, `pets/[id]/route.ts`, importados dinamicamente em `web/tests/unit/iter003-tutores-pets-routes.test.ts:21-26`, mais 2 rotas de autenticação fora de `api/` (`src/app/auth/callback/route.ts` e `src/app/auth/confirmar/verificar/route.ts`, `iter003-distributed-rate-limit.test.ts:353-355`). **Divergência do plano e da auditoria** ("nenhuma rota de API executada em teste", escrita antes da `ITER-003`): a infraestrutura já existe. `web/tests/unit/support/route-module-hooks.mjs:5-10` troca por fakes `@/lib/supabase/server`, `@/lib/supabase/service` e `next/headers`, resolve o alias `@/`, e há fakes em `support/fake-supabase*.ts` e `fake-next-headers.ts`. As outras **17 rotas de `api/` não têm o handler executado**; `clinic-required-routes.test.ts` as classifica por AST (contrato), não as executa. O restante (`laudos/*`, `lab/*`, `pets/[id]/obito`, `cron/*`, `health/*`) é lido como texto em `iter002-laudo-ia-flow.test.ts`, `laudo-reservation-contracts.test.ts`, `clinical-data-contract.test.ts` e `sprint0-security-contracts.test.ts`.

### Motores clínicos (item 3)

- **Dieta renal já é função pura, só falta teste.** `web/src/lib/dieta-renal-calculator.ts` (439 linhas) exporta `estimarPesoIdeal` (`:265`), `getLinhasDisponiveis` (`:317`), `getLinha` (`:328`), `calcularDietaRenal` (`:339`) e `calcularDietaMultimarca` (`:393`); o componente `web/src/components/ferramentas/DietaRenalCalculator.tsx` (503 linhas, `'use client'`) só chama essas funções (`:241,244,260`). **Nenhum teste importa `calcularDietaRenal`, `calcularDietaMultimarca` ou `estimarPesoIdeal`** (busca em `web/tests`: 0). **Divergência do plano:** o item 3 diz "extrair os motores de dieta, fluidoterapia e eletrólitos"; para a dieta não há extração a fazer (ver AC8), só testes. `src/lib/peso-controller.ts` (reaproveita tipos `Especie`/`ECC`) tem teste em `clinical-homologation-gates.test.ts:7,193`.
- **Fluidoterapia está dentro do componente.** `web/src/components/ferramentas/FluidoterapiaCalculator.tsx` (541 linhas, `'use client'`): `calcMaintenance` (`:77`), `round1`/`round0` (`:84-85`), `calculate` (`:87`), tabelas `RECOMMENDED_HOURS` (`:61`), `DEHYDRATION_SIGNS` (`:65`), `BAG_SIZES` (`:26`), componente `FluidoterapiaCalculator` (`:408`). A lógica está em funções de módulo (não em `useMemo` ou em handler), então a extração é de movimentação, não de reescrita.
- **Eletrólitos estão dentro de handlers de formulário.** `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (525 linhas, `'use client'`): cinco subcomponentes com a conta dentro de `calc(e: FormEvent)` lendo `FormData`: `PotassioCalc` (`:64`, com `K_TABLE` em `:48`, limite 0,5 mEq/kg/h no próprio handler), `BicarbonatoCalc` (`:195`), `CalcioCalc` (`:269`), `FosforoCalc` (`:330`), `MagnesioCalc` (`:382`); componente raiz em `:453`. Aqui a extração exige separar leitura de `FormData` do cálculo.
- **Contenção atual (invariante 5).** As três páginas `src/app/ferramentas/{dieta-renal,fluidoterapia,reposicao-eletrolitica}/page.tsx` renderizam `<ClinicalReviewNotice>` (`src/components/ferramentas/ClinicalReviewNotice.tsx`) e declaram `robots: { index: false, follow: true }` (dieta `:22`, fluido `:13`, eletrólitos `:13`). `web/src/app/sitemap.ts:9-14` lista só `calculadora-tfg`, `controle-de-peso`, `estadiamento-iris`, `injuria-renal-aguda`, `planilha-laboratorial` (as três contidas **não** estão no sitemap). O teste `clinical-homologation-gates.test.ts:67-83` é textual: confere `ClinicalReviewNotice` e o regex de `robots` nas três páginas. A reativação exige homologação clínica (`docs/clinical/`: `homologacao-clinica-checklist-2026-11-19.md`, `clinical-engine-revalidation-plan.md`).
- **Dado de referência:** não há valor clínico para decidir nesta story. A extração preserva cada constante e fórmula como está; o que é "correto clinicamente" é decisão do veterinário (auditoria, "Requer decisão do veterinário").

### Tipos do banco e casts (item 4)

- **`web/src/types/database.ts` (567 linhas) é escrito à mão.** O cabeçalho (`:8-14`) diz que os tipos de tenancy "foram escritos a mão", que "NAO sao gerados pela CLI do Supabase" e pede regeneração com `supabase gen types typescript`; última atualização declarada 2026-05-15 + 2026-07-19. Ele é importado por `src/lib/supabase/{server,service,client}.ts`, `server-authorization.ts`, `server-clinic-context.ts`, `server-rate-limit.ts` e `distributed-ip-rate-limit.ts`. As migrations posteriores (óbito, laudo por IA, ITER-003 com RPCs de escrita em `tutores`/`pets`) **não estão refletidas** no arquivo (não verificado campo a campo; a prova é a regeneração).
- **Cópia separada na Edge Function:** `supabase/functions/parse-laudo/database.types.ts` (165 linhas, também manual). Roda em Deno, fora do `tsc` do `web/`; não faz parte do item 4 do plano (ver Fora de escopo).
- **Casts `as unknown`: 8 ocorrências em 7 arquivos de `web/src`:** `app/api/cron/purge-claim-events/route.ts:53` (`service as unknown as {` : cliente tipado à mão porque a RPC não está nos tipos), `app/api/lab/export/route.ts:123` (`resultado_ia as unknown as ResultadoIA`), `app/api/lab/pacientes/[petId]/exames-manuais/route.ts:113` e `app/api/laudos/[id]/results-local/route.ts:156` (`result as unknown as Json`), `app/api/laudos/[id]/review/route.ts:120-121` (`as unknown as Json` duas vezes), `lib/lab/laudo-reanalysis.ts:301` (`await response.json() ... as unknown`, estreitamento de resposta HTTP) e `lib/lab-free/storage.ts:313` (`parsed as unknown as StoredFreeLabState`, JSON do `localStorage`). Quatro deles são o mesmo padrão (argumento `Json` de RPC); os dois últimos são validação de dado externo, que pede guarda de tipo, não só tipo gerado.
- **CI hoje não gera nem confere tipos.** O job `database-contract` (`.github/workflows/ci.yml:76-117`) já sobe um Postgres local e faz o replay das migrations (`:95` `supabase db start`, `:98` `supabase db reset --local --no-seed`), com a CLI fixada em 2.107.0 (`:87-92`). **Esse mesmo ambiente basta para `supabase gen types typescript --local`:** a geração de tipos não precisa de segredo, projeto remoto nem credencial do dono.

### Workflows, E2E e deploy (itens 5, 6 e 7)

- **Três workflows em `.github/workflows/`:** `ci.yml` (171 linhas; jobs `quality`, `database-contract`, `edge-contract`; dispara em push e PR para `main`/`develop` e `workflow_dispatch`), `node.js.yml` (107 linhas; "Public UI tests"; jobs `build` e `cross-browser-smoke` com matriz de 3 navegadores; mesmos gatilhos) e `supabase-keep-alive.yml` (81 linhas; `schedule` às 06h e 18h; **sem service role desde a `ITER-003`**: 0 referências a `SERVICE_ROLE`, só `CRON_SECRET`). **Divergência do plano/da auditoria:** o item "dois workflows sobrepostos" passa a ser só `ci.yml` × `node.js.yml`; o keep-alive não sobrepõe nada.
- **Builds duplicados.** `ci.yml:71` (`npm run build`, job `quality`) e `node.js.yml:42` (`npm run build`, job `build`) compilam o mesmo commit com o mesmo `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co` de placeholder. O job `cross-browser-smoke` (`node.js.yml:67-107`) não compila: o `webServer` do Playwright cai em `npm run dev` quando `PLAYWRIGHT_USE_PRODUCTION_SERVER` não é `1` (`web/playwright.config.ts:26-32`), então o smoke de Firefox e WebKit roda contra o servidor de desenvolvimento, não contra o artefato de produção. `npm ci` e `verify-supply-chain` são repetidos em cada job (4 jobs de `web/`, 5 com a matriz).
- **A lista dos 11 specs públicos existe em dois lugares escritos à mão:** `node.js.yml:47-58` e `web/scripts/predeploy-check.mjs:127-137` (a mesma ordem, sem `--project=chromium`; o predeploy passa `--workers=1` e as variáveis de produção local). O terceiro lugar são os regex de `web/playwright.config.ts:6-7` (`cross-browser-smoke` e `local-extraction-auth`) que decidem os projetos. Specs **fora de qualquer lista de CI**: `lab-crud.spec.ts`, `upload-ia.spec.ts`, `photo-intake.spec.ts`, `local-extraction-auth.spec.ts` (autenticados/destrutivos). O `retries: process.env.CI ? 2 : 0` (`playwright.config.ts:18`) fica como está.
- **E2E autenticado hoje não roda no CI.** `auth.spec.ts` tem 4 casos autenticados que pulam por falta de credencial (`test.skip(...)`, `auth.spec.ts:16,28`; `lab-crud.spec.ts:7,188`: `E2E_VET_EMAIL`/`E2E_VET_PASSWORD`; STATUS §1: "4 skipped pré-existentes"). Os ciclos `web/scripts/e2e-auth-rls-cycle.mjs`, `e2e-lab-crud-cycle.mjs`, `e2e-upload-ia-cycle.mjs` têm modo `--local` (`assertLocalSupabaseTarget`, só `127.0.0.1`) e modo remoto que exige confirmação explícita de staging (`SUPABASE_ENVIRONMENT=staging` + `SUPABASE_MUTATION_CONFIRMATION=CONFIRM_STAGING_MUTATION:<ref>`), conforme `docs/runbooks/staging-homologacao-e2e-runbook.md`. Esse runbook é de 2026-11-19 e está defasado (fala em 31 migrations, 17 suítes e CLI 2.115.0; o CI fixa 2.107.0).
- **Staging e proteção da `main`: não existem no repositório.** Não há `.github/CODEOWNERS`, nem ruleset exportado, nem workflow de staging, nem `.github/rulesets/`. O `ci.yml` já dispara em `pull_request` para `main`, mas **nenhuma regra obriga PR ou checks** (auditoria: "1 merge em 51 commits" no momento da auditoria; o histórico atual tem 118 commits). Se a `main` está protegida no painel hoje, **não verificado**: só o painel do GitHub mostra. Os nomes dos checks que poderiam ser obrigatórios hoje são os `name:` dos jobs: "Quality Gates", "Database Contract", "Edge Runtime Contract" (`ci.yml`), "build" e "Smoke ..." (`node.js.yml`, sem `name:` no job `build`, o que torna o nome do check ambíguo). O plano Supabase em produção é Free (STATUS S-05: sem backup acessível); **não verificado** se branching está disponível no plano, o que condiciona D4.
- **Edge Function `parse-laudo`: deploy 100% manual.** Só aparece como comando de runbook: `supabase functions deploy parse-laudo --project-ref <ref>` em `docs/runbooks/iter-003-aplicacao-producao.md:349` e `iter-002-aplicacao-producao.md:142`, com rollback também manual (`iter-003...md:561`). Nenhum workflow de `.github/` faz deploy de função (busca por `functions deploy`: 0). STATUS §2: produção tem a "v11 publicada em 2026-11-05"; **nada verificado depois**, e o repositório já tem mudanças da `ITER-002` e `ITER-003` na função (`contracts.ts` 991 linhas, `index.ts` 981 linhas). `web/scripts/verify-edge-functions.mjs` (134 linhas) só confere pins de dependência e a estrutura dos fontes (`deno.json`, `deno.lock`), não compara a versão publicada com o repositório.
- **Drift de schema produção × repositório: só existe a metade do repositório.** `supabase/migration-integrity.json` + `web/scripts/lib/migration-integrity.mjs` + `npm run check:migrations` protegem o histórico no Git (append-only, SHA-256), mas o próprio manifesto declara `remoteAttestation: false` (ADR-002 §Decisão 2): igualdade com produção não é atestada. A comparação com produção hoje é manual, pelo pacote somente leitura `web/scripts/staging-audit/sql/` (`06-producao-migrations-objetos.sql` e `09-iter003-blindagem.sql`, executados pelo dono). Produção atestada tem 31 migrations; o repositório tem **44**; as 13 pendentes (6 da `ITER-002`, 7 da `ITER-003`) aguardam os runbooks (STATUS §2).
- **`docs/STATUS.md` está defasado quanto ao `main`:** diz `main` = `34a5e17` e "branch de trabalho `claude/vigilant-ride-mvsuc5` (Sprint 3)" (`STATUS.md:12-13`), mas o `main` atual é `525aaa3` (merge do PR #30, que traz a Sprint 3). Corrigir faz parte do AC de fechamento.

## Restrições explícitas

- **Agentes não têm credenciais de produção nem acesso a painéis** (invariante 6 de `.claude/CLAUDE.md`). Tudo o que depende do dono (criar projeto ou branch de staging no Supabase; segredos no GitHub; proteção da `main` em Settings; segredos de deploy da Edge Function; projeto de teste para E2E autenticado) é entregue como **código ou workflow pronto + runbook em `docs/runbooks/`**. Os ACs dessas áreas são separados em **"pronto no repositório"** (fecha o Done) e **"ativação pelo dono"** (fora do Done; evidência colada em `docs/STATUS.md` depois). Nenhum agente lê, copia, cria ou escreve segredo; workflows referenciam `secrets.*` e `vars.*` por nome e **falham fechado e com mensagem clara** quando faltam, sem executar passo contra alvo real.
- **Motores clínicos (invariante 5).** Extração **sem mudança de comportamento**: testes de caracterização escritos e verdes **antes** de mover qualquer código (AC7). Nenhum valor clínico, tabela, limite, arredondamento ou texto de resultado é alterado. As três ferramentas continuam contidas por `ClinicalReviewNotice` + `noindex` e fora do sitemap. Reativar exige homologação clínica e não faz parte desta story.
- **Migrations append-only.** Esta sprint **não deve precisar de migration nova** (gerar tipos, workflows, testes e refatoração de TypeScript não tocam o schema). **Se qualquer tarefa exigir migration** (por exemplo, uma RPC que falta nos tipos), o executor **sinaliza e para**, e a story é revista pelo @po antes (nova migration entra em `supabase/migration-integrity.json` e `npm run check:migrations`). `supabase/migrations_staged/` e `supabase/tests_staged/` não são tocados.
- **Piso de cobertura numérico não é inventado aqui.** O valor sai do @qa (AC1), a partir da cobertura **medida** na base (`docs/qa/`). Nenhum AC fixa "70%" ou equivalente.
- **Sem PII** em fixtures, logs, relatórios de cobertura, artefatos de CI e runbooks (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico, IDs reais). Fixtures: UUIDs e e-mails sintéticos de domínio reservado.
- **Service role só depois de autorizar no servidor**, nunca em `'use client'` nem em `NEXT_PUBLIC_*`; rotas de cron exigem `CRON_SECRET`. Testes de handler usam fakes e nunca chaves reais.
- **Nenhum teste, script ou workflow desta story contém URL, ref ou chave de produção** (busca textual pelo ref registrado em `docs/STATUS.md` S-01 e por `vetdorim.com.br` nos arquivos novos). Alvos de mutação são sempre local (`127.0.0.1`) ou o projeto de teste/staging confirmado explicitamente.
- **Dependências novas** (ferramenta de cobertura, plugin, ação do GitHub) só entram com versão exata/SHA fixados e passando `node scripts/verify-supply-chain.mjs` e `npm run check:audit`. Preferir o que o Node 22 já traz (`--experimental-test-coverage`).
- **Autoridade:** `git push`, `gh pr create/merge`, gestão de MCP e a aplicação de qualquer configuração de painel só com o @devops e com confirmação do dono; esta story não faz commit nem push.
- **A pasta `web/` usa Next.js 16.** Antes de mexer em build, `next start` ou artefato `.next`, o @dev/@devops lê o guia correspondente em `web/node_modules/next/dist/docs/` (`web/AGENTS.md`).
- Não alterar valores de referência clínica nem a lógica de `lib/lab/` além do necessário para eliminar casts.

## Dependências

- **Sprints 0 a 3 (`ITER-000` a `ITER-003`)** no `main`. A `ITER-003` fornece `web/tests/unit/support/` (fakes e hooks de módulo), o teste negativo Vet A × Vet B (`supabase/tests/tenancy_negative_test.sql`), o inventário de rotas por AST (`clinic-required-routes.test.ts`) e os eventos de telemetria; esta story reaproveita, não refaz.
- **`ITER-003` e `ITER-002` não estão aplicadas em produção** (STATUS §2). O deploy automatizado da Edge Function (AC17) **não pode ser ativado** antes de as migrations delas estarem aplicadas: a função nova falha fechada (503) e depende de RPCs e do contador que só existem nas migrations pendentes. A ordem é dependência dura do runbook (AC21).
- **`docs/clinical/`:** os motores só mudam de lugar; qualquer dúvida sobre valor volta ao veterinário, não ao @dev.
- **Supabase CLI 2.107.0 fixada no CI** (`ci.yml:87-92`) e Docker nos runners `ubuntu-latest` (já usado em `database-contract` e `edge-contract`).
- **Decisões do dono** (D4 a D9) bloqueiam, no máximo, a **ativação** do item correspondente em produção; nenhuma bloqueia o Done.

## Critérios de aceitação

Cada critério indica o item do plano (Sprint 4, 1 a 7), o critério de pronto do plano, ou o achado da auditoria (seção 3 ou 4 de `docs/relatorios/auditoria-geral-2026-12-01.md`) que o origina. Os ACs marcados **[Dono]** são de ativação e **não** bloqueiam o Done.

### Estratégia e piso (plano: comando da sprint "@qa define a estratégia de testes e o piso de cobertura"; critério de pronto "cobertura medida")

1. **Estratégia de testes e piso definidos pelo @qa antes da implementação.** Dado o código em `525aaa3`, quando o @qa executa a Onda 0, então existe `docs/qa/estrategia-de-testes-e-cobertura.md` (nome sugerido) que: (a) classifica os 37 arquivos de `tests/unit` em **comportamento**, **guardrail (textual)** ou **misto**, com o inventário por arquivo (substitui a heurística do Contexto); (b) registra o **valor de cobertura medido na base** (linhas, branches e funções, global e por pasta de `src/`), com o comando e a data; (c) define o **piso mínimo**, o escopo a que ele se aplica (por exemplo, `src/lib` e `src/app/api`, excluindo `tests/`, `support/` e componentes de UI sem teste de render) e a política de aumento, **justificados por esse valor medido** e **sem número pré-fixado nesta story**; (d) define a regra para rotas de `api/` isentas de teste de handler (AC5) e para o que conta como guardrail. Origem: comando da sprint; auditoria seção 1 ("cobertura não é medida").

### Script de teste, cobertura e lint (plano item 1)

2. **`npm test` descobre os testes por glob.** Dado um novo `*.test.ts` em `web/tests/unit/` (fora de `support/`), quando `npm test` roda, então o arquivo é executado sem editar `web/package.json`; a lista manual de 37 arquivos (`package.json:17`) deixa de existir. Um teste de proteção falha se o número de arquivos executados for menor que o de `*.test.ts` no diretório. A raiz continua `npm test` (`package.json` da raiz `:11`). Origem: plano item 1; auditoria seção 3 (Testes: "lista manual de arquivos no script `test`").
3. **Cobertura medida e com piso.** Dado o script de teste do AC2, quando `npm test` (ou o script de cobertura que o CI chama, nome a definir pelo @dev) roda, então produz o relatório de cobertura (texto no log e um formato legível por máquina, por exemplo `lcov`, em `web/coverage/`, já ignorado em `web/.gitignore:14`), e **falha** se a cobertura do escopo definido no AC1 ficar abaixo do piso do @qa. O piso lê-se de um único lugar versionado (arquivo de configuração ou constante), não de variável de ambiente do CI. Origem: plano item 1 e critério de pronto.
4. **Lint também em `scripts/` e `tests/`.** `npm run lint` passa a cobrir `web/src/`, `web/scripts/` e `web/tests/` (`eslint.config.mjs` e o script `lint`, e `lint:fix` coerente). Os erros que surgirem são corrigidos sem mudar comportamento; regra desligada para "passar" exige comentário com motivo e é listada no Dev Agent Record. Os `node --check` de `predeploy-check.mjs` deixam de ser a única verificação dos scripts. Origem: plano item 1.

### Handlers de rota e guardrails (plano item 2)

5. **Os handlers das rotas de API são executados em teste.** Dado cada um dos 21 `route.ts` de `web/src/app/api/`, quando a suíte roda, então existe teste que **importa e chama o handler** com os fakes de `tests/unit/support/` e cobre ao menos: sem sessão (401), sem clínica ativa (403 `CLINIC_REQUIRED`, nas rotas clínicas), corpo inválido (400), caminho feliz com o efeito esperado no fake (por exemplo, a RPC chamada com `clinic_id` da sessão e nunca do corpo) e falha do banco (resposta sem detalhe interno nem PII). Cron (4 rotas) e `health/security`: segredo ausente ou curto (503), `Authorization` inválido (401) e caminho autorizado, sempre com `CRON_SECRET` sintético; `health` e `health/readiness` (públicas): resposta de estado sem detalhe interno nem PII. Rotas dispensadas só por regra do AC1(d), com justificativa em uma lista versionada. Teste de inventário falha se surgir `route.ts` sem teste de handler nem exceção registrada. As 4 rotas que já têm teste (`tutores`, `pets`) são mantidas e contam. Origem: plano item 2; auditoria seção 3 ("nenhuma rota de API executada em teste").
6. **Testes textuais separados num arquivo de guardrails.** Os testes que só leem código-fonte, SQL, YAML ou JSON como texto (regex sobre `readFileSync`) saem dos arquivos de comportamento e passam para um arquivo `web/tests/unit/guardrails.test.ts` (ou diretório equivalente se a decisão D3 assim fixar), com cabeçalho dizendo que ali **não** há execução de código. **Nenhuma asserção é removida ou enfraquecida:** o @dev registra a contagem de testes e de asserções antes e depois, por origem. Os testes mistos (por exemplo `production-safety.test.ts`, `frontend-safety.test.ts`) são divididos: a parte que executa lógica de `src/` fica onde está; a parte textual vai ao arquivo de guardrails. Guardrails **não contam** para a cobertura do AC3. Origem: plano item 2; auditoria seção 1 ("~36% só leem código como texto").

### Motores clínicos (plano item 3)

7. **Testes de caracterização antes de mover (sem mudança de comportamento).** Antes de qualquer extração, existem testes que fixam as saídas **atuais** de: `calcularDietaRenal`, `calcularDietaMultimarca`, `estimarPesoIdeal` e `getLinha*` (`dieta-renal-calculator.ts`); `calcMaintenance` e `calculate` da fluidoterapia; e cada cálculo de eletrólitos (potássio, bicarbonato, cálcio, fósforo, magnésio), em casos de borda (limites de tabela, `exceedsLimit`, peso mínimo e máximo, cada espécie, cada faixa de `K_TABLE`) e casos centrais. Os valores esperados são **o que o código faz hoje**, capturados por execução, e cada arquivo de teste declara em cabeçalho que ele fixa o comportamento atual e **não** valida clinicamente. Esses testes passam no commit **anterior** à extração. Origem: plano item 3; restrição do plano ("continuam contidos"); auditoria seção 3 ("dieta, fluido e eletrólitos sem teste").
8. **Motores como funções puras com testes.** Fluidoterapia e eletrólitos passam a funções puras em `web/src/lib/` (nomes a definir pelo @dev), sem React, DOM nem `FormData`; os componentes só leem entrada, chamam a função e renderizam. A dieta, que já é pura (`lib/dieta-renal-calculator.ts`), **não é movida**: só ganha os testes do AC7 e, se houver lógica restante no componente (`DietaRenalCalculator.tsx:263`), a mesma extração. **Os testes do AC7 passam sem alterar nenhum valor esperado.** Prova de que nenhum valor clínico mudou: o diff das tabelas e constantes (`K_TABLE`, `BAG_SIZES`, `RECOMMENDED_HOURS`, `DEHYDRATION_SIGNS`, limite de 0,5 mEq/kg/h, `LINHAS_ALIMENTO` etc.) é conferido pelo @qa como **movimento puro** (mesmos números, mesma ordem), registrado em QA Results. Origem: plano item 3.
9. **Contenção preservada (invariante 5).** Depois da extração, as três páginas continuam com `ClinicalReviewNotice` e `robots: { index: false, follow: true }`, continuam fora de `sitemap.ts`, e o teste `clinical-homologation-gates.test.ts` (ou o guardrail que o herdar) passa sem afrouxamento. As funções extraídas não são importadas por nenhuma página indexável. Origem: plano item 3 ("continuam contidos"); `.claude/CLAUDE.md`, invariante 5.

### Tipos gerados e casts (plano item 4)

10. **Tipos gerados pela CLI, no CI, com `git diff --exit-code`.** O arquivo de tipos do `web/` deixa de ser manual: é gerado por `supabase gen types typescript` a partir do **replay local** do banco (job `database-contract` ou job dedicado após ele, sem segredo), commitado no repositório, e o CI, depois de gerar, roda `git diff --exit-code` sobre ele e **falha o build se houver diferença**. O cabeçalho "escrito à mão" de `database.ts:8-14` é substituído por cabeçalho de arquivo gerado. Um script de repositório (por exemplo `npm run gen:types`) permite regenerar localmente. O local final do arquivo (manter `web/src/types/database.ts` ou novo caminho) é decisão do @dev, sem quebrar imports (`@/types/database`). **Prova de que o gate funciona:** alterar localmente uma coluna em cópia descartável e mostrar o job vermelho (ou rodar o comando de diff contra o arquivo adulterado), registrado no Dev Agent Record; nada disso é commitado. Origem: plano item 4; critério de pronto ("drift de tipos quebra o build").
11. **Eliminar os casts `as unknown`.** Os 8 casts de `web/src` (arquivos no Contexto) são removidos por tipos gerados (AC10), tipo auxiliar para `Json` ou guarda de tipo/validação em runtime para dado externo (`laudo-reanalysis.ts:301`, `lab-free/storage.ts:313`), sem `any` e sem `@ts-expect-error`. `cron/purge-claim-events/route.ts:53` usa o cliente tipado depois da regeneração. Uma regra de lint ou um guardrail impede reintroduzir `as unknown as` em `web/src`; exceção só com comentário de motivo. `npm run typecheck` verde. Os testes de caracterização e de handlers (AC5) cobrem as rotas tocadas, que não mudam de comportamento. Origem: plano item 4. **Se a regeneração mostrar que uma RPC usada pelo app não existe no schema, ou exigir migration, o executor sinaliza e para (Restrições).**

### Workflow único, E2E e CI (plano item 5)

12. **Workflow único com build reaproveitado (pronto no repositório).** `.github/workflows/node.js.yml` é fundido em `ci.yml`: **um** `npm run build` por commit, cujo artefato (ou o próprio job) é reaproveitado pelos E2E; `npm ci` e `verify-supply-chain` não se repetem em cada job além do necessário (cache ou artefato). Os gatilhos, `permissions: contents: read`, `concurrency`, versões fixadas por SHA e Node 22.18.0 são preservados. O smoke de Firefox/WebKit/tablet passa a rodar contra o build de produção (ou a decisão de manter `npm run dev` fica registrada em D11 com motivo). Os `name:` dos jobs são **explícitos e estáveis** (viram os checks obrigatórios do AC16). `supabase-keep-alive.yml` não muda. Origem: plano item 5; auditoria seção 3 ("dois workflows sobrepostos").
13. **Lista única de E2E (pronto no repositório).** A lista de specs deixa de estar escrita em `ci.yml`/`node.js.yml` e em `predeploy-check.mjs`; uma única fonte (projetos ou tags do `playwright.config.ts`, ou um manifesto lido pelos dois) define os grupos **público**, **cross-browser**, **autenticado local** e **autenticado remoto/destrutivo**. CI e `check:predeploy` consomem a mesma fonte. Teste falha se existir `*.spec.ts` em `tests/e2e/` sem grupo. Os 11 specs públicos de hoje continuam rodando no mesmo ambiente (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, `--workers=1`). Origem: plano item 5.
14. **E2E autenticado no CI (pronto no repositório).** Existe job (ou workflow chamado) que executa os specs autenticados (`auth.spec.ts` casos autenticados e, quando viável, `lab-crud.spec.ts`) contra um alvo de teste **que nunca é produção**, com usuários sintéticos criados e removidos pelos ciclos existentes (`e2e-auth-rls-cycle.mjs`, `e2e-lab-crud-cycle.mjs`, que já recusam alvo fora do esperado), e **pula com aviso explícito (não passa em silêncio)** quando o alvo ou os segredos não estão configurados. O mecanismo (stack Supabase local efêmero no runner, projeto de teste hospedado, ou os dois) é decidido em D7 e registrado; o código fica pronto e dormente para a parte hospedada. Os 4 skips pré-existentes por credencial deixam de ser invisíveis: o relatório do CI mostra quantos specs foram executados e quantos pulados. **[Dono]** AC14a: criar o projeto de teste, configurar os segredos e variáveis e ver o job executar (evidência no STATUS). Origem: plano item 5; auditoria seção 3 ("E2E autenticados pulados sem credenciais").

### Staging, `main` protegida e PR (plano item 6)

15. **Staging pronto no repositório.** `docs/runbooks/` ganha runbook de staging (novo, ou atualização explícita de `staging-homologacao-e2e-runbook.md`, hoje defasado) com: como criar o projeto ou branch de staging conforme D4, como aplicar migrations nele **antes** de produção, quais segredos e variáveis do GitHub configurar (por nome, nunca valor), como rodar o E2E autenticado (AC14) e as checagens de drift (AC18) contra ele, como destruí-lo/reiniciá-lo e o que **nunca** apontar para ele (dados reais). Um workflow de staging (por exemplo `staging.yml`) fica pronto, **desativado por padrão** (`workflow_dispatch` e condicionado a `vars.STAGING_ENABLED`), aplica migrations e a Edge Function em staging e falha fechado se faltar segredo. **[Dono]** AC15a: criar o staging e configurar os segredos (D4, D5). Origem: plano item 6; auditoria seção 3 ("sem staging").
16. **`main` protegida com checks obrigatórios e PR (pronto no repositório + ativação).** Pronto no repositório: runbook (no mesmo documento do AC15 ou separado) com a **lista exata dos checks obrigatórios** (os `name:` dos jobs do AC12), as regras (PR obrigatório, branch atualizada, sem push direto, sem force-push, resolução de conversas, aprovação conforme D6) e os passos no painel ou por `gh api`, e um ruleset exportável (por exemplo `.github/rulesets/main.json`) pronto para importar. **[Dono]** AC16a: aplicar a proteção (só o @devops, com confirmação do dono, `gh`/painel) e abrir um PR de teste cujo check vermelho **bloqueia** o merge; evidência (nomes dos checks, captura sem dados pessoais) colada no STATUS. Origem: plano item 6; critério de pronto ("PR com checks obrigatórios funcionando").

### Edge Function e drift de schema (plano item 7)

17. **Deploy automatizado da Edge Function `parse-laudo` (pronto no repositório).** Workflow (por exemplo `deploy-edge-function.yml`) que, depois de os gates do `ci.yml` passarem na `main` (ou por `workflow_dispatch`), executa `supabase functions deploy parse-laudo` com a CLI fixada em 2.107.0, usando **GitHub Environment** com aprovação manual conforme D8 e `secrets.*`/`vars.*` por nome; falha fechado e **não** faz nada se faltar segredo ou ambiente; faz deploy primeiro em staging quando D4 existir; roda `verify-edge-functions.mjs` e o bundle do `edge-contract` antes; nunca imprime token. O runbook de produção das `ITER-002/003` (passo 7 de `iter-003-aplicacao-producao.md`) é atualizado para apontar o workflow como caminho preferencial e o comando manual como contingência. **[Dono]** AC17a: criar o Environment, o token de acesso e as variáveis; confirmar a primeira execução; **não ativar antes de as migrations da `ITER-002` e da `ITER-003` estarem aplicadas** (Dependências). Origem: plano item 7.
18. **Checagem de drift de schema produção × repositório (pronto no repositório).** Existe workflow agendado e acionável por `workflow_dispatch` (mecanismo em D9) que compara o estado do banco alvo (staging; produção só quando o dono autorizar) com o repositório e **falha com relatório sem PII** quando há diferença: no mínimo versões de migrations aplicadas × `supabase/migrations/` e `supabase/migration-integrity.json`; idealmente diferença de objetos (policies de `storage.objects`, funções, grants) usando as consultas somente leitura de `web/scripts/staging-audit/sql/`. **Somente leitura:** credencial de leitura, nenhum `INSERT`/`UPDATE`/`DELETE`/DDL, nenhum segredo no log. Pronto e dormente até a ativação. `docs/architecture/ADR-002-migration-integrity-and-drift.md` ganha adendo dizendo que o manifesto continua com `remoteAttestation: false` e que a atestação passa a ter o workflow como fonte. **[Dono]** AC18a: configurar a credencial somente leitura e executar a primeira checagem. Origem: plano item 7.

### Runbook, gates e critério de pronto do plano

19. **Cobertura publicada no CI (critério de pronto).** O job de testes do `ci.yml` publica a cobertura: tabela resumida no `GITHUB_STEP_SUMMARY` e o relatório (`lcov`/texto) como artefato; o piso do AC3 quebra o job. A publicação não contém PII (só caminhos de código e percentuais). **Para o Done** basta o passo pronto no workflow e a simulação local (relatório gerado e piso quebrando o script por adulteração descartável); a primeira execução real no GitHub só acontece depois do push do @devops e entra no STATUS, sem bloquear o Done. Origem: critério de pronto do plano ("cobertura medida e publicada no CI").
20. **Drift de tipos quebra o build (critério de pronto).** O job do AC10 consta, pelo `name:` exato, na lista de checks obrigatórios e no ruleset do AC16 (pronto no repositório); vê-lo bloquear um PR real é parte do AC16a [Dono]. Origem: critério de pronto ("drift de tipos quebra o build").
21. **Runbook de ativação e ordem.** `docs/runbooks/iter-004-ativacao-ci-staging.md` (nome sugerido) reúne, na ordem, **tudo o que é ativação pelo dono** (AC14a, AC15a, AC16a, AC17a, AC18a), com pré-condição "story Done e confirmação explícita do dono", o que **não** fazer (apontar E2E mutante para produção; ativar o deploy da Edge Function antes das migrations pendentes; marcar check como obrigatório antes de ele existir e estar estável), verificação de cada passo, e rollback (desfazer a proteção da `main`, desativar o workflow, voltar ao deploy manual). Não contém credenciais nem PII. Origem: restrição de produção (invariante 6) e comando da sprint.
22. **Invariantes e segurança transversais.** Nenhum log, artefato, fixture, runbook ou relatório contém PII; nenhum teste, script ou workflow contém URL, ref ou chave de produção (busca textual, Restrições); nenhum workflow expande segredo em `run:` sem passar por `env:`; ações novas fixadas por SHA; `permissions:` mínimas por job; `.staged` com `git diff` vazio; **nenhuma migration nova** (ou sinalização conforme Restrições). Origem: `.claude/CLAUDE.md`, invariantes 1 a 7.
23. **Gates verdes, STATUS e graphify.** Em `web/`: `npm run lint` (agora com `scripts/` e `tests/`), `npm run typecheck`, `npm test` (com cobertura e piso), `npm run check:migrations`, `npm run check:edge`, `npm run audit:staging`, `npm run build` e `npm run check:predeploy` verdes; e, se o E2E autenticado local do AC14 estiver pronto, executado ao menos uma vez com o resultado registrado. O CI remoto fica verde **depois** do push do @devops (a story não faz push). `docs/STATUS.md` é atualizado: `main` e branch de trabalho corrigidos (hoje `34a5e17` e `claude/vigilant-ride-mvsuc5`, defasados), contagens de testes e cobertura base, Sprint 4 como `InReview`/`Done` local, e **nenhum** item de painel ou de produção (staging, proteção da `main`, segredos, deploy da função, drift) marcado como feito por esta story. `docs/README.md` indexa os documentos novos. `graphify update .` ao fim. Origem: gate de saída de `.claude/CLAUDE.md`; critério de pronto do plano.
24. **QA gate.** `@qa *qa-gate` reexecuta os gates do AC23, confere AC1 a AC23 com evidência (inclusive a conferência de movimento puro do AC8 e a prova do AC10), faz a revisão manual no lugar do CodeRabbit e registra o veredito em QA Results. Origem: comando da sprint ("Feche com @qa *qa-gate").

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| D1 | **Piso numérico de cobertura**, escopo ao qual se aplica e política de aumento, a partir do valor medido na base. **Não pré-escolhido nesta story.** | @qa | `docs/qa/estrategia-de-testes-e-cobertura.md` (AC1) e arquivo de configuração versionado (AC3) | AC3, AC19; toda a Onda 1 depende do valor |
| D2 | Ferramenta de cobertura e formato: `--experimental-test-coverage` do Node (já funciona com `--experimental-strip-types`, conferido) ou pacote externo (`c8`); como excluir `support/` e guardrails | @dev, com @qa | Dev Agent Record | AC2, AC3 |
| D3 | Guardrails: um arquivo único `guardrails.test.ts` (como pede o plano) ou diretório `tests/guardrails/` com índice, se o volume (centenas de asserções textuais em `production-safety` e `frontend-safety`) tornar o arquivo único ilegível | @dev, com @qa | Dev Agent Record | AC6 |
| D4 | **Staging:** projeto Supabase separado ou branching. **Não verificado** se o plano atual (Free) permite branching; projeto separado pode ter custo e ocupar a cota de projetos Free. Quem paga e onde fica | **Dono** (conta e custo); @devops propõe | `docs/STATUS.md` §4 e runbook (AC15) | **Só a ativação** de AC15a, AC17a e AC18a em staging; não bloqueia o Done |
| D5 | **Segredos e variáveis do GitHub** (token de acesso da CLI, ref do projeto de staging e de produção, senha/URL de leitura do banco, `STAGING_ENABLED`) e **GitHub Environments** `staging` e `production` | **Dono** (cria; agentes só citam nomes) | Runbook (AC21) | **Só a ativação** |
| D6 | **Proteção da `main`:** número de aprovações (há um único committer humano; exigir 1 aprovação pode travar o fluxo), se administradores podem contornar, checks obrigatórios (lista do AC16) | **Dono**, com @devops | Runbook (AC16) e `docs/STATUS.md` §4 | **Só a ativação** (AC16a) |
| D7 | **Mecanismo do E2E autenticado no CI:** (a) stack Supabase local efêmero no runner (scripts já têm `--local`, sem segredo e sem custo), (b) projeto de teste hospedado (o plano diz "projeto de teste"; segredos e usuários sintéticos do dono) ou (c) ambos, com (a) obrigatório e (b) opcional. O @devops recomenda e o dono confirma | @devops (desenho); **dono** se envolver projeto hospedado | Dev Agent Record e runbook | AC14 (código); **ativação** hospedada fica com o dono |
| D8 | **Deploy da Edge Function:** automático em cada merge na `main`, ou só por `workflow_dispatch` com aprovação do Environment `production`; token de acesso (`SUPABASE_ACCESS_TOKEN`) e ref | **Dono** (segredo e política); @devops (workflow) | Runbook e `docs/STATUS.md` §4 | **Só a ativação** de AC17a; ordem com migrations pendentes é dependência dura |
| D9 | **Mecanismo de drift:** só versões (`supabase migration list --linked`), diferença estrutural (`supabase db diff --linked`, que precisa de Docker e de credencial de banco) ou o pacote SQL somente leitura de `web/scripts/staging-audit/sql/` (sem Docker, só leitura); qual alvo (staging, produção) e qual **role somente leitura** o dono cria | @devops (desenho); **dono** (role e alvo) | Dev Agent Record, ADR-002 (adendo) e runbook | AC18 (código); **ativação** fica com o dono |
| D10 | Tipos gerados: origem (**replay local**, recomendado: sem segredo e determinístico com a CLI fixada) ou projeto vinculado (depende de D5); caminho final do arquivo; se o gate roda no job `database-contract` ou em job próprio | @devops com @dev | Dev Agent Record | AC10 |
| D11 | Build reaproveitado: um job de build que publica artefato `.next` para os jobs de E2E, ou um só job grande; E2E cross-browser contra `next start` ou mantém `npm run dev` | @devops | Dev Agent Record | AC12 |
| D12 | Lista de rotas de `api/` dispensadas de teste de handler (se houver) e o critério (por exemplo, `health/*` sem lógica) | @qa | `docs/qa/estrategia-de-testes-e-cobertura.md` | AC5 |

## Definição de pronto

- **AC1 a AC13, AC19 a AC24 atendidos e evidenciados** (saída dos gates, nomes dos testes, contagens antes/depois) no Dev Agent Record. Os ACs **AC14 a AC18** estão atendidos **na parte "pronto no repositório"**; as partes **[Dono]** (AC14a, AC15a, AC16a, AC17a, AC18a) ficam registradas como pendentes e **não bloqueiam o Done**.
- **Gate de saída:** `npm run lint`, `npm run typecheck` e `npm test` **verdes**, mais `check:migrations`, `check:edge`, `audit:staging`, `build` e `check:predeploy`.
- **Cobertura publicada no CI** (resumo no job e artefato) e com piso do @qa que quebra o job (AC3, AC19).
- **Drift de tipos quebra o build:** `git diff --exit-code` sobre os tipos gerados, com prova de que o gate falha (AC10, AC20).
- **Checks obrigatórios documentados:** nomes exatos dos jobs, regras da `main` e ruleset pronto no repositório; a ativação em Settings é do dono (AC16, AC21).
- Motores clínicos: testes de caracterização verdes **antes e depois** da extração, sem alteração de valor esperado, e contenção intacta (AC7 a AC9).
- Decisões D1, D2, D3, D10, D11 e D12 registradas; D4 a D9 registradas como pendentes do dono quando não decididas, **sem impedir o Done** (workflows e runbooks ficam prontos e dormentes).
- Nenhuma migration nova (ou sinalizada e revista, conforme Restrições); `.staged` intocado.
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **A ativação em painel e em produção (staging, segredos, proteção da `main`, deploy da função, drift) NÃO faz parte do Done.** Depois do Done, o @devops executa o runbook (AC21), só com confirmação explícita do dono, e as evidências entram em `docs/STATUS.md`. Só lá os itens são marcados como encerrados. A meta do plano (Testes 50 para 75; DevOps 50 para 75; Arquitetura 66 para 72) é estimativa, reavaliada ao fim da sprint, e a de DevOps só se confirma depois da ativação.

## Fora de escopo

- Criar projeto ou branch de staging, criar ou editar segredos e Environments do GitHub, ligar proteção da `main`, criar token de deploy, criar role somente leitura, executar qualquer coisa contra produção. Tudo isso é ativação pelo dono (AC14a a AC18a).
- Aplicar migrations (inclusive as da `ITER-002` e da `ITER-003`) em qualquer ambiente real; essa ordem continua nos runbooks das iterações respectivas.
- Mudar qualquer valor, tabela, limite, arredondamento ou texto clínico dos motores; homologação clínica e reativação das três calculadoras (`docs/clinical/`, Sprint 8).
- Estadiamento IRIS, TFG e Δ creatinina (`lib/tfg-calculator.ts`, `lib/aki-grading.ts`): já são funções puras (o segundo tem `aki-delta-golden.test.ts`); não fazem parte do item 3.
- Tipos da Edge Function (`supabase/functions/parse-laudo/database.types.ts`, manual, Deno): geração própria fica para a Sprint 6 (quebra de `parse-laudo/index.ts`) ou story própria, salvo se o @dev provar que o mesmo mecanismo do AC10 a cobre sem esforço.
- Acessibilidade (axe no E2E, Sprint 5), limpeza e quebra de arquivos grandes (Sprint 6), LGPD, backup e restore testados (Sprint 7).
- Testes de componentes React/E2E novos de UI além do necessário para o gate do AC13; reescrever os specs existentes.
- Reduzir cópias do framework de agentes ou limpar `web/public/logo/` (Sprint 6).

## 🤖 CodeRabbit Integration

> **CodeRabbit Integration**: não disponível neste ambiente. A CLI só roda em WSL; `core-config.yaml` a habilita (`coderabbit_integration.enabled: true`, modo WSL), mas o ambiente desta story não tem WSL. **Revisão por @qa**, manual, registrada em QA Results (mesmo padrão de `ITER-000` a `ITER-003`), com foco em: regressão de comportamento dos motores clínicos, cobertura real versus cobertura inflada, segredos em workflows, permissões mínimas, e ausência de PII em artefatos.

**Story Type Analysis**
- **Primary Type**: Deployment (CI/CD, infraestrutura, configuração) e Architecture (testes, tipos, extração de lógica).
- **Secondary Type(s)**: API (testes de handler, remoção de casts), Database (apenas geração de tipos a partir do replay, sem migration), Security (segredos, proteção da `main`, falha fechada).
- **Complexity**: Alta (L a XL; ver Complexidade).

**Specialized Agents**
- Primário: @qa (estratégia e piso), @dev (testes e refatoração), @devops (workflows, staging, proteção, deploy, drift).
- Consulta: @architect (revisão de onde ficam os motores em `lib/` e do formato dos tipos gerados); @data-engineer (somente se a regeneração de tipos expuser divergência de schema; qualquer migration volta ao @po).

**Quality Gates (como não há CodeRabbit, cada ponto é manual)**
- [ ] Pre-Commit (@dev): lint, typecheck e `npm test` com cobertura antes de marcar a story para revisão; revisão manual do diff dos motores como movimento puro.
- [ ] Pre-PR (@devops): checar workflows (`actionlint` se disponível, permissões, segredos só por `env:`), ausência de credenciais, nomes dos checks.
- [ ] Pre-Deployment (@devops): não aplicável ao Done; o runbook (AC21) é executado só depois, com confirmação do dono.

**Self-Healing Configuration**: não aplicável (sem CodeRabbit). O ciclo equivalente é o QA Loop do @qa (máx. 5 iterações; `workflow-execution.md`).

**Focus Areas**: regressão clínica silenciosa; teste que passa vazio; cobertura medida sobre guardrails; workflows que expõem segredo ou rodam mutação contra alvo real; casts que escondem tipo errado.

## Tasks / Subtasks

Fluxo em ondas. Uma onda só começa quando o critério de saída da anterior está registrado no Dev Agent Record. Dentro de uma onda, os blocos marcados "paralelo" podem andar juntos.

### Onda 0 — Estratégia e piso (@qa)
**Entrada:** story `Ready`. **Saída:** `docs/qa/estrategia-de-testes-e-cobertura.md` com inventário, cobertura base medida e piso (D1, D12). ACs: AC1.
- [x] Medir a cobertura base sobre `525aaa3` (comando e data registrados) e classificar os 37 arquivos (comportamento / guardrail / misto) (AC1 a, b)
- [x] Definir piso, escopo e política de aumento justificados pelo valor medido; definir regra de rotas dispensadas e de guardrail (AC1 c, d; D1, D12)
- [x] Definir D2 (ferramenta de cobertura) com o @dev e D3 (formato dos guardrails) — posição do @qa registrada (seções 1.5 e 3.7 da estratégia); o @dev confirma ou diverge no Dev Agent Record na Onda 1

### Onda 1 — Base de testes (@dev)
**Depende de:** Onda 0 (piso e inventário). **Saída:** `npm test` por glob, com cobertura, piso e lint ampliado, verde. ACs: AC2, AC3, AC4, AC6.
- [x] `npm test` por glob, ignorando `support/`; teste de proteção contra arquivo não executado (AC2)
- [x] Cobertura (relatório texto + `lcov`) e piso lido de um lugar versionado (AC3)
- [x] Ampliar ESLint a `scripts/` e `tests/`, medir os erros, corrigir sem mudar comportamento (AC4)
- [x] Separar os textuais em `guardrails.test.ts`, com contagem de testes e asserções antes e depois (AC6) — em `tests/unit/guardrails/<tema>.test.ts` (D3)
- [x] `npm run lint`, `typecheck`, `test`

### Onda 2 — Handlers e motores clínicos (@dev; blocos 2a e 2b em paralelo)
**Depende de:** Onda 1 (glob e cobertura). **Saída:** gates verdes e cobertura acima do piso. ACs: AC5, AC7, AC8, AC9.
- [x] 2a. Testes que executam os handlers das 17 rotas restantes de `api/` com os fakes de `tests/unit/support/`; teste de inventário (AC5)
- [x] 2b. **Primeiro:** testes de caracterização de dieta, fluidoterapia e cada cálculo de eletrólitos, verdes no código atual (AC7)
- [x] 2b. **Depois:** extrair fluidoterapia e eletrólitos para `web/src/lib/` como funções puras; componentes só chamam; testes do AC7 sem alterar valor esperado (AC8)
- [x] 2b. Conferir contenção: `ClinicalReviewNotice`, `noindex`, sitemap (AC9)
- [x] `npm run lint`, `typecheck`, `test`, `build`

### Onda 3 — Tipos gerados e casts (@devops para o gate de CI; @dev para o código)
**Depende de:** Onda 1 (gates) e Onda 2 (testes de rota protegem a mexida nos casts). ACs: AC10, AC11.
- [x] @devops: gerar tipos a partir do replay local, script `gen:types`, passo do CI com `git diff --exit-code` e prova de falha (AC10; D10)
- [x] @dev: commitar o arquivo gerado; ajustar o que o `tsc` apontar sem mudar comportamento; **se surgir necessidade de migration, parar e sinalizar** (AC10, AC11)
- [x] @dev: eliminar os 8 `as unknown`, com guarda de tipo para dado externo; regra de lint ou guardrail contra reintrodução (AC11)
- [x] `npm run typecheck`, `lint`, `test`

### Onda 4 — Workflow, E2E, staging, proteção, deploy e drift (@devops; blocos paralelos entre si depois do 4a)
**Depende de:** Ondas 1 a 3 (os checks que serão obrigatórios têm de existir e estar estáveis). ACs: AC12 a AC21.
- [x] 4a. Workflow único e build reaproveitado, nomes dos jobs estáveis, cobertura publicada no resumo e como artefato (AC12, AC19; D11)
- [x] 4a. Lista única de E2E consumida por CI e por `predeploy-check.mjs`, com teste de spec sem grupo (AC13)
- [x] 4b. Job de E2E autenticado, pulando com aviso sem alvo/segredo (AC14; D7)
- [x] 4c. Workflow de staging dormente e runbook de staging (AC15; D4, D5)
- [x] 4d. Runbook e ruleset da proteção da `main` com a lista exata de checks (AC16; D6)
- [x] 4e. Workflow de deploy da Edge Function e atualização do passo do runbook das iterações anteriores (AC17; D8)
- [x] 4f. Workflow de drift somente leitura e adendo no ADR-002 (AC18; D9)
- [x] 4g. `docs/runbooks/iter-004-ativacao-ci-staging.md` com ordem, pré-condições e rollback (AC21)
- [x] Validar os YAML (sintaxe e permissões) e simular localmente o que for possível sem segredo (`check:predeploy`)

### Onda 5 — Fechamento (@dev, @devops e @qa)
**Depende de:** Ondas 0 a 4. ACs: AC22, AC23, AC24.
- [x] @dev/@devops: gates completos do AC23; busca textual por segredo, URL ou ref de produção e por PII nos arquivos novos (AC22)
- [ ] @devops: atualizar `docs/STATUS.md` (corrigir `main`/branch, contagens, cobertura base, Sprint 4; nada de painel/produção como feito) e `docs/README.md`; `graphify update .` (AC23) — STATUS e README atualizados pelo @dev em 2026-12-02; **`graphify update .` não executado** (`graphify` não instalado neste ambiente)
- [ ] @qa: `*qa-gate` com revisão manual (sem CodeRabbit), prova do AC10, conferência de movimento puro do AC8, veredito em QA Results (AC24)

### Depois do Done (fora do Done desta story)
- [ ] @devops: commit/push/PR conforme autoridade exclusiva (a story não faz push)
- [ ] @devops: executar `iter-004-ativacao-ci-staging.md`, passo a passo, **só** com confirmação do dono

### Dono (humano; nada aqui bloqueia o Done)
- [ ] Decidir D4 (staging), D5 (segredos e Environments), D6 (regras da `main`), D7 (E2E autenticado), D8 (deploy da função), D9 (drift e role somente leitura)
- [ ] Executar ou autorizar AC14a, AC15a, AC16a, AC17a, AC18a pelo runbook
- [ ] Antes de ativar o deploy da função: aplicar as migrations da `ITER-002` e da `ITER-003` pelos runbooks delas (D14 da `ITER-003` ainda pendente)
- [ ] Colar as evidências pós-ativação em `docs/STATUS.md` (nomes dos checks, contagens, booleanos; nunca PII)

## Dev Notes

- **Reaproveite, não recrie:** `web/tests/unit/support/route-module-hooks.mjs` (fakes por `register()` + `import()` dinâmico, como em `iter003-tutores-pets-routes.test.ts:21-26`), `support/fake-supabase*.ts`, o inventário por AST de `clinic-required-routes.test.ts`, `web/scripts/staging-audit/sql/` (drift), `web/scripts/lib/supabase-target.mjs` (`assertLocalSupabaseTarget`, `explicitSupabaseTarget`: recusam alvo inesperado antes de mutar).
- **Glob:** `node --test` aceita globs a partir do Node 21; o repositório fixa 22.18. Se o shell do CI não expandir `**`, passe o padrão entre aspas para o runner expandir. Cuidado com `support/` (não termina em `.test.ts`, mas confirme) e com `tests/e2e/*.spec.ts` (nunca no runner de `node:test`).
- **Cobertura:** com `--experimental-strip-types` o Node 22 relata cobertura de `src/` e também de `tests/`; exclua `tests/` e `support/` do cálculo do piso (o relatório base mostrado por `aki-delta-golden.test.ts` incluía o próprio teste). Verifique no relatório se as importações dinâmicas via hooks de módulo (rotas) aparecem; se o alias `@/` quebrar o mapeamento de fonte, registre a limitação.
- **Motores:** `ReposicaoEletroliticaCalculator.tsx` lê `FormData` dentro de cada `calc()`; ao extrair, a função pura recebe números (já validados) e devolve o objeto que hoje vai a `setRes`. Preserve as comparações exatas (`k < r.max`, `> 0.5`) e a ordem de arredondamento (`round1`, `round0` na fluidoterapia); não "limpe" fórmulas.
- **Tipos gerados:** o `supabase gen types typescript --local` precisa do mesmo schema do replay (`supabase db reset --local --no-seed`); como o CI já faz isso no job `database-contract`, gere ali ou em job que dependa dele, e normalize a saída (final de linha) para o `git diff --exit-code` não oscilar. Atenção às RPCs de escrita de `tutores`/`pets` da `ITER-003` e às de laudo por IA da `ITER-002`: elas devem aparecer em `Functions`.
- **Workflows:** ações já fixadas por SHA em `ci.yml` (checkout v4.3.1, setup-node v4.4.0, `supabase/setup-cli` v2.1.1); reutilize os mesmos SHA. `permissions: contents: read` por padrão; escalone por job só quando necessário (`actions: read`, `id-token` não são necessários). Para artefato de build use `actions/upload-artifact`/`download-artifact` com SHA verificado.
- **Next.js 16:** `next start` serve o `.next` do mesmo commit; o artefato precisa carregar `.next/`, `public/` e `package.json`/`node_modules` ou reinstalar. Leia `web/node_modules/next/dist/docs/` antes de decidir D11.
- **Grafo:** `graphify affected "public.pets"` e `graphify explain "authorizeClinicAccess()"` ajudam a medir o raio das rotas; `graphify update .` ao fim.

## Testing

- **Unidade (`node:test`):** caracterização dos motores (antes e depois da extração, os mesmos valores esperados), handlers das rotas de `api/` com fakes, inventário de rotas sem teste de handler, proteção contra teste fora do glob, spec E2E sem grupo, `as unknown as` em `src`, guardrails (textuais), piso de cobertura.
- **E2E (Playwright):** a mesma suíte pública, agora selecionada pela fonte única; o grupo autenticado só roda contra alvo de teste ou stack local, nunca produção.
- **CI:** execução dos workflows novos em PR é a prova real e só acontece depois do push do @devops; localmente, validação de sintaxe e `check:predeploy`. Prova do gate de tipos e do piso de cobertura por adulteração local descartável (não commitada).
- **Segurança:** busca de segredos, URL/ref de produção e PII nos arquivos novos; conferência de `permissions:` e do uso de `secrets.*` somente via `env:`.
- **Manual do @qa:** movimento puro dos motores (diff de constantes), revisão no lugar do CodeRabbit.

## Riscos

- **Teste de caracterização que "congela" um erro clínico.** Fixar a saída atual pode perpetuar um valor errado (a auditoria lista pontos que pedem decisão do veterinário). Mitigação: cabeçalho de cada teste diz que fixa o comportamento atual e não valida clinicamente; ferramentas seguem contidas; correção de valor é Sprint 8.
- **Extração que muda comportamento sem querer** (arredondamento, comparação `<` × `<=`, ordem de cálculo). Mitigação: caracterização antes de mover, mesmo valor esperado depois, conferência de movimento puro pelo @qa.
- **Cobertura inflada** (guardrails e `tests/` contados; teste que importa e não afirma). Mitigação: escopo do piso fora de `tests/` e guardrails; revisão do @qa dos testes de handler (asserção sobre efeito, não só "não lançou").
- **Piso mal calibrado** (alto demais trava o CI; baixo demais não protege). Mitigação: valor medido e política de aumento definidos pelo @qa, não por esta story.
- **Tipos gerados quebram o `tsc` em muitos pontos** (o arquivo manual divergiu do schema por meses) e podem **expor RPC ou coluna que o app usa e o schema não tem**. Mitigação: AC10/AC11 mandam parar e sinalizar se exigir migration; ajustes só de tipo.
- **Gerar tipos de forma não determinística** faz o `git diff --exit-code` falhar à toa. Mitigação: CLI fixada, replay do zero, normalização de saída, prova em dois runs.
- **Workflow único** pode alterar os nomes dos checks e invalidar proteção já configurada no painel (se existir; não verificado). Mitigação: nomes estáveis e explícitos; checks só viram obrigatórios depois de verdes e estáveis (AC21).
- **Smoke de navegadores contra build de produção** pode revelar falha escondida pelo `npm run dev` (e vice-versa). Mitigação: decisão D11 registrada; rodar localmente antes.
- **E2E autenticado mutante apontando para alvo errado.** Mitigação: reuso de `assertLocalSupabaseTarget` e da confirmação explícita de staging; job pula (com aviso) sem alvo; nunca segredo de produção neste workflow.
- **Deploy automático da Edge Function antes das migrations** derruba a leitura de laudo por IA (a função falha fechada, 503, sem RPC/contador). Mitigação: dormente por padrão, Environment com aprovação, ordem registrada no runbook (AC17, AC21).
- **Proteção da `main` com um único committer humano** pode travar o fluxo (aprovação obrigatória do próprio autor). Mitigação: D6 decide aprovações e bypass; o runbook traz a opção sem aprovação obrigatória mantendo checks.
- **Drift de schema com credencial indevida.** Mitigação: só leitura, role dedicada criada pelo dono, nada de segredo em log; dormente até D9.
- **Meta de nota (Testes 75, DevOps 75) sobrestimada:** parte da melhora de DevOps só existe depois da ativação pelo dono. Mitigação: o Done é local/CI; a nota é reavaliada depois.
- **Escopo grande para uma story.** Mitigação: corte natural se a Onda 2 estourar: (a) AC1 a AC6 (base de testes), (b) AC7 a AC9 (motores), (c) AC10 e AC11 (tipos), (d) AC12 a AC21 (CI/CD); a ordem de dependência é preservada. Decisão de dividir é do @po.

## Complexidade

L a XL (5 a 8 dias de agente, acima dos 4 a 5 do plano se os 17 handlers restantes forem todos cobertos com asserção real, a extração dos cinco cálculos de eletrólitos e a regeneração de tipos exigirem ajustes em cascata). Valor de negócio: uma regressão de isolamento, cálculo ou schema passa a ser pega antes do deploy, e o caminho até produção ganha PR obrigatório, staging e deploy rastreável. Meta do plano: Testes 50 para 75; DevOps 50 para 75; Arquitetura 66 para 72 (estimativa, reavaliada ao fim da sprint).

## Validação do PO

**Data:** 2026-12-02 · **Validador:** @po (Pax) · **Task:** `validate-next-story.md` (modo autônomo) · **Nota: 9/10 · Decisão: GO**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Igual ao título da Sprint 4 do plano |
| 2 | Descrição completa | 1 | Problema, estado real em `525aaa3` e divergências do plano registradas |
| 3 | ACs testáveis | 1 | Mensuráveis, com prova por adulteração descartável (AC3, AC10); AC5 de health corrigido nesta validação |
| 4 | Escopo IN/OUT | 1 | Fora de escopo explícito (painel, produção, tipos da Edge Function, valores clínicos) |
| 5 | Dependências | 1 | Sprints 0–3, migrations pendentes da `ITER-002`/`ITER-003` como dependência dura da ativação do deploy da função |
| 6 | Complexidade | 1 | L a XL, com plano de corte em ondas |
| 7 | Valor de negócio | 1 | Regressão de isolamento, cálculo ou schema pega antes do deploy |
| 8 | Riscos | 1 | 13 riscos com mitigação, inclusive "caracterização congela erro clínico" |
| 9 | Critério de Done | 1 | Separa "pronto no repositório" de "ativação pelo dono"; nada do dono bloqueia o Done |
| 10 | Alinhamento com plano/auditoria | 0,5 | Itens 1–7 e critério de pronto cobertos; meio ponto descontado por tamanho (24 ACs) acima dos 4–5 dias do plano e referências cruzadas trocadas (corrigidas) |

**Rastreabilidade (Artigo IV):** item 1 → AC2–AC4; item 2 → AC5–AC6; item 3 → AC7–AC9; item 4 → AC10–AC11; item 5 → AC12–AC14; item 6 → AC15–AC16; item 7 → AC17–AC18; critério de pronto → AC3, AC16, AC19, AC20; comando da sprint → AC1, AC24; invariantes → AC21–AC23. Nenhum AC inventado. Extensões pequenas, mantidas por servirem ao item de origem: guarda contra reintrodução de `as unknown as` (AC11), adendo ao ADR-002 (AC18), contagem de specs pulados (AC14, achado da auditoria).

**Conferência factual (amostragem, 2026-12-02):** 21 `route.ts` em `web/src/app/api` (distribuição 4/3/3/6/3/2 confere); 8 `as unknown` em 7 arquivos, linhas conferem; `dieta-renal-calculator.ts` com 439 linhas e as exportações nas linhas citadas, 0 testes as importam; 3 workflows (171/107/81 linhas), 0 `SERVICE_ROLE` no keep-alive; 37 `.test.ts` + `support/`; `lint` = `eslint src/`; `K_TABLE`, limite `> 0.5` e `k < r.max` em `ReposicaoEletroliticaCalculator.tsx`; achados citados da auditoria (seções 1, 3 e 4) existem.

**Correções aplicadas pelo PO nesta validação:**
- Dependências: deploy da Edge Function é o AC17, não o AC18.
- AC15: checagem de drift é o AC18, não o AC19.
- AC8: a constante `MARCAS` não existe; trocada por `LINHAS_ALIMENTO` (as demais são `MARCAS_LABELS` e `MARCAS_CORES`).
- AC5: `health` e `health/readiness` são públicas; só `health/security` usa `CRON_SECRET` (503 sem segredo, 401 com segredo inválido). Critério de teste ajustado.
- AC19 e AC20: explicitado que a evidência para o Done é o workflow pronto + simulação local; a execução real no GitHub e o bloqueio de PR dependem do push e do AC16a e não bloqueiam o Done.
- Cabeçalho: adicionado "Quality gate tools".

**Observação de processo:** o quality gate é @qa e não @architect, como sugere a matriz genérica da task; mantido por ser o padrão do projeto (`ITER-000` a `ITER-003`) e o que o comando da sprint pede.

**Recomendação de tamanho:** manter como uma story, mas o corte previsto em Riscos é **obrigatório** se a Onda 2 passar de 3 dias de agente: abrir `ITER-004.1` (AC7–AC9, motores) e `ITER-004.2` (AC12–AC21, CI/CD), preservando a ordem das ondas. O @dev ou o @qa sinaliza, e o PO faz o corte.

## File List

_Preenchida pelos executores (@qa, @dev, @devops) conforme implementam. Registrar caminhos criados, modificados e removidos, por onda._

**Onda 0 (@qa, 2026-12-02)**
- Criado: `docs/qa/estrategia-de-testes-e-cobertura.md`
- Modificado: `docs/stories/ITER-004.testes-e-ci-de-verdade.md` (checkboxes da Onda 0, File List, Dev Agent Record, Change Log)

**Onda 1 (@dev, 2026-12-02)**
- Criados: `web/scripts/run-unit-tests.mjs`, `web/scripts/lib/unit-test-discovery.mjs`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/lib/coverage-floor.mjs`, `web/tests/coverage-floor.json`, `web/tests/unit/unit-test-discovery.test.ts`, `web/tests/unit/coverage-floor.test.ts`, `web/tests/unit/guardrails/{csp-e-headers,guardrails-sem-import,referencias-clinicas,rotas-e-autorizacao,scripts-workflows-e2e,sql-e-migrations,ui-e-textos}.test.ts`
- Modificados: `web/package.json` (`test`, `check:coverage`, `lint`, `lint:fix`), `web/eslint.config.mjs`, `web/scripts/vectorize.mjs`, `web/scripts/vectorize-all.mjs`; em `web/tests/unit/`: `aki-delta-golden`, `clinic-required-routes`, `clinical-data-contract`, `clinical-homologation-gates`, `clinical-reference-single-source`, `cybersecurity-hardening`, `frontend-safety`, `iter002-laudo-ia-flow`, `iter003-auth-email-confirmation`, `iter003-auth-hardening`, `iter003-csp-headers`, `iter003-csp-hybrid`, `iter003-distributed-rate-limit`, `iter003-parse-laudo-rate-limit`, `iter003-tutores-pets-routes`, `lab-export-selection`, `lab-free-integrity`, `laudo-reservation-contracts`, `local-extraction`, `manual-entry-input`, `multi-clinic-switcher`, `parse-laudo-contracts`, `pet-death-workflow`, `photo-intake`, `production-safety`, `security-telemetry`, `server-rate-limit`, `staging-audit-safety`, `tenancy-context` (`.test.ts`)
- Removidos (conteúdo integral movido para `guardrails/`): `web/tests/unit/{auth-email-templates,clinical-references,iter003-keep-alive-workflow,iter003-tenancy-negative-guard,sprint0-security-contracts}.test.ts`
- Modificado: `docs/stories/ITER-004.testes-e-ci-de-verdade.md` (Status, checkboxes da Onda 1, File List, Dev Agent Record, Change Log)
- `web/src/`, `supabase/` e `.github/workflows/`: sem alteração. `web/.gitignore` já ignorava `/coverage` (linha 14): sem alteração.
- `docs/stories/ITER-004.testes-e-ci-de-verdade.md` registrada no commit `4f932f5`.

_Ondas 2 a 5 consolidadas pelo @dev em 2026-12-02 a partir de `git diff --name-status 525aaa3..HEAD` e `git show --name-status` por commit._

**Onda 2a (@dev, AC5; `2f61ece`, `25ab51a`, `1b296fb`, `0a24e91`, `a50bf38`, `4d0ab97`)**
- Criados: `web/tests/unit/api-handlers-{health,cron,lab,pets-obito,laudos}.test.ts`, `web/tests/unit/support/route-test-harness.ts`, `web/tests/unit/support/route-handler-exemptions.json`, `web/tests/unit/guardrails/inventario-handlers-de-rota.test.ts`
- Modificados: `web/tests/unit/support/fake-supabase.ts`, `web/tests/coverage-floor.json`

**Onda 2b (@dev, AC7 a AC9; `926a057`, `747a5db`, `1ec2e9a`, `447ffd4`)**
- Criados: `web/src/lib/fluidoterapia-calculator.ts`, `web/src/lib/reposicao-eletrolitica-calculator.ts`, `web/tests/unit/caracterizacao-{dieta,fluidoterapia,eletrolitos}.test.ts`, `web/tests/unit/support/characterization/{component-adapters,harness,dieta.cases,fluidoterapia.cases,eletrolitos.cases}.ts`, `web/tests/unit/support/characterization/tsx-harness-hooks.mjs`, `web/tests/unit/support/characterization/stubs/{lucide-react,next-link,react-jsx-runtime,react}.mjs`
- Modificados: `web/src/components/ferramentas/FluidoterapiaCalculator.tsx`, `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`, `web/tests/coverage-floor.json`, `web/tests/unit/guardrails/referencias-clinicas.test.ts`

**Onda 3 (@devops `bfe5add`; @dev `a193556` AC10 e `80bfdb3` AC11)**
- Criados: `web/src/types/database.generated.ts` (gerado, nunca editado à mão), `web/scripts/gen-db-types.mjs`, `web/scripts/check-generated-file-drift.mjs`, `web/scripts/lib/db-types.mjs`, `web/tests/unit/db-types-generation.test.ts`, `web/src/lib/json.ts`, `web/tests/unit/json-rpc.test.ts`, `web/tests/unit/lint-no-unknown-cast.test.ts`, `web/tests/unit/guardrails/tipos-do-banco.test.ts`
- Modificados: `package.json`, `web/package.json`, `web/eslint.config.mjs`, `web/src/types/database.ts`, `web/src/lib/server-clinic-context.ts`, `web/src/lib/lab/transform-laudo-data.ts`, `web/src/lib/lab/laudo-reanalysis.ts`, `web/src/lib/lab-free/storage.ts`, `web/src/app/api/cron/purge-claim-events/route.ts`, `web/src/app/api/lab/export/route.ts`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`, `web/src/app/api/laudos/[id]/results-local/route.ts`, `web/src/app/api/laudos/[id]/review/route.ts`, `web/tests/unit/{api-handlers-lab,frontend-safety,multi-clinic-switcher}.test.ts`, `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts`

**Onda 4 (@devops, AC12 a AC21; `9e5742f`, `ea8c95e`, `2cef1d6`, `2a12970`, `0ad6404`, `e7e167c`)**
- Criados: `.github/workflows/{staging,deploy-edge-function,schema-drift}.yml`, `.github/rulesets/main.json`, `docs/runbooks/staging-supabase.md`, `docs/runbooks/iter-004-ativacao-ci-staging.md`, `web/tests/e2e-groups.json`, `web/scripts/{run-e2e-group,e2e-report-summary,schema-drift-check}.mjs`, `web/scripts/lib/{e2e-groups,schema-drift}.mjs`, `web/tests/unit/{e2e-groups,schema-drift}.test.ts`, `web/tests/unit/guardrails/ci-workflows.test.ts`
- Modificados: `.github/workflows/ci.yml`, `web/package.json`, `web/playwright.config.ts`, `web/scripts/predeploy-check.mjs`, `docs/runbooks/staging-homologacao-e2e-runbook.md`, `docs/runbooks/iter-002-aplicacao-producao.md`, `docs/runbooks/iter-003-aplicacao-producao.md`, `docs/architecture/ADR-002-migration-integrity-and-drift.md`
- Removido: `.github/workflows/node.js.yml` (fundido em `ci.yml`)

**Onda 5 (@dev, docs)**
- Modificados: `docs/STATUS.md`, `docs/README.md`, `docs/stories/ITER-004.testes-e-ci-de-verdade.md`
- `supabase/` (migrations, testes, `.staged`) e `supabase/functions/parse-laudo/database.types.ts`: sem alteração em toda a story (`git diff --name-only 525aaa3..HEAD -- supabase/` vazio).

## Dev Agent Record

_A preencher pelos executores: decisões D1 a D12, evidência dos gates, contagem de testes e asserções antes e depois da separação dos guardrails, cobertura base e final, prova do gate de tipos, divergências encontradas._

### Onda 0 — @qa (Quinn), 2026-12-02

Detalhe completo em `docs/qa/estrategia-de-testes-e-cobertura.md`. Base medida em `cb97c35` (código de `web/` e `supabase/` idêntico a `525aaa3`), Node 22.23.5.

- **Inventário (AC1 a), por teste via AST:** 442 testes = 310 comportamento, 108 guardrail textual, 22 mistos, 2 outros. Arquivos: 4 comportamento, 5 guardrail (`auth-email-templates`, `clinical-references`, `iter003-keep-alive-workflow`, `iter003-tenancy-negative-guard`, `sprint0-security-contracts`), 28 mistos. Divergência: `staging-audit-safety` não é puramente textual (executa `scripts/lib/staging-audit-safety.mjs`); textual medido = 24,4% dos testes (auditoria estimava ~36%).
- **Cobertura base (AC1 b):** comando com `--experimental-test-coverage --test-coverage-exclude='tests/**'` sobre a lista atual de 37 arquivos (442/442 verdes). `src/lib/**`: linhas 94,25% (carregados) / 86,37% (escopo inteiro com exclusões), branches 89,32%, funções 93,02%. `src/app/api/**`: 4/21 arquivos carregados; linhas 17,06% (escopo inteiro), branches 60,84% e funções 83,33% (carregados). `src/**` total: 26,56% de linhas no escopo inteiro. Alias `@/` dos hooks mapeia para o caminho real. Sem os testes textuais a cobertura de `src/` é idêntica.
- **D1 (piso, 2026-12-02, @qa):** regra `floor(medido) − 1`. Provisório: `src/lib/**` linhas 85 (escopo inteiro, 3 exclusões justificadas), branches 88, funções 92; `src/app/api/**` linhas 16 (escopo inteiro), branches/funções só relatório até o piso final; motores clínicos por arquivo 95/90/100 a partir da Onda 2. Piso final no `*qa-gate` = `max(provisório, floor(medido) − 1)`, com exigência de 21/21 `route.ts` carregados. Catraca: só sobe; baixa só por decisão registrada do @qa. Fonte única proposta: `web/tests/coverage-floor.json`, lida por `web/scripts/check-coverage-floor.mjs` (a implementar pelo @dev no AC3).
- **D12 (@qa, 2026-12-02):** nenhuma rota de `api/` dispensada; lista vazia em `web/tests/unit/support/route-handler-exemptions.json`, com critério cumulativo para exceção futura (nunca rota clínica, cron ou com service role).
- **D2/D3 (posição do @qa, a confirmar pelo @dev):** cobertura nativa do Node + `lcov` + verificador próprio (as flags `--test-coverage-lines/branches/functions` não separam escopo nem contam arquivos não carregados); guardrails em `web/tests/unit/guardrails/` por tema, sem import de código em tempo de execução.

### Onda 1 — @dev (Dex), 2026-12-02

Commits locais (sem push): `1f40eb9` (AC2), `4ed4ce7` (AC3), `98f8df3` (AC4), `45e051d` (AC6). Node 22.23.5 local; o CI fixa 22.18.0.

**Scripts npm (nomes finais, para o workflow do @devops):**

| Script (`web/`; da raiz via `npm test`/`npm run lint`) | O que faz |
|---|---|
| `npm test` → `node scripts/run-unit-tests.mjs` | (1) confere glob × varredura de `tests/unit`; (2) `node --test "tests/unit/**/*.test.ts"` com `--experimental-test-coverage --test-coverage-include=src/**`, reporter `spec` no terminal (inclui a tabela de cobertura por arquivo) e `lcov` em `web/coverage/lcov.info`; (3) `scripts/check-coverage-floor.mjs`. Exit != 0 se teste falhar **ou** o piso não for atendido. Apaga `coverage/` antes de rodar (lcov velho nunca passa) |
| `npm run check:coverage` → `node scripts/check-coverage-floor.mjs [--config <json>] [--lcov <arquivo>] [--summary <md>]` | Só o verificador, sobre um lcov existente. Imprime a tabela em Markdown e grava `web/coverage/coverage-summary.md` (para `cat ... >> $GITHUB_STEP_SUMMARY`, AC19). Sem variável de ambiente |
| `npm run lint` → `eslint src/ scripts/ tests/` (e `lint:fix` com `--fix`) | AC4 |

Decisão: `npm test` **já roda com cobertura e piso** (story "Quality gate tools" e estratégia §7.1); não há `test:coverage` separado. Artefatos para o CI: `web/coverage/lcov.info` e `web/coverage/coverage-summary.md`.

**D2 (confirmado):** cobertura nativa do Node, sem dependência nova; verificador próprio em `scripts/lib/coverage-floor.mjs`. `path.matchesGlob` e `fs.globSync` do Node 22 (sem flag) fazem o casamento de escopos/exclusões e a expansão do glob.
**D3 (confirmado):** diretório `web/tests/unit/guardrails/` com 6 temas mais `guardrails-sem-import.test.ts`. Agrupamento por arquivo de origem dentro do tema (cada bloco com comentário `Origem: tests/unit/<arquivo>.test.ts`); caminhos relativos preservados por `const testsUnitDir = resolve(import.meta.dirname, '..')`.

**AC2.** `scripts/lib/unit-test-discovery.mjs` (`UNIT_TEST_GLOB = 'tests/unit/**/*.test.ts'`, varredura recursiva independente, comparação). O runner recusa rodar se a expansão do glob divergir da varredura. `unit-test-discovery.test.ts` (3 testes): repositório real sem arquivo fora; árvore sintética com subpastas, `support/` e `tests/e2e`; padrão sem `**` deixa `guardrails/b.test.ts` de fora e a proteção **falha**; diretório sem testes falha. Guardrail textual: `package.json` sem nenhum `.test.ts` listado. Lista manual de 37 arquivos removida.

**AC3.** `web/tests/coverage-floor.json` com os valores e escopos do @qa (§3.6): `src/lib/**` 85 linhas no escopo inteiro / 88 branches / 92 funções, 3 exclusões com motivo; `src/app/api/**` 16 linhas no escopo inteiro, branches/funções `null`, `exigirTodosCarregados: false`; `porArquivo` da dieta 95/90/100 `aPartirDe: onda-2`. Único acréscimo ao formato proposto: `historico[].valores` (fotografia dos pisos), necessária para o teste de catraca pedido no §3.6. Regras do verificador: arquivo `.ts/.tsx` do escopo ausente do lcov entra no denominador de linhas com as linhas físicas (= `LF` do Node); branches/funções sobre carregados; escopo sem registro no lcov, lcov ausente, configuração inválida ou `historico` inconsistente → exit 1; `porArquivo` com `aPartirDe` fica "pendente" enquanto o arquivo não é carregado e passa a ser exigido assim que é (sem `aPartirDe`, arquivo não carregado já é violação). `coverage-floor.test.ts` (12 testes, lcov sintético): exatamente no piso passa; abaixo falha (linhas, branches, funções); não carregado entra no denominador; exclusão; escopo sem registro falha; `exigirTodosCarregados`; piso por arquivo pendente/exigido; configuração inválida; catraca (queda sem `motivoBaixa` falha); valores reais = os do @qa; CLI sai com 1 abaixo do piso, sem lcov e com configuração inválida.
**Prova por adulteração descartável (não commitada):** `branches` de `src/lib/**` 88 → 95 em `tests/coverage-floor.json` (escopo e histórico) → `npm test` exit 1 com `src/lib/**: branches 89.32% abaixo do piso 95%` e `Piso de cobertura não atendido`; arquivo restaurado, exit 0.

**AC4.** Medido antes (`eslint src/ scripts/ tests/`): 3 erros (`no-require-imports` em `scripts/generate-icons.js`) e 6 avisos. Correções sem efeito funcional: `g`/`b` não usados removidos de `scripts/vectorize.mjs` e `vectorize-all.mjs`; tipo morto `CallSite` em `clinic-required-routes.test.ts`. **Regras desligadas:** (1) `@typescript-eslint/no-require-imports` só para `scripts/**/*.{js,cjs}`, em `eslint.config.mjs`, com comentário: `web/package.json` não declara `"type": "module"`, então `.js` em `scripts/` é CommonJS e `require()` é o import correto; (2) `eslint-disable-next-line @typescript-eslint/no-unused-vars` em uma linha de `iter003-tutores-pets-routes.test.ts`, com motivo (descarte proposital de `lgpd_aceito` por desestruturação). Depois: 0 erros e 0 avisos (`--max-warnings=0`). Nada em `web/src` mudou.

**AC6: contagem antes e depois (AST do TypeScript, chamadas `assert`/`assert.*`, por teste).**

| | Testes | `assert` nos corpos de teste | `assert` em auxiliares de módulo |
|---|---:|---:|---:|
| Antes (37 arquivos, `9da218e`) | 442 | 2652 | 13 |
| Depois, mesmos testes de origem (pares divididos somados) | 455 | 2652 | 13 |

Reconciliação teste a teste pelo nome (sem os sufixos ` [comportamento]`/` [guardrail]` e o prefixo `[consistência] `): 442/442 encontrados, **0 divergências** de contagem de `assert`. Auxiliares compartilhados foram **copiados** (não movidos) quando a origem ainda os usa.

| Origem | Testes antes | `assert` antes | Testes depois | `assert` depois | em `guardrails/` |
|---|---:|---:|---:|---:|---:|
| aki-delta-golden | 2 | 6 | 2 | 6 | 1 |
| auth-email-templates | 3 | 16 | 3 | 16 | 3 |
| clinic-required-routes | 16 | 49 | 16 | 49 | 6 |
| clinical-data-contract | 7 | 38 | 7 | 38 | 2 |
| clinical-homologation-gates | 6 | 60 | 6 | 60 | 2 |
| clinical-reference-single-source | 6 | 19 | 7 | 19 | 4 |
| clinical-references | 7 | 35 | 7 | 35 | 7 |
| cybersecurity-hardening | 7 | 61 | 8 | 61 | 2 |
| frontend-safety | 51 | 300 | 51 | 300 | 12 |
| iter002-laudo-ia-flow | 18 | 137 | 20 | 137 | 6 |
| iter003-auth-email-confirmation | 10 | 66 | 10 | 66 | 2 |
| iter003-auth-hardening | 7 | 61 | 7 | 61 | 4 |
| iter003-csp-headers | 16 | 125 | 17 | 125 | 5 |
| iter003-csp-hybrid | 7 | 48 | 9 | 48 | 3 |
| iter003-distributed-rate-limit | 20 | 81 | 20 | 81 | 1 |
| iter003-keep-alive-workflow | 2 | 14 | 2 | 14 | 2 |
| iter003-parse-laudo-rate-limit | 7 | 16 | 7 | 16 | 1 |
| iter003-security-events | 4 | 13 | 4 | 13 | 0 |
| iter003-tenancy-negative-guard | 5 | 20 | 5 | 20 | 5 |
| iter003-tutores-pets-routes | 15 | 65 | 15 | 65 | 1 |
| lab-export-selection | 4 | 19 | 5 | 19 | 2 |
| lab-free-integrity | 8 | 36 | 10 | 36 | 2 |
| laudo-reanalysis | 10 | 92 | 10 | 92 | 0 |
| laudo-reservation-contracts | 6 | 56 | 6 | 56 | 4 |
| local-extraction | 31 | 155 | 32 | 155 | 1 |
| manual-entry-input | 14 | 67 | 15 | 67 | 2 |
| migration-integrity | 8 | 20 | 8 | 20 | 0 |
| multi-clinic-switcher | 5 | 55 | 5 | 55 | 1 |
| parse-laudo-contracts | 23 | 157 | 23 | 157 | 3 |
| pet-death-workflow | 3 | 33 | 3 | 33 | 1 |
| photo-intake | 26 | 176 | 26 | 176 | 1 |
| production-safety | 45 | 347 | 46 | 347 | 20 |
| security-telemetry | 4 | 39 | 4 | 39 | 1 |
| server-rate-limit | 2 | 6 | 2 | 6 | 0 |
| sprint0-security-contracts | 11 | 80 | 11 | 80 | 11 |
| staging-audit-safety | 16 | 64 | 16 | 64 | 2 |
| tenancy-context | 10 | 20 | 10 | 20 | 2 |
| **Total** | **442** | **2652** | **455** | **2652** | **122** |

- Movidos inteiros: 109 (os 108 T da lista §1.3 mais o N `clinic-required-routes:751`, que acompanha o helper de AST). Divididos: **13** (lista §1.4; a tabela do @qa diz "14", mas as linhas listadas somam 13). Consistência no lugar com prefixo `[consistência]`: **9** (`iter003-auth-hardening:45`, `iter003-csp-headers:303 :404 :437`, `iter003-distributed-rate-limit:192`, `server-rate-limit:35`, `staging-audit-safety:38 :146 :176`; o @qa diz "8", mas lista 9). 13 + 9 = 22 mistos, igual ao inventário. `production-safety:1174` (N, hook de git por `spawnSync`) fica como comportamento.
- Divisão de `iter003-csp-hybrid:186`: a metade `[comportamento]` mantém, além de `isExplicitlyClassifiedDocumentPath`/`classifyCspPath` sobre a lista de rotas, a conferência classe × layout (`wrongLayout`), porque ela depende do resultado de `classifyCspPath` e não pode ir para um guardrail sem importar `src/`; as leituras puramente textuais (`layout.tsx`, `not-found.tsx`, `DocumentTheme.tsx`) foram para `guardrails/csp-e-headers.test.ts`. Nenhuma asserção perdida.
- `guardrails/guardrails-sem-import.test.ts` (3 testes): por AST, nenhum arquivo de `guardrails/` importa em tempo de execução nada além de `node:*` e `typescript` (sem `import()` de caminho calculado, `require`, `createRequire`, `register`); cabeçalho obrigatório em todos; o próprio detector é testado com amostra que deve falhar.
- **Guardrails não mexem na cobertura:** `src/lib/**` 86,37 / 89,32 / 93,02 e `src/app/api/**` 17,06 antes e depois da separação (iguais à base do @qa).

**Gates finais (da raiz, `45e051d`):** `npm run lint` exit 0 (0 erros, 0 avisos); `npm run typecheck` exit 0; `npm test` exit 0: **41 arquivos, 476 testes, 476 pass, 0 fail, 0 skipped** (348 em arquivos de comportamento, 128 em `guardrails/`). 476 = 442 originais + 13 metades de divisão + 21 novos (3 de descoberta, 12 do verificador, 3 guardrails de AC2/AC3/AC4, 3 de `guardrails-sem-import`).

| Escopo | Arquivos carregados | Linhas (escopo inteiro) | Piso | Branches | Piso | Funções | Piso |
|---|---:|---:|---:|---:|---:|---:|---:|
| `src/lib/**` | 60/68 | 86,37% | 85 | 89,32% | 88 | 93,02% | 92 |
| `src/app/api/**` | 4/21 | 17,06% | 16 | 60,84% | só relatório | 83,33% | só relatório |
| `src/**` (só relatório) | 66/205 | 26,56% | — | | | | |

**Pendências e divergências para as próximas ondas:**
- `fs.globSync` e `path.matchesGlob` são experimentais no Node 22 (sem flag, sem aviso no 22.23.5); não verificado no 22.18.0 do CI. A primeira execução no CI (AC19, @devops) confirma.
- Docs históricos (`docs/stories/ITER-001..003`, `docs/security/ITER-003-threat-model.md`, `docs/clinical/homologacao-clinica-checklist-2026-11-19.md`) citam por nome arquivos de teste que agora vivem em `guardrails/`; não foram reescritos (registro histórico). `docs/STATUS.md` (contagem 258 desatualizada) fica para o fechamento (AC23).
- AC19 (@devops): publicar `web/coverage/coverage-summary.md` no `GITHUB_STEP_SUMMARY` e `web/coverage/` como artefato; o passo `npm test` do `ci.yml` já passa a aplicar o piso sem mudança no workflow.
- Onda 2: ao fechar o AC5, `exigirTodosCarregados` do escopo de API passa a `true` (@qa) e `route-handler-exemptions.json` (D12) ainda não existe no repositório.

### Onda 2a — @dev, AC5 (registro consolidado em 2026-12-02 a partir do relatório do executor)

- 21/21 rotas de `src/app/api/` com handler executado; 111 testes novos; `exigirTodosCarregados: true` no escopo `src/app/api/**` de `web/tests/coverage-floor.json` (conferido); `route-handler-exemptions.json` vazio (D12). Cobertura `src/app/api/**` no fim da Onda 2a: 92,40% linhas (escopo inteiro) / 79,37% branches / 94,55% funções.
- **Achados não corrigidos, fixados em teste** (`[ACHADO-n]` nos testes): (1) `lab/export` devolve 404 "Pet não encontrado" quando o banco falha ao ler o pet, sem log; (2) `exames-manuais` grava o exame com `paciente.tutor=''` quando a leitura do tutor falha, sem log; (3) `results-local` devolve 404 `PET_NOT_FOUND` em falha do banco ao ler o pet (esperado: 503 `LOOKUP_FAILED`); (4) `lab/active-clinic` POST devolve 404 (não 403) para clínica sem membership/inativa: divergência com o §4.1 da estratégia (marcada `[DIVERGÊNCIA §4.1]` no teste), a decidir pelo @qa.
- Observações: `results-local` confere autoria só por `vet_id`; `lab/export` usa `require('adm-zip')` em módulo ESM. Pendência: `coverage-floor.mjs` não lê `route-handler-exemptions.json`.

### Onda 2b — @dev, AC7 a AC9 (registro consolidado)

- Commits: `926a057` (A, caracterização), `747a5db` (A2, base da extração), `1ec2e9a` (B, extração), `447ffd4` (C, contenção). Fixtures `support/characterization/*.cases.ts` com diff zero entre `747a5db` e `1ec2e9a` (conferido: só os `caracterizacao-*.test.ts` mudaram, para chamar as funções puras). Casos: dieta 190, fluidoterapia 98, eletrólitos 85 (conferido por contagem dos arrays). Cobertura dos motores: dieta 99,54/94,12/100; fluidoterapia e eletrólitos 100/100/100.
- Auto-decisões: a validação de formulário de `DietaRenalCalculator.tsx` não foi extraída; `round1`/`round0` ficam no componente.
- **Achados clínicos para decisão do dono (veterinário), nenhum corrigido:** (1) K⁺ ≥ 3,5 mEq/L, inclusive hipercalemia, cai em "manutenção" e recebe KCl, sem teto; (2) a coluna `maxRate` de `K_TABLE` não é usada e o alerta só sai acima de 0,5 mEq/kg/h (0,5 exato não alerta); (3) valores negativos passam pelas guardas (bicarbonato gera dose negativa); (4) sem concentração de KCl o resultado é `NaN` (só com DOM manipulado); (5) cálcio: produto diferente de "gluconato" usa os números do cloreto; (6) perdas negativas na fluidoterapia são subtraídas da taxa; (7) a dieta extrapola peso fora da tabela do fabricante e só adverte acima de 1,2× o máximo; (8) fronteira 1,2× em gato: 7,2 kg já adverte por ponto flutuante; (9) ECC 4 recebe ajuste "ideal" e ECC ≤ 3 usa o peso atual; (10) peso ≤ 0 dá 1 g/dia e 0 refeições dá `Infinity` (fora da UI).

### Ondas 3 e 4 — @devops, AC10 (gate), AC12 a AC21 (registro consolidado)

- Commits: `bfe5add`, `9e5742f`, `ea8c95e`, `2cef1d6`, `2a12970`, `0ad6404`, `e7e167c`. 9 checks obrigatórios, nomes exatos em `.github/rulesets/main.json` (conferido): Quality Gates, Build, Database Contract, Database Types, Edge Runtime Contract, E2E Public, E2E Smoke (chromium-tablet-smoke), E2E Smoke (firefox-smoke), E2E Smoke (webkit-smoke).
- D10: tipos gerados de verdade localmente por replay (CLI 2.107.0, imagens via Docker Hub), segunda geração com o mesmo SHA-256; prova do gate por adulteração (`db-types-generation.test.ts` reproduz: coluna adulterada → `check-generated-file-drift.mjs` sai 1). actionlint 1.7.7 OK nos 5 workflows.
- **Só no GitHub (não verificado localmente):** execução do workflow; smoke contra `next start` (antes `npm run dev`, D11); `fs.globSync` no Node 22.18.0; job de E2E autenticado; workflows dormentes.
- **Decisões D4 a D9 — recomendação do @devops, aguardando o dono** (detalhe e fonte no §12 de `docs/runbooks/iter-004-ativacao-ci-staging.md`): D4 projeto Supabase Free separado como staging (branching no Free: não confirmado por frase literal da documentação; página de preços não verificada); D5 Environments `staging`, `production`, `e2e-staging`; D6 PR obrigatório com 0 aprovações, 9 checks, sem bypass, e o **conflito com instrução de agente que usa force-push na `main`** (decidir explicitamente); D7 stack local efêmero obrigatório + hospedado opcional; D8 deploy só por `workflow_dispatch` com aprovação; D9 role `drift_reader`. D10 e D11 conforme implementado.
- Pendências: `photo-intake.spec.ts` no grupo `public-manual` (decidir com @qa); divergência `devDependency supabase@2.115.0` × CLI 2.107.0 do CI; diretório `/tmp/pgdrift-iter004` remanescente no ambiente do @devops (fora do repositório).

### Onda 3 — @dev (Dex), AC10 (código) e AC11, 2026-12-02

Commits locais (sem push): `a193556` (AC10), `80bfdb3` (AC11).

**AC10.** `web/src/types/database.ts` não declara mais tabelas nem RPCs: importa `Database`/`Json` de `database.generated.ts` e deriva o `Database` do app trocando só `public.Functions` para ampliar com `| null` três argumentos `DEFAULT NULL` (`create_manual_lab_exam.p_laboratory`, `record_pet_death.p_observacoes`, `update_pet.p_expected_status`). A CLI gera argumento com default como `arg?: string` sem `null`, mas as rotas enviam `null` explícito e o Postgres trata igual ao default; manter o `null` preserva o payload em tempo de execução. `ArgName<>` faz o `tsc` falhar se a RPC/argumento sumir do gerado. Tipos auxiliares mantidos (`UserRole`, `LaudoStatus`, `ClinicStatus`, `ClinicMembershipRole`, `ClinicMembershipStatus`, `LaudoResultadoOrigem`, `ExamResultStatusRef`), documentados como espelho de CHECK constraints. Imports `@/types/database` inalterados; só `database.ts` importa o gerado (guardrail). O guardrail de rotas passou a ler as tabelas com `clinic_id` do gerado (mesmo conjunto de 9 tabelas).

**Divergências tipo manual × schema gerado (nenhuma exige migration):**

| Item | Manual | Gerado (schema) | Efeito no app |
|---|---|---|---|
| `clinic_id` em `tutores`, `pets`, `triagens`, `follow_ups`, `colaboradores`, `laudos_pdf` | `string \| null` | `string` (NOT NULL) | só estreita; nenhum ajuste |
| `clinic_memberships.role`/`status`, `clinics.status`, `profiles.role`, `laudos_pdf.status`/`origem_resultado`, `exam_result_items.especie`/`status_ref` | uniões literais | `string` (CHECK, não enum) | `server-clinic-context.ts`: guarda `isClinicMembershipRole`; demais leitores já comparavam strings |
| `consume_clinical_rate_limit.p_scope`, `consume_anonymous_rate_limit.p_scope` | uniões literais | `string` | nenhum ajuste (o app passa constantes) |
| Retornos `disposition` das RPCs | uniões literais | `string` | nenhum ajuste |
| `abandon_laudo_upload` retorno `storage_bucket`/`storage_path` | `string \| null` | `string` | limitação da CLI em `RETURNS TABLE`; o código segue tratando nulo |
| `p_laboratory`, `p_observacoes`, `p_expected_status` | `?: string \| null` | `?: string` | ampliados em `NullDefaultArgs` (conferidos contra `DEFAULT NULL` por guardrail) |
| `laudos_pdf.ia_provenance` | ausente | `Json \| null` | nenhum uso no app |
| `colaboradores.nivel_acesso`, `profiles.role` no Insert | obrigatórios | opcionais (têm default) | nenhum uso de Insert no app |
| `claim_laudo_ia`, `finalize_laudo_ia`, `refund_laudo_ia`, `increment_ai_quota` | ausentes | presentes | usadas só pela Edge Function (tipos próprios, fora de escopo) |

Nenhuma RPC usada pelo app falta no gerado; `purge_old_claim_events` agora tipada (`Args: never`, `Returns: number`).

**AC11 — os 8 casts (antes × agora para dado inválido):**

| # | Local | Agora | Dado válido | Dado inválido: antes → agora |
|---|---|---|---|---|
| 1 | `cron/purge-claim-events/route.ts:53` | `service.rpc('purge_old_claim_events')` tipado pelo gerado | idêntico | n/a (sem entrada) |
| 2 | `lab/export/route.ts:123` | guarda `isStoredResultadoIA` (`lib/lab/transform-laudo-data.ts`) | idêntico | item nulo/não-objeto em `extracao_local.items` ou `observation` sem `measurement`/`reference`/`assessment`: **antes** `TypeError` e a exportação inteira falhava (500); **agora** o laudo é descartado e os demais exportam (teste `[ITER-004 AC11]` em `api-handlers-lab`, que falha no código antigo) |
| 3 | `lab/pacientes/[petId]/exames-manuais/route.ts:113` | `toRpcJson(result)` (`lib/json.ts`) | mesmo objeto, sem cópia | valor não-JSON (função, bigint, Date, ciclo, `undefined` em array; inatingível pelo corpo HTTP): antes serializado com perda pelo supabase-js ou erro dele; agora `TypeError` antes da RPC, tratado pelo `catch` da rota |
| 4 | `laudos/[id]/results-local/route.ts:156` | `toRpcJson(result)` | idem | idem |
| 5 | `laudos/[id]/review/route.ts:120` | `toRpcJson(reviewedResult)` | idem | idem |
| 6 | `laudos/[id]/review/route.ts:121` | `payload.units` direto (já compatível com `Json`) | idêntico | n/a (só tipo) |
| 7 | `lib/lab/laudo-reanalysis.ts:301` | `const body: unknown = ...` (anotação) | idêntico | idêntico (`{ ok: false }`, testes existentes) |
| 8 | `lib/lab-free/storage.ts:313` | guarda `isStoredFreeLabState` | idêntico | idêntico: `CORRUPT` (os itens antes eram validados em `validateCollections` logo depois); teste novo em `frontend-safety` passa no código antigo e no novo, sem gravação e com o documento preservado |

**Regra contra reintrodução:** `no-restricted-syntax` em `web/eslint.config.mjs` para `src/**/*.{ts,tsx}` (`x as unknown as T` e `<T><unknown>x`). Exceção só com `eslint-disable-next-line no-restricted-syntax -- <motivo>`. **Prova:** `tests/unit/lint-no-unknown-cast.test.ts` executa o ESLint real: `as unknown as` em `.ts`, aninhado em rota e em `.tsx` dá erro (severidade 2); anotação `unknown`, cast único e `tests/` não acusam; varre `src/` e falha se houver `eslint-disable` dessa regra sem motivo. Manual: arquivo de prova em `src/` → `eslint` exit 1 com a mensagem da regra. `grep "as unknown" web/src` → só o comentário de `lib/json.ts`.

**Outros testes novos:** `json-rpc.test.ts` (3: `toRpcJson` devolve a mesma referência, recusa 9 formas não-JSON, `isStoredResultadoIA`); `guardrails/tipos-do-banco.test.ts` (3; adulterar `NullDefaultArgs` para um argumento sem `DEFAULT NULL` faz o teste falhar, conferido); caso de papel fora do CHECK em `multi-clinic-switcher.test.ts` (papel inválido = sem vínculo; antes o contexto saía com o papel desconhecido). Sem `any`, sem `@ts-expect-error`; nenhuma migration; `parse-laudo/database.types.ts` intocado.

**Gates finais (da raiz, depois de `80bfdb3`, Node 22.23.5):**

| Gate | Resultado |
|---|---|
| `npm run lint` | exit 0 (0 erros, 0 avisos) |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0: 57 arquivos, **662 testes, 662 pass, 0 fail, 0 skipped**; piso OK |
| Cobertura `src/lib/**` | 64/71 carregados; linhas 91,51% (piso 85), branches 91,22% (88), funções 93,41% (92) |
| Cobertura `src/app/api/**` | 21/21; linhas 92,39% (piso 16), branches 79,55%, funções 94,55% |
| Cobertura `src/**` (relatório) | 89/209; linhas 36,33% |
| `npm run check:migrations` | PASS, 44 migrations, 7 transições declaradas |
| `npm run check:edge` | PASS |
| `npm run audit:staging` | exit 0 (`ok: true`, `plan-only`, sem rede) |
| `npm run build` | exit 0 |
| `npm run check:predeploy` | exit 0; Playwright 78 passed, 4 skipped (pré-existentes de `auth.spec.ts`, credencial), 0 failed |

Busca AC22 nas linhas adicionadas desde `525aaa3` (fora de `docs/stories/`): 0 ocorrências do ref de produção (STATUS S-01) e de `vetdorim.com.br`; e-mails só de domínio reservado (`example.test`). `graphify update .`: **não executado** (`graphify` não instalado). CodeRabbit indisponível (sem WSL); revisão fica com o @qa.

## QA Results

### Review Date: 2026-12-02

### Reviewed By: Quinn (Test Architect), iteração 1, base `525aaa3`, HEAD `1536316`

**Decisão: FAIL.** O único bloqueador é REL-001: o job novo "E2E Authenticated (local)" quebra a run do CI real. Todo o resto foi verificado de forma independente e está verde. A correção é de uma linha no `ci.yml` e precisa de uma run nova como evidência.

**Gates reexecutados pelo @qa (Node 22.23.5, da raiz):** `lint` exit 0 · `typecheck` exit 0 · `test` exit 0, 662/662, piso OK · `check:migrations` PASS (44, 7 transições) · `check:edge` PASS · `audit:staging` exit 0 · `build` exit 0 · `check:predeploy` exit 0 (Playwright 78 passed, 4 skipped pré-existentes, 0 failed) · `git diff 525aaa3..HEAD --stat -- supabase/` vazio.

**CI real, run `46903089618` (`workflow_dispatch`, `1536316`), conclusão `failure`:**

| Job | Resultado |
|---|---|
| Quality Gates | success (Node 22.18.0; 662/662; mesma cobertura do local; `fs.globSync` OK no 22.18) |
| Build | success (artefato `web-build`) |
| Database Contract | success (pgTAP 16 arquivos, 529 testes) |
| Database Types | success (tipos gerados = commitados: prova real do AC10) |
| Edge Runtime Contract | success |
| E2E Public | success (78 passed, 4 skipped, contados no resumo) |
| E2E Smoke (chromium-tablet-smoke / firefox-smoke / webkit-smoke) | success (2 / 3 / 3 passed) |
| E2E Authenticated (hosted) gate | success (dormente, aviso) |
| E2E Authenticated (hosted) | skipped (correto) |
| **E2E Authenticated (local)** | **failure**. Defeito do workflow novo: `defaults.run.working-directory: web` com o passo "Check activation" antes do checkout (`No such file or directory`). Não é problema de ambiente nem pré-existente |

Os 9 checks do ruleset batem com os `name:` reais e todos deram success. Artefatos `coverage` e `web-build` foram publicados.

**Motores clínicos (AC7 a AC9), movimento puro confirmado:**
- Fixtures: `git diff 747a5db 1ec2e9a -- web/tests/unit/support/characterization/` vazio, e também até HEAD. Em `926a057` (commit A), `web/src` está intacto em relação a `525aaa3`.
- AST (script descartável): literais numéricos, operadores e strings de `FluidoterapiaCalculator.tsx`/`ReposicaoEletroliticaCalculator.tsx` em `747a5db` comparados com `lib/fluidoterapia-calculator.ts`/`lib/reposicao-eletrolitica-calculator.ts` em HEAD:
  - fluidoterapia: 41/41 números, 42/42 operadores e 70/70 strings iguais;
  - `K_TABLE`/`KCL_CONCENTRATIONS`/`BAG_SIZES_ML`: 21/21 números, na mesma ordem;
  - os cinco `calc(e)` × `calcular*`: 39/39 números, inclusive **27,2** e 9,3, e 78/78 operadores, com `k < r.max` e `> 0.5` intactos.
  - As strings só diferem nos nomes de campo do `FormData`, que ficaram no componente com os mesmos nomes.
- Dieta sem diff.
- Contenção: `ClinicalReviewNotice` e `noindex, follow` nas 3 páginas, fora do sitemap, e nenhuma página importa as calculadoras nem os motores.
- **Mutações do @qa** (revertidas): cálcio 27,2→27,3 (2 falhas), `> 0.5`→`>= 0.5` (2), `k < r.max`→`<=` (2), 999→998 (1), gato 80→81 (4). Sobreviveu 27,2→27,21, por arredondamento a inteiro (TEST-001). O 27,2 está provado pela AST.

**Handlers (AC5):**
- A amostra de 6 rotas (2 cron, óbito, review/reject, export, reserve) afirma o efeito no fake: RPC e argumentos exatos com `p_clinic_id` da sessão, filtros `clinic_id`, nenhuma escrita na negação e sentinela fora do corpo.
- **Mutações** (revertidas): sem `CRON_SECRET` (2 falhas), sem Bearer (1), óbito sem filtro `clinic_id` (2), reserve sem CSRF (1), export sem filtro `clinic_id` (1).
- `p_clinic_id` do corpo no óbito: mutante equivalente, porque o parser recusa `clinic_id` no corpo com 400, o que está testado.

**AC6:** contagem por AST, por nome de teste, `525aaa3` × HEAD: `production-safety` 347→347 e `frontend-safety` 300→300, 0 faltando.

**Mudanças de comportamento do AC10/AC11:**
- (a) papel fora do CHECK = sem vínculo: **aceito** (falha fechada, só alcançável com drift; MNT-002 low).
- (b) `lab/export` descarta laudo com `resultado_ia` malformado sem log nem aviso: **aceito como mitigação** (antes, 500 na exportação inteira), com correção recomendada REQ-001 (medium, follow-up: `X-Export-Skipped`, aviso na UI, log sem PII).
- (c) `toRpcJson`: **aceito** (mesma referência; não-JSON inatingível pelo HTTP; falha antes da RPC).

**Triagem dos achados:**
- ACHADO-1 e ACHADO-3: REL-002, low.
- ACHADO-2: REQ-002, medium, porque grava dado clínico incompleto em silêncio.
- **ACHADO-4: decidido.** O contrato é 404 `NOT_FOUND` uniforme, e a estratégia §4.1 foi ajustada; renomear o marcador do teste fica em TEST-002.
- Os 10 achados clínicos são pré-existentes e não são defeito desta story. Ficam fixados nos `.cases.ts` e a ferramenta continua contida. Maior risco ao paciente na reativação:
  - (1) hipercalemia recebe KCl;
  - (2) `maxRate` ignorado;
  - (5) produto de cálcio desconhecido calculado como cloreto;
  - (3) dose negativa de bicarbonato;
  - (7) extrapolação da dieta.
- Só P1 e P3 constam do checklist clínico: CLIN-001 encaminha os outros 8 ao @po e ao veterinário.

**Piso final (D1)** em `web/tests/coverage-floor.json`, `fase: final`, com nova entrada no `historico`:
- `src/lib/**`: 90 linhas / 90 branches / 92 funções.
- `src/app/api/**`: 91 / 78 / 93, com 21/21 rotas exigidas.
- Os motores ficam em 95/90/100.
- `npm test` com o piso final dá 662/662. Adulterar `branches` da api para 80 dá exit 1.
- [AUTO-DECISION] `coverage-floor.test.ts` repetia o piso em números literais, o que quebra a catraca. A expectativa foi atualizada para o piso final e a regex "abaixo do piso 85%" ficou genérica, para manter a suíte verde. Derivar do `historico` fica em MNT-001.

**Security scan do diff:** sem segredo real (só o JWT placeholder anon), 0 ref de produção e 0 `vetdorim.com.br`, e-mails só `@example.test`, nenhum `console.*` novo em `src`, service role fora de `'use client'`, nenhum `NEXT_PUBLIC_*` novo, ações por SHA, segredos e inputs só via `env:`, nenhuma migration nova.

**Correções obrigatórias (por executor):**
1. **@devops (REL-001, high):** em `.github/workflows/ci.yml`, job `e2e-auth-local`, pôr `working-directory: .` no passo "Check activation" (ou mover o gate para um job sem `defaults`). Depois, nova run de `workflow_dispatch` nesta branch, com o job local pulando com warning e a run em `success`.
2. **@dev (recomendado junto, não obrigatório):** guardrail em `guardrails/ci-workflows.test.ts` contra passo `run:` antes do checkout em job com `defaults.run.working-directory`.

**Não bloqueantes (follow-up):** REQ-001, REQ-002, REL-002 e TEST-001/TEST-002 (@dev); MNT-001 e MNT-002 (@dev, com @data-engineer no MNT-002); REL-003 e DOC-001 (`graphify` não executado) do @devops; CLIN-001 do @po + veterinário.

**Não verificado:** E2E autenticado local e hospedado (nenhum rodou); workflows dormentes; run em `push`/`pull_request` e na `main`; ruleset importado e PR bloqueado (AC16a); CodeRabbit (sem WSL; revisão manual no lugar).

[AUTO-DECISION] Status no FAIL → mantido `InReview` por instrução explícita do orquestrador (a task `qa-gate.md` prevê `InProgress`); o orquestrador decide a transição.

### Re-gate (iteração 2), 2026-12-02 — Quinn, base `1536316`, HEAD `134fe2e`

**Decisão: CONCERNS.** REL-001 está fechado e provado. Nenhum bloqueador. Status → `Done`: pronto em local/CI; nada ativado pelo dono; nada em produção.

**Escopo:** só o delta `1536316..HEAD` (`624f0e6`, registro do gate da iteração 1, e `134fe2e`, a correção). O delta de código é `ci.yml` (+2 linhas) e `guardrails/ci-workflows.test.ts` (+17); o piso final e `coverage-floor.test.ts` vieram da iteração 1. O resto não mudou desde a iteração 1.

**Correção de REL-001:**
- O passo "Check activation" do job `e2e-auth-local` ganhou `working-directory: .`. O passo só usa `vars`, `GITHUB_OUTPUT` e `GITHUB_STEP_SUMMARY`, então rodar na raiz do workspace está correto.
- O guardrail novo, "REL-001: passo run anterior ao checkout não herda working-directory inexistente", vale para todo workflow e todo job com `defaults.run.working-directory: web`.
- **Mutação do @qa:** removi a linha `working-directory: .` e o teste REL-001 falhou (`ci.yml: passo antes do checkout sem working-directory: .`, 12/13 no arquivo). Reverti com `git checkout`: 13/13 e árvore limpa.
- O guardrail tem limites, registrados em MNT-003 (low): é regex sobre o YAML e não cobre `defaults` no nível do workflow nem `working-directory` diferente de `web`.

**Gates reexecutados pelo @qa (Node 22.23.5, da raiz):**
- `lint`: exit 0.
- `typecheck`: exit 0.
- `test`: exit 0, **663/663** (0 fail, 0 skipped). São os 662 de antes mais o guardrail REL-001.
- Piso final OK: `src/lib/**` 91,51/91,22/93,41 contra o piso 90/90/92; `src/app/api/**` 21/21 rotas, 92,39/79,55/94,55 contra 91/78/93.
- Não reexecutei localmente `check:migrations`, `check:edge`, `audit:staging`, `build` e `check:predeploy`, porque o delta não toca `supabase/`, `web/src` nem specs E2E. Build e E2E foram cobertos pela run abaixo.

**CI real, run `46905488168` (`workflow_dispatch`, `134fe2e`), `run_attempt` 2, conclusão final `success`:**

| Tentativa | Conclusão | Jobs |
|---|---|---|
| 1 | `cancelled` | 11 jobs no estado esperado: os 10 que rodam deram success e "E2E Authenticated (hosted)" ficou skipped, como deve. **E2E Authenticated (local): success em 7 s, "Check activation" ok, demais passos skipped, annotation warning "E2E autenticado não executado"** (AC14 cumprido). E2E Smoke (webkit-smoke): `cancelled`, porque "Install webkit runtime" rodou de 14:42:42 a 15:02:31 e estourou o `timeout-minutes: 20` do job |
| 2 (`rerun-failed-jobs`, só o webkit) | `success` | webkit-smoke success: instalação em 28 s, Playwright 3 passed |

Os 9 checks do ruleset ficaram success no estado final da run.

**Veredito sobre o WebKit:** é instabilidade de infraestrutura do runner, não defeito do workflow. No log da tentativa 1:
- o `apt update` levou 3 s;
- depois o `--with-deps` precisou baixar 139 MB (187 pacotes) do espelho `us-west-2.ec2.archive.ubuntu.com`, em ritmo de dezenas de KB/s, com pausas de até cerca de 2,5 min entre pacotes;
- o download avançava (chegou ao pacote 160 de cerca de 187) até o cancelamento, então não houve travamento do Playwright.

O mesmo comando levou 28 s na tentativa 2. Mesmo assim, o workflow não se defende: não tem timeout por passo, retry nem cache. Como o webkit-smoke será check obrigatório da `main`, cada episódio bloqueia o merge até alguém reexecutar o job. Isso vira **REL-004 (medium, @devops)**, a tratar antes de importar o ruleset (AC16a).

**AC14** passa a atendido. **AC23** fica atendido com ressalva: CI success na tentativa 2 e `graphify` não executado (DOC-001).

**Não verificado:**
- E2E autenticado local e hospedado com a ativação ligada (nenhum rodou);
- workflows dormentes;
- runs em `push`/`pull_request` e na `main`;
- ruleset importado e PR bloqueado (AC16a);
- CodeRabbit (sem WSL; revisão manual no lugar);
- gates locais não reexecutados, listados acima.

### Follow-ups (abertos, não bloqueantes)

| ID | Severidade | Dono | Item |
|---|---|---|---|
| REL-004 | medium | @devops | Instalação de navegador sem timeout por passo, retry nem cache. Proposta: `timeout-minutes` por passo, 2-3 tentativas e cache de `~/.cache/ms-playwright`, ou contêiner oficial do Playwright fixado por digest. Fazer antes de tornar os E2E checks obrigatórios |
| REQ-001 | medium | @dev (decisão de produto do dono) | `lab/export` descarta laudo malformado em silêncio. Proposta: `X-Export-Skipped`, aviso na UI e log sem PII |
| REQ-002 | medium | @dev | `exames-manuais` grava `tutor=''` quando a leitura falha. Falhar fechado (503) ou registrar evento sem PII |
| CLIN-001 | medium | @po + veterinário (dono) | Levar os 8 achados clínicos que faltam ao checklist de homologação antes de qualquer reativação; manter a contenção |
| REL-002 | low | @dev | Erro de banco ao ler o pet vira 404; o certo é 503 `LOOKUP_FAILED` |
| TEST-001 | low | @dev | Caso de cloreto de cálcio com volume grande, para matar a mutação 27,2→27,21 |
| TEST-002 | low | @dev | Renomear o marcador `[DIVERGÊNCIA §4.1]` para o contrato decidido (404 uniforme) |
| MNT-001 | low | @dev | `coverage-floor.test.ts`: derivar a expectativa do `historico` |
| MNT-002 | low | @dev / @data-engineer | Guardrail que amarre `CLINIC_MEMBERSHIP_ROLES` ao CHECK |
| MNT-003 | low | @dev | Guardrail REL-001 por regex: generalizar ou usar parser de YAML |
| REL-003 | low | @devops | Conferir o `psql` no runner do `schema-drift.yml` na 1ª ativação |
| DOC-001 | low | @devops | Rodar `graphify update .` quando disponível |

[AUTO-DECISION] PASS ou CONCERNS? → CONCERNS (razão: há itens medium abertos, REL-004, REQ-001, REQ-002 e CLIN-001; nenhum bloqueia o Done desta story).

### Gate Status

Gate: CONCERNS (iteração 2; iteração 1: FAIL) → docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-02 | 0.1 | Story criada em Draft a partir da Sprint 4 do plano de iteração. Levantamento do estado real em `525aaa3`; divergências do plano registradas no Contexto | @sm (River) |
| 2026-12-02 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Corrigidas referências AC17/AC18, constante `LINHAS_ALIMENTO` (AC8), critério das rotas de health (AC5), evidência de Done do AC19/AC20; adicionado "Quality gate tools" | @po (Pax) |
| 2026-12-02 | 0.3.0 | Onda 0: estratégia de testes, inventário dos 37 arquivos, cobertura base medida, D1 (piso provisório) e D12 registrados em `docs/qa/estrategia-de-testes-e-cobertura.md` | @qa (Quinn) |
| 2026-12-02 | 0.4.0 | Status: Ready → InProgress. Onda 1 (AC2, AC3, AC4, AC6): `npm test` por glob com proteção, cobertura nativa com piso de `tests/coverage-floor.json`, ESLint em `scripts/` e `tests/`, guardrails em `tests/unit/guardrails/`; 476 testes verdes, contagem de asserções preservada; D2 e D3 confirmados | @dev (Dex) |
| 2026-12-02 | 0.5.0 | Status: InProgress → InReview. Onda 3 (@dev): AC10 (app usa o `Database` gerado, `database.ts` só deriva e mantém tipos auxiliares) e AC11 (8 casts eliminados, regra de lint com prova). Story consolidada: checkboxes das Ondas 2 a 4, File List e Dev Agent Record das Ondas 2a, 2b, 3 e 4; STATUS e README atualizados; 662 testes verdes; graphify não executado | @dev (Dex) |
| 2026-12-02 | 0.5.1 | QA Gate FAIL (iteração 1). Status mantido em InReview por instrução do orquestrador. Motivo: REL-001, o job "E2E Authenticated (local)" falha antes do checkout e deixa a run 46903089618 em failure (os 9 checks obrigatórios passaram). Piso de cobertura final fixado (lib 90/90/92; api 91/78/93). ACHADO-4 decidido: 404 uniforme, estratégia §4.1 ajustada | @qa (Quinn) |
| 2026-12-02 | 0.6.0 | QA Gate CONCERNS (iteração 2, HEAD 134fe2e). Status: InReview → Done (pronto em local/CI; nada ativado pelo dono; nada em produção). REL-001 fechado: correção, guardrail com mutação provada e run 46905488168 (tentativa 1 `cancelled` pelo apt lento do WebKit; tentativa 2 `success`). Gates: lint, typecheck, test 663/663 e piso final OK. Novos: REL-004 (medium, @devops) e MNT-003 (low). Follow-ups listados em QA Results | @qa (Quinn) |
