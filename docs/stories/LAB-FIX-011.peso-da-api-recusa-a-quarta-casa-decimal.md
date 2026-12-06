# LAB-FIX-011 — Peso do paciente pela API: recusar a quarta casa decimal em vez de arredondar (REQ-LF-04)

**Status:** Ready (2026-12-06; validada pelo `@po`, GO 9/10, caminho 1)
**Tipo:** correção de validação (SDC) · **Data:** 2026-12-06 · **Validação:** `@po` (Pax), GO 9/10, decisões D1 a D5 em "Validação do @po"
**Origem:** item **B-29** de `docs/plano-conclusao-2026-12.md:89` ("Peso do paciente pela API, REQ-LF-04 do gate da `LAB-FIX-001`: rotas (`api/pets`, `api/pets/[id]`) e RPCs aceitam qualquer número de casas e o banco arredonda (4.1255 vira 4.126); pelo formulário não acontece. `@po` decide entre recusar a 4ª casa na rota (`optionalNumber` com opção de casas; sem migration), na RPC (migration nova, `@data-engineer`) ou aceitar por escrito"; critério do plano: "Decisão registrada; se recusar, teste que falha antes e passa depois no POST e no PATCH"). Achado REQ-LF-04 em `docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml:149-160` (severity low, category requirements, "Afeta só cliente que chama a API direto. O AC3 fala só de faixa, então não é violação de AC"; recomendação: "Story futura (@po decide)").
**Executor:** @dev (caminho 1) · **Gate:** @qa · **Estimativa:** P, 0,25 dia (caminho 1). Sem banco, sem migration, sem mudança de tela. Os caminhos 2 e 3 estão custeados na tabela.

## Problema

O formulário de cadastro (`/lab/pacientes/novo`) recusa a quarta casa decimal do peso ("Peso: use no máximo 3 casas decimais (gramas). Exemplo: 4,250."). As duas rotas que gravam o peso **não** recusam: aceitam qualquer número entre 0,01 e 250 com qualquer quantidade de casas, e o banco arredonda em silêncio para a escala da coluna. O gate da `LAB-FIX-001` mediu localmente: 4.1255 gravado vira 4.126 com `numeric(6,3)` (e 4.13 com o `numeric(5,2)` anterior).

Quem chama a API direto (script, integração futura, outro cliente) grava um peso diferente do que enviou e a resposta é de sucesso. O erro é pequeno (menos de 0,0005 kg, meio grama), mas é silencioso, e a regra "3 casas" fica válida só na tela.

## Valor

A regra de 3 casas (quilos e gramas) passa a valer onde o dado entra, não só na tela. Quem manda 4.1255 recebe um 400 que diz o motivo, em vez de um sucesso com 4.126 gravado. Fecha o REQ-LF-04 (low) que a `LAB-FIX-001` deixou aberto para decisão do `@po`.

## Levantamento (por leitura, árvore `b4c675f`, 2026-12-06)

### 1. O caminho do peso, ponta a ponta

| Etapa | Onde | O que faz |
|---|---|---|
| Formulário | `web/src/lib/forms/paciente-form.ts:12` `PESO_PACIENTE = { min: 0.01, max: 250, casas: 3 }`; leitura em `:23-38` `readPesoPaciente` | Aceita vírgula ou ponto (`decimal-input.ts`); conta as casas no texto cru (`:30-33`, `split(/[.,]/)[1]`) e recusa se passar de 3; depois confere a faixa (`:34-36`). Ordem do formulário: **casas antes da faixa** (a API desta story fica com a ordem inversa, de propósito; ver D2 e "Ordem das checagens"). Mensagens em `:14-18`. Ligado em `web/src/app/lab/pacientes/novo/PacienteForm.tsx:96` e envia `peso_atual` como número por `POST /api/pets` (`:125`). |
| Helper de leitura | `web/src/lib/api-validation.ts:206-224` `optionalNumber(value, field, min, max, { integer = false } = {})` | `null`/`undefined` → `null`. Recusa com `ApiValidationError(\`${field} invalido\`)` se não for `typeof 'number'` (texto como "4.5" é recusado), se não for finito, se estiver fora de `[min, max]` ou, com `integer`, se não for inteiro. **Não conta casas.** |
| Rota POST | `web/src/app/api/pets/route.ts:72` `optionalNumber(body.peso_atual, 'Peso atual', 0.01, 250)` | O `ApiValidationError` vira 400 em `:140` (`badRequest`, `:28-30`). O número segue em `p_payload` para `service.rpc('create_pet', …)` (`:95`). |
| Rota PATCH | `web/src/app/api/pets/[id]/route.ts:106` `if (body.peso_atual !== undefined) updates.peso_atual = optionalNumber(…, 'Peso atual', 0.01, 250)` | Mesmo 400 em `:173`. `peso_atual: null` limpa o peso (o helper devolve `null`). Segue para `service.rpc('update_pet', …)` (`:135`). |
| RPC (público → privado) | `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql`: `private.create_pet` (`:587`), `private.update_pet` (`:725-727`); wrappers `public.create_pet` / `public.update_pet` (`:622-625`, `:762-765`) | Ambos chamam `private.tenant_payload_number(p_payload, 'peso_atual', 0.01, 250, false)`. |
| Validador da RPC | mesma migration, `private.tenant_payload_number(jsonb, text, numeric, numeric, boolean)`, `:149-182` | Exige `jsonb_typeof = 'number'`, converte para `numeric` e recusa fora de `[p_min, p_max]` ou, com `p_integer`, não inteiro (`22023 invalid_field`). **Não limita casas**; devolve `numeric` sem arredondar. |
| Coluna | `supabase/migrations/20260531000000_full_schema_setup.sql:95` `peso_atual numeric(5,2)`; alterada por `supabase/migrations/20261204120000_pets_peso_tres_casas.sql:8-9` para `numeric(6,3)` | **É a coluna que arredonda**: `INSERT`/`UPDATE` de `numeric` com mais casas que a escala faz o Postgres arredondar (atribuição a `numeric(p,s)`), sem erro. Não há `CHECK` de casas nem cast na RPC. |

