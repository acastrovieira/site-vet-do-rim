# REL-FIX-109 — Tabela evolutiva da ficha do paciente: o valor sem unidade registrada passa a ser marcado na própria célula, em vez de aparecer sob a unidade dos outros exames

**Status:** Done (2026-12-15; PR #183, `0926b9f`)
**Tipo:** correção de tela (SDC), com texto novo para o usuário · **Data:** 2026-12-15
**Origem:** item **B-54** de `docs/plano-conclusao-2026-12.md:114` (linha que começa com `| B-54 |`); origem da pergunta: validação da `LAB-FIX-012` (D1). Reproduzido pelo `@po` em 2026-12-06 (renderização estática, dados sintéticos).
**Decisão do dono (médico veterinário), escrita por ele em 2026-12-15, literal:** "B-54: quando o valor vier sem unidade, marcar na própria célula, em vez de mostrar sob a unidade dos outros exames." É a única decisão do dono que esta story tem; o resto vira pergunta (abaixo) ou decisão do `@po`.
**Executor:** `@dev` · **Gate:** `@qa` · **Texto novo:** passa pelo `@ux-design-expert` **antes** da implementação (regra do plano: nenhum texto novo sem ele) · **Estimativa:** 0,25 d (a do plano; palpite, não medido)
**Dependência:** nenhuma (a linha diz "independente da `LAB-FIX-012`"). A B-134 (conversão para mg/dL) **não resolve** esta linha: valor sem unidade registrada não pode ser convertido, e esta story **não converte nem presume unidade**.
**Numeração:** `REL-FIX-109` indicada pelo orquestrador. Linhas novas do plano propostas pelo `@po`: **B-168** (respostas do dono às perguntas 1 e 2, se chegarem depois do merge e forem diferentes do que esta story faz) e **B-169** (contraste da legenda de hoje, achado do `@ux-design-expert`, fora de escopo). Texto em "Texto proposto para o plano".
**Forma final para o `@dev`:** está **só** em "Decisões do `@po`" → "Forma final (fixada pelo `@po`)". Ela prevalece sobre o rascunho do "Desenho" e sobre a forma de referência de "Texto e forma".
**Sem banco, sem migration, sem E2E, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda um componente (`web/src/components/lab/LabEvolutionTable.tsx`: a célula do valor em `CategorySection`, uma linha condicional na legenda de `LabEvolutionTable` e uma função de critério no mesmo arquivo) e ganha um arquivo de teste novo. A exportação, `transform-laudo-data.ts` e `canonical-observation.ts` **não mudam**.
**Como foi conferido:** leitura (arquivo:linha) mais **execução em cópia** `git archive HEAD` fora da árvore (`.../scratchpad/sm-b54/cp`, `web/node_modules` por link só na cópia): uma sonda de renderização reproduziu o problema e um protótipo descartável do desenho passou nos 46 testes do arquivo `lab-evolucao-items-nao-lista.test.ts`. O worktree (`wt-b54`) não recebeu protótipo nem link.

## Problema

### Em linguagem simples (para o dono)

Na ficha do paciente, a tabela de evolução tem **uma linha por exame** (por exemplo, creatinina) e **uma coluna por data**. A coluna "Unidade" é **uma só por linha**. Ela é montada olhando só os valores que têm unidade registrada.

O defeito: se, numa data, o valor da creatinina **ficou sem unidade registrada** (o laudo foi concluído sem a unidade e sem evidência lida do próprio laudo), a tela **não avisa**. O número aparece normalmente na linha, e quem olha entende que ele está na mesma unidade dos outros. Exemplo sintético, o mesmo que o `@po` reproduziu: creatinina **2,1** num exame com "mg/dL" e **177** noutro exame **sem unidade**. A tela mostra "mg/dL" na coluna e o 177 parece estar em mg/dL. Mas 177 pode ser µmol/L (é o que se espera de um valor desse tamanho); a tela não sabe e não pode saber, e hoje também não diz que não sabe.

A tela já faz certo uma parte: quando as unidades ficam misturadas, a tendência (a setinha) some e a coluna mostra "varia". Falta o mesmo cuidado com o valor que **não tem** unidade.

**O que o dono decidiu:** marcar o valor sem unidade **na própria célula dele**, em vez de deixá-lo parecer que está sob a unidade dos outros exames. Esta story faz isso e **nada além disso**: não converte, não adivinha unidade, não mexe na exportação nem na tendência.

### No código (conferido em `ae9b8ed`)

Arquivo `web/src/components/lab/LabEvolutionTable.tsx` (353 linhas), componente interno `CategorySection`:

| Peça | Linhas | Hoje |
|---|---|---|
| Montagem da coluna "Unidade" | `:262-266` | `laboratoryUnits = new Set(row.values.filter((value) => value.unit).map((value) => value.unit))`: só entram valores com `unit` verdadeiro (texto não vazio); o filtro **não olha** se `value.value` é nulo |
| Texto da coluna | `:272-276` | 1 unidade distinta: ela (`[...laboratoryUnits][0]`); mais de 1: `'varia'`; nenhuma: `'—'` |
| Célula da unidade | `:299-302` | uma `<td>` por linha, **fora** do `row.values.map`, com `{unitLabel}` |
| Tendência | `:277-279` | `observationsHaveComparableUnits(row.values) ? detectTrend(row.values) : 'insuficiente'`; `observationsHaveComparableUnits` (`web/src/lib/lab/canonical-observation.ts:219-228`) olha só pontos com `value !== null` e exige **todas** as unidades canônicas conhecidas e iguais (`canonicalizeLaboratoryUnit`, `:93-114`, devolve `null` para texto vazio e para unidade desconhecida). Com um valor sem unidade, devolve `false`: a tendência some (certo, como diz o plano) |
| Célula do valor | `:310-341` | `row.values.map((v) => ...)`: classes por `v.value === null`/acima/abaixo (`:318-326`); marca visual de fora da faixa (bolinha `aria-hidden`) mais `<span className="sr-only">` "Acima da referência: "/"Abaixo da referência: " (`:328-338`); depois `{formatLabValue(v.value)}` (`:339`). **Nada na célula informa a unidade nem a falta dela** |
| Ícone da tendência | `:37-48` e `:345-347` | `TrendIcon`: ícone `aria-hidden` mais `<span className="sr-only">` ("Subindo", "Descendo", "Estável"); para `insuficiente` não desenha nada |

De onde vem a unidade de cada valor (`web/src/lib/lab/transform-laudo-data.ts`, `transformLaudosToEvolution`, `:326-362`): `unit` é `observation?.measurement.printedUnit ?? evidence.unidade` quando há evidência local (`extractLocalEvidence`), ou `laudo.resultado_ia.unidades[key]` quando só há a lista `unidades`, ou **ausente** (`{}`) quando não há nenhuma das duas. O tipo é `unit?: string | null` (`:236`). O valor sem unidade registrada é, portanto, `unit` ausente, `null` ou texto vazio. A leitura local grava o número **como impresso**, sem conversão (plano, B-54).

### Reprodução, medida em cópia (`git archive` de `ae9b8ed`)

Dois laudos concluídos sintéticos, helper de `web/tests/unit/support/laudo-items-nao-lista.ts` (`laudoSintetico`): A com `unidades: { creatinina: 'mg/dL' }` e valor 2,1; B sem `unidades`, valor trocado para 177, outra data. HTML renderizado de hoje (classes omitidas), linha da creatinina:

`<td>Creatinina</td><td>mg/dL</td><td>—</td><td>2,1</td><td>177</td><td></td>`

Ou seja: coluna "Unidade" = `mg/dL`, 2,1 e 177 lado a lado, **sem nenhuma marca no 177**, e a tendência vazia (certo). É o defeito do plano, reproduzido.

## Testes que já cobrem o componente (leitura)

- `web/tests/unit/lab-evolucao-items-nao-lista.test.ts` (carrega o componente por `carregarTsx`/`renderizar`, `:146`): AC4 por formato e AC4 controle (`:149-165`) só conferem "Creatinina", a data e "Acima da referência". **Nenhum teste de hoje renderiza a coluna "Unidade" nem um valor sem unidade ao lado de outro com unidade.** O arquivo tem 46 testes e passou 46/46 com o protótipo (cópia).
- Guardrails de texto: `web/tests/unit/guardrails/ui-e-textos.test.ts:390-407` (`observationsHaveComparableUnits\(row\.values\)`, "Faixa impressa no laudo quando completa", `aria-expanded={!isCollapsed}`); `rotas-e-autorizacao.test.ts:595-602` (AC10, `laudos.filter(isLaudoInEvolution)`); `especie-paciente.test.ts:442-449` e `:545-549` (a prop `especie` e a forma da função); `sql-e-migrations.test.ts:20`. Nenhum olha a célula do valor. O `@dev` confere por execução que a mudança não derruba nenhum.
- Exportação: `web/src/lib/lab/export-csv.ts:41` (`item.unidade ?? ''`, unidade por linha do CSV); caracterização com `LINHA_CSV_SEM_UNIDADES` em `web/tests/unit/support/laudo-items-nao-lista.ts:98-99`.

## Acessibilidade da tabela (leitura)

- A tabela tem `<caption className="sr-only">` (`:122`); `<th>` só no cabeçalho; as células do corpo são `<td>` simples, inclusive a do parâmetro (`:293`) e a da unidade (`:300`). **Não há `headers`/`scope` nas células**: o leitor de tela lê o `177` sem ligar com a coluna "Unidade". A célula do valor hoje diz ao leitor **só** o número e, se for o caso, "Acima/Abaixo da referência: ".
- O padrão da casa para texto só de leitor de tela já está na célula (`sr-only`, `:336`) e no ícone da tendência (`:40-44`); a marca nova segue o mesmo padrão e, **além disso, tem texto visível**: cor ou símbolo sozinhos não valem (decisão desta story; regra pedida ao `@sm`).
- Contraste: o texto pequeno (10 px, mesmo tamanho dos rótulos de `:148`) precisa de contraste suficiente nos modos claro e escuro; não medi (ver "Não conferido"); fica para o `@ux-design-expert`.

## O que muda e o que fica intacto

| Muda | Fica intacto |
|---|---|
| Na célula do valor (`:339`), um valor **não nulo** cuja `unit` está ausente, nula ou vazia, numa linha em que **pelo menos um outro** valor tem unidade (D1), ganha a marca "sem unidade" visível e o texto para leitor de tela | Linha em que todos os valores com unidade têm a mesma unidade e nenhum está sem unidade: HTML **idêntico** ao de hoje (AC2) |
| Um teste novo, arquivo novo | A coluna "Unidade" (`:262-276`, `:299-302`) e o texto de `unitLabel` (1 unidade, `varia`, `—`): sem mudança |
| Legenda (`:187-208`): uma linha nova ao fim, **só** quando alguma célula da tabela recebe a marca (decisão da legenda do `@po`); tabela sem o caso sai com HTML idêntico ao de hoje, inteira | A tendência (`:277-279`; `observationsHaveComparableUnits`, `detectTrend`): sem mudança; sem unidade em algum valor, continua sem setinha |
| | Exportação (`export-csv.ts`, `export-xlsx.ts`, `export-format.ts`, rota `api/lab/export`): sem alteração (AC3) |
| | `transform-laudo-data.ts` e `canonical-observation.ts`: sem alteração; nenhuma conversão, nenhuma unidade presumida, nenhum valor clínico |
| | Marca de fora da faixa (bolinha e "Acima/Abaixo da referência: "), classes de cor, `aria-expanded`, `especie`, ordenação e filtro `isLaudoInEvolution` |

## Desenho (proposta do `@sm`; "Decisões abertas para o `@po`" prevalecem)

> **Superado em parte:** a regra e a forma finais estão em "Decisões do `@po`" → "Forma final (fixada pelo `@po`)". O texto abaixo fica como histórico do raciocínio.

**Regra.** Em `CategorySection`, dentro do `row.values.map` (`:310`), calcular por célula:

`semUnidade = v.value !== null && !v.unit && laboratoryUnits.size > 0`

- Mesmo critério de "tem unidade" da coluna (`value.unit` verdadeiro, `:264`), para a marca e a coluna nunca discordarem.
- Valor nulo (célula "—") **não** é marcado: não há número para ter unidade.
- `laboratoryUnits.size > 0` (D1): a marca só aparece quando a coluna estaria mostrando uma unidade, que é o caso enganoso. Linha em que **nenhum** valor tem unidade já mostra "—" na coluna, que diz a mesma coisa sem enganar.
- Dentro da `<td>` do valor, depois de `{formatLabValue(v.value)}` (`:339`), quando `semUnidade`:

> **RASCUNHO, sujeito ao `@ux-design-expert`:** `<span className="mt-0.5 block text-[10px] font-medium ...">sem unidade<span className="sr-only"> registrada neste exame</span></span>`

Texto proposto (rascunho): visível **"sem unidade"**; para leitor de tela, a célula lê "177 sem unidade registrada neste exame". Alternativas para o `@ux-design-expert` escolher: "unidade não registrada", "sem unidade (não confira com os demais)", um `title`/dica, e se entra uma linha na legenda (`:187-208`) explicando a marca. Cor: deve ser distinta (hoje há vermelho/azul para acima/abaixo; evitar confundir) e **nunca** a única diferença (a regra de acessibilidade acima). Protótipo (cópia): o HTML da célula do 177 virou `177<span>sem unidade<span> registrada neste exame</span></span>`, e o resto da linha ficou igual.

**Combinação com "acima/abaixo".** A célula pode ter as duas marcas (o `sr-only` de `:336` vem antes do número, a nova depois). O `@ux-design-expert` confirma a ordem de leitura. Um valor sem unidade pode ter classificação? Só se houver faixa impressa e evidência; o código de `transform-laudo-data.ts:340-352` dá `referenceStatus` só no ramo da evidência local, e nesse ramo `unit` pode ser nulo. Não conferi se esse caso acontece na prática (ver "Não conferido"); a marca nova não depende dele.

## Critérios de Aceitação

1. **AC1 (teste que falha antes e passa depois; valor sem unidade ao lado de outro com unidade).** Teste novo em `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts`, com `carregarTsx`/`renderizar` e dados sintéticos: dois laudos concluídos, creatinina 2,1 com `unidades: { creatinina: 'mg/dL' }` e creatinina 177 sem `unidades` (outra data). Afirma, na linha da creatinina e pelo texto das células sem as tags: (a) a célula do 177 tem o texto exato `177 sem unidade registrada neste exame`; (b) a célula do 2,1 tem o texto exato `2,1`; (c) a coluna "Unidade" continua `mg/dL`; (d) a legenda tem, uma vez, o texto exato `Unidade não registrada neste exame; a coluna Unidade não vale para este valor`. **Falha antes da mudança e passa depois** (o `@po` conferiu em cópia: com o componente de `ae9b8ed` cai em (a) e (d)).
2. **AC2 (linha com unidades iguais, sem mudança).** Mesmo arquivo: dois laudos com `mg/dL` e valores 2,1 e 1,8 (sintéticos): o HTML **inteiro** não contém `sem unidade` nem a linha nova da legenda, e o HTML da linha da creatinina é igual a um esperado literal escrito à mão (não gerado pelo componente). Mais um caso: unidades diferentes entre si, todas registradas (`mg/dL` e `µmol/L`): coluna `varia`, nenhuma marca, nenhuma linha nova na legenda.
3. **AC3 (exportação sem alteração).** Nenhum arquivo de exportação aparece no `git diff` (`export-csv.ts`, `export-xlsx.ts`, `export-format.ts`, `app/api/lab/export/**`), e os testes de exportação existentes passam sem edição. Também fora do `git diff`: `transform-laudo-data.ts`, `canonical-observation.ts` e `web/tests/unit/support/**`.
4. **AC4 (tendência como está).** Teste novo: na linha do AC1 a célula da tendência fica vazia (`insuficiente`); na linha com unidades iguais (2,1 e 1,8) o ícone e o texto `Descendo` continuam (medido pelo `@po` em cópia: hoje é `Descendo`).
5. **AC5 (valor nulo e linha sem nenhuma unidade; D1).** Teste novo: (a) três laudos, creatinina 2,1 `mg/dL`, **sem** creatinina, 1,9 `mg/dL`: a célula "—" não recebe a marca e a legenda não ganha a linha nova; (b) linha em que nenhum valor tem unidade (2,1 e 1,8, sem `unidades`; coluna "—"): nenhuma célula recebe a marca e a legenda não ganha a linha nova.
6. **AC6 (as três formas de "sem unidade").** Teste novo, mesmo resultado do AC1 (a) nas três: `unit` ausente (laudo sem `unidades`); `unit` `null` e `unit` `''` pela evidência local (`extracao_local: { reviewed: true, items: [{ parametro: 'creatinina', valor: 177, unidade: null, ref_min: null, ref_max: null }] }` e o mesmo com `unidade: ''`). Atenção: `unidades: { creatinina: null }` ou `''` **não** serve para isso, porque `transform-laudo-data.ts:353-355` descarta unidade falsa e o ponto chega sem `unit` (medido pelo `@po`). Unidade só com espaços: limite declarado na D2 (coluna mostra `varia`, sem marca; medido), com um teste que fixa esse comportamento.
7. **AC7 (acessibilidade e combinação).** A marca tem texto **visível** (`sem unidade`) e texto só para leitor de tela (` registrada neste exame`, em `sr-only`), com um espaço de texto entre o número e a marca; a amostra da legenda é `aria-hidden`. Os testes afirmam texto, não classe de cor. Combinação acima da referência + sem unidade (montável com dados sintéticos: item da evidência local com `observation` na forma de `OBSERVACAO_ACIMA`, `lab-evolucao-items-nao-lista.test.ts:48-52`, mas `printedUnit: null` e `unidade: null`; medido pelo `@po` em cópia): o texto da célula é exatamente `Acima da referência: 2,1 sem unidade registrada neste exame` (ou com o valor sintético usado), com a linha vizinha tendo unidade.
8. **AC8 (nada removido, pulado nem afrouxado).** Nenhum teste existente editado, pulado ou afrouxado; guardrails de `ui-e-textos.test.ts:390-407` e demais seguem verdes sem edição.
9. **AC9 (sem PII, sem invisíveis, sem valor clínico).** Só dados sintéticos; sem caractere Cf, Zs fora de U+0020 nem CR nos arquivos tocados; nenhum valor clínico, unidade ou fator de conversão escrito na story ou no código além dos já presentes no suporte de teste (`mg/dL`, `2,1`).
10. **AC10 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (base + testes novos; "Piso de cobertura: OK.") e `npm run check:migrations` verdes; `git status --porcelain` limpo.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante (em cópia fora da árvore) | Resultado esperado |
|---|---|---|
| M1 | `marcaSemUnidade` devolve sempre `true` | AC1, AC2, AC5 caem |
| M2 | Componente de hoje (marca e legenda nunca ligadas) | AC1 (a) e (d), AC6 caem |
| M3 | Tirar `value.value !== null` | AC5 (a) cai |
| M4 | Marca na célula errada (`Boolean(v.unit) && row.values.some(...)`: marca a célula que tem unidade) | AC1 (a)/(b) e AC6 caem |
| M5 | Marca só em `unit === undefined` (esquece `null` e `''`) | AC6 cai |
| M6 | Tirar o `sr-only` (texto só visível) | AC1 (a), AC6 e AC7 caem |
| M7 | Tirar `row.values.some((outro) => outro.unit)` (marca também na linha sem nenhuma unidade) | AC5 (b) cai |
| M8 | Coluna "Unidade" deixa de mostrar a unidade quando falta unidade em algum valor (`laboratoryUnits.size === 1 && !row.values.some(...)`) | AC1 (c) cai |
| M9 | Legenda nova sempre visível (`true &&`) | AC2 e AC5 caem |
| M10 | Legenda nova nunca visível (`false &&`) | AC1 (d) cai |
| M11 | Legenda com critério próprio, sem "algum outro valor tem unidade" | AC5 (b) cai |
| M12 | Tirar o `{' '}` entre o número e a marca | AC1 (a) e AC6 caem |

Os 12 foram rodados pelo `@po` em cópia `git archive` (`.../scratchpad/po-b54/cp`), contra um esboço descartável dos AC1, AC2, AC5 e AC6 e o protótipo da "Forma final": **12/12 mortos** (M8 só morreu depois de escrito como acima; a forma "`|| ...` na condição de `varia`" é mutante equivalente, porque o ramo `size === 1` vem antes). O `@dev` e o `@qa` repetem com os testes reais.

## Tarefas (ordem TDD)

- [x] **`@ux-design-expert`:** fixar o texto visível, o texto para leitor de tela, a cor e o contraste (claro e escuro), a ordem de leitura com "Acima/Abaixo da referência: " e se a legenda ganha uma linha. **Sem isso, o `@dev` não começa.** Registrar na story, em "Textos fixados pelo `@ux-design-expert`".
- [x] `@po` valida e decide D1 a D5 e a legenda (2026-12-15, GO 9/10); as duas perguntas ao dono continuam abertas, com regra de parada (ver "Decisões do `@po`").
- [x] `@dev`: ler `.claude/CLAUDE.md`, `web/AGENTS.md` e esta story; conferir a base (`npm test`, contagem).
- [x] Vermelho: escrever `lab-evolucao-valor-sem-unidade.test.ts` (AC1 a AC7) e ver AC1, AC5-marca e AC6 caírem contra o componente de hoje.
- [x] Verde: mudar `LabEvolutionTable.tsx` exatamente como em "Forma final (fixada pelo `@po`)" (célula em `CategorySection`, função `marcaSemUnidade` e linha condicional da legenda).
- [x] Mutantes M1 a M12, cada um sozinho em cópia `git archive`; registrar `falhou/total`.
- [x] Rodar o gate da raiz (AC10); conferir `git diff --stat`: componente, teste novo e a story.
- [x] Marcar as caixas, File List real, Dev Agent Record e Change Log.

## Riscos

| Risco | Mitigação |
|---|---|
| A marca não sai do tamanho/contraste e o texto vira ruído ou some no modo escuro | `@ux-design-expert` antes do código; AC7 testa o texto, o `@qa` confere no navegador nos dois modos |
| Duas marcas na mesma célula (acima/abaixo e sem unidade) confundem o leitor de tela | Ordem de leitura fixada pelo `@ux-design-expert`; caso coberto por teste se a combinação for possível (conferir) |
| O leitor entender "sem unidade" como "adimensional" (ex.: razão) em vez de "não registrada" | Texto do `sr-only` diz "registrada neste exame"; o `@ux-design-expert` revisa a redação |
| Marca e coluna discordarem sobre "ter unidade" | Mesmo critério (`v.unit` verdadeiro) para as duas; D2 trata o texto só de espaços |
| Linha sem nenhuma unidade (coluna "—") deixar de avisar | D1: a coluna já diz "—"; se o dono preferir a marca também aí, a regra perde `laboratoryUnits.size > 0` |
| Mais ruído em tela em laudos antigos (muitos valores sem unidade) | Medir quantos laudos reais têm isso é do dono/produção, **fora** do alcance do agente; ver "Não conferido" |

## Fora de escopo

- Converter µmol/L para mg/dL ou inferir unidade (B-134 e decisão do dono; **nunca** de valor sem unidade).
- Mudar a coluna "Unidade", o texto "varia", a tendência, a exportação, o leitor local, `transform-laudo-data.ts`, `canonical-observation.ts`.
- Qualquer decisão clínica sobre qual unidade um número "deve" ter.
- Marca na ficha impressa, no PDF ou na planilha gratuita (precedente `ITER-001` item 7 fica como está).
- Dados reais ou de produção; nada em produção.

## Perguntas ao dono (linguagem simples)

1. **Linha em que nenhum exame tem unidade.** Hoje a coluna "Unidade" mostra "—" quando nenhum valor da linha tem unidade. Quer que, **nesse caso também**, cada número ganhe a marca "sem unidade", ou basta o "—" da coluna? (Proposta: basta o "—"; marca só quando o número está ao lado de outros que têm unidade, que é o caso em que a tela engana.)
2. **O que a marca quer dizer.** "Sem unidade" aqui significa "o laudo não trouxe a unidade e a tela não sabe qual é". Essa redação serve para o veterinário? Ou prefere algo como "unidade não registrada"? (O `@ux-design-expert` propõe a palavra final; a decisão de significado é sua.)

## Não conferido (registro do `@sm`)

- `npm run lint`, `typecheck` e `npm test` da raiz **não rodei** no worktree (sem `node_modules` nele, regra do orquestrador); o `tsc` do `web/` na cópia acusou erros em `tests/unit/parse-laudo-contracts.test.ts` (TS7006, `event` implícito), que **não** são do componente; não investiguei se vêm da cópia por `git archive` ou do `tsc -p .` sem o projeto inteiro. O `@dev` roda o gate da raiz.
- Contraste da marca nos dois modos e comportamento em leitor de tela real: **não medi**.
- Quantos laudos reais têm valor sem unidade ao lado de outro com unidade: **não consultei** produção nem dados reais.
- Se um valor sem unidade pode também ter `referenceStatus` (acima/abaixo) no fluxo real: pelo código (`transform-laudo-data.ts:340-352`) é possível no ramo da evidência local com `printedUnit` nulo e `evidence.unidade` ausente; **não montei um caso** para confirmar.
- Valor nulo com unidade registrada entra no conjunto da coluna (`:262-266` não filtra por `value`); é comportamento de hoje, **não mudo**, mas não medi se acontece.
- Textos e cores finais: dependem do `@ux-design-expert`.

## Invariantes respeitados

Migrations intocadas; tenancy e service role fora do alcance; nenhum valor clínico, unidade ou conversão inventados; calculadoras não homologadas fora do alcance; sem PII (dados sintéticos); nada em produção.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/components/lab/LabEvolutionTable.tsx` | função `marcaSemUnidade` (nível de módulo); marca na célula do valor (`CategorySection`, depois de `:339`); linha condicional na legenda (`:187-208`) |
| `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` | novo: AC1 a AC7 |
| `docs/stories/REL-FIX-109.tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de exportação, `transform-laudo-data.ts`, `canonical-observation.ts`, suporte de teste existente, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| D1 | Marcar também quando **nenhum** valor da linha tem unidade (coluna "—")? | **Não** (resposta 1 ao dono pendente): a coluna já diz "—"; marca só onde a tela hoje engana. Se o dono ou o `@po` quiserem marcar sempre: tirar `laboratoryUnits.size > 0`, ajustar AC5 e M7. Se preferir fazer em outra story: linha nova **B-168** (texto abaixo) |
| D2 | `unit` só com espaços (`'  '`): conta como "sem unidade"? | **Sim, por consistência**, mas isso muda também o critério da coluna (`:264`), hoje `value.unit` (texto de espaços conta como unidade). Mexer na coluna contradiz "coluna sem mudança"; **proposta: não tratar** (manter `!v.unit`, igual à coluna) e declarar o limite. Não medi se a leitura grava texto em branco |
| D3 | A coluna deve mostrar "varia" quando algum valor da linha não tem unidade? | **Não.** O dono escolheu marcar na célula; mexer na coluna é outra decisão (a linha do plano oferecia "varia" ou "—" como alternativa e o dono preferiu a célula) |
| D4 | Entra legenda nova (`:187-208`) explicando a marca? | **A critério do `@ux-design-expert`.** Sem legenda, o texto visível da célula precisa se explicar sozinho |
| D5 | Arquivo de teste novo ou acréscimo em `lab-evolucao-items-nao-lista.test.ts`? | **Arquivo novo:** o existente é da `LAB-FIX-012` (formato de `items`); acrescentar misturaria assuntos e mexeria em teste existente (AC8) |

## Textos fixados pelo `@ux-design-expert`

Fixados em 2026-12-15: ver a seção seguinte, "Texto e forma (`@ux-design-expert`)". Ela prevalece sobre o rascunho do "Desenho".

## Texto e forma (`@ux-design-expert`)

> A forma a implementar é a de "Decisões do `@po`" → "Forma final (fixada pelo `@po`)"; esta seção fica como fundamento do texto, da cor e do contraste.

Uma (`@ux-design-expert`), 2026-12-15, sobre `d00f1af`. Só a forma e o texto da marca; regra de quando marcar (`semUnidade`, D1, D2) continua a do "Desenho" e do `@po`. Nenhuma unidade é afirmada ou sugerida para o valor; nenhum termo clínico novo; nenhuma instrução clínica.

### 1. Texto visível e posição

- Texto visível exato: `sem unidade` (minúsculas, sem parênteses, sem ícone, sem símbolo).
- Posição: **embaixo do número**, na mesma célula, centralizado (a `<td>` já é `text-center`, `LabEvolutionTable.tsx:318`), em uma linha só (`whitespace-nowrap`).
- Motivos:
  - Mesma redação que o projeto já usa para o mesmo caso na tabela da planilha gratuita: `` `${parameter.value} (sem unidade)` `` (`web/src/lib/lab-free/pdf-table.ts:40`, precedente `ITER-001` item 7 citado no plano). Aqui sem parênteses porque a marca fica em linha própria, não colada ao número.
  - Minúsculas seguem as notas curtas que o próprio componente já põe em células e cabeçalhos: `'varia'` (`:275`), `'por laudo'` (`:306`), `'data do upload'` / `'data indisponível'` (`:149`).
  - Embaixo, e não ao lado: a coluna de data tem `min-w-[100px]` com `px-3` (`:144`, `:318`), sobram cerca de 76 px; "177 sem unidade" ao lado alargaria a coluna e colaria texto no número. Embaixo, o número continua na mesma posição das outras células da linha, e a marca cabe em uma linha a 10 px (largura real não medida no navegador; ver "Não conferido").
  - "unidade não registrada" visível foi descartada para a célula: é o dobro do comprimento e quebraria em duas linhas na coluna estreita do celular. Essa redação vai para a legenda (item 4) e para o leitor de tela (item 2).

### 2. Texto para leitor de tela

- Texto `sr-only` exato, logo depois de `sem unidade`, dentro do mesmo `<span>`: `` registrada neste exame`` (começa com espaço).
- Entre o número e a marca entra um espaço de texto (`{' '}`), para o texto da célula não virar "177sem unidade" em leitores que juntam blocos.
- Leitura da célula inteira, em ordem (texto de `textContent`):
  - valor sem classificação: `177 sem unidade registrada neste exame`
  - valor com classificação, se o caso existir (ver "Não conferido" do `@sm`): `Acima da referência: 177 sem unidade registrada neste exame` (ou `Abaixo da referência: ...`). A ordem de hoje fica: o `sr-only` de `:336` antes do número, a marca nova depois. Motivo: o número continua no meio, ligado às duas marcas, e nada de hoje muda de lugar.
- A informação é só texto: não depende de cor, de bolinha nem de ícone. `title` não entra (não aparece no toque do celular e é lido de forma irregular).

Forma de referência para o `@dev` (a lógica de `semUnidade` é a do "Desenho"):

```tsx
{formatLabValue(v.value)}
{semUnidade && (
  <>
    {' '}
    <span className="mt-0.5 block whitespace-nowrap text-[10px] font-medium leading-tight text-amber-800 dark:text-amber-300">
      sem unidade<span className="sr-only"> registrada neste exame</span>
    </span>
  </>
)}
```

AC1 e AC7 afirmam os dois textos exatos (`sem unidade` e ` registrada neste exame`) e não a classe de cor.

### 3. Estilo e contraste

- Classes, todas já usadas no projeto, nenhum token novo:
  - Tamanho e peso: `text-[10px] font-medium`, os mesmos da linha do laboratório no cabeçalho (`:153`); `mt-0.5` como as notas do cabeçalho (`:148`, `:153`). O `font-medium` sobrescreve o `font-semibold` da célula (`:318`), para a marca não competir com o número.
  - Cor: `text-amber-800 dark:text-amber-300`, o par usado nos avisos do `/lab` (`web/src/app/lab/pacientes/novo/page.tsx:98`, `web/src/app/lab/tutores/novo/page.tsx:40`, `web/src/app/lab/pacientes/novo/PacienteForm.tsx:253`). Âmbar já é, neste componente, a cor da nota sobre a procedência do dado ("data do upload", `:148`), que é o mesmo tipo de aviso. Distinto do vermelho e do azul de acima/abaixo (`:322`, `:324`). O ícone "Subindo" também é âmbar (`:40`, `amber-500`), mas fica em outra coluna e é ícone, não texto; não há confusão de leitura.
  - Cor própria no `<span>`: a marca fica âmbar mesmo quando a célula é vermelha ou azul (acima/abaixo).
- Contraste calculado (WCAG 2.x, luminância relativa), com os valores OKLCH de `web/node_modules/tailwindcss/theme.css` (Tailwind 4) convertidos para sRGB e as transparências compostas sobre o fundo real da célula (`<tbody>` `bg-white` / `dark:bg-[#0F2244]`, `:167`; linhas pares/ímpares `:280-282`; células acima/abaixo `:322`, `:324`). Script descartável fora da árvore; números da saída dele:

| Texto | Fundo | Razão |
|---|---|---|
| `amber-800` (claro) | branco | 7,13:1 |
| `amber-800` (claro) | `slate-50` (linha ímpar) | 6,81:1 |
| `amber-800` (claro) | `red-50/70` sobre branco / sobre `slate-50` | 6,70:1 / 6,61:1 |
| `amber-800` (claro) | `blue-50/70` sobre branco / sobre `slate-50` | 6,72:1 / 6,62:1 |
| `amber-300` (escuro) | `#0F2244` | 10,90:1 |
| `amber-300` (escuro) | `white/[0.03]` sobre `#0F2244` (linha ímpar) | 10,05:1 |
| `amber-300` (escuro) | `red-500/10` sobre `#0F2244` / sobre linha ímpar | 10,34:1 / 9,55:1 |
| `amber-300` (escuro) | `blue-500/10` sobre `#0F2244` / sobre linha ímpar | 9,60:1 / 8,87:1 |

  Mínimo medido: 6,61:1 no claro e 8,87:1 no escuro, acima de 4,5:1 (AA, texto pequeno) em todos os fundos da célula. Descartados pela mesma conta: `amber-700` (4,68:1 no pior fundo claro, margem curta a 10 px) e `slate-500` (4,42:1 no pior fundo claro, abaixo de 4,5:1, e cinza não se destaca do número).

### 4. Legenda (D4)

**Entra uma linha na legenda** (`:187-208`), ao fim, depois de "Estável". Motivo: o texto visível `sem unidade` sozinho pode ser lido como "grandeza sem unidade" (risco listado pelo `@sm`); a legenda dá o sentido para quem enxerga, como o `sr-only` dá para quem usa leitor de tela.

- Amostra: `sem unidade`, com as mesmas classes de cor e tamanho da marca (`text-[10px] font-medium text-amber-800 dark:text-amber-300`) e `aria-hidden` (o texto seguinte já diz tudo; sem isso o leitor leria "sem unidade" duas vezes).
- Texto exato depois da amostra: `Unidade não registrada neste exame; a coluna Unidade não vale para este valor`
- Estrutura igual à dos itens de hoje: `<span className="flex items-center gap-1.5">` + amostra + texto.
- `[AUTO-DECISION]` Legenda sempre ou só quando há marca? → **só quando pelo menos uma célula da tabela recebe a marca** (motivo: tabela sem o caso fica idêntica à de hoje e sem ruído; a legenda explica o que está na tela). Para a marca e a legenda nunca discordarem, o `@dev` usa o mesmo critério nas duas (uma função só). Isso toca `LabEvolutionTable` fora de `CategorySection`; se o `@po` quiser manter a mudança só em `CategorySection`, a alternativa aceitável é a linha **sempre** visível, com o mesmo texto.

### Ordem de leitura e combinação (resumo para o `@qa`)

Número primeiro na tela; embaixo, `sem unidade` em âmbar. Leitor de tela: `[Acima/Abaixo da referência: ]177 sem unidade registrada neste exame`. Conferir no navegador, claro e escuro, largura de celular (360 px), com e sem célula vermelha/azul.

### Recomendação para a Pergunta 2 ao dono (não é resposta dele)

**Recomendação:** manter `sem unidade` como texto visível na célula (curto, cabe na coluna estreita, é a redação já usada na planilha gratuita, `pdf-table.ts:40`) e usar "unidade não registrada" onde há espaço: no leitor de tela (`sem unidade registrada neste exame`) e na legenda (`Unidade não registrada neste exame; ...`). Assim as duas redações aparecem e o sentido "não registrada" fica explícito. A escolha final de significado e de palavra continua do dono; se ele preferir `unidade não registrada` também na célula, ela passa a ocupar duas linhas no celular.

### Não conferido (`@ux-design-expert`)

- Largura real de `sem unidade` a 10 px na fonte da página e se cabe em uma linha em 360 px: estimado, **não medido** no navegador.
- Comportamento em leitor de tela real (NVDA, VoiceOver, TalkBack), inclusive a pausa entre número e marca: **não testado**.
- Contraste da amostra na legenda: **não medido** (fundo da página fora deste componente). O texto de hoje da legenda (`text-slate-400`, `:187`) dá 2,63:1 sobre branco pela mesma conta, abaixo de 4,5:1; é comportamento anterior, fora do escopo desta story, registrado para o `@po` decidir se vira linha do plano.
- Se o caso "valor sem unidade com acima/abaixo" acontece no fluxo real: herdado do `@sm`, não montei caso.

## Texto proposto para o plano

O `@sm` e o `@po` não editam o plano. Cada linha abaixo é **uma linha física, 6 colunas, 7 barras** (conferido por script do `@po`), para o orquestrador colar. Versão do `@po` (substitui a do `@sm`).

**B-54 (substitui a linha inteira, `docs/plano-conclusao-2026-12.md:114`; o texto anterior da coluna "Tarefa" fica dentro dela):**

```
| B-54 | **Decisão do dono em 2026-12-15: marcar o valor sem unidade na própria célula, em vez de mostrá-lo sob a unidade dos outros exames** (story `REL-FIX-109`, Ready, GO 9/10 do `@po`: texto visível `sem unidade` embaixo do número, ` registrada neste exame` para leitor de tela, linha na legenda só quando alguma célula tem a marca; marca só quando algum outro valor da linha tem unidade, a opção mais conservadora enquanto as perguntas 1 e 2 da story ao dono seguem sem resposta, com regra de parada; resposta diferente depois do merge vai para a B-168). **Implementada pela REL-FIX-109 (PR {PR}, merge {merge}, CI {CI}).** Texto anterior da linha: Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:262-276`): a coluna "Unidade" é uma por linha e é montada só com os valores que têm unidade própria; um valor **sem unidade registrada** (laudo concluído sem `unidades` e sem evidência local, e, depois da `LAB-FIX-012`, laudo com `extracao_local` ilegível) aparece na mesma linha **sob a unidade dos outros exames**. Reproduzido pelo `@po` em 2026-12-06 por renderização estática com dados sintéticos: creatinina 2,1 mg/dL num exame e 177 sem unidade noutro → a coluna mostra "mg/dL" para a linha; a tendência some (correto), a unidade não. A leitura local grava o número como impresso, sem conversão (aceita µmol/L). A exportação não tem o problema (unidade por linha do CSV). Precedente: `ITER-001`, item 7 (o PDF da planilha gratuita não afirma unidade única quando ela varia). Pergunta ao dono: deixar como está, mostrar "varia" ou "—" na coluna quando algum valor da linha não tem unidade, ou marcar na própria célula o valor sem unidade (origem: validação da `LAB-FIX-012`, D1). D11 da `ITER-001` (2026-12-13): "CONVERSÃO DE µmol/L em mg/dL ANTES DE COLOCAR NA TABELA E FAZER AS ANALISES", implementada na B-134; ela não resolve esta linha, porque valor sem unidade registrada não pode ser convertido. | Dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | — (independente da `LAB-FIX-012`) | 0,25 d | Decisão do dono registrada por escrito; teste que falha antes e passa depois com um valor sem unidade ao lado de outro com unidade; tabela com todas as unidades iguais com HTML idêntico ao de antes; exportação e tendência sem alteração; `lint`, `typecheck` e `test` verdes |
```

**B-168 (linha nova):**

```
| B-168 | Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx`), continuação da B-54 (`REL-FIX-109`), **parada até o dono responder** e só se a resposta chegar depois do merge e for diferente do que a story faz: pergunta 1 (marcar também o valor da linha em que nenhum exame tem unidade, coluna "—": tirar a condição "algum outro valor tem unidade" de `marcaSemUnidade`, que vale para a célula e para a legenda) e pergunta 2 (redação "sem unidade" × "unidade não registrada" no texto visível; passa de novo pelo `@ux-design-expert`, que estimou duas linhas no celular). Baixa prioridade | Dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada) | 0,1 d (palpite, não medido) | resposta do dono registrada por escrito; teste que falha antes e passa depois com o caso respondido; `lint`, `typecheck` e `test` verdes |
```

