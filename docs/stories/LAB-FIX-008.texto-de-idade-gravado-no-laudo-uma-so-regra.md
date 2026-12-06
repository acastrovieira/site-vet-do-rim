# LAB-FIX-008 — Texto de idade gravado no laudo: uma só regra nas duas rotas, sem "0 anos e 4 meses"

**Status:** Done (2026-12-06; mesclada pelo PR #67, merge `6d5fa7a`; gate do `@qa` PASS; CI do PR, run `47685262232` (`pull_request`, cabeça `9d07508`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. Sem conferência pendente do dono; sem prova contra banco real.)
**Tipo:** correção de consistência de dado gravado (SDC) · **Data:** 2026-12-06 · **Validação:** GO 8/10 (@po, 2026-12-06; ver "Validação do @po")
**Origem:** item B-19 de `docs/plano-conclusao-2026-12.md:79` ("Texto de idade gravado no laudo: `formatAge` duplicado em `exames-manuais/route.ts:29-34` e `results-local/route.ts:32-37` (vai para `paciente.idade` do resultado) usa regra diferente da tela: mostra "0 anos e 4 meses" e "0 anos e 0 meses", e idade nula vira texto vazio. Decidir se passa a usar `formatIdadePaciente` (LAB-FIX-004) e o que gravar quando não há idade; só laudos novos, sem reescrever os gravados. Primeiro passo: levantar onde `paciente.idade` é lido depois (PDF, tela, exportação)"; critério do plano: "Uma só regra nas duas rotas; teste do texto gravado para filhote, "1 ano" e idade ausente; laudos já gravados intactos"). Registrado pelo @po na validação da `LAB-FIX-004`, decisão D4 (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md`, "Decisões do @po" e linha B-19). Dependência cumprida: `LAB-FIX-004` Done (`formatIdadePaciente` em `web/src/lib/forms/paciente-form.ts:51-59`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (decisão D6 do @po: o campo não tem leitor, a prova foi enxugada para 8 mutações e dois tempos; o rascunho propunha 0,5). Sem banco, sem migration, sem E2E, sem mudança de autorização, sem AC do dono (D7).

## Problema

As duas rotas que gravam resultado de laudo sem IA montam o texto de idade do pet com uma cópia local de `formatAge` e gravam o resultado em `resultado_ia.paciente.idade`:

- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:29-34`, usada em `:112`;
- `web/src/app/api/laudos/[id]/results-local/route.ts:32-37`, usada em `:165`.

As duas cópias são idênticas (conferido por leitura, linha a linha):

```
function formatAge(years: number | null, months: number | null) {
  const parts: string[] = []
  if (years !== null) parts.push(`${years} ano${years === 1 ? '' : 's'}`)
  if (months !== null) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`)
  return parts.join(' e ')
}
```

A regra difere da tela (`formatIdadePaciente`, LAB-FIX-004) em três pontos: o teste é `!== null` (a tela usa valor verdadeiro), então o 0 aparece; os dois nulos dão `''` (a tela dá `null`); e, por consequência, o filhote sai "0 anos e 4 meses" (a tela mostra "4 meses", D1 da LAB-FIX-004) e "0 e 0" sai "0 anos e 0 meses" (a tela não mostra nada, D2). Também sai "1 ano e 0 meses" para 1 ano e 0 mês (a tela mostra "1 ano"). Hoje há uma regra para o `/lab` e outra, em duplicata, para o que fica gravado.

## Valor

O texto gravado é dado clínico persistido e fica no laudo para sempre. Corrigir agora, nos laudos novos, evita que a divergência cresça. O ganho prático é de consistência e de uma só regra a manter; **o levantamento abaixo mostra que nenhum código do repositório lê hoje esse texto**, então o ganho não é visível numa tela.

## Levantamento (primeiro passo do plano; feito por leitura em `42b202a`, 2026-12-06)

### 1. As duas `formatAge`

| | `exames-manuais/route.ts` | `results-local/route.ts` |
|---|---|---|
| Definição | `:29-34` | `:32-37` |
| Assinatura | `formatAge(years: number \| null, months: number \| null)` | idêntica |
| Regra | `!== null` por parte; plural só no 1 (`ano`/`anos`, `mês`/`meses`); junta com " e "; sem partes dá `''` | idêntica |
| Argumentos | `pet.idade_anos`, `pet.idade_meses` (`:112`), colunas `integer` nulas do pet (`database.generated.ts:480-481`; `full_schema_setup.sql:93-94`): **anos e meses inteiros, não data de nascimento** | idem (`:165`) |
| Consulta do pet | `.select('id, tutor_id, nome, especie, raca, idade_anos, idade_meses, peso_atual, clinic_id')` (`:78`) | idem (`:115`) |
| Destino do retorno | `age` do objeto de `buildReviewedLocalResult` (`:108-115`) | idem (`:161-168`) |

`buildReviewedLocalResult` (`web/src/lib/lab/local-extraction/reviewed-result.ts:173-186`) copia `patient.age` para `paciente.idade` sem mexer (`:185`); `LocalPatientSnapshot.age` é `string` (`:168`). O resultado vai como `p_result` para as RPCs `create_manual_lab_exam` (`exames-manuais`) e `save_local_laudo_result` (`results-local`). As duas RPCs só exigem que `p_result` seja objeto JSON e que não passe de 262144 bytes (`supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql:250-258` e `:412-420`); nenhuma olha `paciente.idade`. Nenhum teste pgTAP em `supabase/tests/` menciona `paciente` do resultado (`grep`).

### 2. Terceira origem de `paciente.idade`: a leitura por IA

Existe. A Edge Function `supabase/functions/parse-laudo/index.ts` declara `paciente.idade` no schema do resultado como `{ type: "string" }`, obrigatório, com `strict: true` e `additionalProperties: false` (`:244-255`). A função **não recebe dados do cadastro do pet** (`grep` de `pet`, `idade_anos` e `petId` em `index.ts`: sem ocorrência), então esse texto vem do **modelo lendo o PDF**, não de `idade_anos`/`idade_meses`. O prompt manda "Extraia somente informacoes presentes no PDF" (`:338`); o tamanho do texto é limitado por `MAX_REGISTRATION_STRING_BYTES` para caminhos `$.paciente.*` (`contracts.ts:218-224`). Consequência: o conteúdo desse campo, nos laudos da IA, é texto livre como impresso no laudo do laboratório ("3 anos", "8a", o que vier); **o formato nunca foi uniforme**. Não conferido: o que o modelo devolve quando o PDF não traz idade (o schema não aceita `null`). A confirmação da revisão guarda `paciente` como está (`web/src/lib/lab/ai-review.ts:284-304`; a RPC só confere a lista de chaves de topo, `20261201120500_iter002_review_fixes.sql:804-811`). **A Edge Function não é alterada nesta story.**

### 3. Leitores de `paciente.idade` depois de gravado

**Resultado: nenhum.** Método: `grep` de `\bidade\b`, `\bage\b`, `.paciente`, `paciente?.`, `'paciente'` em `web/src`, `supabase/functions` e `supabase/migrations`, mais `grep` de `resultado_ia` em `web/src` e leitura de cada arquivo que o lê.

| Candidato | O que lê de `resultado_ia` | Lê `paciente.idade`? |
|---|---|---|
| Tipo `ResultadoIA` (`web/src/lib/lab/transform-laudo-data.ts:26-33`) | declara `paciente.idade: string` (`:30`) | só declaração |
| Guarda `isStoredResultadoIA` (`:139-143`) | só objeto de topo e itens de `extracao_local` | **Não**: aceita `paciente.idade` de qualquer forma, até ausente |
| Tela do paciente (`web/src/app/lab/pacientes/[petId]/page.tsx:153`, `:158`, `:391`) | repassa o resultado à tabela evolutiva; o cabeçalho e o campo "Idade" vêm de `pet.idade_anos`/`pet.idade_meses` (`:119`, `:203`), **não** do laudo | Não |
| Tabela evolutiva (`LabEvolutionTable.tsx:142`; `transform-laudo-data.ts:182`, `:251`, `:333-349`) | `laboratorio`, `data_coleta`, valores, unidades | Não |
| Revisão da extração local (`LocalExtractionReview.tsx`) e da IA (`AiResultReview.tsx`, `.../revisao/page.tsx:46`, `:103`) | valores e unidades; sem `paciente` nem `idade` (`grep`) | Não |
| Exportação CSV/XLSX (`web/src/app/api/lab/export/route.ts:121`, `:142-170`; `export-csv.ts`, `export-xlsx.ts`, `export-format.ts`) | `data_coleta`, `extracao_local`, valores, unidades; colunas do arquivo sem idade | Não |
| PDF e impressão (`web/src/lib/lab/local-extraction/photo-pdf.ts`, `web/src/lib/lab-free/pdf-export.ts`) | não leem `resultado_ia` do banco | Não |
| Cartão IRIS e demais ferramentas públicas | não leem `resultado_ia` | Não |
| Portal do tutor (`web/src/app/portal/`) | só `layout.tsx`, `page.tsx`, `PortalLogoutButton.tsx`; sem menção a laudo ou resultado | Não |
| Revisão da IA, aplicação (`ai-review.ts:284-304`) | copia a chave `paciente` inteira, sem ler os subcampos | Não (só repassa) |
| SQL (`supabase/migrations`, `supabase/tests`) | só a lista de chaves de topo (`20261201120500:804-811`) | Não |

Para cada leitor pedido, "o que mostra quando o texto é vazio, quando é '0 anos e 4 meses' e se faz parse": **nenhum leitor existe; logo, nenhum mostra nada, nenhum faz parse (regex de "anos"/"meses" não existe)**. O risco de regressão por parse de texto é **nulo no repositório**. Não conferido (fora do repositório): consultas manuais de SQL, planilhas, BI ou scripts do dono que leiam `resultado_ia->'paciente'->>'idade'`.

### 4. `formatIdadePaciente` pode ser importada no servidor?

Sim. `web/src/lib/forms/paciente-form.ts` não tem `'use client'` e tem **um único import**, `import { readDecimalInput } from './decimal-input.ts'` (`:10`), módulo sem import (`web/src/lib/forms/decimal-input.ts`, `grep` de `import` e `use client`: nenhum). Não importa React, DOM nem navegador. Já é importado por páginas de servidor (`tutores/[id]/page.tsx:10`, `pacientes/[petId]/page.tsx:11`) e pelo componente cliente `PacienteForm.tsx`. A função (`:51-59`) é pura. Rotas e `reviewed-result.ts` usam estilos diferentes de import (as rotas, `@/lib/...`; `reviewed-result.ts`, relativo com `.ts`, `:1-6`); o @dev segue o estilo do arquivo que editar.

### 5. O que cada opção de "idade ausente" produz

Tipo atual: `LocalPatientSnapshot.age: string` (`reviewed-result.ts:168`) e `ResultadoIA.paciente.idade: string` (`transform-laudo-data.ts:30`). O schema da IA também exige `string` (`index.ts:250`, `:254`). `isStoredResultadoIA` não olha `paciente` (`:139-143`), as RPCs também não: **nenhuma guarda de execução rejeitaria qualquer das quatro opções**; quem reclama é o tipo TypeScript.

| Opção | O que o tipo aceita hoje | Mudança de código além da regra | Leitores |
|---|---|---|---|
| `''` (como hoje) | Sim | nenhuma | nenhum |
| `null` | **Não** (`idade: string`) | `idade: string \| null` em `transform-laudo-data.ts:30` e `LocalPatientSnapshot.age`; os fixtures `age: ''` (abaixo) continuam válidos | nenhum |
| omitir a chave | **Não** (`idade` obrigatório) | tornar `idade` opcional no tipo; `deepEqual` de `paciente` nos testes muda; o objeto passa a ter formas diferentes entre laudos | nenhum |
| texto ("não informada") | Sim | nenhuma | nenhum; mas grava no laudo um texto que parece dado e que a IA não grava |

### 6. Testes que fixam o comportamento atual

- `web/tests/unit/api-handlers-lab.test.ts:572-573` (pet `idade_anos: 7`, `idade_meses: 1`) e `:680-681` (`idade: '7 anos e 1 mês'`): **o literal não muda** com a regra da tela.
- `web/tests/unit/api-handlers-laudos.test.ts:592` (`idade_anos: null`, `idade_meses: 5`) e `:667-668` (`idade: '5 meses'`): **o literal não muda**.
- Nenhum teste existente fixa "0 anos", "0 meses", "1 ano e 0 meses" nem o texto vazio vindo do pet (`grep` em `web/tests` de `idade_anos`, `idade_meses`, `paciente.idade`, `0 anos`). **Nenhum literal existente muda**; os dois testes acima continuam como estão. O que falta é exatamente o que o plano pede: filhote, "1 ano" e idade ausente (AC4).
- Fixtures que **passam** `age: ''` direto a `buildReviewedLocalResult` (não passam pela regra de idade): `web/tests/unit/photo-intake.test.ts:481`, `json-rpc.test.ts:32`, `local-extraction.test.ts:112`, e `iter002-laudo-ia-flow.test.ts:79` (`idade: ''`, resultado já montado). Não mudam.
- O teste de `formatIdadePaciente` (`web/tests/unit/paciente-form-idade-exibicao.test.ts`) fica intacto.

## Comportamento esperado (decidido pelo @po: D1, D2 e D3; tabela literal no AC2)

Uma única função, usada pelas duas rotas, devolve o texto de idade a gravar a partir de `idade_anos` e `idade_meses`. Com as recomendações do @sm (Q1 a Q3), a regra é a da tela, com `''` no lugar de `null`:

| # | anos | meses | Texto gravado | Antes (cópia local) |
|---|---|---|---|---|
| 1 | 0 | 4 | `4 meses` | `0 anos e 4 meses` |
| 2 | 0 | 1 | `1 mês` | `0 anos e 1 mês` |
| 3 | 0 | 0 | `` (vazio) | `0 anos e 0 meses` |
| 4 | 1 | 0 | `1 ano` | `1 ano e 0 meses` |
| 5 | 1 | null | `1 ano` | `1 ano` |
| 6 | 7 | 1 | `7 anos e 1 mês` | igual |
| 7 | null | 5 | `5 meses` | igual |
| 8 | 3 | 5 | `3 anos e 5 meses` | igual |
| 9 | 2 | 11 | `2 anos e 11 meses` | igual |
| 10 | 2 | null | `2 anos` | igual |
| 11 | null | null | `` (vazio) | `` (igual) |
| 12 | 0 | null | `` (vazio) | `0 anos` |
| 13 | null | 0 | `` (vazio) | `0 meses` |

Fora da faixa do cadastro (meses >= 12, anos > 40, negativo) sai como está, sem converter, a mesma regra de exibição (D9 da LAB-FIX-004): é só texto. Nada de regra clínica, faixa etária ou rótulo ("filhote", "idoso").

## Critérios de aceite

Reescritos pelo @po na validação (D1 a D7). Dados sempre sintéticos (`Pet Sintetico`, `Tutor Sintetico`).

- [x] AC1. Existe **uma só** função que produz o texto de idade gravado, em `web/src/lib/lab/local-extraction/reviewed-result.ts` (D5), exportada, com assinatura `(anos: number | null | undefined, meses: number | null | undefined) => string`, cujo corpo é só `formatIdadePaciente(anos, meses) ?? ''` (D1, D2, D3), com `formatIdadePaciente` importada de `../../forms/paciente-form.ts` (import relativo com `.ts`, como o resto do arquivo). Nenhuma cópia da regra de plural ou de presença. Nome a critério do @dev (sugestão: `idadeParaLaudo`). Verificação: leitura do diff e AC2.
- [x] AC2. Teste da função (arquivo novo, sugestão `web/tests/unit/idade-gravada-no-laudo.test.ts`) com `assert.strictEqual` contra o esperado **escrito à mão** (nunca calculado com `formatIdadePaciente` nem com a cópia antiga), exatamente esta tabela, que é o que a tela mostra para os mesmos valores com `null` trocado por `''`:

  | # | anos | meses | Texto gravado (literal) | Texto antigo (`formatAge`) |
  |---|---|---|---|---|
  | 1 | 0 | 4 | `'4 meses'` | `'0 anos e 4 meses'` |
  | 2 | 0 | 1 | `'1 mês'` | `'0 anos e 1 mês'` |
  | 3 | 0 | 0 | `''` | `'0 anos e 0 meses'` |
  | 4 | 1 | 0 | `'1 ano'` | `'1 ano e 0 meses'` |
  | 5 | 1 | null | `'1 ano'` | `'1 ano'` |
  | 6 | 7 | 1 | `'7 anos e 1 mês'` | igual |
  | 7 | null | 5 | `'5 meses'` | igual |
  | 8 | 3 | 5 | `'3 anos e 5 meses'` | igual |
  | 9 | 2 | 11 | `'2 anos e 11 meses'` | igual |
  | 10 | 2 | null | `'2 anos'` | igual |
  | 11 | null | null | `''` | `''` (igual) |
  | 12 | 0 | null | `''` | `'0 anos'` |
  | 13 | null | 0 | `''` | `'0 meses'` |

  Fora da faixa do cadastro a função não valida nem converte: o texto é o de `formatIdadePaciente` (D9 da LAB-FIX-004, já travado em `web/tests/unit/paciente-form-idade-exibicao.test.ts:36-37`, por exemplo `-1` anos → `'-1 anos'`, `41` → `'41 anos'`). Esses casos **não** entram nesta tabela (já têm dono); colunas `integer` (`full_schema_setup.sql:93-94`) tornam valor não inteiro inalcançável pela rota.
- [x] AC3. `formatAge` deixa de existir nos dois arquivos (`exames-manuais/route.ts:29-34` e `results-local/route.ts:32-37`) e, nos dois, a linha `age:` (`:112` e `:165`) passa a chamar a função do AC1 com `pet.idade_anos, pet.idade_meses`, importada do `import` de `@/lib/lab/local-extraction/reviewed-result` que cada rota já tem (`exames-manuais/route.ts:16`; `results-local/route.ts:15-18`). O `git diff` de cada rota tem só: o nome acrescentado ao import, a remoção de `formatAge` e a linha `age:`. Guardrail de fonte mínimo no arquivo de teste do AC2 (`readFileSync` + `assert.match`/`doesNotMatch`): nenhuma das duas rotas contém `function formatAge` nem `idade_anos !== null`/`years !== null`, e cada uma contém exatamente uma chamada da função do AC1 com `pet.idade_anos, pet.idade_meses`.
- [x] AC4. **Texto gravado, nas duas rotas**, em testes novos (sem editar os existentes) de `web/tests/unit/api-handlers-lab.test.ts` (`exames-manuais`) e `web/tests/unit/api-handlers-laudos.test.ts` (`results-local`), lendo `p_result.paciente` nos argumentos da RPC como os testes existentes (`api-handlers-lab.test.ts:678-681`; `api-handlers-laudos.test.ts:665-668`), com `deepEqual` do objeto `paciente` inteiro: (a) **filhote** `idade_anos: 0`, `idade_meses: 4` → `idade: '4 meses'`; (b) **"1 ano"** `idade_anos: 1`, `idade_meses: 0` → `idade: '1 ano'`; (c) **idade ausente** `idade_anos: null`, `idade_meses: null` → `idade: ''`. São 6 casos. (a) e (b) **reprovam** na árvore atual (texto antigo `'0 anos e 4 meses'` e `'1 ano e 0 meses'`). (c) **é guarda de contrato**: a regra antiga já gravava `''` para nulo e nulo, então passa antes e depois; não conta como prova de que a mudança funciona, só de que o "ausente" continua `''`. Os testes existentes (`'7 anos e 1 mês'`, `'5 meses'`) seguem **sem alteração** e verdes. As RPCs gravam `p_result` sem transformar (`20261201120300_iter002_review_and_transactional_results.sql:330`, `save_local_laudo_result`; `:506`, `create_manual_lab_exam`), por isso o argumento da RPC é a prova do que fica gravado (D7).
- [x] AC5. **Laudos já gravados intactos.** O diff não contém migration, script, SQL, `UPDATE`, backfill nem rotina que reescreva `resultado_ia`; nada em `supabase/`; `npm run check:migrations` verde sem mudar o manifesto. Só laudos criados depois do merge usam a regra nova. Verificação: `git diff --name-only` e `npm run check:migrations`.
- [x] AC6. **Falha antes, passa depois**, em dois tempos, com saída registrada na story: (i) só os testes novos contra a árvore atual: o arquivo do AC2 falha ao carregar (export inexistente); nos dois arquivos de rota, (a) e (b) reprovam mostrando o texto antigo (`'0 anos e 4 meses'`, `'1 ano e 0 meses'`) e (c) passa (guarda de contrato, registrar assim, sem forçar falha); (ii) função implementada e rotas ligadas: tudo verde.
- [x] AC7. **Mutações mortas**, uma por vez, desfeitas com `git status --short` conferido depois de cada uma, em tabela (mutação, teste que pegou, resultado): M1 a função usa a regra antiga (`!== null`) em vez de delegar; M2 ausente devolve `null` (sem `?? ''`); M3 ausente devolve texto fixo (`'não informada'`); M4 a função passa `(meses, anos)` a `formatIdadePaciente`; M5 argumentos trocados (`pet.idade_meses, pet.idade_anos`) em `exames-manuais`; M6 idem em `results-local`; M7 uma das rotas volta à `formatAge` local; M8 uma das rotas grava `''` fixo. Mutações internas de `formatIdadePaciente` (plural, separador, ordem) ficam fora: já são da LAB-FIX-004. Mutação viva: o @dev registra o motivo e o @qa decide.
- [x] AC8. **Sem efeito colateral; invariantes 1, 2, 3 e 7 intactas.** `git diff --name-only` lista só os arquivos da File List; nada em `supabase/` (incluindo `supabase/functions/parse-laudo/`), `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/supabase/`, `web/tests/e2e/` nem `web/tests/unit/guardrails/`. Nas duas rotas o diff não altera a chamada de `authorizeClinicalRoute`, os `.eq('clinic_id', ...)`, o ponto de `createServiceClient()`, os `console.error` nem a ordem das gravações; `git diff <base>...HEAD | grep '^+.*console\.'` vazio. Sem PII em teste, log ou registro.
- [x] AC9. **Nenhuma regra clínica muda.** Nenhum rótulo novo, faixa etária, conversão de meses em anos ou validação; o texto só passa a seguir a convenção que a tela já usa. Verificação: leitura do diff.
- AC10. **Removido pelo @po (D7).** O rascunho pedia ao dono uma consulta somente leitura em staging. Não há leitor do campo, as RPCs gravam `p_result` sem transformar e o AC4 já prova o argumento enviado; uma consulta ao banco real não acrescenta prova proporcional ao custo e ao risco. Não há AC do dono nesta story.
- [x] AC11. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce; nenhum teste existente some).

## Definição de pronto

AC1 a AC9 e AC11 marcados com evidência na story (saídas dos dois tempos, tabela de mutações, `git diff --name-only`, contagem de testes). "Coberto" sem execução real não conta. Não há pendência do dono.

## Questões para o @po (cada uma com a recomendação do @sm)

O @sm não decide produto. Cada item abaixo precisa de resposta antes do @dev; sem resposta, valem as recomendações.

1. **Q1. Usar `formatIdadePaciente` diretamente nas rotas ou uma função de servidor que delega a ela?** **Recomendação: função de servidor que delega.** Motivo: o plano exige "uma só regra nas duas rotas" e a decisão de Q2 (o que gravar sem idade) é uma segunda regra; chamando `formatIdadePaciente(...) ?? ''` direto, o `?? ''` seria copiado nas duas rotas, repetindo a duplicação que a story remove. Com um ponto único, o teste do AC2 prova o texto gravado sem passar pelo handler e as duas rotas só precisam provar que o chamam (AC3). Alternativa: chamada direta com `?? ''` nas duas rotas e guardrail que exige o trecho idêntico; menor, mas deixa a regra de "ausente" em dois lugares.
2. **Q2. O que gravar quando não há idade?** **Recomendação: texto vazio `''`, como hoje.** Motivo (levantamento item 5): o tipo (`idade: string`), o contrato da Edge Function (`index.ts:250,254`) e os fixtures (`age: ''`) já pressupõem texto; `null` ou chave omitida exigiriam mudar o tipo e criariam três formas de idade nos laudos (IA com texto, manual com `''`, novos com `null`); "não informada" gravaria no laudo um texto que parece dado e que o `jsonb` não distingue de uma idade real, e criaria rótulo novo sem pedido do plano. Como nenhum leitor existe, `''` não custa nada e mantém o comportamento atual para o caso que já estava certo.
3. **Q3. O que gravar para "0 anos e 0 meses" (idade 0 e 0)?** **Recomendação: o mesmo que ausente (`''`).** Motivo: a tela mostra nada nesse caso (D2 da LAB-FIX-004: "0 e 0 (ou ambos nulos) → nada", tabela caso 3 → `null`), sem inventar "recém-nascido" nem "menos de 1 mês" (seria regra clínica). O banco distingue `0` digitado de `null` (D2), mas o texto gravado não precisa; se o dono quiser distinguir "idade 0" de "sem idade" no laudo, é outra decisão, com rótulo novo.
4. **Q4. A diferença de formato entre laudos antigos e novos precisa de tratamento nos leitores?** **Recomendação: nenhum tratamento.** Motivo: o levantamento não achou nenhum leitor de `paciente.idade` e nenhum parse de texto (item 3); os laudos da IA já trazem texto livre do PDF (item 2), então o formato nunca foi uniforme. Laudos antigos ficam com "0 anos e 4 meses"; os novos, com "4 meses". Fica como regra para o futuro, registrada aqui: quem construir um leitor (PDF do laudo, portal) deve ler a idade do cadastro ou tratar o campo como texto livre, **nunca fazer parse de "anos"/"meses"**. Só reabrir se o @po souber de leitor fora do repositório (consulta manual, planilha, BI), que o @sm não pôde conferir.
5. **Q5. Onde mora a função única?** **Recomendação: `web/src/lib/lab/local-extraction/reviewed-result.ts`**, ao lado de `buildReviewedLocalResult` e de `LocalPatientSnapshot.age` (`:168`), que é o tipo que ela alimenta; o arquivo já é importado pelas duas rotas (`exames-manuais/route.ts:16`; `results-local/route.ts:16`) e não importa código de cliente (`:1-6`). A função importa `formatIdadePaciente` de `web/src/lib/forms/paciente-form.ts` (import relativo com `.ts`, como o resto do arquivo). Alternativas: `paciente-form.ts` (módulo que o formulário de cliente também carrega; a regra de "ausente" é só do servidor) ou arquivo novo em `web/src/lib/lab/` (arquivo a mais por uma função de duas linhas). Nome sugerido, a critério do @dev: `idadeParaLaudo`.
6. **Q6 (acréscimo do @sm). Estimativa.** O plano dá 0,25 a 0,5 dia; esta story propõe **0,5 dia** (6 casos de rota, 13 de função, 16 mutações, três tempos). Se o @po preferir 0,25, cortar o guardrail de fonte do AC3 e reduzir as mutações às de M1 a M4 e M11 a M13; o @sm não recomenda, porque o guardrail é o que prova que as duas rotas chamam a função (a regra "uma só" não se prova só com a função).

## Dependências

- `LAB-FIX-004` Done (função `formatIdadePaciente` e convenção de texto). Nenhuma story bloqueante.
- Nenhuma dependência do dono: o AC10 foi removido (D7).
- Coordenação: nenhuma conhecida. A `LAB-FIX-006` (B-16, Done) trata só do cliente do lançamento manual e não mexe em `formatAge`; o @dev confere `git log` das duas rotas antes de começar.

## Tarefas

1. Escrever os testes (13 casos da função, 6 casos de rota, guardrail de fonte mínimo) e registrar o tempo (i) — AC2, AC3, AC4, AC6.
2. Implementar a função única, ligar as duas rotas, remover `formatAge` e registrar o tempo (ii) — AC1, AC3, AC6.
3. Prova por mutação (M1 a M8) — AC7.
4. Conferir diff, `check:migrations`, gates e registrar — AC5, AC8, AC9, AC11.

## Riscos

- **Dois formatos no histórico** (laudos antigos "0 anos e 4 meses", novos "4 meses"): sem leitor no repositório, sem efeito visível; risco só para consumo externo não conferido (Q4).
- **Teste de "idade ausente" que já passa antes da mudança** (`null/null` dava `''`): por isso o AC4 também exige filhote e "1 ano" com `idade_meses: 0`, que reprovam no estado atual; as mutações M2 e M3 do AC7 (numeração do @po) são o que prova o caso ausente; o caso (c) é guarda de contrato.
- **Mudar o contrato de `paciente.idade`** (`null`/omitir) quebraria o tipo e deixaria três formas no `jsonb`; a recomendação de Q2 evita.
- **`isStoredResultadoIA` não olha `paciente`**: uma forma estranha de idade não seria barrada por nenhuma guarda; mais um motivo para não mudar a forma (Q2).
- **Reenvio idempotente que atravessa o deploy** (acrescentado pelo @po): o hash de idempotência das duas RPCs inclui `p_result::text` (`20261201120300_iter002_review_and_transactional_results.sql:263-267` e `:431-437`). Um lançamento enviado antes do deploy com pet de idade afetada (0 ano, ou 0 mês com anos) e reenviado com a **mesma chave** depois do deploy gera texto de idade diferente, logo hash diferente, e recebe `idempotency_conflict` (409) em vez de `already_applied`. Não duplica exame (a RPC recusa); só exige recarregar. Janela de segundos a minutos no deploy, mesma classe do caso "dados do pet alterados entre tentativas" já registrado na `LAB-FIX-006`. Aceito, sem mitigação.
- **Regra de repetição das cópias**: sem o guardrail do AC3, uma terceira rota futura poderia copiar `formatAge` outra vez; o guardrail só vigia as duas rotas atuais (declarado).

## Fora de escopo

- Qualquer reescrita de laudo já gravado: migration, backfill, script, `UPDATE` (AC5).
- A Edge Function `parse-laudo` e o texto de idade que a IA extrai do PDF (item 2 do levantamento).
- A tela, a ficha do tutor e o `formatIdadePaciente` (LAB-FIX-004); `getAge` do Lab Free (B-20); `capitalize` (B-21).
- Mudar o tipo de `paciente.idade` (`null`/opcional) ou o contrato do resultado.
- Construir leitor do texto (PDF, portal, exportação com idade).
- Regras clínicas, faixa etária, rótulos ("filhote", "recém-nascido"), conversão de meses em anos.
- Autorização, uso de service role, logs, CSRF, cota e idempotência das rotas.
- E2E: nenhum caso novo; o E2E autenticado só roda na A-09.

## Limites de verificação (declarados)

O @sm só leu código e documentos; **não executou nada**: nem teste, nem build, nem lint, nem a suíte, nem E2E, nem consulta ao banco.

- **Ausência de leitores é por leitura e `grep`** em `web/src`, `supabase/functions`, `supabase/migrations`, `supabase/tests` e `web/tests`. Leitura dinâmica (por exemplo `Object.values(paciente)` ou acesso por chave calculada) não apareceria no `grep`; não vi nenhuma, mas não é prova de execução.
- **Fora do repositório não conferido:** consultas de SQL feitas à mão, planilhas, BI, scripts ou integrações do dono que leiam `resultado_ia->'paciente'->>'idade'`; funções ou views do banco **aplicado** em produção/staging (o @sm leu as migrations do repositório, não o estado real).
- **O que a IA devolve em `paciente.idade`** quando o PDF não traz idade: não conferido (depende do modelo e do PDF; o schema só aceita string).
- **Sem prova em navegador nem em banco**: o texto gravado só é observável por consulta ao `jsonb`; nenhuma tela o mostra. A prova é o argumento `p_result` da RPC (AC4), que as RPCs gravam sem transformar (D7).
- **Pet com valor fora da faixa gravado antes da RPC da ITER-003** (meses >= 12 ou negativo): existência não conferida; o texto sai como está, sem validar.
- CodeRabbit só no WSL do dono: não executado.
- Números de linha conferidos em `42b202a`, depois do merge do PR #65; podem se mover com outras mudanças.

## Dev Notes (conferido no código, 2026-12-06)

- Chamadas hoje: `exames-manuais/route.ts:108-115` e `results-local/route.ts:161-168` montam o objeto `patient` de `buildReviewedLocalResult` com `name`, `species`, `breed: pet.raca ?? ''`, `age`, `weightKg`, `tutor: tutor?.nome ?? ''`; só `age` muda.
- Fixtures de rota: `manualPet` e `manualTables` em `api-handlers-lab.test.ts:566-580` (`idade_anos: 7`, `idade_meses: 1`) e `localTables` em `api-handlers-laudos.test.ts:588-596` (`idade_anos: null`, `idade_meses: 5`). Para os casos do AC4, sobrescrever as duas colunas por caso, sem alterar os testes existentes (acrescentar testes novos, não editar os de `:680` e `:667`).
- Os testes de rota já inspecionam `ctx.service.rpcCalls()` e `args.p_result` (`api-handlers-lab.test.ts:661-681`; `api-handlers-laudos.test.ts:655-668`); o texto gravado é lido em `p_result.paciente.idade`.
- O teste de `formatIdadePaciente` existente é `paciente-form-idade-exibicao.test.ts`; a função nova tem arquivo de teste próprio (sugestão: `web/tests/unit/idade-gravada-no-laudo.test.ts`). Esperados escritos à mão.
- Dados sintéticos: `Pet Sintetico`, `Tutor Sintetico`.
- Invariantes tocadas: 2, 3 e 7 (intactas, AC8). Nenhuma outra.
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/local-extraction/reviewed-result.ts` | função única de idade gravada (Q5), delegando a `formatIdadePaciente` |
| `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | remove `formatAge`; linha `age:` usa a função única; import |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | idem |
| `web/tests/unit/idade-gravada-no-laudo.test.ts` | novo: 13 casos da função, guardrail de fonte das duas rotas |
| `web/tests/unit/api-handlers-lab.test.ts` | acrescenta 3 casos (filhote, "1 ano", ausente); existentes intactos |
| `web/tests/unit/api-handlers-laudos.test.ts` | idem |
| `docs/stories/LAB-FIX-008.texto-de-idade-gravado-no-laudo-uma-so-regra.md` | status, checkboxes, File List, registro do @dev |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:79`, da D4 da `LAB-FIX-004` e do código citado. Modelos de formato: `LAB-FIX-004` e `LAB-FIX-006`.
- `[AUTO-DECISION]` Recomendar função de servidor que delega, em `reviewed-result.ts`, com texto vazio para ausente e para "0 e 0" → reaproveita o formatador da tela e mantém o tipo `idade: string` (reason: sem leitor, o caminho de menor mudança de contrato; as questões Q1 a Q5 ficam abertas ao @po).
- `[AUTO-DECISION]` A tabela de casos usa só o que a regra da tela produz (13 linhas), sem valores fora da faixa → o fora da faixa já tem tabela e decisão na LAB-FIX-004 (D9) (reason: não duplicar).
- `[AUTO-DECISION]` AC10 pede consulta somente leitura ao banco pelo dono → nenhuma tela lê o campo (reason: não existe outra prova observável).
- Não conferido: execução de qualquer teste, build ou E2E; o conteúdo real de `paciente.idade` nos laudos já gravados; leitores fora do repositório; o que o modelo devolve sem idade no PDF.

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO, 8/10.** Status Draft → Ready. Worktree `wt-b19`, branch `local/b19`, base `42b202a`, story em `0ede6b6`. Só leitura de código; nada executado.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Uma regra, duas rotas, um campo |
| 2 | Descrição completa | 1 | As duas `formatAge` conferidas linha a linha (`exames-manuais/route.ts:29-34`, `results-local/route.ts:32-37`), idênticas; uso em `:112` e `:165` |
| 3 | Critérios de aceite testáveis | 1 | Depois da revisão: tabela literal no AC2, casos de rota que reprovam antes no AC4, caso nulo e nulo declarado como guarda de contrato |
| 4 | Escopo dentro e fora | 1 | File List fechada; AC8 diz o que não pode aparecer no diff |
| 5 | Dependências | 1 | LAB-FIX-004 Done; sem dependência do dono depois da D7 |
| 6 | Estimativa | 0,5 | 0,5 d para um campo sem leitor era excessivo (16 mutações, 3 tempos, AC do dono). Reduzida para 0,25 d (D6) |
| 7 | Valor claro | 1 | O @sm declarou com honestidade que o ganho não é visível; avaliado na D0 |
| 8 | Riscos | 0,5 | Faltava o efeito no hash de idempotência (`p_result::text` entra no hash), acrescentado em "Riscos" |
| 9 | Critério de pronto | 1 | Evidência de execução exigida; sem pendência aberta |
| 10 | Alinhamento com plano e código | 1 | Fatos do levantamento confirmados (abaixo); nenhum leitor encontrado |