Origem do arredondamento (resposta direta): a escala `numeric(6,3)` da coluna. Nem a rota, nem `tenant_payload_number`, nem a RPC tocam nas casas.

As RPCs só têm `EXECUTE` para `service_role` (`:622-625`, `:762-765`, `REVOKE ALL … FROM PUBLIC, anon, authenticated, service_role`; o teste `supabase/tests/direct_write_closure_test.sql:254-257,295-297` prova o `42501` para `anon`/`authenticated`). Logo, **hoje a única porta do app para as RPCs é a rota**, que chama depois de autorizar (`authorizeClinicalRoute`, invariante 3). Recusar na rota protege todo o tráfego atual; recusar na RPC só protege um chamador futuro que pule a rota.

Conferência do `@po` (2026-12-06, árvore `b4c675f`), procurando outros chamadores de `create_pet`/`update_pet` e outros gravadores de `pets`:
- `web/src`: só `web/src/app/api/pets/route.ts:95` e `web/src/app/api/pets/[id]/route.ts:135` chamam as RPCs; `web/src/lib/tenant-write-rpc.ts:18,48,53` só mapeia erros; `web/src/types/database*.ts` são tipos.
- Nenhum `.from('pets')` em `web/src`, `web/scripts` ou `supabase/functions` faz `insert`, `update` ou `upsert`: todos são `select` (por exemplo `api/pets/[id]/obito/route.ts:67`, `api/lab/export/route.ts:98`, `web/scripts/e2e-*.mjs`, `web/scripts/cleanup-e2e-*.mjs`).
- `supabase/functions/parse-laudo/index.ts` não lê nem grava `pets`: `peso_kg` aparece só no esquema da saída da IA (`:251,254`).
- `web/scripts/staging-audit/sql/09-iter003-blindagem.sql:237` e os pgTAP só conferem grants e comportamento das RPCs.
- A escrita direta em `pets` por `authenticated` foi revogada em `supabase/migrations/20261202120400_iter003_revoke_direct_writes.sql:28`; nenhuma migration posterior redefine `tenant_payload_number`, `create_pet` ou `update_pet` (só a `20261202120300` as define).

A afirmação "só a rota chama as RPCs" se confirma.

### 2. O que a rota realmente recebe (o que o teste de borda precisa respeitar)

A rota lê o corpo com `JSON.parse` (`web/src/lib/api-validation.ts:146-150`) e o `optionalNumber` recebe um `number` de JavaScript, não o texto. Consequências conferidas com `node` (2026-12-06):

- `4.1000` e `4.1250` no corpo chegam como `4.1` e `4.125`: **zeros à direita já somem no parse**; a rota nem enxerga que eram 4 casas e a RPC recebe `4.125` (o `JSON.stringify` do cliente do Supabase reserializa o número). Aceitar é o comportamento correto e não há arredondamento.
- Notação científica: `4.1255e0` chega como `4.1255` (recusar); `4.125e0` e `41.25e-1` chegam como `4.125` (aceitar); `1e-2` chega como `0.01` (aceitar, é o mínimo).
- Número como texto (`"4.5"`) já é recusado hoje pelo `typeof` (`api-validation.ts:215`), com `Peso atual invalido`. Não muda.
- Ponto flutuante: `4.125` e `0.001` são exatos ou o mais próximo e passam; `4.1255`, `1.0005`, `0.0105` e `4.12499999999999` não passam. A regra testada `Number(valor.toFixed(3)) === valor` deu o resultado esperado em todos os 22 valores da bateria (inclusive `4.35`, `12.345`, `1.005`, `8.675`, que **passam**, como devem, mesmo com representação binária inexata). Contar casas no texto não é possível aqui (o texto já foi consumido pelo `JSON.parse`); a comparação numérica é a alternativa. O `@dev` confirma na implementação; a bateria acima é a referência dos testes.
- **Bateria do `@po` (2026-12-06, Node v22.23.5, `JSON.parse` do texto e regra `Number(v.toFixed(3)) === v`):** 48 valores pontuais e duas varreduras exaustivas. Todos os 249.991 valores de 3 casas de `0.010` a `250.000` (texto canônico) passam na regra; todos os 2.249.910 valores de 4 casas com a 4ª casa diferente de zero, de `0.0100` a `250.0000`, são recusados. A alternativa `Math.round(v * 1000) / 1000 === v` deu o mesmo resultado em todos os pontuais. Casos de borda: `249.9995` (na faixa) é recusado por casas; `0.001`, `0`, `-0`, `-1`, `1e21` e `9007199254740991` (`Number.MAX_SAFE_INTEGER`) são recusados pela faixa; `1e-7`, `0.0049`, `250.0001` e `250.0004` têm casas demais **e** estão fora da faixa. Texto com mais de 15 dígitos que o `JSON.parse` já transforma num número de 3 casas (por exemplo `4.1250000000000000001` vira `4.125`) passa, e a RPC recebe `4.125`: é limite do `number` de JavaScript, não arredondamento do banco, e fica aceito.
- **Ordem das checagens (fixada pelo `@po`): tipo e finitude, faixa, inteiro, casas.** Só muda a mensagem quando o valor tem casas demais **e** está fora da faixa: nos 48 pontuais, exatamente `0.0049`, `250.0001`, `250.0004` e `1e-7`. Com a faixa primeiro, esses quatro continuam com o literal de hoje, `Peso atual invalido` (nenhuma resposta que já existe muda de texto); com casas primeiro, passariam a dar a mensagem nova. O formulário usa a ordem inversa (`paciente-form.ts:30-36`), mas não chega a mandar esses valores à API. Saída: `/tmp/claude-0/s/414586641564/scratchpad/po-b29/saida-regra.txt` (evidência local do `@po`, fora do repositório).