**B-169 (linha nova, achado do `@ux-design-expert` fora de escopo):**

```
| B-169 | Contraste da legenda da tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:187`, `text-[11px] text-slate-400`): 2,63:1 sobre branco pela conta do `@ux-design-expert` na `REL-FIX-109` (refeita pelo `@po` com o mesmo script), abaixo de 4,5:1 (AA, texto pequeno); o texto da linha nova da legenda da B-54 herda essa cor. Fundo real da página e modo escuro (`dark:text-science-400`) não medidos. Comportamento anterior à B-54, fora do escopo da `REL-FIX-109` | `@ux-design-expert` (cor), `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada; mesmo trecho do arquivo) | 0,1 d (palpite, não medido) | contraste medido no fundo real da página, claro e escuro, de pelo menos 4,5:1; teste que fixa o texto e a cor; `lint`, `typecheck` e `test` verdes |
```

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha em `ae9b8ed`) | OK |
| Relação com o plano e dependência (nenhuma; B-134 não resolve, declarado) | OK |
| Arquivos a mudar identificados (componente, teste novo, story) | OK |
| Autocontida: reprodução e protótipo medidos em cópia; textos novos marcados como rascunho para o `@ux-design-expert` | OK |
| ACs testáveis com vermelho antes do verde; unidades iguais sem mudança; exportação e tendência intocadas | OK |
| Casos de borda: valor nulo, `unit` ausente/`null`/`''`, linha sem nenhuma unidade, só espaços, marca dupla | OK (com D1, D2 abertas) |
| Sem invenção (Art. IV): nenhum valor clínico, unidade ou conversão inventados; o que não foi conferido está listado | OK |
| Acessibilidade: texto visível e `sr-only`, não só cor ou símbolo | OK (texto final com o `@ux-design-expert`) |
| CodeRabbit | N/A (CLI só no WSL do dono) |
| Pendências | D1 a D5; duas perguntas ao dono; texto do `@ux-design-expert`; `lint`, `typecheck` e `npm test` da raiz não rodados pelo `@sm` |

