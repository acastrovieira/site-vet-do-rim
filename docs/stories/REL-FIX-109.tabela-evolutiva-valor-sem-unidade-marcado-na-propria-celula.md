# REL-FIX-109 — Tabela evolutiva da ficha do paciente: o valor sem unidade registrada passa a ser marcado na própria célula, em vez de aparecer sob a unidade dos outros exames

**Status:** Draft (2026-12-15)
**Tipo:** correção de tela (SDC), com texto novo para o usuário · **Data:** 2026-12-15
**Origem:** item **B-54** de `docs/plano-conclusao-2026-12.md:114` (linha que começa com `| B-54 |`); origem da pergunta: validação da `LAB-FIX-012` (D1). Reproduzido pelo `@po` em 2026-12-06 (renderização estática, dados sintéticos).
**Decisão do dono (médico veterinário), escrita por ele em 2026-12-15, literal:** "B-54: quando o valor vier sem unidade, marcar na própria célula, em vez de mostrar sob a unidade dos outros exames." É a única decisão do dono que esta story tem; o resto vira pergunta (abaixo) ou decisão do `@po`.
**Executor:** `@dev` · **Gate:** `@qa` · **Texto novo:** passa pelo `@ux-design-expert` **antes** da implementação (regra do plano: nenhum texto novo sem ele) · **Estimativa:** 0,25 d (a do plano; palpite, não medido)
**Dependência:** nenhuma (a linha diz "independente da `LAB-FIX-012`"). A B-134 (conversão para mg/dL) **não resolve** esta linha: valor sem unidade registrada não pode ser convertido, e esta story **não converte nem presume unidade**.
**Numeração:** `REL-FIX-109` indicada pelo orquestrador. Linha nova do plano só se o `@po` cortar (D1 abaixo): **B-168** (combinado: B-168 em diante).
**Sem banco, sem migration, sem E2E, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda um componente (`web/src/components/lab/LabEvolutionTable.tsx`) e ganha um arquivo de teste novo. A exportação, `transform-laudo-data.ts` e `canonical-observation.ts` **não mudam**.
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
| (Opcional, D3) nada além do acima | A tendência (`:277-279`; `observationsHaveComparableUnits`, `detectTrend`): sem mudança; sem unidade em algum valor, continua sem setinha |
| | Exportação (`export-csv.ts`, `export-xlsx.ts`, `export-format.ts`, rota `api/lab/export`): sem alteração (AC3) |
| | `transform-laudo-data.ts` e `canonical-observation.ts`: sem alteração; nenhuma conversão, nenhuma unidade presumida, nenhum valor clínico |
| | Marca de fora da faixa (bolinha e "Acima/Abaixo da referência: "), classes de cor, `aria-expanded`, `especie`, ordenação e filtro `isLaudoInEvolution` |

## Desenho (proposta do `@sm`; "Decisões abertas para o `@po`" prevalecem)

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