Total 9, menos 1 por conservadorismo (o rascunho dependia de um AC em banco real e de escopo de prova desproporcional): **8**.

### Busca própria por leitores de `paciente.idade` (refeita sem confiar no levantamento)

Padrões, em `web/src`, `supabase/` (migrations, tests, functions) e, por `git grep`, no repositório inteiro fora de `docs/`:

- `\.idade\b`, `?.idade`, `['idade']`, `["idade"]`: **nenhuma ocorrência**.
- Desestruturação `{ ... idade ... } =`: nenhuma. `idade` como palavra fora de `idade_anos`/`idade_meses`: só o gravador (`reviewed-result.ts:185`), o tipo (`transform-laudo-data.ts:30`), o schema da IA (`supabase/functions/parse-laudo/index.ts:250`, `:254`) e textos de UI e do formulário (`PacienteForm.tsx:103`, `paciente-form.ts`), que não leem o resultado.
- `paciente.`, `paciente?.`, `paciente[`, `'paciente'`: só textos de interface, a lista de chaves de topo da revisão da IA (`web/src/lib/lab/ai-review.ts:285`) e da RPC (`supabase/migrations/20261201120500_iter002_review_fixes.sql:806`).
- SQL: `->>'idade'`, `'paciente'`, `#>>'{paciente`, `jsonb_each`, `jsonb_path`: o único `jsonb_each` sobre o resultado é o da lista de chaves de topo (`20261201120500:803`, `:823`); `private.populate_exam_result_items` lê só `data_coleta` e as seções de analitos (`20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:897-952`, por `v_resultado->'serie_vermelha'` etc.), nunca `paciente`. pgTAP lê só `serie_vermelha`, `unidades` e status (`supabase/tests/laudo_ia_flow_behavior_test.sql:353-355`, `:384`).
- Iteração e cópia do objeto inteiro: `isJsonValue` percorre todos os valores com `Object.values` (`web/src/lib/json.ts:31`), mas só para conferir que são JSON antes da RPC (`toRpcJson`, `exames-manuais/route.ts:123`, `results-local/route.ts:175`); qualquer string passa, inclusive `''`. `applyAiReview` copia a chave `paciente` sem ler subcampos (`ai-review.ts:297-301`); a rota de revisão espalha o resultado revisado (`web/src/app/api/laudos/[id]/review/route.ts:145`) sem ler `paciente`. Nenhum dos 16 arquivos de `web/src` que citam `resultado_ia`/`ResultadoIA` faz `Object.entries`/`Object.values` sobre `paciente`.
- Scripts: `web/scripts/staging-audit/sql/03`, `04`, `07` citam `resultado_ia` só para nulo/não nulo e lista de colunas; nenhum lê `paciente`.