`[AUTO-DECISION]` Marca só quando algum outro valor da linha tem unidade → motivo: é o caso em que a tela engana; fica como D1 e pergunta 1 ao dono, porque muda o que o usuário vê em mais linhas.
`[AUTO-DECISION]` Manter o critério de "tem unidade" idêntico ao da coluna (`!v.unit`) → motivo: a marca e a coluna nunca discordam, e a coluna não muda.

## Decisões do `@po`

Pax (`@po`), 2026-12-15, sobre `3ce90e9` (base `ae9b8ed`). Conferido por leitura e por execução em cópia `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-b54/cp`, `web/node_modules` por link só na cópia); o worktree não recebeu protótipo nem link.

### O que o `@po` conferiu por execução (não por autoridade)

- **"Hoje" do `@sm`:** `LabEvolutionTable.tsx:262-276` (conjunto de unidades e `unitLabel`), `:299-302` (célula da unidade fora do `row.values.map`), `:310-341` (célula do valor sem nada sobre unidade): conferidos na leitura. Reprodução renderizada (classes omitidas), dois laudos sintéticos, 2,1 com `mg/dL` e 177 sem `unidades`: `<tr><td>Creatinina</td><td>mg/dL</td><td>—</td><td>2,1</td><td>177</td><td></td></tr>`, igual à do `@sm`.
- **Nenhum teste de hoje renderiza a coluna "Unidade":** só `lab-evolucao-items-nao-lista.test.ts` importa o componente para renderizar (`grep` por `LabEvolutionTable` em `web/tests`: esse arquivo e quatro guardrails que leem o fonte como texto); os renders dele usam **um** laudo por vez, e afirmam só `Creatinina`, a data e `Acima da referência` (`:146-165`). Os guardrails (`ui-e-textos.test.ts:389-396`, `rotas-e-autorizacao.test.ts:594-602`, `especie-paciente.test.ts:442-449`) procuram trechos que o protótipo mantém.
- **Suíte com o protótipo da "Forma final" (abaixo):** `npm test` na cópia, base `ae9b8ed` = **2718** testes, 2718 pass, "Piso de cobertura: OK."; com o protótipo = **2718**, 2718 pass, "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` da raiz da cópia saem 0 (o erro de `tsc` relatado pelo `@sm` não aparece pelo script do projeto).
- **HTML idêntico:** renderizei a tabela inteira com o componente de `ae9b8ed` e com o protótipo, mesmos dados. **HTML inteiro igual** nos casos: unidades iguais (2,1 e 1,8 `mg/dL`), unidades diferentes (`mg/dL` e `µmol/L`, coluna `varia`), nenhuma unidade (coluna `—`), valor nulo entre dois `mg/dL`, unidade só com espaços (coluna `varia`). **Muda só** (célula do valor e linha da legenda) nos casos: sem `unidades`; `unidades` com `null`/`''` (chegam sem `unit`); evidência local com `unidade: null` ou `''`; acima da referência sem unidade.
- **Tendência, exportação, `transform-laudo-data.ts`, `canonical-observation.ts`:** o protótipo não toca nesses arquivos nem no cálculo de `trend` (`:277-279`); na linha de unidades iguais a tendência segue `Descendo`, na do AC1 segue vazia.
- **Combinação acima + sem unidade:** montável no componente com dados sintéticos (item da evidência local com `observation` de status `above` e `printedUnit: null`); texto da célula: `Acima da referência: 177 sem unidade registrada neste exame`. Se o fluxo real de leitura produz esse caso: não conferido.
- **Contraste:** reexecutei o script do `@ux-design-expert` (`.../scratchpad/ux-b54/contrast.js` sobre `web/node_modules/tailwindcss/theme.css`): mesmos números da tabela da seção "Texto e forma" (mínimo 6,61:1 claro, 8,87:1 escuro para a marca); `slate-400` sobre branco 2,63:1.