### 3. O literal de erro de hoje

Peso fora da faixa, nas duas rotas (`optionalNumber` → `ApiValidationError` → `badRequest`):

```
HTTP 400
{ "ok": false, "error": "Peso atual invalido", "code": "VALIDATION" }
```

(`privateApiJson`, `web/src/app/api/pets/route.ts:28-30`; no PATCH o mesmo helper em `web/src/app/api/pets/[id]/route.ts`, `:173`.) O texto de erro das rotas é sem acento e sem `Retry-After`; a mensagem sem acento é padrão do arquivo ("Nome e obrigatorio", "Tutor invalido") e é travada por testes (por exemplo `web/tests/unit/iter003-tutores-pets-routes.test.ts:220`). Não há teste unitário de rota que cubra `Peso atual invalido`: o `grep` por `Peso atual` em `web/tests/unit` não achou nenhum (só `peso_atual: 12.5` como dado feliz em `iter003-tutores-pets-routes.test.ts:106,332`).

### 4. Outros campos pelo mesmo helper

`optionalNumber` só tem quatro usos, todos em `/api/pets` (`grep` em `web/src` e `web/tests`, 2026-12-06):

| Campo | Onde | Opções | Tem o mesmo problema? |
|---|---|---|---|
| `idade_anos` | `pets/route.ts:70`, `pets/[id]/route.ts:104` | `0..40`, `{ integer: true }` | **Não.** `Number.isInteger` recusa casas (`api-validation.ts:219`); a RPC repete (`p_integer`, `:178-180`) e a coluna é `integer`. |
| `idade_meses` | `pets/route.ts:71`, `pets/[id]/route.ts:105` | `0..11`, `{ integer: true }` | **Não**, mesmo motivo. |
| `peso_atual` | `pets/route.ts:72`, `pets/[id]/route.ts:106` | `0.01..250`, sem `integer` | **Sim**, único. |

Resposta: **o peso é o único campo numérico decimal que passa pelo helper**; não há segundo campo a tratar junto e nenhuma linha nova de plano é necessária por isso. Fora do helper, `grep` não achou outro campo de peso gravado por API; o `peso_kg` que aparece no laudo (`web/src/lib/lab/local-extraction/reviewed-result.ts:198`, `transform-laudo-data.ts:31`) é lido do pet, não gravado.

### 5. Impacto clínico e de dado

Onde o `peso_atual` gravado é lido: `exames-manuais/route.ts:71,106` e `results-local/route.ts:109,160` (viram `weightKg` do cabeçalho do resultado revisado, `reviewed-result.ts:181,198`, campo `peso_kg` do laudo), `lab/tutores/[id]/page.tsx:78,203-204` e `lab/pacientes/[petId]/page.tsx:119,236,425-428` (exibição com `formatPesoKg`, até 3 casas). **Não achei** nenhum cálculo de dose ou de fluidoterapia que leia o peso gravado: `fluidoterapia-calculator.ts` e `dieta-renal-calculator.ts` recebem o peso digitado na própria ferramenta (`weightKg` como argumento; `FluidoterapiaCalculator.tsx:124`), sem consulta ao `pets`. Conclusão: pelo que o `grep` mostra, o peso gravado só é exibido e copiado para o resultado revisado (texto original do `@sm` dizia "impresso no laudo"; ver correção abaixo); o erro de arredondamento (≤ 0,0005 kg) não alimenta cálculo clínico. Não afirmo relevância clínica além disso. Limite: não percorri o Edge Function `parse-laudo` nem os fluxos de IA do laudo à procura de leitura de `peso_atual` fora de `web/src`.

**Correção do `@po` (2026-12-06):** "impresso no laudo" não se confirma. O `peso_atual` vira `peso_kg` no `paciente` do resultado revisado (`reviewed-result.ts:198`), mas nenhum código em `web/src` ou `supabase/functions` lê `peso_kg` para exibir, imprimir ou calcular (o `grep` por `peso_kg` acha só essa linha, o tipo em `transform-laudo-data.ts:31` e o esquema da IA em `parse-laudo/index.ts:251,254`); a exportação (`api/lab/export/route.ts:98-100`) lê só `nome` e `especie`. O `parse-laudo` foi percorrido: não lê nem grava `pets`. Redação conferida: o peso gravado é **exibido** nas páginas do paciente e do tutor (`formatPesoKg`) e **copiado** para o resultado revisado; não entra em cálculo. A conclusão de que o arredondamento não alimenta cálculo clínico se mantém.

### 6. Dados já gravados e clientes existentes