**Conclusão: o campo é gravado e nunca lido no repositório.** A afirmação central do @sm se sustenta. Não conferido: leitores fora do repositório e funções/views do banco aplicado que não estejam nas migrations.

### Outros fatos conferidos

- `formatIdadePaciente` (`web/src/lib/forms/paciente-form.ts:51-59`): `(anos, meses) => string | null`, presença por valor verdadeiro, singular só para 1, junta com " e ". Saídas: (0,0) `null`; (null,null) `null`; (0,null) `null`; (null,5) `'5 meses'`; (1,0) `'1 ano'`; (0,1) `'1 mês'`; (-1,null) `'-1 anos'`; (null,-1) `'-1 meses'`; (1.5,null) `'1.5 anos'` (ponto, pelo template literal; inalcançável: colunas `integer`, `full_schema_setup.sql:93-94`); `NaN` some (falso). A faixa 0-40 e 0-11 é validada na escrita desde a ITER-003 (`20261202120300_iter003_tutores_pets_write_rpc.sql:585-586`, `:719-721`); registros anteriores fora da faixa: não conferido.
- `1 ano e 0 meses` confirmado: na regra antiga `months = 0` passa em `!== null` (`exames-manuais/route.ts:32`; `results-local/route.ts:35`).
- As RPCs gravam `p_result` sem transformar: `save_local_laudo_result` em `resultado_ia = p_result` (`20261201120300_iter002_review_and_transactional_results.sql:330`); `create_manual_lab_exam` no `INSERT` (`:506`). Só checam objeto e tamanho (`:250-258`, `:412-420`).
- `reviewed-result.ts` **não é importado por código de cliente**: importadores em `web/src` são as duas rotas e `web/src/lib/lab/manual-entry.ts:16`, e `manual-entry.ts` só é importado pela rota `exames-manuais` (`route.ts:15`). `ManualExamForm.tsx` (`'use client'`) importa `manual-entry-input`, não `manual-entry`. Acrescentar o import de `paciente-form.ts` (que só importa `decimal-input.ts`, sem import) não arrasta nada de servidor nem de cliente.
- Guardrails de fonte: nenhum lê `reviewed-result.ts` (a lista de `web/tests/unit/guardrails/csp-e-headers.test.ts:274-282` não o inclui). Os que leem as rotas (`guardrails/rotas-e-autorizacao.test.ts:61-75` e `:620-635`; `guardrails/scripts-workflows-e2e.test.ts:510-518`; `guardrails/csp-e-headers.test.ts:268-300`) exigem RPC, chave de idempotência, autorização, limite de taxa e ausência de `populate_exam_result_items`; nenhum cita `formatAge` nem a lista de imports. O diff previsto não os afeta.
- Invariantes: o diff previsto não toca autorização (`authorizeClinicalRoute`), service role (`createServiceClient`) nem logs (invariantes 2, 3, 7); nenhuma migration (1); `supabase/functions/parse-laudo/` intocada.