### D1 a D5 e a legenda

| # | Decisão do `@po` | Motivo |
|---|---|---|
| D1 | **Marca só quando algum outro valor da linha tem unidade** (proposta do `@sm`). Linha sem nenhuma unidade fica como hoje (coluna `—`, sem marca). | É o caso que a decisão do dono descreve ("em vez de mostrar sob a unidade dos outros exames"); na linha sem nenhuma unidade não há "unidade dos outros" e a coluna já diz `—`. É a opção **mais conservadora** (muda a tela só onde ela engana hoje) e **reversível** (tirar uma condição de `marcaSemUnidade`). A pergunta 1 ao dono **continua aberta**; ver "Regra de parada". |
| D2 | **Critério `!value.unit`, igual ao da coluna; unidade só com espaços não é marcada.** | Mantém marca e coluna concordando sem mexer na coluna. Medido: com `mg/dL` e `'  '` na mesma linha a coluna já mostra `varia`, então o valor não aparece sob uma unidade única; não há engano a corrigir. Se a leitura grava texto em branco: não conferido. Fixado por teste (AC6). |
| D3 | **A coluna "Unidade" não muda** (nada de `varia` ou `—` por falta de unidade). | O dono escolheu a célula, não a coluna; mexer na coluna é outra decisão. M8 garante. |
| D4 | **Entra a linha na legenda**, com o texto do `@ux-design-expert`. | O texto visível curto (`sem unidade`, a mesma expressão do dono) pode ser lido como "grandeza sem unidade"; a legenda dá o sentido "não registrada" a quem enxerga, como o `sr-only` dá a quem usa leitor de tela. |
| Legenda | **Só quando alguma célula da tabela recebe a marca** (a `[AUTO-DECISION]` do `@ux-design-expert`), **não** sempre visível. | Menor corte **para o usuário**: toda tabela sem o caso sai com HTML idêntico ao de hoje, inteira (medido); a linha sempre visível mudaria todas as fichas de todos os pacientes. O custo é tocar fora de `CategorySection`, no mesmo arquivo: uma função `marcaSemUnidade` de nível de módulo, usada pela célula e pela legenda (um critério só; M11 garante). A legenda depende dos dados, não do estado de recolher a categoria: com a categoria recolhida a linha continua (estável, não pisca). |
| D5 | **Arquivo de teste novo** `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts`. | Não mexe em teste existente (AC8); assunto diferente da `LAB-FIX-012`. Pode importar `laudoSintetico` e `carregarTsx`/`renderizar` dos suportes, sem editá-los. |