1. **AC1 (teste que falha antes e passa depois; valor sem unidade ao lado de outro com unidade).** Teste novo em `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` (nome proposto), com `carregarTsx`/`renderizar` e dados sintéticos: dois laudos concluídos, creatinina 2,1 com `unidades: { creatinina: 'mg/dL' }` e creatinina 177 sem `unidades`. Afirma, no HTML da linha da creatinina, que (a) a célula do 177 **contém** o texto visível da marca e o texto para leitor de tela (os do `@ux-design-expert`), (b) a célula do 2,1 **não** contém a marca, (c) a coluna "Unidade" continua mostrando `mg/dL`. **Falha antes da mudança e passa depois** (conferido em cópia, `git archive` fora da árvore: com o componente de `ae9b8ed` o teste cai em (a)).
2. **AC2 (linha com unidades iguais, sem mudança).** Teste novo no mesmo arquivo: dois laudos com `mg/dL` e valores 2,1 e 1,8 (sintéticos); o HTML da linha **não** contém a marca; e uma comparação de igualdade do HTML da linha com a forma de hoje (esperado literal escrito à mão, não gerado pelo componente). Mais um caso: unidades diferentes entre si, todas registradas (`mg/dL` e `µmol/L`): coluna `varia`, nenhuma marca.
3. **AC3 (exportação sem alteração).** Nenhum arquivo de exportação aparece no `git diff` (`export-csv.ts`, `export-xlsx.ts`, `export-format.ts`, `app/api/lab/export/**`), e os testes de exportação existentes passam sem edição. O teste novo inclui o caso sintético com `LINHA_CSV_SEM_UNIDADES` (`support/laudo-items-nao-lista.ts:99`) apenas como controle de leitura, sem editar o suporte.
4. **AC4 (tendência como está).** Teste novo: na linha do AC1 a tendência continua sem ícone (`insuficiente`); numa linha com unidades iguais e dois valores, o ícone e o texto "Subindo"/"Descendo"/"Estável" continuam iguais aos de hoje.
5. **AC5 (valor nulo e linha sem nenhuma unidade).** Teste novo: valor nulo (célula "—") não recebe a marca; linha em que nenhum valor tem unidade (coluna "—") **não** recebe marca nas células (D1; se o `@po` decidir o contrário, o AC muda junto).
6. **AC6 (as três formas de "sem unidade").** Teste novo cobre `unit` ausente, `null` e `''` (como o código do filtro `:264`); mesmo resultado nas três. Unidade em branco só com espaços: conforme D2.
7. **AC7 (acessibilidade).** A marca tem texto **visível** e texto para leitor de tela (`sr-only`); a informação não depende de cor nem de símbolo; o teste afirma o texto, não a classe de cor. Os textos exatos vêm do `@ux-design-expert` (tarefa 1).
8. **AC8 (nada removido, pulado nem afrouxado).** Nenhum teste existente editado, pulado ou afrouxado; guardrails de `ui-e-textos.test.ts:390-407` e demais seguem verdes sem edição.
9. **AC9 (sem PII, sem invisíveis, sem valor clínico).** Só dados sintéticos; sem caractere Cf, Zs fora de U+0020 nem CR nos arquivos tocados; nenhum valor clínico, unidade ou fator de conversão escrito na story ou no código além dos já presentes no suporte de teste (`mg/dL`, `2,1`).
10. **AC10 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (base + testes novos; "Piso de cobertura: OK.") e `npm run check:migrations` verdes; `git status --porcelain` limpo.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante (em cópia fora da árvore) | Resultado esperado |
|---|---|---|
| M1 | Marca sempre ligada (`semUnidade = true`) | AC2 cai (marca em linha com unidades iguais) |
| M2 | Marca nunca ligada (componente de hoje) | AC1 cai |
| M3 | Marca em valor nulo (tirar `v.value !== null`) | AC5 cai |
| M4 | Marca na célula errada (a do outro laudo) | AC1 (b) cai |
| M5 | Marca só em `unit === undefined` (esquece `null` e `''`) | AC6 cai |
| M6 | Texto só na classe de cor, sem texto visível ou sem `sr-only` | AC7 cai |
| M7 | Tirar `laboratoryUnits.size > 0` | AC5 cai (se D1 = só com unidade nos outros) |
| M8 | Marcar também a coluna "Unidade" com `varia` quando falta unidade | AC1 (c) cai |

## Tarefas (ordem TDD)

- [ ] **`@ux-design-expert`:** fixar o texto visível, o texto para leitor de tela, a cor e o contraste (claro e escuro), a ordem de leitura com "Acima/Abaixo da referência: " e se a legenda ganha uma linha. **Sem isso, o `@dev` não começa.** Registrar na story, em "Textos fixados pelo `@ux-design-expert`".
- [ ] `@po` valida e decide D1 a D5; o dono responde a "Perguntas ao dono" (só as que o `@po` não puder fechar).
- [ ] `@dev`: ler `.claude/CLAUDE.md`, `web/AGENTS.md` e esta story; conferir a base (`npm test`, contagem).
- [ ] Vermelho: escrever `lab-evolucao-valor-sem-unidade.test.ts` (AC1 a AC7) e ver AC1, AC5-marca e AC6 caírem contra o componente de hoje.
- [ ] Verde: mudar `LabEvolutionTable.tsx` só em `CategorySection`, como no desenho.
- [ ] Mutantes M1 a M8, cada um sozinho em cópia `git archive`; registrar `falhou/total`.
- [ ] Rodar o gate da raiz (AC10); conferir `git diff --stat`: componente, teste novo e a story.
- [ ] Marcar as caixas, File List real, Dev Agent Record e Change Log.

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
| `web/src/components/lab/LabEvolutionTable.tsx` | marca na célula do valor sem unidade (só em `CategorySection`, depois de `:339`); eventual linha na legenda (`:187-208`), se o `@ux-design-expert` pedir |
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