### Decisões

- **D0, valor.** Fazer, pequeno. O campo não tem leitor, então o ganho não é de tela: (1) uma regra a manter em vez de três (tela e duas cópias), com 12 linhas a menos nas rotas; (2) o laudo novo grava o que a tela mostra para o mesmo pet; (3) base coerente para um leitor futuro. Descartar deixaria a duplicação que o plano manda remover; ampliar (leitor, migração dos antigos) seria inflar. Prova enxugada na D6.
- **D1 (Q1).** Função que delega, porque o `?? ''` também é regra e, chamado direto, ficaria copiado nas duas rotas.
- **D2 (Q2).** `''` para ausente, porque é o tipo (`idade: string`), o comportamento atual e não cria terceira forma no `jsonb`.
- **D3 (Q3).** (0,0) grava `''`, igual à tela (D2 da LAB-FIX-004); distinguir "idade 0" de "sem idade" exigiria rótulo novo, fora do plano.
- **D4 (Q4).** Nenhum tratamento nos leitores (não existem). Regra para o futuro: quem ler `paciente.idade` trata como texto livre ou lê o cadastro; nunca faz parse de "anos"/"meses".
- **D5 (Q5).** `reviewed-result.ts`, porque é o módulo que define `LocalPatientSnapshot.age`, já é importado pelas duas rotas e não entra em bundle de cliente (conferido acima).
- **D6 (Q6).** 0,25 d: 13 casos de função, 6 de rota, guardrail mínimo e 8 mutações (as internas de `formatIdadePaciente` já pertencem à LAB-FIX-004); dois tempos em vez de três. Guardrail mantido: é o único que pega uma rota que reescreva a regra nova em linha (mesmo comportamento, regra duplicada).
- **D7 (AC do dono).** Removido. As RPCs gravam `p_result` sem transformar e o AC4 prova o argumento; uma consulta em banco real (staging ou produção) não acrescenta prova proporcional ao custo e ao risco. Não há SQL para o dono.