Fora de escopo, por decisão do `@po`: o contraste da legenda de hoje (`text-slate-400`, `:187`, 2,63:1 sobre branco) vira a linha nova **B-169**; não entra aqui. Consequência declarada: o texto explicativo da linha nova da legenda **herda** essa cor (só a amostra `sem unidade` tem cor própria, âmbar); a B-169 corrige a legenda inteira de uma vez.

### Forma final (fixada pelo `@po`)

Único lugar com texto e classes finais. Prevalece sobre o "Desenho" e sobre a forma de referência de "Texto e forma". O `@dev` copia; qualquer diferença de texto ou classe volta ao `@po`.

1. Função de nível de módulo, antes de `LabEvolutionTable` (comentário curto citando B-54/REL-FIX-109):

```tsx
function marcaSemUnidade(
  row: EvolutionDataPoint,
  value: EvolutionDataPoint['values'][number],
): boolean {
  return value.value !== null && !value.unit && row.values.some((outro) => outro.unit)
}
```

2. Em `LabEvolutionTable`, depois de `validLaudos`:

```tsx
const temValorSemUnidade = groups.some(({ rows }) =>
  rows.some((row) => row.values.some((value) => marcaSemUnidade(row, value))),
)
```

3. Legenda, último item, depois de "Estável":

