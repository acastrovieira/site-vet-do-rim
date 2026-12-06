# LAB-FIX-008 — Texto de idade gravado no laudo: uma só regra nas duas rotas, sem "0 anos e 4 meses"

**Status:** Draft
**Tipo:** correção de consistência de dado gravado (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (@po)
**Origem:** item B-19 de `docs/plano-conclusao-2026-12.md:79` ("Texto de idade gravado no laudo: `formatAge` duplicado em `exames-manuais/route.ts:29-34` e `results-local/route.ts:32-37` (vai para `paciente.idade` do resultado) usa regra diferente da tela: mostra "0 anos e 4 meses" e "0 anos e 0 meses", e idade nula vira texto vazio. Decidir se passa a usar `formatIdadePaciente` (LAB-FIX-004) e o que gravar quando não há idade; só laudos novos, sem reescrever os gravados. Primeiro passo: levantar onde `paciente.idade` é lido depois (PDF, tela, exportação)"; critério do plano: "Uma só regra nas duas rotas; teste do texto gravado para filhote, "1 ano" e idade ausente; laudos já gravados intactos"). Registrado pelo @po na validação da `LAB-FIX-004`, decisão D4 (`docs/stories/LAB-FIX-004.idade-do-pet-na-ficha-do-tutor.md`, "Decisões do @po" e linha B-19). Dependência cumprida: `LAB-FIX-004` Done (`formatIdadePaciente` em `web/src/lib/forms/paciente-form.ts:51-59`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,5 dia (o plano dá 0,25 a 0,5; a diferença sobre 0,25 é a prova por mutação e o teste do texto gravado nas duas rotas). Sem banco, sem migration, sem E2E, sem mudança de autorização.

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

## Comportamento esperado (sujeito às decisões do @po)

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

- [ ] AC1. Existe **uma só** função de servidor que produz o texto de idade gravado, com assinatura `(anos: number | null | undefined, meses: number | null | undefined) => string`, que **delega** a `formatIdadePaciente` (Q1) e converte o `null` na decisão de Q2 (recomendada: `''`). Pura, sem `'use client'`, React nem DOM no que ela importa. Local conforme Q5. Verificação: leitura do diff e AC2.
- [ ] AC2. Para cada uma das **13 linhas** da tabela "Comportamento esperado", a função devolve estritamente (`assert.strictEqual`) o valor da coluna "Texto gravado", **escrito à mão no teste** (não calculado com `formatIdadePaciente` nem com a cópia antiga; lição do TEST-005 da LAB-FIX-003). Se o @po decidir diferente em Q2 ou Q3, as linhas afetadas (3, 11, 12, 13) mudam e a story é atualizada antes do @dev.
- [ ] AC3. `formatAge` deixa de existir nos dois arquivos (`exames-manuais/route.ts:29-34` e `results-local/route.ts:32-37`) e nos dois a linha `age:` passa a chamar a função única com `pet.idade_anos, pet.idade_meses` (`:112` e `:165`). O `git diff` de cada rota tem só: import, remoção de `formatAge` e a linha `age:`. Guardrail de fonte (técnica de `readFileSync` + `assert.match`, como `paciente-form-idade-exibicao.test.ts`): as duas rotas não contêm `function formatAge`, contêm a chamada da função única com `pet.idade_anos, pet.idade_meses`, e uma única chamada por arquivo.
- [ ] AC4. **Teste do texto gravado, nas duas rotas**, no nível de `api-handlers-lab.test.ts` e `api-handlers-laudos.test.ts` (o `p_result.paciente.idade` visto nos argumentos da RPC, como nos testes existentes `:680-681` e `:667-668`), com dados sintéticos: (a) **filhote** `idade_anos: 0`, `idade_meses: 4` → `'4 meses'`; (b) **"1 ano"** `idade_anos: 1`, `idade_meses: 0` → `'1 ano'` (o texto antigo era `'1 ano e 0 meses'`); (c) **idade ausente** `idade_anos: null`, `idade_meses: null` → `''` (ou o que o @po decidir em Q2). Os três nas duas rotas = 6 casos. O `deepEqual` de `paciente` inteiro é mantido (nome, espécie, raça, `peso_kg`, tutor inalterados). Os testes existentes (`'7 anos e 1 mês'`, `'5 meses'`) continuam **sem alteração**.
- [ ] AC5. **Laudos já gravados intactos.** O diff não contém migration, script, SQL, `UPDATE`, backfill nem rotina que reescreva `resultado_ia`; `npm run check:migrations` verde sem mudar o manifesto; a story não toca `supabase/`. Só laudos criados depois do merge usam a regra nova. Verificação: `git diff --name-only` e `npm run check:migrations`.
- [ ] AC6. **Falha antes, passa depois**, em três tempos, com saída registrada na story: (i) só os testes novos contra a árvore atual: o arquivo da função falha ao carregar (export inexistente) e os casos de rota (a), (b), (c) reprovam nos pontos em que o texto antigo difere (`'0 anos e 4 meses'`, `'1 ano e 0 meses'`; o caso (c) com `null/null` já dá `''`, então só prova a manutenção do contrato e pode passar já no tempo (i); o @dev registra isso em vez de forçar); (ii) função implementada e rotas **ainda antigas**: AC2 passa, os guardrails do AC3 e os casos (a) e (b) reprovam; (iii) rotas ligadas: tudo verde.
- [ ] AC7. **Mutações mortas**, uma a uma, cada uma desfeita e com `git status --short` conferido, em tabela (mutação, teste que pegou, resultado). Função: M1 0 ano exibido ("0 anos e 4 meses"); M2 presença por `!== null` (volta o "1 ano e 0 meses" e o "0 anos e 0 meses"); M3 ausente devolve `null` em vez de `''`; M4 ausente devolve texto fixo ("não informada"); M5 meses ignorados; M6 anos ignorados; M7 "ano" sempre plural; M8 "mês" sempre plural; M9 separador " e " trocado por ", "; M10 meses antes de anos; M11 a função não delega e usa cópia local da regra antiga. Rotas: M12 argumentos trocados (`pet.idade_meses, pet.idade_anos`) em `exames-manuais`; M13 idem em `results-local`; M14 só `pet.idade_anos` em uma das rotas; M15 uma das rotas volta a `formatAge` local; M16 uma das rotas grava `''` fixo. Qualquer mutação viva: o @dev registra o motivo e o @qa decide.
- [ ] AC8. **Sem efeito colateral e invariantes 2, 3 e 7 intactas.** `git diff --name-only` lista só os arquivos da "File List"; nada em `supabase/` (incluindo `supabase/functions/parse-laudo/`), `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/supabase/`, `web/tests/e2e/` nem `web/tests/unit/guardrails/`. Nas duas rotas, o diff **não** altera: a chamada de autorização (`authorizeClinicalRoute`), o `.eq('clinic_id', ...)` das consultas, o ponto de `createServiceClient()` (só depois de autorizar), os `console.error` (que registram só código) nem a ordem das gravações. `git diff main...HEAD | grep '^+.*console\.'` vazio. Sem PII em teste, log ou registro (dados sintéticos: `Pet Sintetico`, `Tutor Sintetico`).
- [ ] AC9. **Nenhuma regra clínica muda.** Nenhum rótulo novo, faixa etária, conversão de meses em anos ou validação; o texto só passa a seguir a convenção que a tela já usa. Verificação: leitura do diff.
- [ ] AC10 [Dono, A-09]. **Pendência nomeada, não bloqueia o Done.** Com sessão real em staging, lançar um exame manual para um pet sintético com 0 ano e 4 meses e outro sem idade, e conferir **por consulta somente leitura** que `resultado_ia -> 'paciente' ->> 'idade'` é `4 meses` e `` (vazio). Como nenhuma tela lê esse campo (levantamento, item 3), a prova só existe no banco; o dono não cola nome nem dado de cliente no registro. Feita na A-09 (`docs/runbooks/iter-004-ativacao-ci-staging.md`) ou por conferência manual registrada. Nenhum agente marca este item sem execução real. Precedente: AC11 da LAB-FIX-004 e AC8 da LAB-FIX-006.
- [ ] AC11. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce; nenhum teste existente some).

## Definição de pronto

AC1 a AC9 e AC11 marcados com evidência na story (saídas dos três tempos, tabela de mutações, `git diff --name-only`); AC10 fica aberto como pendência do dono até a A-09, e isso aparece no registro do @dev e no gate do @qa. "Coberto" sem execução real não conta.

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
- AC10 depende da A-09 (`docs/plano-conclusao-2026-12.md`, dono).
- Coordenação: nenhuma conhecida. A `LAB-FIX-006` (B-16, Done) trata só do cliente do lançamento manual e não mexe em `formatAge`; o @dev confere `git log` das duas rotas antes de começar.

## Tarefas

1. Escrever os testes (13 casos da função, 6 casos de rota, guardrail de fonte) e registrar o tempo (i) — AC2, AC3, AC4, AC6.
2. Implementar a função única e registrar o tempo (ii) — AC1.
3. Ligar as duas rotas e remover `formatAge` — AC3.
4. Registrar o tempo (iii) — AC6.
5. Prova por mutação — AC7.
6. Conferir diff, `check:migrations`, gates e registrar — AC5, AC8, AC9, AC11.

## Riscos

- **Dois formatos no histórico** (laudos antigos "0 anos e 4 meses", novos "4 meses"): sem leitor no repositório, sem efeito visível; risco só para consumo externo não conferido (Q4).
- **Teste de "idade ausente" que já passa antes da mudança** (`null/null` dava `''`): por isso o AC4 também exige filhote e "1 ano" com `idade_meses: 0`, que reprovam no estado atual; a mutação M3/M4 é o que prova o caso ausente.
- **Mudar o contrato de `paciente.idade`** (`null`/omitir) quebraria o tipo e deixaria três formas no `jsonb`; a recomendação de Q2 evita.
- **`isStoredResultadoIA` não olha `paciente`**: uma forma estranha de idade não seria barrada por nenhuma guarda; mais um motivo para não mudar a forma (Q2).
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
- **Sem prova em navegador nem em banco**: o texto gravado só é observável por consulta ao `jsonb` (AC10, do dono). Nenhuma tela o mostra.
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