### ACs alterados

- AC1: local fixado (D5) e corpo fixado em `formatIdadePaciente(anos, meses) ?? ''`.
- AC2: tabela literal dentro do AC; fora da faixa remetido à LAB-FIX-004.
- AC3: guardrail reduzido ao mínimo; import pelo import existente.
- AC4: (a) e (b) reprovam antes; (c) declarado guarda de contrato; prova de gravação ancorada nas linhas das RPCs.
- AC6: dois tempos. AC7: M1 a M8 (eram 16). AC8: invariante 1 incluída. AC10: removido (D7). DoD sem pendência do dono.
- Riscos: hash de idempotência no deploy.

### Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`)

**B-19 (substitui a linha atual):**

| B-19 | Texto de idade gravado no laudo, uma só regra nas duas rotas. Story `LAB-FIX-008` (GO 8/10, Ready). As cópias de `formatAge` em `exames-manuais/route.ts:29-34` e `results-local/route.ts:32-37` dão lugar a uma função em `web/src/lib/lab/local-extraction/reviewed-result.ts` que delega a `formatIdadePaciente` (LAB-FIX-004) e grava `''` quando não há idade e para 0 e 0. Filhote passa de "0 anos e 4 meses" para "4 meses"; 1 ano e 0 mês, de "1 ano e 0 meses" para "1 ano". Levantamento feito: `paciente.idade` é gravado e não é lido por nenhum código do repositório (tela, exportação, SQL); quem vier a ler trata como texto livre, sem parse. Só laudos novos; sem AC do dono | `@dev` `@qa` | LAB-FIX-004 | 0,25 d | 13 casos da função com esperado escrito à mão; filhote e "1 ano" reprovam antes nas duas rotas, ausente como guarda de contrato; M1 a M8 mortas; nada em `supabase/`; `lint`, `typecheck` e `test` verdes |