```tsx
{temValorSemUnidade && (
  <span className="flex items-center gap-1.5">
    <span className="text-[10px] font-medium text-amber-800 dark:text-amber-300" aria-hidden>
      sem unidade
    </span>
    Unidade não registrada neste exame; a coluna Unidade não vale para este valor
  </span>
)}
```

4. Em `CategorySection`, no `row.values.map`, `const semUnidade = marcaSemUnidade(row, v)` junto de `isAbnormal`, e depois de `{formatLabValue(v.value)}`:

```tsx
{semUnidade && (
  <>
    {' '}
    <span className="mt-0.5 block whitespace-nowrap text-[10px] font-medium leading-tight text-amber-800 dark:text-amber-300">
      sem unidade<span className="sr-only"> registrada neste exame</span>
    </span>
  </>
)}
```

Textos exatos: visível `sem unidade`; leitor de tela ` registrada neste exame` (com o espaço inicial); legenda `Unidade não registrada neste exame; a coluna Unidade não vale para este valor`. Nada mais muda no arquivo: `laboratoryUnits`, `unitLabel`, `trend`, classes da célula, marca de acima/abaixo e o resto da legenda ficam como em `ae9b8ed`. Esse protótipo, letra por letra, é o que passou na suíte (2718/2718), no `lint` e no `typecheck` da cópia.