- Dados gravados: nada muda (a coluna já é `numeric(6,3)`; a story não toca no banco). Não há como saber, pelo código, se existe algum peso gravado por API com 4ª casa arredondada: o valor original se perdeu. Fora de escopo.
- Clientes: dentro do repositório, só `PacienteForm.tsx:125` chama `POST /api/pets` com peso (já limitado a 3 casas), e `TutorPetActions.tsx:171` chama o PATCH só com `status_paciente`. **Não consigo confirmar** se existe cliente externo que mande peso com mais de 3 casas; isso exige olhar logs de produção, que o agente não tem (invariante 6).

## Opções para o @po

| | **1. Recusar na rota** | **2. Recusar na RPC** | **3. Aceitar por escrito** |
|---|---|---|---|
| O que muda | `optionalNumber` ganha a opção `decimals`; as duas rotas passam `{ decimals: 3 }` para o peso | Migration nova substitui `private.tenant_payload_number` (nova assinatura ou novo parâmetro) e/ou `private.create_pet` / `private.update_pet` para recusar >3 casas com `22023 invalid_field` | Nenhum código; texto no plano e na story dizendo que a API arredonda para 3 casas |
| Arquivos | `web/src/lib/api-validation.ts`, `web/src/app/api/pets/route.ts`, `web/src/app/api/pets/[id]/route.ts`, 1 a 2 testes em `web/tests/unit/` | `supabase/migrations/2026…_*.sql` (nova), `supabase/migration-integrity.json`, `supabase/tests/*.sql` (pgTAP novo); a rota continuaria devolvendo o `22023` já mapeado para 400 `VALIDATION` | só `docs/` |
| Migration | Não | Sim, append-only + manifesto (`npm run check:migrations`) + pgTAP | Não |
| Aplicação em produção | Deploy normal da app | **Tarefa do dono** com runbook (invariante 6): o agente não aplica; `@data-engineer` redige, `@devops` só empurra com confirmação | Nenhuma |
| Risco | Baixo. Mudança de uma checagem em dois pontos de chamada; o `@dev` precisa acertar a comparação de ponto flutuante (ver Levantamento 2) | Médio: reescrever funções com `FORCE RLS`, `SECURITY DEFINER`/`INVOKER` e grants; erro numa função de escrita clínica afeta create/update de pet; janela entre deploy da app e da migration | Nenhum no código; a regra de 3 casas segue só na tela e o resíduo fica documentado |
| Cliente que já manda mais casas | Passa a receber 400 `VALIDATION` com mensagem do motivo (ruptura deliberada para esse cliente; nenhum cliente interno é afetado, Levantamento 6) | Idem 400, mas só depois da aplicação em produção; antes disso continua arredondando | Continua recebendo sucesso com o valor arredondado |
| Protege chamador que pule a rota | Não (mas hoje não existe: só `service_role` chama as RPCs) | Sim | Não |
| Esforço | 0,25 d (`@dev`) | ~0,75 d a 1 d (`@data-engineer` + `@qa` + runbook) mais a tarefa do dono | ~0,05 d (`@po`/`@sm`: texto) |

### Recomendação: caminho 1

Fundamento: (a) as RPCs só aceitam `service_role` e a única porta é a rota, então a rota cobre todo o tráfego real; (b) o helper já é o lugar onde as rotas recusam peso fora da faixa e a opção `integer` já tem o mesmo formato (`{ integer = false }`), então a opção nova é um desenho conhecido; (c) o caminho 2 custa migration, manifesto, pgTAP, runbook e uma aplicação em produção pelo dono (invariante 6) para proteger um chamador que hoje não existe; (d) o caminho 3 deixa a regra de 3 casas só na tela, contra a intenção da `LAB-FIX-001` ("quilos e gramas"). O risco residual do caminho 1 (um chamador futuro que pule a rota) fica registrado e pode virar linha própria se a arquitetura mudar.

Se o `@po` escolher outro caminho, o que muda nas ACs está na seção "O que muda se a decisão for outra".

## Comportamento esperado (caminho 1)

`optionalNumber` ganha `decimals?: number`. Quando informado, o valor só passa se `Number(value.toFixed(decimals)) === value`; senão lança `ApiValidationError`. A ordem (fixada pelo `@po`): tipo e finitude, faixa, inteiro, casas. Sem `decimals`, nada muda (idade e demais chamadas intactas). As duas rotas importam `PESO_PACIENTE` de `@/lib/forms/paciente-form` e chamam `optionalNumber(body.peso_atual, 'Peso atual', PESO_PACIENTE.min, PESO_PACIENTE.max, { decimals: PESO_PACIENTE.casas })` (D3): os valores são os mesmos de hoje (0,01, 250) mais as 3 casas, e formulário e API passam a ler a mesma constante.

### Erro (decidido pelo `@po`, D2)

Mesma forma de hoje (400, `{ ok: false, error, code: 'VALIDATION' }`, mesmo `privateApiJson`, mesmos cabeçalhos), com texto próprio para o cliente saber o motivo, sem acento como os irmãos. Literal exato (gerado no helper por `` `${field} aceita no maximo ${decimals} casas decimais` ``, com `field = 'Peso atual'` e `decimals = 3`):

```
HTTP 400
{ "ok": false, "error": "Peso atual aceita no maximo 3 casas decimais", "code": "VALIDATION" }
```

O texto não ecoa o valor enviado (invariante 7; o peso é dado clínico). Sem log novo: o `ApiValidationError` já é tratado em `:140` e `:173` sem registrar o corpo.