Nenhuma linha nova (B-44 não usada).

## File List (realizada)

`git diff --name-only 91ee2e1` depois do commit da story lista exatamente estes 7 arquivos, os mesmos da File List prevista:

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/local-extraction/reviewed-result.ts` | `idadeParaLaudo` exportada (`:169`), corpo `formatIdadePaciente(anos, meses) ?? ''`; import relativo `../../forms/paciente-form.ts` |
| `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | `idadeParaLaudo` no import existente (`:16`); `formatAge` removida; `age:` (`:105`) |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | `idadeParaLaudo` no import existente (`:17`); `formatAge` removida; `age:` (`:159`) |
| `web/tests/unit/idade-gravada-no-laudo.test.ts` | novo: contagem da tabela, 13 casos literais (AC2), guardrail de fonte das duas rotas (AC3) |
| `web/tests/unit/api-handlers-lab.test.ts` | 3 testes novos no fim do arquivo (`:753` em diante); nenhum existente alterado |
| `web/tests/unit/api-handlers-laudos.test.ts` | 3 testes novos no fim do arquivo (`:820` em diante); nenhum existente alterado |
| `docs/stories/LAB-FIX-008.texto-de-idade-gravado-no-laudo-uma-so-regra.md` | Status, checkboxes, File List, registro do @dev |