### Regra de parada: perguntas ao dono ainda sem resposta

Esta story segue, por extenso, a opção mais conservadora e reversível para as duas perguntas abertas: (1) marcar **só** onde o valor aparece ao lado de outros com unidade; (2) texto visível `sem unidade` (a expressão do próprio dono), com "não registrada" no leitor de tela e na legenda. Nenhuma das duas é resposta do dono.

- **Se o dono responder antes do merge e igual ao que a story faz:** registrar a resposta literal no Change Log; nada muda.
- **Se o dono responder antes do merge e diferente:** **parar** (nada de merge); a story volta ao `@po`, que ajusta AC e "Forma final"; depois `@dev` e novo gate do `@qa`. Pergunta 1 = "marcar também": tirar `&& row.values.some((outro) => outro.unit)` de `marcaSemUnidade`, inverter o AC5 (b), e M7/M11 passam a mutante "repor a condição". Pergunta 2 = "unidade não registrada" visível: o texto passa pelo `@ux-design-expert` de novo (vai a duas linhas no celular, pela conta dele). Essa volta **não conta** como iteração do `@qa`.
- **Se o dono responder depois do merge e diferente:** vira a linha **B-168**, sem reabrir esta story.

### Regra de parada para o gate do `@qa`

O `@qa` confere, por execução:

1. Gate da raiz no worktree: `npm run lint`, `npm run typecheck`, `npm test` (total = **2718 + N**, sendo 2718 a base medida em `ae9b8ed` e N os testes do arquivo novo; "Piso de cobertura: OK."), `npm run check:migrations`; `git status --porcelain` limpo.
2. `git diff --stat ae9b8ed..HEAD`: só o componente, o teste novo e a story; nenhum teste existente, suporte, exportação, `transform-laudo-data.ts` ou `canonical-observation.ts`.
3. O componente bate com a "Forma final" (textos e classes iguais, nada mais alterado).
4. M1 a M12, cada um sozinho em cópia `git archive`: **12/12 mortos** com os testes reais (M8 na forma da tabela; mutante equivalente declarado não conta).
5. **HTML idêntico** da tabela inteira, componente de `ae9b8ed` × novo, mesmos dados sintéticos, nos cinco casos sem marca listados acima (unidades iguais, `varia`, nenhuma unidade, valor nulo, só espaços), por script em cópia; e diferença **só** na célula e na legenda nos casos com marca.
6. AC1 vermelho contra o componente de `ae9b8ed` (registro do `@dev` ou refeito em cópia); textos exatos; varredura de invisíveis; sem PII.

Vira **linha nova do plano, sem iteração**: largura real no navegador e 360 px, leitor de tela real, contraste da legenda herdado (já é a B-169), preferência de redação, qualquer achado low fora dos AC.

**Volta ao `@dev`:** AC que falha; mutante não equivalente que sobrevive; HTML diferente num caso sem marca; arquivo fora da File List no diff; teste existente editado, pulado ou afrouxado; texto ou classe diferente da "Forma final"; gate vermelho.

**Máximo de 2 iterações** `@qa` → `@dev`; se a terceira revisão ainda reprovar, parar e escalar ao orquestrador (sem nova rodada).

### Validação (10 pontos, `story-lifecycle.md`)

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (problema em linguagem simples e no código, reproduzido) | OK, reprodução refeita pelo `@po` |
| 3 | AC testáveis | OK depois das correções do `@po` (AC5 com valor nulo ao lado de unidades; AC6 pelo caminho que de fato chega `null`/`''`; textos exatos; legenda) |
| 4 | Escopo dentro/fora | OK (legenda condicional dentro; contraste da legenda fora, B-169) |
| 5 | Dependências | OK (nenhuma; B-134 não resolve) |
| 6 | Estimativa | OK (0,25 d, palpite do plano) |
| 7 | Valor | OK (o número deixa de parecer estar na unidade dos outros) |
| 8 | Riscos | OK |
| 9 | Critério de pronto | OK (AC10, gate do `@qa` com regra de parada) |
| 10 | Alinhamento com o plano e a decisão do dono | Parcial: duas perguntas ao dono abertas, cobertas pela regra de parada |

**Veredito: GO, 9/10** (ponto 10 parcial pelas perguntas abertas). Confiança alta. Status: Draft → Ready.

`[AUTO-DECISION]` Legenda condicional × sempre visível → condicional (motivo: tabela sem o caso fica idêntica, medido; custo é uma função no mesmo arquivo).
`[AUTO-DECISION]` Perguntas 1 e 2 sem resposta → seguir a opção conservadora com regra de parada, sem responder pelo dono (motivo: pedido do orquestrador e decisão literal do dono).

## Dev Agent Record

Dex (`@dev`), 2026-12-15, worktree `wt-b54`, branch `local/b54`, sobre `cb96972` (base `ae9b8ed`). Testes e experimentos só em cópias `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/dev-b54/{base,orig,mut,gate}`, `web/node_modules` por link só na cópia); o worktree não recebeu link nem arquivo de experimento.

### File List (real)

| Arquivo | Mudança | `numstat` `ae9b8ed..3f34b0f` |
|---|---|---|
| `web/src/components/lab/LabEvolutionTable.tsx` | função `marcaSemUnidade` (nível de módulo, comentário B-54/REL-FIX-109); `temValorSemUnidade` depois de `validLaudos`; linha condicional da legenda depois de "Estável"; `semUnidade` e a marca na célula do valor em `CategorySection`. Texto e classes copiados da "Forma final" | 30 / 0 |
| `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` | novo: 12 testes (AC1, AC2 ×2, AC4, AC5 ×2, AC6 ×4, AC7 ×2), dados sintéticos, esperados escritos à mão | 219 / 0 |
| `docs/stories/REL-FIX-109.tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.md` | Status, caixas das tarefas do `@dev`, este registro, Change Log | (commit de docs) |

Nenhum teste existente, suporte de teste, arquivo de exportação, `transform-laudo-data.ts` ou `canonical-observation.ts` no diff (`git diff --numstat ae9b8ed 3f34b0f`: só os dois arquivos acima e a story).

### Medições (saída de comando)

- **Base** (cópia de `cb96972`, código igual ao de `ae9b8ed`): `npm test` = 2718 testes, 2718 pass, 0 fail, 0 skipped; "Piso de cobertura: OK.".
- **Vermelho** (teste novo contra o componente da base): 6/12 falham: AC1 (cai em (a): `expected '177 sem unidade registrada neste exame'`, `actual '177'`), AC6 nas três formas, AC7 nos dois testes (legenda ausente; célula `Acima da referência: 2,1` sem a marca). Os 6 que passam na base são os que fixam o que não muda (AC2 ×2, AC4, AC5 ×2, AC6 D2). O (d) do AC1 não é alcançado depois do (a); a ausência da legenda na base aparece no AC7 (legenda) que falha.
- **Verde:** 12/12 do arquivo novo; com `lab-evolucao-items-nao-lista.test.ts`, 58/58.
- **Gate da raiz** (cópia `git archive 3f34b0f`): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **2730** testes = 2718 + 12, 2730 pass, 0 fail, 0 skipped, "Piso de cobertura: OK."; `npm run check:migrations` exit 0 ("Migration integrity PASS: 45 active file(s)").
- **HTML idêntico** (script em cópia: componente de `cb96972` × novo, tabela inteira, mesmos dados sintéticos): IDÊNTICO nos cinco casos sem marca (unidades iguais, `varia`, nenhuma unidade, valor nulo entre dois `mg/dL`, só espaços). Nos quatro casos com marca (sem `unidades`; `unidades` com `null`; evidência local com `unidade: null`; evidência local com `unidade: ''`), o HTML novo difere e, tirados o `<span>` da marca (com o espaço antes) e a linha da legenda, fica IDÊNTICO ao antigo.
- **Mutantes** (cada um sozinho, componente trocado numa cópia `git archive`, rodando só o arquivo novo; falhou/total): M1 10/12; M2 6/12; M3 1/12 (AC5 (a)); M4 9/12; M5 3/12 (AC6 `null` e `''`, AC7 combinação); M6 5/12 (tirado `className="sr-only"`; mata pela asserção do `<span class="sr-only">` na célula); M7 1/12 (AC5 (b)); M8 5/12 (AC1, AC6, AC7: coluna deixa de ser `mg/dL`); M9 5/12; M10 6/12; M11 1/12 (AC5 (b)); M12 5/12. **12/12 mortos.** M4 escrito como `value.value !== null && Boolean(value.unit) && row.values.some(...)`; M8 na forma da tabela; M11 com `value.value !== null && !value.unit` na legenda.
- **Invisíveis** (Python, Cf, Zs fora de U+0020, CR): nenhum nos três arquivos tocados.