Quem lê a mensagem: na aplicação, ninguém. O formulário de cadastro trata qualquer `code: 'VALIDATION'` com texto fixo ("Revise os dados informados" / "Um ou mais dados do paciente não foram aceitos…", `web/src/lib/client-mutation.ts:142-147`, chamado em `PacienteForm.tsx:132`) e não mostra o `error` da API; de todo modo, o formulário já recusa a 4ª casa antes de enviar. O PATCH da tela (`TutorPetActions.tsx:170-173`) manda só `status_paciente`. A mensagem é lida só por quem chama a API direto.

## Critérios de Aceitação (caminho 1)

1. **AC1 (POST, recusa):** `POST /api/pets` com `peso_atual: 4.1255` responde 400 com o corpo da seção "Erro", e **a RPC `create_pet` não é chamada** (o fake do teste não registra chamada).
2. **AC2 (PATCH, recusa):** `PATCH /api/pets/[id]` com `peso_atual: 4.1255` responde 400 com o mesmo corpo, e `update_pet` não é chamada.
3. **AC3 (bordas aceitas, POST e PATCH):** `4.125` (3 casas), `4.1` e `4.1000` (chega como `4.1`), `4.1250` (chega como `4.125`), `4.125e0` e `41.25e-1` (chegam como `4.125`), `0.01` e `1e-2` (mínimo), `249.999`, `250` (máximo), `12.5` respondem 2xx como hoje e a RPC recebe em `p_payload.peso_atual` o número **como o `JSON.parse` o leu** (`4.1`, `4.125`, `0.01`…). As formas textuais (`4.1000`, `4.1250`, `4.125e0`, `41.25e-1`, `1e-2`) vão no corpo como **texto JSON cru** (o `jsonRequest` atual faz `JSON.stringify` de um objeto e perderia a forma; o teste monta a string do corpo à mão ou ganha um auxiliar de corpo cru); sem isso o caso não testa nada.
4. **AC4 (bordas recusadas, POST e PATCH):** `4.1255`, `4.1255e0` (texto cru), `0.0105`, `1.0005`, `249.9995` e `4.12499999999999` respondem 400 com o corpo da seção "Erro", e a RPC não é chamada.
5. **AC5 (ponto flutuante):** valores cuja representação binária é inexata mas que têm no máximo 3 casas decimais (`4.35`, `12.345`, `1.005`, `8.675`) são **aceitos**; nenhum valor de até 3 casas é recusado por erro de arredondamento. O teste lista os valores e a regra usada.
6. **AC6 (texto recusado antes e depois):** `peso_atual: "4.5"` (número como texto) segue recusado com `Peso atual invalido` (o `typeof` do helper), nas duas rotas; a recusa de casas não troca essa mensagem.
7. **AC7 (faixa antes de casas, literal de hoje):** `peso_atual: 0`, `-1`, `0.001`, `1e21`, e os que têm casas demais **e** estão fora da faixa (`0.0049`, `250.0001`, `250.0004`, `1e-7`), respondem 400 com `Peso atual invalido` (não com a mensagem de casas), nas duas rotas; `peso_atual: null` segue válido (POST: sem peso; PATCH: limpa o peso).
8. **AC8 (nada mais muda):** `idade_anos`, `idade_meses` e os demais campos mantêm as mesmas respostas (os testes existentes de `iter003-tutores-pets-routes.test.ts` e `api-handlers-*` passam sem edição); `optionalNumber` sem `decimals` se comporta como antes (teste direto do helper com e sem a opção); o formulário (`paciente-form.ts`, `PacienteForm.tsx`), a faixa e a migration não são tocados (`git diff` sem `web/src/lib/forms/`, `web/src/app/lab/` nem `supabase/`). Um teste fixa `PESO_PACIENTE` em `{ min: 0.01, max: 250, casas: 3 }` (D3): mudar a constante passa a mudar a API, e a faixa da RPC (`0.01`, `250`) continua literal no banco, então qualquer mudança dela exige decisão nova.
9. **AC9 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída de `npm test` com os testes novos de AC1 e AC2 **falhando** contra o código sem a mudança (a rota devolve 2xx e chama a RPC) e **passando** depois.
10. **AC10 (cobertura e rodapé):** da raiz, `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes; o piso de `web/tests/coverage-floor.json` é respeitado: `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94. Folga conhecida de `src/app/api/**`: 12 branches e 0 funções, então **nenhuma função nova e nenhum ramo novo nas rotas** (a mudança nas rotas é só o import e os argumentos; a lógica nova fica em `src/lib/api-validation.ts`, dentro de `optionalNumber`, sem função auxiliar nova) e **todo ramo novo do helper tem teste que o execute** (sem `decimals`; com `decimals` e valor aceito; com `decimals` e valor recusado). O `@dev` registra no Dev Agent Record os números de cobertura dos dois escopos antes e depois.
11. **AC11 (mutações, registro no Dev Agent Record):** pelo menos estas, cada uma derrubando ao menos um teste: (M1) tirar `{ decimals: PESO_PACIENTE.casas }` do POST; (M2) tirar do PATCH; (M3) trocar o número de casas por 2 ou 4 (na chamada ou no helper); (M4) trocar `!==` por `===` na comparação; (M5) inverter a ordem para checar casas antes da faixa (o valor `0.0049` passa a dar a mensagem de casas); (M6) apagar a checagem de casas no helper. Mutação que sobreviver vira teste novo ou é declarada como equivalente.
12. **AC12 (sem PII):** o corpo de erro não contém o valor enviado nem dado da requisição; testes usam só dados sintéticos ("Pet Sintetico", UUIDs de `SYNTHETIC`).
13. **AC13 (decisão registrada):** o gate fecha o REQ-LF-04 (`closed_…` no `LAB-FIX-001-peso-do-paciente.yml`, escrito pelo `@qa`) e a decisão do `@po` (D1) consta na seção "Validação do @po".