## Dev Agent Record (@dev, Dex, 2026-12-06)

Worktree `wt-b19`, branch `local/b19`, base `91ee2e1`. Node `v22.23.5`. Commits: `87baede` (testes, vermelho), `205db27` (correção), e o desta atualização da story. Saídas completas no scratchpad da sessão (`dev-b19/`), fora do repositório.

- `[AUTO-DECISION]` Nome da função → `idadeParaLaudo` (reason: sugestão do AC1 e do Q5; nome a critério do @dev).
- `[AUTO-DECISION]` Casos de rota como 3 testes separados por arquivo, gerados de uma tabela, cada um sobrescrevendo só `idade_anos`/`idade_meses` do pet da fixture existente (`manualPet()`, `localTables()`) → um nome de teste por caso na saída (reason: o tempo (i) precisa mostrar (a) e (b) reprovando e (c) passando separadamente).
- `[AUTO-DECISION]` O arquivo do AC2 tem 16 testes: 1 de contagem da tabela, 13 casos e 2 de guardrail (um por rota) (reason: o mesmo padrão de `paciente-form-idade-exibicao.test.ts`).
- Mudança de ordem de import em `reviewed-result.ts`: o import novo entra depois de `canonical-observation.ts`; lint verde.
- `git log` das duas rotas conferido antes de começar: últimos commits `344a10c` (REL-FIX-011) e `e1e1e31` (LAB-FIX-003); nenhum toca `formatAge`.

### Medições