### Notas de implementação

- O literal do AC2 foi escrito à mão a partir do fonte; o ícone da tendência (SVG do `lucide-react`) é normalizado para `<svg class="..."></svg>` antes da comparação, para o teste não depender do desenho interno do ícone; a classe do ícone e o `sr-only` "Descendo" ficam no literal. O literal passou contra o componente da base (prova de que é o HTML de hoje).
- AC1 (a), AC6 e AC7 afirmam, além do texto exato da célula, o trecho `sem unidade<span class="sr-only"> registrada neste exame</span>` (para o M6 não sobreviver com o mesmo texto).
- Primeira versão do teste usava a flag `s` de regex; o `typecheck` da raiz recusou (TS1501, alvo anterior a ES2018). Trocada por `[\s\S]` e o commit local foi emendado antes do gate final; mutantes e vermelho refeitos com a versão final.
- IDS: REUSE de `laudoSintetico`/`SEM_EXTRACAO_LOCAL` e `carregarTsx`/`renderizar` (sem editá-los); CREATE só do arquivo de teste previsto na D5.
- `[AUTO-DECISION]` Um commit só para componente + teste (em vez de commit vermelho separado) → motivo: nenhum commit da branch fica com a suíte vermelha; o vermelho está medido e registrado acima.

### Não conferido (`@dev`)

- Navegador: largura real da marca, 360 px, modos claro e escuro; leitor de tela real. Fica para o `@qa`/linha nova, como a story prevê.
- Se o fluxo real de leitura produz valor sem unidade com acima/abaixo: só montado com dados sintéticos (AC7).
- CodeRabbit: não rodado (CLI só no WSL do dono).

## QA Results

Quinn (`@qa`), 2026-12-15, cabeça `20be5da` (base `ae9b8ed`), iteração 0. Gate: `docs/qa/gates/REL-FIX-109-tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.yml`. Medido em cópias `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/qa-b54/{base,head,mut}`, `web/node_modules` por link só na cópia), com ferramentas próprias (`qa-b54/tools/dump.ts`, `compare.py`, `mutants.py`); o worktree não recebeu link nem experimento.

**Veredito: CONCERNS, não bloqueante (APPROVED com ressalva), sem retorno ao `@dev`.** Nenhum item de "Volta ao `@dev`" acionado.

Regra de parada do `@po`, item por item:

1. Gate da raiz (cópia de `20be5da`): `lint` 0; `typecheck` 0; `npm test` 2730/2730 (base `ae9b8ed`: 2718/2718; +12), "Piso de cobertura: OK." nos dois; `check:migrations` PASS (45). Worktree limpo.
2. `git diff --stat ae9b8ed..HEAD`: só componente (30 +, 0 −), teste novo (219 +) e story.
3. Os quatro blocos da "Forma final" estão no componente (script, indentação normalizada); nenhuma linha removida.
4. M1 a M12, cada um sozinho no arquivo novo: 12/12 mortos, mesmas contagens do Dev Agent Record (M1 10, M2 6, M3 1, M4 9, M5 3, M6 5, M7 1, M8 5, M9 5, M10 6, M11 1, M12 5, de 12).
5. HTML da tabela inteira, base × cabeça, 17 cenários sintéticos do `@qa`: idêntico nos 10 sem marca (os cinco da story, mais tabela vazia, um laudo só sem unidade, três categorias, valor zero com unidade, acima da referência com unidade); nos 7 com marca (inclusive zero sem unidade, acima e abaixo da referência, caso só na segunda categoria, unidade só num exame sem valor, linha `varia`), igual à base depois de tirar a marca e a linha da legenda. Legenda presente se e só se alguma célula tem a marca, nos 17.
6. Vermelho: componente da base 6/12 falham (AC1, AC6 ×3, AC7 ×2). Textos exatos conferidos. 0 invisível nos três arquivos; só dados sintéticos.

Também: ordem de leitura da célula `[Acima/Abaixo da referência: ]valor sem unidade registrada neste exame`, a da "Forma final" (renderização estática); exportação e tendência sem diferença.

Achados (linhas novas, sem iteração):

- **TEST-RF109-01 (low) → B-171:** quatro mutantes próprios passam no arquivo novo (0/12) e mudam a tela: legenda só da primeira categoria; só da primeira linha; zero sem unidade sem marca; unidade registrada só em exame sem valor deixa de contar. O componente de hoje acerta os quatro (medido). `[AUTO-DECISION]` Linha nova, não iteração (motivo: fora dos AC e fora de M1 a M12; código certo).
- **OBS-RF109-01 (low) → B-172:** navegador em 360 px, claro e escuro, e leitor de tela real não conferidos.

Propostas para o plano (`linha_b_54`, `linha_b_168`, `linha_b_169`, `linha_b_171`, `linha_b_172`) no gate, em `closure_proposals`. Condição: rebase e CI do PR com base do `main` + 12 (COND-RF109-01). Não conferido: CI, navegador, leitor de tela, fluxo real de leitura com acima/abaixo sem unidade, CodeRabbit (só no WSL do dono).

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft do `@sm` (River), a partir da decisão do dono do mesmo dia |
| 2026-12-15 | `@ux-design-expert` (Uma): seção "Texto e forma" com textos exatos (`sem unidade` visível embaixo do número; ` registrada neste exame` em `sr-only`), cor `text-amber-800 dark:text-amber-300` com contraste calculado (mínimo 6,61:1 claro, 8,87:1 escuro), linha nova na legenda (D4) e recomendação para a Pergunta 2; tarefa do `@ux-design-expert` marcada |
| 2026-12-15 | `@po` (Pax): validação GO 9/10, Status Draft → Ready. D1 a D5 e legenda condicional decididas; "Forma final" fixada num só lugar; AC1, AC2, AC4 a AC7 precisados (AC6 pelo caminho da evidência local, que é o que entrega `null`/`''`); mutantes M9 a M12; reprodução, HTML idêntico, suíte (2718/2718 com o protótipo) e 12/12 mutantes medidos em cópia; regra de parada para as perguntas ao dono e para o gate do `@qa`; texto do plano para B-54, B-168 e B-169 |
| 2026-12-15 | `@dev` (Dex): implementação da "Forma final" em `LabEvolutionTable.tsx` e teste novo `lab-evolucao-valor-sem-unidade.test.ts` (12 testes; 6 vermelhos contra a base); gate da cópia verde (2730 = 2718 + 12, "Piso de cobertura: OK."); HTML idêntico nos cinco casos sem marca; M1 a M12 12/12 mortos; Status Ready → InReview (commit `3f34b0f`) |
| 2026-12-15 | `@qa` (Quinn): gate CONCERNS, não bloqueante, sem iteração (cabeça `20be5da`): 2730 = 2718 + 12, "Piso de cobertura: OK.", `lint`, `typecheck` e `check:migrations` verdes; M1 a M12 mortos; HTML idêntico à base em 10 cenários sem marca e diferença só na célula e na legenda em 7 com marca; achados low nas linhas novas B-171 e B-172; QA Results preenchido. Status segue InReview |
| 2026-12-15 | Orquestrador: Status: InReview → Done. PR #183 mesclado (`0926b9f`); CI do PR run `49582016134` (cabeça `214d60a`), tentativa 1: 11 jobs success e 1 skipped, 2736 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49584123081` (`0926b9f`), tentativa 1, 11 jobs success e 1 skipped, 2736 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8573046941` success. Total do CI do PR = base do `main` (2724) + 12. O dono não respondeu às perguntas 1 e 2 antes do merge (seguem na B-168). Sobras nas linhas B-168, B-169, B-171 e B-172 do plano |