## Tarefas

- [ ] **1. Helper.** Em `web/src/lib/api-validation.ts:206-224`, acrescentar `decimals` às opções de `optionalNumber` (`{ integer = false, decimals }: { integer?: boolean; decimals?: number } = {}`) e a checagem `Number(value.toFixed(decimals)) === value` **depois** da faixa e do inteiro, num `throw` separado do atual; mensagem `` `${field} aceita no maximo ${decimals} casas decimais` `` (AC1, AC4, AC5, AC7, AC8).
- [ ] **2. Rotas.** `pets/route.ts:72` e `pets/[id]/route.ts:106`: importar `PESO_PACIENTE` de `@/lib/forms/paciente-form` e chamar `optionalNumber(body.peso_atual, 'Peso atual', PESO_PACIENTE.min, PESO_PACIENTE.max, { decimals: PESO_PACIENTE.casas })` (D3). Nenhuma função nem ramo novo (AC10).
- [ ] **3. Testes de rota.** Em `web/tests/unit/iter003-tutores-pets-routes.test.ts` (já tem `petBody`, `jsonRequest` e o fake de RPC): casos de AC1 a AC7 para POST e PATCH, verificando também que a RPC não é chamada nas recusas e recebe o número intacto nas aceitações.
- [ ] **4. Teste do helper.** Teste direto de `optionalNumber` com e sem `decimals` (AC8, AC5, AC7), em arquivo novo em `web/tests/unit/` (hoje nenhum teste importa `optionalNumber` diretamente), mais o teste que fixa `PESO_PACIENTE` (AC8).
- [ ] **5. Falha antes, passa depois** (AC9) e **mutações** (AC11), registradas no Dev Agent Record.
- [ ] **6. Gate** (AC10): `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`, da raiz; conferir o piso de cobertura.
- [ ] **7. Story.** Marcar checkboxes, File List, Change Log; o `@qa` fecha o REQ-LF-04 no gate (AC13).

## O que muda se a decisão for outra

- **Caminho 2 (RPC):** AC1 a AC7 deixam de valer na rota e passam a valer **no banco**: `@data-engineer` escreve a migration (assinatura nova de `tenant_payload_number` ou checagem em `create_pet`/`update_pet`, com os `GRANT`/`REVOKE` e `OWNER` de `:184-186`, `:599-625`, `:737-765` preservados), atualiza `supabase/migration-integrity.json`, e um pgTAP novo prova que `4.1255` levanta `22023 invalid_field` e `4.125` passa em `create_pet` e `update_pet` (hoje o pgTAP só confere o tipo da coluna, `supabase/tests/pets_peso_tres_casas_test.sql:5-8`, e a gravação de `4.5` em `direct_write_closure_test.sql:568,618`). A rota segue devolvendo 400 `VALIDATION` pelo mapeamento de `22023` (`iter003-tutores-pets-routes.test.ts:386`), com o texto genérico já existente; AC9 e AC11 viram "pgTAP falha antes e passa depois"; AC10 acrescenta `check:migrations` com o manifesto novo e o pgTAP no CI. **Aplicação em produção é tarefa do dono com runbook em `docs/runbooks/`** (invariante 6); o agente não aplica. Custo extra: 1 linha de plano para o runbook e a aplicação.
- **Caminho 3 (aceitar):** nenhuma AC de código. Fica só o AC13 com o texto: "A API aceita qualquer número de casas e o banco arredonda para 3 (`numeric(6,3)`); o formulário recusa a 4ª casa. Aceito por decisão do `@po`." Story vira de documentação e fecha como WAIVED no gate.
- **Tratar junto ou separado outro campo:** não há (Levantamento 4).

## Fora de escopo

- Mudar o formulário (`paciente-form.ts`, `PacienteForm.tsx`), sua regra de 3 casas, suas mensagens ou a vírgula.
- Mudar a faixa de peso aceita (0,01 a 250 kg), na rota, na RPC ou no formulário.
- Qualquer outro campo (`idade_anos`, `idade_meses` e os demais) e o formato das respostas de outros erros.
- Migration, mudança de escala da coluna, correção ou auditoria de pesos já gravados (o original arredondado não é recuperável).
- Mudar o texto "Peso atual invalido" ou acentuar as mensagens das rotas (isso é o item B-40 para `results-local`; as de `/api/pets` seguem o padrão sem acento).
- Cliente externo que envie mais casas: não é possível conferir sem logs de produção; não é parte desta story.

## Riscos