(A preencher antes da implementação. Rascunho do `@sm` acima, no "Desenho".)

## Texto proposto para o plano

O `@sm` não edita o plano. Cada linha abaixo é **uma linha física, 6 colunas, 7 barras** (conferido por script), para o orquestrador colar.

**B-54 (substitui a linha inteira; o texto anterior da coluna "Tarefa" fica dentro dela):**

```
| B-54 | **Decisão do dono em 2026-12-15: marcar o valor sem unidade na própria célula, em vez de mostrá-lo sob a unidade dos outros exames** (story `REL-FIX-109`, Draft; o texto da marca passa pelo `@ux-design-expert` antes do código; o `@po` valida D1 a D5 e o dono responde às duas perguntas da story). **Implementada pela REL-FIX-109 (PR {PR}, merge {merge}, CI {CI}).** Texto anterior da linha: Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:262-276`): a coluna "Unidade" é uma por linha e é montada só com os valores que têm unidade própria; um valor **sem unidade registrada** (laudo concluído sem `unidades` e sem evidência local, e, depois da `LAB-FIX-012`, laudo com `extracao_local` ilegível) aparece na mesma linha **sob a unidade dos outros exames**. Reproduzido pelo `@po` em 2026-12-06 por renderização estática com dados sintéticos: creatinina 2,1 mg/dL num exame e 177 sem unidade noutro → a coluna mostra "mg/dL" para a linha; a tendência some (correto), a unidade não. A leitura local grava o número como impresso, sem conversão (aceita µmol/L). A exportação não tem o problema (unidade por linha do CSV). Precedente: `ITER-001`, item 7 (o PDF da planilha gratuita não afirma unidade única quando ela varia). Pergunta ao dono: deixar como está, mostrar "varia" ou "—" na coluna quando algum valor da linha não tem unidade, ou marcar na própria célula o valor sem unidade (origem: validação da `LAB-FIX-012`, D1). D11 da `ITER-001` (2026-12-13): "CONVERSÃO DE µmol/L em mg/dL ANTES DE COLOCAR NA TABELA E FAZER AS ANALISES", implementada na B-134; ela não resolve esta linha, porque valor sem unidade registrada não pode ser convertido. | Dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | — (independente da `LAB-FIX-012`) | 0,25 d | Decisão do dono registrada por escrito; se a tela mudar, teste que falha antes e passa depois com um valor sem unidade ao lado de outro com unidade, e linha com todas as unidades iguais sem mudança; exportação sem alteração; `lint`, `typecheck` e `test` verdes |
```

**B-168 (linha nova, condicional: só se o `@po` cortar a D1; se não cortar, nenhuma linha nova):**

```
| B-168 | Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx`), continuação da B-54 (`REL-FIX-109`): a marca "sem unidade" também na célula do valor quando **nenhum** valor da linha tem unidade (a coluna "Unidade" mostra "—"). Só existe se o `@po` cortar a D1 da `REL-FIX-109`; depende da resposta do dono à pergunta 1 dela (hoje sem decisão). Baixa prioridade | Dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | B-54 (REL-FIX-109) | 0,1 d (palpite, não medido) | resposta do dono registrada por escrito; teste que falha antes e passa depois com linha sem nenhuma unidade; texto do `@ux-design-expert`; `lint`, `typecheck` e `test` verdes |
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

(A preencher na validação.)

## Dev Agent Record

(A preencher pelo `@dev`.)

## QA Results

(A preencher pelo `@qa`.)

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft do `@sm` (River), a partir da decisão do dono do mesmo dia |