**Tempo (i): testes novos contra a árvore de `91ee2e1`** (comando por arquivo, de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/<arquivo>`; nos de rota com `--test-name-pattern='LAB-FIX-008'`):

```
idade-gravada-no-laudo.test.ts  (exit 1; tests 1, pass 0, fail 1)
SyntaxError: The requested module '../../src/lib/lab/local-extraction/reviewed-result.ts' does not provide an export named 'idadeParaLaudo'

api-handlers-lab.test.ts  (exit 1; tests 3, pass 1, fail 2)
✖ POST exames-manuais [LAB-FIX-008 AC4] (a) filhote: (0, 4) grava idade '4 meses'
    actual: { ..., idade: '0 anos e 4 meses', ... }
✖ POST exames-manuais [LAB-FIX-008 AC4] (b) "1 ano": (1, 0) grava idade '1 ano'
    actual: { ..., idade: '1 ano e 0 meses', ... }
✔ POST exames-manuais [LAB-FIX-008 AC4] (c) idade ausente: (null, null) grava idade ''

api-handlers-laudos.test.ts  (exit 1; tests 3, pass 1, fail 2)
✖ POST /api/laudos/[id]/results-local [LAB-FIX-008 AC4] (a) filhote: (0, 4) grava idade '4 meses'
    actual: { ..., idade: '0 anos e 4 meses', ... }
✖ POST /api/laudos/[id]/results-local [LAB-FIX-008 AC4] (b) "1 ano": (1, 0) grava idade '1 ano'
    actual: { ..., idade: '1 ano e 0 meses', ... }
✔ POST /api/laudos/[id]/results-local [LAB-FIX-008 AC4] (c) idade ausente: (null, null) grava idade ''
```

O caso (c) passa antes da mudança: é **guarda de contrato** (a regra antiga já gravava `''` para nulo e nulo), não prova da mudança. Os dois arquivos de rota inteiros, no mesmo tempo: tests 78, pass 74, fail 4 (só os quatro (a)/(b) acima); os testes existentes, inclusive `'7 anos e 1 mês'` e `'5 meses'`, passam.

**Tempo (ii): função implementada e rotas ligadas.** `idade-gravada-no-laudo.test.ts`: tests 16, pass 16, fail 0 (exit 0). Os dois arquivos de rota inteiros: tests 78, pass 78, fail 0 (exit 0); os 6 casos `[LAB-FIX-008 AC4]` com `✔`.

**Mutações (AC7)**, aplicadas uma por vez sobre `205db27`, rodando os três arquivos de teste (94 testes), desfeitas com `git checkout --` e com `git status --short` vazio depois de cada uma:

| # | Mutação | Testes que pegaram | Resultado |
|---|---|---|---|
| M1 | corpo de `idadeParaLaudo` com a regra antiga (presença por `!== null`/`!== undefined`, plural só no 1, `join(' e ')`) | casos 1, 2, 3, 4, 12, 13 da função; (a) e (b) nas duas rotas (10 falhas) | morta |
| M2 | `return formatIdadePaciente(anos, meses) as string` (sem `?? ''`, devolve `null`) | casos 3, 11, 12, 13 da função; (c) nas duas rotas (6 falhas) | morta |
| M3 | `?? 'não informada'` | casos 3, 11, 12, 13 da função; (c) nas duas rotas (6 falhas) | morta |
| M4 | `formatIdadePaciente(meses, anos)` | casos 1, 2, 4 a 10 da função; (a) e (b) e o caminho feliz existente nas duas rotas (15 falhas) | morta |
| M5 | `idadeParaLaudo(pet.idade_meses, pet.idade_anos)` em `exames-manuais` | guardrail de `exames-manuais`; (a), (b) e caminho feliz existente de `exames-manuais` (4 falhas) | morta |
| M6 | idem em `results-local` | guardrail de `results-local`; (a), (b) e caminho feliz existente de `results-local` (4 falhas) | morta |
| M7 | `exames-manuais` volta à `formatAge` local (função recolocada, `age: formatAge(...)`) | guardrail de `exames-manuais`; (a) e (b) de `exames-manuais` (3 falhas) | morta |
| M8 | `results-local` grava `age: ''` fixo | guardrail de `results-local`; (a), (b) e caminho feliz existente de `results-local` (4 falhas) | morta |

Nenhuma mutação viva. M7 foi aplicada só em `exames-manuais` e M8 só em `results-local` (o AC pede "uma das rotas"); o guardrail e os casos (a)/(b) são simétricos nas duas.

**Gate (raiz do worktree):**

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 (`eslint src/ scripts/ tests/`, sem aviso) |
| `npm run typecheck` | exit 0 (`tsc --noEmit`) |
| `npm test` em `91ee2e1` (antes) | tests 1076, pass 1076, fail 0; piso de cobertura OK (3 execuções) |
| `npm test` em `205db27` (depois) | tests 1098, pass 1098, fail 0; piso de cobertura OK (3 execuções). +22 = 16 do arquivo novo + 6 de rota; nenhum teste sumiu |
| `npm run check:migrations` | exit 0: `Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).`; manifesto inalterado |

**Cobertura de `src/lib/**`** (linha do resumo do `npm test`; arquivos carregados, linhas, branches, funções), 3 execuções idênticas de cada lado, só registro:

| Execução | Árvore | Arquivos | Linhas | Branches | Funções |
|---|---|---|---|---|---|
| antes 1 | `91ee2e1` | 82/88 | 93.20% | 93.17% | 93.80% |
| antes 2 | `91ee2e1` | 82/88 | 93.20% | 93.17% | 93.80% |
| antes 3 | `91ee2e1` | 82/88 | 92.38% | 92.29% | 92.38% |
| depois 1 | `205db27` | 82/88 | 93.21% | 93.18% | 93.81% |
| depois 2 | `205db27` | 82/88 | 93.21% | 93.18% | 93.81% |
| depois 3 | `205db27` | 82/88 | 93.21% | 93.18% | 93.81% |

A execução "antes 3" deu números menores que as duas anteriores na mesma árvore, sem mudança de código; a causa não foi investigada.

**AC5 e AC8:** `git diff --name-only 91ee2e1` só com os 7 arquivos da File List; nada em `supabase/` (`git diff 91ee2e1 -- supabase` vazio); `git diff 91ee2e1...HEAD | grep -c '^+.*console\.'` = 0. O diff das rotas contém só o nome no import, a remoção de `formatAge` e a linha `age:` (autorização, `.eq('clinic_id', ...)`, `createServiceClient()`, `console.error` e ordem das gravações sem mudança). Fixtures só com `Pet Sintetico`/`Tutor Sintetico`.

### Não executado

- CodeRabbit (só no WSL do dono).
- E2E (fora de escopo); build de produção (`npm run build`) e `npm run check:predeploy`.
- Nenhuma consulta a banco (staging ou produção); nada de leitores fora do repositório conferido.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-19. Status: Draft | @sm (River) |
| 2026-12-06 | 0.2 | Validada: GO 8/10, Status Ready. D0 a D7 (fazer pequeno; delega a `formatIdadePaciente`; `''` para ausente e 0 e 0; em `reviewed-result.ts`; 0,25 d; AC do dono removido). Busca própria confirma: nenhum leitor de `paciente.idade`. ACs reescritos (tabela literal, caso nulo como guarda de contrato, M1 a M8, dois tempos); risco do hash de idempotência acrescentado | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada: `idadeParaLaudo` em `reviewed-result.ts`, `formatAge` removida das duas rotas; 13 casos da função, guardrail e 6 casos de rota; dois tempos registrados; M1 a M8 mortas; 1076 → 1098 testes. Status: InReview | @dev (Dex) |
| 2026-12-06 | 1.0 | PR #67 mesclado (`6d5fa7a`); CI do PR: run `47685262232` (`pull_request`, cabeça `9d07508`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. CI do `main` depois do merge, run `47685966403` (`push`, `6d5fa7a`, tentativa 1): 12 success e 1 skipped, "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável; Vercel no commit: *Deployment has completed*. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-06

### Reviewed By: Quinn (@qa)

**Decisão: PASS.** Base `91ee2e1`, cabeça `dff93bb`, branch `local/b19`. Tudo refeito pelo @qa de forma independente, em cópias descartáveis fora do repositório (`qa-b19/base`, `qa-b19/head`); o worktree ficou limpo.

**Executado**

- **Diff de produção.** `git diff --numstat 91ee2e1`: rotas +2/-9 e +2/-8, só import, remoção de `formatAge` e linha `age:`; `reviewed-result.ts` +12 (import relativo e `idadeParaLaudo`). `git diff 91ee2e1 -- supabase` com 0 bytes. Nenhum `as any`, `@ts-`, `console.`, `.only`, `skip` no diff.
- **Antes/depois.** Na produção de `91ee2e1` com os testes novos: o arquivo da função falha ao carregar (export inexistente); nas duas rotas (a) reprova com `'0 anos e 4 meses'` e (b) com `'1 ano e 0 meses'`; (c) passa (guarda de contrato). Na cabeça, os 94 testes dos três arquivos passam.
- **Promessa central.** Sonda de 33 pares (anos {null, 0, 1, 2, 7, 20} × meses {null, 0, 1, 5, 11}, mais 3 com `undefined`): `idadeParaLaudo` igual a `formatIdadePaciente ?? ''` em 33 de 33.
- **Mutações do @qa (14).** 11 mortas: `(anos, null)` nas duas rotas; `?? 0` nas duas rotas e `formatIdadePaciente` direto com `?? ''` local nas duas rotas (só o guardrail pega, como a D1 quer); vírgula no lugar de " e "; idade lida do corpo da requisição nas duas rotas; chamada dupla; meses ignorados. 3 vivas, todas equivalentes: `||` no lugar de `??`, `.trim()`, `.toLowerCase()`.
- **Corpo da requisição.** Os parsers das duas rotas recusam corpo com `idade_anos`, `idade` ou `paciente` ("JSON contem campos nao permitidos").
- **Gate da raiz.** `lint` 0, `typecheck` 0, `check:migrations` PASS (45 arquivos). `npm test` 4 vezes: 1098/1098, piso OK.
- **Cobertura `src/lib/**`.** Execuções 1 e 2: 92,39 / 92,30 / 92,39. Execuções 3 e 4: 93,21 / 93,18 / 93,81. Nenhuma abaixo do piso; a folga de funções na leitura baixa é 0,39 pp. Causa fica para a B-20.

**Lido (não executado)**

- As duas páginas (`tutores/[id]/page.tsx:200`, `pacientes/[petId]/page.tsx:203`) chamam `formatIdadePaciente(pet.idade_anos, pet.idade_meses)`; as rotas passam os mesmos dois campos do pet lido com `clinic_id`, antes do service role.
- Idempotência: hash com `p_result::text` em `20261201120300_iter002_review_and_transactional_results.sql:265` e `:433`; num reenvio com a mesma chave que atravesse o deploy, `ManualExamForm` e `LocalExtractionReview` mostram o 409 "Este formulário já foi salvo com outros valores. Recarregue a página…". Não duplica, não perde dado. Aceitável.
- Tipos: `LocalPatientSnapshot.age: string` e `ResultadoIA.paciente.idade: string` inalterados.

**Achados (nenhum bloqueia)**

- INFO-LF8-01 (info, aceito): 409 em vez de `already_applied` no reenvio que atravessa o deploy; a frase "com outros valores" não é exata nesse caso.
- INFO-LF8-02 (info, B-20): cobertura de `src/lib/**` com duas leituras na mesma árvore, sempre acima do piso.
- INFO-LF8-03 (info, aceito): 3 mutações vivas equivalentes.

**Não executado:** `npm test` na base (1076 é do @dev), M1 a M8 do @dev uma a uma, banco, navegador, E2E, build, `check:predeploy`, CI, CodeRabbit.

- `[AUTO-DECISION]` Status, checkboxes e Change Log não alterados → só a seção QA Results é da alçada do @qa nesta missão (reason: restrição explícita; PASS permite Done, o orquestrador faz a transição).

### Gate Status

Gate: PASS → docs/qa/gates/LAB-FIX-008-texto-de-idade-gravado-no-laudo-uma-so-regra.yml