1. **Ponto flutuante na comparação** (`toFixed`): a bateria de 22 valores do Levantamento 2 passou, mas `toFixed` tem casos conhecidos de valores próximos de metade (`1.005`, `8.675`); a AC5 os cobre. Se o `@dev` achar um valor de até 3 casas recusado, a alternativa é comparar `Math.round(v * 1000) / 1000 === v`, e o teste decide.
2. **Ruptura para cliente externo desconhecido** que mande mais de 3 casas: passa a receber 400. Não confirmado se existe (Levantamento 6). Mitigação: mensagem que diz o motivo.
3. **Cobertura de `src/app/api/**`:** folga de 12 branches e 0 funções; o desenho põe o ramo novo em `src/lib` (piso 93/92/92) e não cria função nas rotas.
4. **Dois lugares para a mesma regra** (formulário em `paciente-form.ts:12` e rota): resolvido por D3 (a rota lê `PESO_PACIENTE`). Resta a RPC com `0.01`/`250` literais; o teste da AC8 que fixa a constante obriga a decisão explícita se alguém a mudar. As duas leituras seguem diferentes na forma (o formulário conta casas no texto, então "4,1250" é recusado na tela; a API vê `4.125` e aceita) e na ordem (tela: casas, depois faixa; API: faixa, depois casas). Aceito pelo `@po`: a API não tem o texto e a ordem da API preserva os literais de hoje.
5. **Chamador futuro que pule a rota** (caminho 1 não protege): hoje inexistente (RPC só para `service_role`); registrar como resíduo.

## Decisões abertas para o @po (propostas do @sm; decididas em "Validação do @po")

- **D1 — Caminho (1, 2 ou 3).** Recomendo **1** (tabela acima). Se 2, a aplicação em produção é tarefa do dono com runbook (invariante 6) e a estimativa sobe.
- **D2 — Mensagem.** Recomendo texto próprio (`Peso atual aceita no maximo 3 casas decimais`), para o cliente saber o motivo, sem acento como os irmãos. Alternativa: reaproveitar `Peso atual invalido` (zero texto novo, mas o cliente não sabe por que foi recusado).
- **D3 — Fonte única do número de casas.** Recomendo que as rotas leiam `PESO_PACIENTE.casas` (e, se o `@po` quiser, `min`/`max`) de `web/src/lib/forms/paciente-form.ts:12`, em vez do literal `3`, para formulário e API não divergirem; custo: um import e um teste que fixa `PESO_PACIENTE.casas === 3`. Alternativa: literal nas duas rotas (menos acoplamento). Não verifiquei restrição de import de `lib/forms` em rota (o módulo só importa `decimal-input.ts`).
- **D4 — Outros campos.** Nenhum precisa (idades já são inteiras). Sem linha nova.
- **D5 — Resíduo do chamador futuro.** Aceitar o resíduo do caminho 1 (sem linha nova) ou abrir linha para a RPC se a arquitetura passar a expor as funções a outro papel. Recomendo aceitar.

## Validação do @po

**Veredito: GO, 9/10** (Pax, 2026-12-06, árvore `b4c675f`, checklist de 10 pontos do `validate-next-story`).

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (problema, valor) | OK |
| 3 | ACs testáveis | OK depois dos ajustes (AC3 e AC4 exigem corpo JSON cru para as formas textuais; AC7 fixa a ordem com valores) |
| 4 | Escopo bem definido (dentro e fora) | OK |
| 5 | Dependências mapeadas | OK (nenhuma; sem banco, sem migration) |
| 6 | Estimativa de complexidade | OK (P, 0,25 d) |
| 7 | Valor de negócio | OK, modesto (achado low, afeta só cliente direto da API) |
| 8 | Riscos documentados | OK |
| 9 | Critérios de pronto | OK (AC9 a AC11, gate de saída, piso de cobertura) |
| 10 | Alinhamento com épico e plano | Parcial: B-29 bate com o plano e com o gate; o levantamento tinha dois desvios de fato ("impresso no laudo" e números de linha), corrigidos acima. Ponto descontado |

### Decisões

- **D1 — Caminho 1 (recusar na rota).** Motivo: o achado é low, ninguém que usa a tela é afetado, e a rota é hoje a única porta para `create_pet`/`update_pet` (conferido acima: nenhum outro chamador em `web/src`, `web/scripts`, `supabase/functions`; RPCs só com `EXECUTE` para `service_role`; escrita direta revogada). O caminho 2 custaria migration nova, manifesto, pgTAP, runbook e aplicação em produção pelo dono (invariante 6) para proteger um chamador que não existe. O caminho 3 deixaria a regra de 3 casas só na tela, contra a intenção da `LAB-FIX-001`.
- **D2 — Mensagem própria, sem acento.** Literal final: `Peso atual aceita no maximo 3 casas decimais`. Motivo: o cliente direto precisa saber o motivo; reaproveitar `Peso atual invalido` não diz o que corrigir. Sem acento para ficar consistente com as irmãs da mesma rota (`Peso atual invalido`, `Tutor invalido`, `Nome e obrigatorio`); acentuar mensagens de API é decisão de outra linha (a B-40, restrita a `results-local`) e, se um dia valer para `/api/pets`, acentua todas de uma vez. Nenhuma pessoa lê a mensagem na aplicação (`client-mutation.ts:142-147` troca qualquer `VALIDATION` por texto fixo). Ordem fixada: tipo e finitude, faixa, inteiro, casas (só muda a mensagem de valores com casas demais e fora da faixa, que continuam com `Peso atual invalido`).
- **D3 — As rotas leem `PESO_PACIENTE` (min, max e casas).** Verificado: `web/src/lib/forms/paciente-form.ts` é puro (sem `'use client'`, sem acesso a `window`/`document`; único import é `./decimal-input.ts`, que não importa nada); já é usado no servidor (`web/src/app/lab/tutores/[id]/page.tsx` importa `formatPesoKg`); o ESLint (`web/eslint.config.mjs`) não restringe imports de `lib/forms`. Usar as três chaves não muda nenhum valor (0,01, 250) e evita fonte única pela metade. Um teste fixa a constante (AC8).
- **D4 — Nenhum outro campo.** Confirmado: o peso é o único decimal que passa por `optionalNumber`; as idades já são inteiras na rota e na RPC. Sem linha nova.
- **D5 — Resíduo aceito.** O caminho 1 não protege um chamador futuro que pule a rota; hoje não existe. Sem linha nova (B-52 não é aberta). Se a arquitetura passar a expor `create_pet`/`update_pet` a outro papel ou a outro serviço, a recusa na RPC volta como story própria.

## Limites de verificação (declarados)

- Nada foi executado contra banco real: o arredondamento do Postgres para `numeric(6,3)` vem do gate (medido localmente pelo `@qa`) e do comportamento padrão de atribuição a `numeric(p,s)`; não reproduzi aqui.
- A bateria de ponto flutuante foi rodada com `node` e `JSON.parse`; o ambiente de teste do `@dev` pode ser outra versão do Node, o resultado de `toFixed` é o mesmo em V8.
- Não consegui confirmar a existência de cliente externo que envie mais de 3 casas, nem leitura de `peso_atual` por `supabase/functions/parse-laudo`. (`@po`: o `parse-laudo` foi percorrido e não lê nem grava `pets`; a existência de cliente externo segue sem confirmação, porque exige logs de produção.)
- O `@po` não executou a suíte nem mediu cobertura; os pisos e a folga (12 branches, 0 funções em `src/app/api/**`) são os informados no plano e em `web/tests/coverage-floor.json`.
- O plano cita o gate como `LAB-FIX-001-*.yml`; o arquivo é `docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml`.

## Texto proposto para o plano

**B-29 (substitui a linha atual):** Peso do paciente pela API, REQ-LF-04 do gate da `LAB-FIX-001` (`docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml:149`): `POST /api/pets` e `PATCH /api/pets/[id]` aceitam qualquer número de casas e o banco arredonda (4.1255 vira 4.126, escala `numeric(6,3)`); pelo formulário não acontece. Story `LAB-FIX-011` (Ready, GO 9/10). Decisão do `@po` (D1): recusar a 4ª casa na rota, com `optionalNumber(…, { decimals: PESO_PACIENTE.casas })` e 400 `VALIDATION` "Peso atual aceita no maximo 3 casas decimais"; sem migration (as RPCs só aceitam `service_role`, a rota é a única porta). Alternativas custeadas na story: na RPC (migration nova, `@data-engineer`, aplicação em produção do dono com runbook) ou aceitar por escrito. O peso é o único campo decimal pelo helper (idades já são inteiras) | `@po` `@dev` (`@data-engineer` se for na RPC) | — | 0,25 d (caminho 1) | Decisão D1 registrada; se recusar na rota, teste que falha antes e passa depois no POST e no PATCH, bordas de 3 e 4 casas, `lint`/`typecheck`/`test`/`check:migrations` verdes e piso de cobertura mantido

Nenhuma linha nova é proposta (nenhum outro campo tem o problema). Se o `@po` escolher o caminho 2, acrescentar **B-52** (runbook e aplicação em produção da migration, tarefa do dono, depende da B-29); os números B-48 a B-51 estão usados ou reservados.

## File List

| Arquivo | Mudança |
|---|---|
| `docs/stories/LAB-FIX-011.peso-da-api-recusa-a-quarta-casa-decimal.md` | Esta story (`@sm`) |
| `web/src/lib/api-validation.ts` | (`@dev`, caminho 1) `optionalNumber` com opção `decimals` |
| `web/src/app/api/pets/route.ts` | (`@dev`) `{ decimals: 3 }` no peso (`:72`) |
| `web/src/app/api/pets/[id]/route.ts` | (`@dev`) `{ decimals: 3 }` no peso (`:106`) |
| `web/tests/unit/iter003-tutores-pets-routes.test.ts` | (`@dev`) casos de AC1 a AC7 para POST e PATCH |
| `web/tests/unit/` (arquivo novo) | (`@dev`) teste do helper com e sem `decimals` e teste que fixa `PESO_PACIENTE` |
| `docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml` | (`@qa`) `closed_…` do REQ-LF-04 depois do gate; não tocado pelo `@dev` |
| `docs/plano-conclusao-2026-12.md` | (`@po`/`@devops`, depois da decisão) linha B-29 |

Não tocados: `web/src/lib/forms/`, `web/src/app/lab/`, `supabase/`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-29 do plano (REQ-LF-04): levantamento do caminho do peso, tabela das três opções, recomendação pelo caminho 1, ACs, riscos e decisões D1 a D5 | River (@sm) |
| 2026-12-06 | 0.2 | Validação do `@po`: **GO 9/10**, status Ready. D1 caminho 1 (rota); D2 literal `Peso atual aceita no maximo 3 casas decimais`, sem acento, ordem tipo/faixa/inteiro/casas; D3 rotas leem `PESO_PACIENTE` (módulo puro, conferido) com teste que fixa a constante; D4 nenhum outro campo; D5 resíduo aceito, sem B-52. Correções: "impresso no laudo" não se confirma (peso só exibido e copiado para `peso_kg`, sem leitor); linhas `api-validation.ts:215` e `:219`, `paciente-form.ts:30-36`; "só a rota chama as RPCs" conferido (incluindo `parse-laudo` e scripts). ACs: AC3/AC4 com corpo JSON cru, `249.999`/`249.9995` nas bordas, AC7 com `250.0004`, `1e-7`, `0.001`, `1e21`; AC10 sem ramo novo nas rotas e cobertura antes/depois; bateria numérica com varredura exaustiva (0 erros) | Pax (@po) |
