# REL-FIX-062 — Exportação do `/lab` (CSV e XLSX) escreve o rótulo da espécie ("Cão", "Gato", "Suíno"), não o valor cru do banco

**Status:** Done (2026-12-09; mesclada pelo PR #130, merge `5028aa6`; gate do `@qa` PASS; CI do PR: run `48300613638` (`pull_request`, cabeça `36c7a51`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2228 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. COND-RF62-02, o dono abrir um arquivo exportado no Excel ou no LibreOffice, pendente.)
**Tipo:** mudança de comportamento do arquivo exportado, um ponto na rota, mais testes (SDC) · **Data:** 2026-12-09
**Base da medição:** `main` em `e450a74` (Node 22.23.5, `typescript` 5.9.3, `web/node_modules` da árvore): `npm test` **2211/2211**, "Piso de cobertura: OK." (33 s, cópia de `git archive HEAD` fora da árvore).
**Origem:** item **B-105** de `docs/plano-conclusao-2026-12.md:157` (origem: `REL-FIX-050`, D6 do `@po`).
**Executor:** `@dev` (rota e testes) e `@qa` (mutantes e gate) · **Estimativa:** **0,25 d** (a da linha B-105, mantida pelo `@po` na D6; palpite, não medido).
**Dependência:** B-47 (`REL-FIX-050`) e B-110 (`REL-FIX-054`), ambas mescladas no `main` (`e450a74`). Nenhuma outra.
**Numeração:** `REL-FIX-062` indicada pelo orquestrador. Sem linha nova no plano.
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores). Sem banco, sem migration, sem rota nova, sem texto novo na tela.

## Decisão do dono (escrita; a pergunta da linha B-105 está respondida)

Em **2026-12-08** o dono respondeu à pergunta da linha B-105 ("alguma planilha sua depende do valor cru?"): **"105 pode ser assim"**. Registro: nenhuma planilha dele depende do valor cru; a exportação passa a sair com o **rótulo do `/lab`** ("Cão", "Gato" etc., o `especieLabel` de `web/src/lib/lab/especie-paciente.ts`). **Não** muda o texto gravado no resultado do laudo (`results-local`, `exames-manuais`) nem `reference-values.ts`. Esta decisão é pressuposto da story; o `@po` só a confere.

## Problema

### Em linguagem simples (para o dono)

Na tela do `/lab` a espécie aparece como "Cão", "Gato", "Suíno", "Réptil". No arquivo que se baixa pelo botão de exportação (CSV e Excel) a coluna "Espécie" sai como o banco guarda: `canino`, `felino`, `suino`, `reptil`, tudo minúsculo e sem acento. Quem abre a planilha vê um texto diferente do da tela. Como você disse que nenhuma planilha sua depende do valor cru, o arquivo passa a sair com o mesmo texto da tela. Nada muda no que o sistema grava, nem nas faixas de referência, nem no resultado do laudo.

### No código (conferido em `e450a74`)

- `web/src/app/api/lab/export/route.ts:189` (a linha diz 187; mudou): `especie: pet.especie,` monta cada `ExamItem` com o valor cru da consulta `select('nome, especie')` (linha 102). O `ExamItem.especie` é `string` (`web/src/lib/lab/export-format.ts:23`).
- `web/src/lib/lab/export-csv.ts:45` escreve `item.especie` na coluna "Espécie" (9ª) sem tocar; `web/src/lib/lab/export-xlsx.ts:60` faz `ss(item.especie)` na mesma coluna. Os dois só repassam o que a rota monta; nenhum outro código lê `item.especie` (varredura de `web/src/lib/lab/export*.ts` e da rota).
- `web/src/lib/lab/especie-paciente.ts` já tem o mapa único (`ESPECIE_PACIENTE_ROTULOS`) e `especieLabel(valor)`: valor do enum vira o rótulo curto; fora do enum sai como veio com a primeira letra maiúscula; ausente, vazio ou só espaços vira "—"; a consulta usa `Object.hasOwn`. O cabeçalho do módulo (linhas 1 a 11) diz hoje que ele **não** serve para "montar arquivo exportado": passa a ser falso.
- `pets.especie` é `text NOT NULL` (`supabase/migrations/20260531000000_full_schema_setup.sql:91`), com limite de 32 caracteres e enum nas rotas e na função SQL; linhas legadas fora do enum são possíveis (não conferido em produção).

## Reprodução por execução (2026-12-09, Node 22.23.5, `e450a74`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b105/` (`probes/`, `probe-hoje.txt`, `probe-proto-a.txt`, `res-base.txt`, `res-proto-a.txt`; fora do repositório, não versionados). Tudo em **cópia** de `git archive HEAD` fora da árvore, `web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada; cópia apagada ao fim.

### 1. O que a rota escreve hoje, valor a valor

Sonda de teste na cópia: o harness de rota de `tests/unit/support/route-test-harness.ts` (o mesmo de `lab-export-output.test.ts`), um paciente por valor, um laudo com creatinina, `GET /api/lab/export` em CSV e em XLSX; lida a coluna "Espécie" (a terceira de trás para frente no CSV; a célula `I2` e a string compartilhada no XLSX).

| `pets.especie` | CSV hoje | XLSX hoje | CSV e XLSX com o desenho (protótipo) |
|---|---|---|---|
| `canino` | `canino` | `canino` | `Cão` |
| `felino` | `felino` | `felino` | `Gato` |
| `equino` | `equino` | `equino` | `Equino` |
| `bovino` | `bovino` | `bovino` | `Bovino` |
| `suino` | `suino` | `suino` | `Suíno` |
| `ave` | `ave` | `ave` | `Ave` |
| `roedor` | `roedor` | `roedor` | `Roedor` |
| `reptil` | `reptil` | `reptil` | `Réptil` |
| `outro` | `outro` | `outro` | `Outro` |
| `Canino` (fora do enum) | `Canino` | `Canino` | `Canino` |
| `cao` (fora do enum) | `cao` | `cao` | `Cao` |
| (vazio) | vazio | vazio | `—` |
| `  ` (só espaços) | `  ` | `  ` | `—` |
| `constructor` | `constructor` | `constructor` | `Constructor` |

**Leitura:** o problema da linha B-105 está reproduzido para os nove valores, nos dois formatos. Com o desenho, CSV e XLSX saem iguais entre si e iguais ao `especieLabel` (os nove esperados conferem com os da `REL-FIX-054`: "Cão" e "Gato", não "Canino" e "Felino"). O valor `constructor` não acha membro herdado (`Object.hasOwn`).

### 2. O protótipo e o que ele quebra

Protótipo (cópia, **não é a entrega**): em `route.ts`, `import { especieLabel } from '@/lib/lab/especie-paciente'` e `especie: especieLabel(pet.especie),`. `export-csv.ts`, `export-xlsx.ts` e `export-format.ts` sem edição.

- `npm test` completo: **2205/2211**, 6 vermelhos, todos legítimos (testes que fixavam o valor cru): `export capturado (CSV)` e `export capturado (XLSX)` (`lab-export-output.test.ts`); `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista...` (`api-handlers-lab.test.ts`, por `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` de `tests/unit/support/laudo-items-nao-lista.ts`, com `canino`); e três do guardrail `especie-paciente.test.ts`: `AC5/AC10: só o formulário e as cinco telas importam o módulo de espécie` (linha 413), `AC10: results-local e exames-manuais gravam o valor cru; a exportação escreve o valor cru` (linha 1038) e `AC10: rotas, exportação, referência e leitura local não usam o rótulo` (linha 1044).
- `eslint` da rota 0, `tsc --noEmit` 0. `lab-export-selection`, `lab-export-download*`, `guardrails/rotas-e-autorizacao`, `guardrails/exportacao-download`, `guardrails/inventario-handlers-de-rota` seguem verdes.
- **Só a coluna muda.** A rota com o rótulo produz, byte a byte (CSV) e entrada a entrada (XLSX), o mesmo que `buildCsv` e `buildXlsx` com os mesmos itens e `especie: 'Gato'`; os hashes de hoje, com `'felino'`, continuam batendo nos construtores. No XLSX só `xl/sharedStrings.xml` muda; `xl/worksheets/sheet1.xml` fica igual (`b2a37657...`), porque o índice da string não muda. Hashes novos medidos para a fixture de `lab-export-output.test.ts` (laudos A e B, sem truncamento): CSV `7ea23c29f6cab24082de2424e067c239c148120aa9b3e5c5dae9964264df7bb9`, `sharedStrings.xml` `a8599642cd89d55fc17161f8f2b443e5d3799c8f64b425f860d40040004648a1`. Os hashes das variantes truncadas (`csvTruncated`, `xlsxTruncated`) **não** foram medidos: o `@dev` os recaptura (T3).

### 3. O guardrail `especie-paciente.test.ts` precisa reconhecer o novo uso? **Sim.**

Medido: com o uso novo na rota, o guardrail dá 3 vermelhos (acima) e o arquivo inteiro passa a dizer o contrário do que a decisão do dono manda. O guardrail conta usos permitidos de `especieLabel` e hoje proíbe a exportação de usá-lo. O que precisa mudar (e **só** isto: três ajustes, mais o item 4 que fica como está), sem afrouxar o resto:

1. `AC10: results-local e exames-manuais gravam o valor cru; a exportação escreve o valor cru`: a linha da exportação passa a esperar exatamente uma ocorrência de `especie: especieLabel(pet.especie),` (e zero de `especie: pet.especie,`) em `EXPORTACAO`; as duas de `species: pet.especie,` (`results-local`, `exames-manuais`) ficam como estão, com o nome e a mensagem corrigidos.
2. `AC10: rotas, exportação, referência e leitura local não usam o rótulo`: tira da varredura só `EXPORTACAO`; o resto (as demais rotas de `src/app/api/`, `src/lib/lab/export-*.ts`, `local-extraction/`, `reference-values.ts`, `components/ferramentas/`) continua proibido de importar o módulo ou chamar `especieLabel`. A guarda `foraDeEscopo.length > 20` segue.
3. `AC5/AC10: só o formulário e as cinco telas importam o módulo de espécie`: o conjunto de importadores e o de arquivos com chamada `especieLabel(` ganham `EXPORTACAO` (e só ele); o nome do teste deixa de dizer "as cinco telas". A contagem exata em `EXPORTACAO` é **1** chamada e o import é exatamente `import { especieLabel } from '@/lib/lab/especie-paciente'`. `USOS` (que exige `especieLabel(pet.especie)` nas telas) **não** recebe a rota: a rota usa o mesmo texto `especieLabel(pet.especie)`, mas fora do `/lab`; o `@dev` escolhe uma tabela própria para a rota.
4. Testes de varredura do `/lab` (valor cru de `especie` só como argumento de `especieLabel`, `labFiles`) **não** mudam: a rota está fora de `labFiles`.

Sem isso, o guardrail ou fica vermelho (se a rota importa) ou passa a proibir a decisão do dono (se alguém o desliga).

### 4. Mutantes medidos (ver "Mutantes que `@dev` e `@qa` devem matar")

Medidos em cópia com uma **sonda substituta** (não é o teste da entrega): os nove valores com esperado escrito à mão, nos dois formatos, via rota. Protótipo: 14 de 14 (sonda corrigida). Cada mutante M1 a M8 aplicado sozinho dá vermelho; M10 a M14 medidos sobre o `main` com o guardrail de **hoje** (vermelho: o guardrail novo precisa **manter** esses vermelhos).

## Valor

O arquivo exportado fala a mesma língua da tela: quem abre a planilha vê "Cão", "Gato", "Suíno", "Réptil", não `canino`, `suino`. Nada muda no que se grava nem na referência clínica. Risco baixo, mudança num ponto de uma rota.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**Um ponto só, na rota.** `route.ts` importa `especieLabel` de `@/lib/lab/especie-paciente` e monta `especie: especieLabel(pet.especie),`. Os construtores `buildCsv` e `buildXlsx` continuam repassando `item.especie` sem mapear (um único mapeamento; CSV e XLSX saem iguais por construção). A consulta `select('nome, especie')` e o nome do arquivo não mudam. Em `export-format.ts` entra um comentário de uma linha no campo `especie` ("rótulo de exibição do `/lab`, já mapeado; não é o valor gravado"), sem mudar o tipo.

**Por que na rota e não nos construtores** (alternativa na D1): (i) um ponto só (um uso novo a guardar, não dois); (ii) os testes diretos dos construtores com `'felino'` seguem valendo sem recaptura; (iii) o teste da rota já cobre CSV e XLSX. Custo: o `ExamItem.especie` passa a carregar o rótulo, o que o comentário e o teste de "construtor não mapeia" (AC5) deixam explícito.

**Tratamento do valor ausente ou fora do enum:** o do `especieLabel` (D2): vazio ou só espaços vira "—" (hoje sairia vazio); fora do enum sai com a primeira letra maiúscula. O CSV continua passando todo texto por `escapeCsvCell`; "—" e os rótulos não começam por caractere de fórmula.

**Texto do módulo:** o cabeçalho de `especie-paciente.ts` troca "nem montar arquivo exportado" por "a exportação do `/lab` usa o rótulo só no arquivo (REL-FIX-062); gravar dado e escolher referência clínica seguem com o valor cru". Só comentário.

## Critérios de Aceitação

Todos testáveis por unidade (`node:test`), sem navegador. Esperados escritos à mão, com acento por escape (`ã`, `í`, `é`) nos arquivos de teste. Entrada de cada teste: `pets.especie` com o valor cru do enum e `GET /api/lab/export` pelo harness de rota.

1. **AC1 — CSV com os nove valores.** Para cada um dos nove valores do enum (`canino`, `felino`, `equino`, `bovino`, `suino`, `ave`, `roedor`, `reptil`, `outro`), a coluna "Espécie" do CSV é, nesta ordem, `Cão`, `Gato`, `Equino`, `Bovino`, `Suíno`, `Ave`, `Roedor`, `Réptil`, `Outro` (esperado escrito à mão, não derivado de `ESPECIE_PACIENTE_ROTULOS`). O cabeçalho da coluna segue "Espécie". Em **todas** as linhas de dados, não só na primeira.
2. **AC2 — XLSX com os nove valores.** O mesmo, na célula da coluna "Espécie" (a `I`) de cada linha de dados, lida pela string compartilhada.
3. **AC3 — fora do enum e ausente.** `Canino` sai `Canino`; `cao` sai `Cao`; vazio e só espaços saem `—`; `constructor` sai `Constructor` (sem 500, sem membro herdado), nos dois formatos. (Decisão D2.)
4. **AC4 — só a coluna muda.** Cabeçalho, BOM do CSV, demais colunas, ordem das linhas, nome do arquivo, cabeçalhos HTTP e aviso de arquivo parcial iguais aos de hoje. Os hashes **da rota** em `lab-export-output.test.ts` passam a ser os medidos pelo `@po` (C2): `csv` `7ea23c29f6cab24082de2424e067c239c148120aa9b3e5c5dae9964264df7bb9`, `csvTruncated` `2f7cf8d27c6b69e0f045727710f501c88af65c2cfeb161708ffcb92ca2507c64`, `xl/sharedStrings.xml` de `xlsx` `a8599642cd89d55fc17161f8f2b443e5d3799c8f64b425f860d40040004648a1` e de `xlsxTruncated` `4a9a922c6f68cb3fc90df2b982dd4fcee5bd06744885b274be672edac9f3d96d`; as outras cinco entradas do XLSX, inclusive `sheet1.xml`, ficam com o hash de hoje (nesta fixture; com espécie vazia o `sheet1.xml` também muda, ver C2). Os testes diretos dos construtores seguem com `'felino'` e os hashes de hoje (`CAPTURED` sem mudança); os da rota ficam numa constante própria, sem `export`. O `@dev` prova no Dev Agent Record que a recaptura difere do hash antigo **só** na coluna "Espécie" (por exemplo, `buildCsv` e `buildXlsx` com os mesmos itens e `especie: 'Gato'` produzem os bytes novos, e com `'felino'` os antigos).
5. **AC5 — os construtores não mapeiam.** `buildCsv` e `buildXlsx`, chamados direto com `especie: 'felino'`, escrevem `felino` (repassam o valor recebido); `export-csv.ts`, `export-xlsx.ts` e `export-format.ts` não importam `especie-paciente` (mapeamento duplicado é idempotente e esconderia o erro). O guardrail do AC7 também prende isso.
6. **AC6 — o valor gravado e a referência não mudam.** `results-local` e `exames-manuais` seguem com `species: pet.especie,` (uma ocorrência cada); `reference-values.ts` e `web/src/app/api/pets/**` sem diff e sem import do módulo; a consulta da rota segue `select('nome, especie')`. `git diff --stat` fora da File List: zero.
7. **AC7 — o guardrail reconhece o novo uso, sem afrouxar o resto.** Os três ajustes da seção 3 da "Reprodução" (itens 1 a 3), **com o item 2 trocado pela C1 do `@po`** (a rota **fica** na varredura "fora de escopo"; só o import exato e a linha `especie: especieLabel(pet.especie),` são descontados, uma vez cada), e o item 4 (varredura do `/lab`) sem mudança; em especial: M10 a M14 e M19 a M21 seguem vermelhos com o guardrail novo.
8. **AC8 — testes de hoje reescritos sem perder força.** Os seis vermelhos do protótipo são reescritos por mudança de **esperado** (valor cru vira rótulo), não por afrouxamento: cada um continua comparando texto exato (hash ou linha inteira), nunca `includes` de trecho solto. O `@dev` aponta no Dev Agent Record cada asserção reescrita, com antes e depois. As fixtures de entrada (`pets.especie: 'felino'`, `'canino'`) **não** mudam: o valor cru entra, o rótulo sai.
9. **AC9 — comentários.** O cabeçalho de `especie-paciente.ts` não diz mais que o módulo não serve para a exportação, e cita a exportação como único uso fora do `/lab`; o comentário de `ExamItem.especie` diz que é rótulo.
10. **AC10 — verde e higiene.** Com o código novo: `npm test` = **2211 + testes novos** (o `@dev` registra o número real), "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` verdes; nenhum não ASCII literal fora de comentário nos arquivos de teste novos e editados (acentos por escape; se `support/laudo-items-nao-lista.ts` já tem literal, seguir o estilo dele); sem emoji; sem PII (só valores sintéticos); `guardrails-sem-import.test.ts` verde.

## Mutantes que `@dev` e `@qa` devem matar

"Medido" = aplicado sozinho em cópia de `e450a74` com o protótipo e a **sonda substituta** (item 4 da "Reprodução"); "dedução" = não medido. Todos devem deixar ≥ 1 teste vermelho com a entrega; o `@qa` refaz com `npm test` completo.

| # | Mutante (em cópia) | Mata o quê | Estado |
|---|---|---|---|
| M1 | Rota volta a `especie: pet.especie,` | AC1, AC2 | medido: 9 vermelhos (os nove valores) |
| M2 | `especieLabel` devolve `.completo` no lugar de `.curto` (equino sai "Equino (Cavalo)") | AC1, AC2 (só os nove valores pegam: `Cão` é igual nos dois) | medido: vermelho em equino, bovino e suíno |
| M3 | Rota capitaliza o cru (`Canino`, `Suino`) | AC1, AC2 | medido |
| M4 | Rótulo sem acento (`Suino`, `Reptil`) | AC1, AC2 | medido |
| M5 | Rota em caixa alta (`CAO`, `GATO`) | AC1, AC2 | medido |
| M6 | Mapa com "Felino" no lugar de "Gato" (ou "Canino" no lugar de "Cão") | AC1, AC2, e o teste do módulo | medido |
| M7 | Rota crua e só `buildCsv` rotula | AC2 (XLSX cru) e AC5 | medido: vermelho no XLSX |
| M8 | Rota crua e só `buildXlsx` rotula | AC1 (CSV cru) e AC5 | medido: vermelho no CSV |
| M9 | Rota rotula **e** um construtor rotula de novo (mapeamento duplo, idempotente) | AC5 (construtor repassa `felino`) e o guardrail (`export-*.ts` fora do escopo) | dedução (variante M13 medida no guardrail de hoje) |
| M10 | `results-local` grava `especieLabel(pet.especie)` em `species` | AC6 e o guardrail AC10 (a linha de `species: pet.especie,`) | medido com o guardrail de **hoje**: 3 vermelhos; deve seguir vermelho |
| M11 | `exames-manuais` grava `especieLabel(pet.especie)` | idem | medido com o guardrail de hoje: 3 vermelhos |
| M12 | `reference-values.ts` importa o módulo | guardrail "rotas, exportação, referência..." (D6 do `@po` da `REL-FIX-050`) | medido com o guardrail de hoje: 2 vermelhos |
| M13 | `export-csv.ts` importa e chama `especieLabel` | AC5 e o guardrail (`export-*.ts` fora do escopo) | medido com o guardrail de hoje: 2 vermelhos |
| M14 | Outra rota de `src/app/api/` (por exemplo `pets/route.ts`) importa o módulo | guardrail do item 2 (só `EXPORTACAO` sai da varredura) | medido com o guardrail de hoje: 2 vermelhos |
| M15 | Valor vazio sai vazio no lugar de `—` | AC3 | dedução |
| M16 | Rótulo só na primeira linha de dados (ou só no primeiro laudo) | AC1, AC2 (todas as linhas; fixture com dois laudos) | dedução |
| M17 | Consulta da rota passa a `select('nome')` sem `especie`, ou o rótulo é calculado de outro campo | AC1, AC2 | dedução |
| M19 | Rota ganha um segundo import, `import { ESPECIE_PACIENTE_ROTULOS } from '@/lib/lab/especie-paciente'`, e usa o mapa (por exemplo `.completo` no nome do arquivo) | guardrail (C1: a rota segue na varredura; o resto do arquivo não pode citar o módulo) | medido pelo `@po` só no guardrail: **vivo** com o item 2 do `@sm` (0 vermelhos), vermelho com a C1 (1) |
| M20 | Idem com `ESPECIES_PACIENTE` | idem | medido pelo `@po`: vivo com o item 2 do `@sm`, vermelho com a C1 (1) |
| M21 | Rota chama `especieLabel` uma segunda vez (por exemplo no nome do arquivo) | guardrail (contagem exata 1 na rota) | medido pelo `@po`: vermelho com o item 2 do `@sm` (1) e com a C1 (2) |
| M18 | Recaptura "cega" dos hashes: colar o hash novo sem a prova de que só a coluna mudou | AC4 (o Dev Agent Record mostra a prova) | revisão do `@qa`, não é teste automático |

**Reduções do próprio teste** que o `@qa` deve refazer: trocar um esperado dos nove (por exemplo `Réptil` por `Reptil`) deve deixar o teste vermelho; remover o laço dos nove valores deixando só `felino` deve ser pego pela revisão (M2 e M4 sobrevivem com `felino` só).

## Tarefas (ordem TDD)

- [x] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` (2211/2211 em `e450a74`), `lint` e `typecheck` verdes como linha de base. Registrar `main` e a contagem.
- [x] **T1 Vermelho (testes novos).** Escrever o teste novo (sugestão: `web/tests/unit/lab-export-especie.test.ts`, com o harness de `lab-export-output.test.ts`: `register('./support/route-module-hooks.mjs', import.meta.url)`, `setupClinical`, `getRequest`, e a injeção de `require` do `adm-zip` para o XLSX) com AC1, AC2, AC3 e AC5, e ver os testes de rota vermelhos contra o código de hoje, **pelo motivo certo** (a coluna sai `canino`, não erro de harness). O de AC5 (construtor repassa) passa hoje e continua passando.
- [x] **T2 Rota.** Em `route.ts`: import de `especieLabel` e `especie: especieLabel(pet.especie),`. Comentário de uma linha em `ExamItem.especie`. Verde nos testes novos.
- [x] **T3 Reescrever os testes que fixavam o cru (AC4, AC8).** `lab-export-output.test.ts`: as cinco linhas de leitura humana (`felino,` vira `Gato,`) e os hashes **da rota** (`csv`, `csvTruncated` e `sharedStrings` de `xlsx` e de `xlsxTruncated`, os do AC4) numa constante própria sem `export`, com a prova da coluna única no Dev Agent Record; os testes diretos dos construtores seguem com `'felino'` e `CAPTURED` sem mudança (a fixture `ROUTE_ITEMS` deixa de ser "os itens que a rota monta": ajustar o comentário e o do cabeçalho do arquivo, que diz que os mesmos hashes valem para a rota e para os construtores). `support/laudo-items-nao-lista.ts`: `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` com `Cão` no lugar de `canino` (o paciente da fixture segue `canino`).
- [x] **T4 Guardrail (AC7).** Os ajustes 1 e 3 da seção 3 da "Reprodução" e a C1 do `@po` no lugar do ajuste 2, em `especie-paciente.test.ts`, com autoteste do que for lógica nova (o desconto do texto permitido: some uma vez, e um segundo import ou uma segunda chamada sobram). Conferir que M10 a M14 e M19 a M21 seguem vermelhos.
- [x] **T5 Comentários (AC9).** Cabeçalho de `especie-paciente.ts`; comentário de `ExamItem.especie`. Só comentário (`git diff` sem linha de código no módulo).
- [x] **T6 Verde.** `npm test` (2211 + novos), piso OK; `lint` e `typecheck` verdes; `git diff --stat` só nos arquivos da File List.
- [x] **T7 Vermelho contra mutantes (AC6, AC7).** M1 a M17 e M19 a M21, um por vez em cópia, `npm test` completo; registrar quantos casos falham em cada; restaurar e conferir com `cmp`.
- [x] **T8 Higiene (AC10).** Sem não ASCII literal fora de comentário nos testes; sem `export` novo em teste; `guardrails-sem-import.test.ts` verde.
- [x] **T9** (parte do `@dev`; o gate é do `@qa`) `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Planilha de terceiros.** O dono diz que nenhuma planilha **dele** depende do valor cru; o que um veterinário da clínica fez com o arquivo (filtro por `canino`, tabela dinâmica) não está no que o dono respondeu. A coluna muda de `canino` para `Cão`: quem já tem fórmula sobre o texto antigo quebra. Aceito pelo dono; o `@po` decide se o texto de entrega avisa (D4).
- **R2. Arquivos antigos e novos misturados.** Duas exportações, uma de antes e outra de depois, têm texto diferente na mesma coluna. Sem migração; não há dado a migrar (é só arquivo).
- **R3. Recaptura dos hashes.** Colar o hash novo sem prova esconde uma mudança que não seja só a coluna (M18). Mitigado pela prova do AC4.
- **R4. Valor fora do enum.** Linha legada (`Canino`, `cao`) sai capitalizada ("Cao"), o que pode parecer erro; o enum das rotas e da função SQL impede novas. Não conferido em produção (D2).
- **R5. Guardrail afrouxado demais.** Ao liberar a rota, tirar mais do que `EXPORTACAO` da varredura (por exemplo todo `src/app/api/`) deixa M10, M11 e M14 vivos. AC7 e M10 a M14 cobrem.
- **R6. Estimativa.** 0,25 d é palpite. O protótipo existe e mede 6 vermelhos legítimos; o trabalho é o teste novo (nove valores, dois formatos), a recaptura e o guardrail.

## Fora de escopo

- O texto gravado no resultado do laudo (`results-local`, `exames-manuais`), `reference-values.ts`, o enum, as rotas de `pets` e a função SQL `private.pet_payload_especie`.
- Mudar o mapa de rótulos (os nove textos são os da `REL-FIX-054`); mudar `ESPECIE_PACIENTE_ROTULOS`, `especieLabel` ou `ESPECIES_PACIENTE`.
- Nova coluna com o valor cru ao lado do rótulo (não pedida; D3).
- Outras colunas da exportação (Categoria, Parâmetro, Status), cabeçalhos, nome do arquivo, formatos novos.
- Migração, `supabase/`, `.aiox-core/`, plano e gates (o orquestrador edita a linha B-105).
- A planilha pública do Lab Free (tem o seu `species-label.ts`, da `REL-FIX-054`) e `marketing/ProductDemo.tsx`.
- Conferência no Excel, no LibreOffice ou no navegador (ver "Não conferido").

## Não conferido (registro do `@sm`)

- **Mutantes só com sonda substituta:** M1 a M8 e M10 a M14 rodaram no arquivo da sonda ou no arquivo do guardrail (`node --test`), não em `npm test` completo; M9 e M15 a M17 são dedução.
- **Hashes truncados:** `csvTruncated` e `xlsxTruncated` novos não medidos pelo `@sm`; **medidos pelo `@po`** (AC4, C2).
- **`lint` e `typecheck` do protótipo:** só da rota (`eslint` 0, `tsc --noEmit` 0 sobre a cópia inteira); os arquivos de teste novos não existem ainda.
- **Dados reais:** não se leu `pets.especie` em produção (nenhuma credencial de produção); linhas legadas fora do enum são possibilidade, não fato.
- **Abertura do arquivo no Excel e no LibreOffice** (acentuação do XLSX e do CSV com BOM): não aberto; o CSV já leva BOM (`U+FEFF`) e o XLSX é UTF-8, sem mudança de mecanismo, mas "Cão" e "Réptil" são os primeiros não ASCII nessa coluna.
- **Node 22.18.0 da CI**, CI do PR, `next build` e E2E: não rodados.
- **CodeRabbit** (só no WSL do dono), diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido: fora da missão da story; não executados.
- **`.aiox/accumulated-context.md`:** não existe no repositório; a coerência com as stories vizinhas foi feita pela leitura da `REL-FIX-050`, `054` e `060`.
- **Estimativa:** palpite, não medido.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` com 0 bytes.
2. **Tenancy por `clinic_id`:** a rota segue com `authorizeClinicalRoute` e a consulta de `pets` e de `laudos_pdf` filtrada por `clinic_id`; nada disso muda; a story não toca em autorização.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção:** só código e teste, local; nenhuma credencial; a mudança só chega a produção por PR, deploy e confirmação do dono (B-62).
7. **Sem PII em logs, eventos ou relatórios:** nenhum log novo; o rótulo da espécie não é dado pessoal; os testes usam valores sintéticos.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação vem de leitura, de execução em cópia, da decisão do dono ou está em "Não conferido"), Art. V (qualidade: testes com esperado à mão).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/app/api/lab/export/route.ts` | import de `especieLabel` e `especie: especieLabel(pet.especie),` (uma linha de código, um import) |
| `web/src/lib/lab/export-format.ts` | só comentário no campo `especie` de `ExamItem` |
| `web/src/lib/lab/especie-paciente.ts` | só comentário do cabeçalho (AC9) |
| `web/tests/unit/lab-export-especie.test.ts` | **novo**: AC1, AC2, AC3 e AC5 |
| `web/tests/unit/lab-export-output.test.ts` | linhas de leitura humana; constante nova (sem `export`) com os hashes da rota; `CAPTURED` e os testes diretos dos construtores sem mudança; comentários (AC4, AC8) |
| `web/tests/unit/support/laudo-items-nao-lista.ts` | `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` com `Cão` (AC8) |
| `web/tests/unit/guardrails/especie-paciente.test.ts` | ajustes 1 e 3 do `@sm` e a C1 do `@po` (AC7) |
| `docs/stories/REL-FIX-062.exportacao-do-lab-escreve-o-rotulo-da-especie.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-105 (quem edita é o orquestrador; ver "Texto proposto para o plano") |

**Sem mudança:** `web/src/lib/lab/export-csv.ts`, `web/src/lib/lab/export-xlsx.ts`, `web/src/lib/lab/reference-values.ts`, `web/src/app/api/laudos/[id]/results-local/route.ts`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`, `web/src/app/api/pets/**`, `web/tests/unit/especie-paciente.test.ts`, `supabase/`, `.aiox-core/`, `coverage-floor.json`, gates.

## Divergências entre a linha B-105 e o código (`e450a74`)

- A linha cita `route.ts:187`; em `e450a74` o ponto é a linha **189** (a rota ganhou linhas depois). `export-csv.ts:45` e `export-xlsx.ts:60` batem.
- A linha manda usar "o `especieLabel` da `REL-FIX-050`"; o mapa hoje é o da `REL-FIX-054` (B-110): "Cão" e "Gato" no lugar de "Canino" e "Felino". A decisão do dono de 2026-12-08 vem depois (e a B-110 deixou a exportação para esta story: "Não mudam: ... a exportação (B-105)"), então vale o mapa de hoje.
- A linha pede "teste do arquivo CSV e XLSX com os nove valores e esperado à mão": o desenho testa pela rota (CSV e XLSX), que é onde o mapeamento acontece; os construtores têm teste próprio de repasse (AC5).
- O guardrail `especie-paciente.test.ts` hoje fixa o contrário (AC10 da `REL-FIX-050`: "a exportação escreve o valor cru"); a linha não o cita. Entra no desenho (AC7).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Onde mapear.** Recomendado: **na rota**, um ponto (hashes diretos dos construtores intactos; um uso novo no guardrail). Alternativa: nos dois construtores, `especieLabel(item.especie)` (mais fiel a "só no arquivo exportado", mas dois pontos, recaptura também dos hashes diretos e dois usos a guardar).
- **D2. Valor ausente ou fora do enum.** Recomendado: o do `especieLabel` (`—` para vazio; primeira letra maiúscula para o resto). Alternativa: valor fora do enum sai cru (exigiria um teste de `Object.hasOwn` na rota e uma exceção ao mapa único).
- **D3. Valor cru junto.** Recomendado: **não** acrescentar coluna. Alternativa: coluna "Espécie (código)" no fim, para quem filtra por `canino` (muda cabeçalho e o formato do arquivo; o dono disse que não precisa).
- **D4. Aviso da mudança.** O dono respondeu só por si (R1). Recomendado: nenhum aviso na tela; uma frase no texto de entrega do PR. Alternativa: nota na tela de exportação (texto novo, sai do escopo).
- **D5. Comentário em `ExamItem.especie` e no cabeçalho do módulo.** Recomendado: ambos (AC9). Alternativa: só o do módulo; o campo seguiria com nome enganoso.
- **D6. Estimativa.** Recomendado: manter **0,25 d**. Alternativa: 0,4 d se o `@po` quiser M1 a M17 refeitos com `npm test` completo pelo `@dev`.

## Decisões do `@po` (2026-12-09; prevalecem sobre o desenho, os ACs e as tarefas do `@sm`)

Conferido por execução pelo `@po` em cópia de `git archive HEAD` (`26de57a`, com `web/` e `supabase/` iguais ao `main` `e450a74`), fora da árvore, `web/node_modules` por ligação simbólica, Node 22.23.5; cópia apagada ao fim. Sonda própria, não a do `@sm`.

**O que o `@po` conferiu**

- **Base:** `npm test` **2211/2211**, "Piso de cobertura: OK.".
- **Hoje e com o desenho, nos 14 valores** (os nove do enum, `Canino`, `cao`, vazio, só espaços e `constructor`), CSV e XLSX, **dois laudos e quatro linhas de dados** por valor: hoje a coluna sai com o valor cru em todas as linhas; com o desenho (import e uma linha na rota) sai o `especieLabel` em todas as linhas e nos dois formatos (tabela da seção 1 da "Reprodução" confirmada, inclusive `Cão`, `Gato`, `Suíno`, `Réptil`, `Cao`, `—` e `Constructor`). Comparação célula a célula com leitor de CSV que respeita aspas: **nenhuma outra célula muda**, cabeçalho da planilha e BOM iguais, cabeçalhos HTTP iguais nos dois formatos; no XLSX só `xl/sharedStrings.xml` muda nos valores que trocam de texto (em `Canino`, nada muda).
- **Achado:** com espécie vazia ou só espaços, o `xl/worksheets/sheet1.xml` **também** muda (o "—" já existe como string compartilhada da coluna Status e passa a ser reaproveitado). Não é defeito; só limita o "sheet1.xml fica igual" à fixture de `lab-export-output.test.ts` (C2).
- **Protótipo + `npm test` completo:** **2205/2211**, os mesmos 6 vermelhos que o `@sm` listou; `tsc --noEmit` 0; `eslint` da rota 0.
- **Hashes da rota com o rótulo** (fixture de `lab-export-output.test.ts`): `csv` `7ea23c29...` (o do `@sm`), `csvTruncated` `2f7cf8d2...`, `sharedStrings.xml` `a8599642...` (o do `@sm`) e truncado `4a9a922c...`; `sheet1.xml` e as outras quatro entradas iguais às de hoje nos dois. Os quatro conjuntos são **idênticos** aos de `buildCsv` e `buildXlsx` chamados com os mesmos itens e `especie: 'Gato'`: prova de que só a coluna muda (o modelo da prova do AC4).
- **Guardrail, dois ajustes comparados** (protótipo na rota, só o arquivo do guardrail, cada mutante sozinho): com os ajustes 1 a 3 do `@sm`, 44/44 e M10 a M14 vermelhos, mas **M19 e M20 vivos** (um segundo import de `ESPECIE_PACIENTE_ROTULOS` ou `ESPECIES_PACIENTE` na rota passa: a rota saiu da varredura e o teste de importadores só olha o arquivo, não os nomes). Com a C1, 44/44 e M10 a M14, M19, M20 e M21 vermelhos. Protótipo + C1 + `npm test` completo: **2208/2211**, os 3 vermelhos que restam são os de esperado (`lab-export-output` CSV e XLSX e `api-handlers-lab` não-lista), reescritos na T3; `eslint` do guardrail 0.

**Decisões**

- **D1. Onde mapear → na rota, um ponto** (proposta do `@sm`). Motivo: é o desenho proporcional; a medição mostra que a rota com o rótulo produz exatamente o que os construtores produzem com o rótulo, então mapear nos construtores só duplicaria pontos e recaptura.
- **D2. Ausente ou fora do enum → o que o `especieLabel` devolve** (`—`, primeira letra maiúscula), sem exceção na rota. Motivo: a decisão do dono manda o rótulo do `/lab`, e é o que a tela mostra para os mesmos valores; medido nos dois formatos, sem 500.
- **D3. Coluna com o valor cru → não.** Motivo: o dono disse que nada depende dele; mudaria o formato do arquivo.
- **D4. Aviso → nenhum texto novo na tela; uma frase no corpo do PR** (o `@devops` a escreve): "a coluna Espécie da exportação do `/lab` passa a sair com o rótulo da tela ("Cão", "Gato"...), não com o valor gravado; filtros ou fórmulas sobre `canino`/`felino` precisam ser refeitos". Motivo: R1 (o dono respondeu por si; terceiros podem ter planilha), sem abrir escopo de UI.
- **D5. Comentários → os dois** (cabeçalho do módulo e `ExamItem.especie`), AC9. Motivo: o campo passa a carregar rótulo e o cabeçalho do módulo hoje diz o contrário.
- **D6. Estimativa → 0,25 d, mantida.** Motivo: os quatro hashes da rota estão medidos (sem recaptura às cegas), o protótipo e o ajuste do guardrail estão conferidos; o resto é o teste novo e os mutantes. Palpite, não medido.

**Correções do `@po`**

- **C1. Guardrail: o mínimo que libera só a exportação** (substitui o item 2 da seção 3 da "Reprodução"). A rota **continua** na varredura de "AC10: rotas, exportação, referência e leitura local não usam o rótulo"; para `EXPORTACAO`, o teste desconta do texto lido, exigindo que cada um apareça **exatamente uma vez**, a linha `import { especieLabel } from '@/lib/lab/especie-paciente'` e o trecho `especie: especieLabel(pet.especie),`; o que sobra não pode casar com `especie-paciente|especieLabel|ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE`. A guarda `foraDeEscopo.length > 20` fica, e o teste afirma que `EXPORTACAO` está na lista varrida. Os itens 1 e 3 do `@sm` ficam (no item 1: zero `especie: pet.especie,`, uma `especie: especieLabel(pet.especie),` e uma `especieLabel(` na rota). Nada mais do guardrail muda. Medido: mata M19 e M20, que o item 2 do `@sm` deixava vivos.
- **C2. Hashes e constantes.** Os hashes da rota no AC4 são os medidos acima (os truncados deixam de estar em "Não conferido"). Como `CAPTURED` hoje serve à rota **e** aos construtores, a rota passa a ter constante própria (sem `export`; `CAPTURED` já é `export` e fica como está); `sheet1.xml` igual vale para a fixture com `felino`, não para todo valor: o teste novo (AC2, AC3) lê a célula `I` pela string compartilhada e não compara `sheet1.xml`.
- **C3. Mutantes:** entram M19 a M21 (medidos pelo `@po` só no guardrail); M1 a M8, M10 a M14 seguem como o `@sm` mediu (sonda e guardrail, não `npm test` completo) e o `@qa` os refaz com `npm test` completo.
- **C4. Plano:** nenhuma linha nova (B-116 não é necessária); a linha B-105 muda como abaixo.

`[AUTO-DECISION]` Item 2 do guardrail → C1 (motivo: medido que tirar a rota da varredura deixa vivos dois mutantes; o desconto exato libera só o uso decidido pelo dono).
`[AUTO-DECISION]` Estimativa → 0,25 d (motivo: hashes e guardrail já medidos; orientação de desenho proporcional).

## Texto proposto para o plano

Substitui a linha B-105 (`docs/plano-conclusao-2026-12.md:157`); nenhuma linha nova. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script). Quem edita o plano é o orquestrador.

| B-105 | Exportação do `/lab` (CSV e XLSX) escreve a espécie crua do banco (`canino`, `suino`, `reptil`), sem acento nem inicial maiúscula (`web/src/app/api/lab/export/route.ts:189`, `web/src/lib/lab/export-csv.ts:45`, `web/src/lib/lab/export-xlsx.ts:60`; reproduzido em cópia nos nove valores e nos dois formatos, `main` `e450a74`). **Decisão do dono, 2026-12-08, "105 pode ser assim":** nenhuma planilha dele depende do valor cru; a exportação sai com o rótulo do `/lab` ("Cão", "Gato", "Equino", "Bovino", "Suíno", "Ave", "Roedor", "Réptil", "Outro"), o `especieLabel` de `web/src/lib/lab/especie-paciente.ts` (mapa da `REL-FIX-054`). Story `REL-FIX-062` (Ready; validada pelo `@po` em 2026-12-09, GO 9/10). Desenho: um ponto, na rota (`especie: especieLabel(pet.especie)`); `buildCsv` e `buildXlsx` seguem repassando o valor; vazio sai "—". Medido em cópia: só a coluna "Espécie" muda, nas quatro linhas de dados, em 14 valores e nos dois formatos; hashes novos da rota (inclusive os truncados) iguais aos dos construtores com `especie: 'Gato'`; `npm test` 2205/2211 com o protótipo (6 vermelhos de esperado e de guardrail, todos previstos). Guardrail `especie-paciente.test.ts`: a rota entra nos importadores e segue na varredura "fora de escopo", descontados só o import exato e a linha `especie: especieLabel(pet.especie),` (tirar a rota da varredura deixava vivo um segundo import do mapa). Aviso da mudança só no corpo do PR. **Não** mudam: o texto gravado no resultado do laudo (`results-local`, `exames-manuais`), `reference-values.ts`, o enum, as rotas de `pets` e a função SQL (origem: `REL-FIX-050`, D6 do `@po`; `REL-FIX-054`, que deixou a exportação para esta linha) | `@po` `@sm` `@dev` `@qa` | B-47, B-110 | 0,25 d | Decisão do dono escrita; teste de rota do CSV e do XLSX com os nove valores e esperado à mão, em todas as linhas (e vazio, fora do enum e `constructor`); construtores repassam o valor; hashes da rota com a prova de que só a coluna mudou; guardrail com o uso da rota e M10 a M14 e M19 a M21 vermelhos; `lint`, `typecheck` e `test` verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `e450a74` | OK |
| Decisão do dono escrita, com data e citação | OK |
| Problema reproduzido por execução (nove valores e casos extremos, CSV e XLSX, hoje e com o protótipo) | OK |
| Divergências com a linha B-105 declaradas (linha 189, mapa da `REL-FIX-054`, guardrail) | OK |
| Resposta à pergunta do guardrail (precisa reconhecer o uso: sim; o que muda e o que não muda) | OK |
| ACs testáveis, com esperado à mão; mutantes com o que foi medido e o que é dedução; tarefas em ordem TDD | OK |
| Opções comparadas (D1), recomendação, riscos e fora de escopo | OK |
| Sem migration; invariantes do projeto; sem PII; sem caractere invisível, combinante nem emoji literal (conferido por ponto de código) | OK |
| Sem invenção (Art. IV): afirmações de código lido, de execução em cópia, da decisão do dono ou marcadas "Não conferido" | OK |
| CodeRabbit (habilitado em `core-config.yaml`, mas o CLI só roda no WSL do dono) | N/A, mesma prática das stories anteriores |
| Pendências | D1 a D6 do `@po`; `npm test` completo dos mutantes; hashes truncados; estimativa não medida |

`[AUTO-DECISION]` Mapear na rota e não nos construtores → um ponto, hashes diretos intactos (motivo: menos superfície e menos recaptura; D1 deixa a alternativa).
`[AUTO-DECISION]` Valor ausente ou fora do enum sai como o `especieLabel` devolve → um mapa só (motivo: a decisão do dono manda o `especieLabel`; exceção exigiria código novo; D2).
`[AUTO-DECISION]` Não acrescentar coluna com o valor cru → o dono disse que nada depende dele (motivo: escopo; D3).
`[AUTO-DECISION]` Manter 0,25 d → coerência com a linha e protótipo pronto (motivo: palpite; R6).
`[AUTO-DECISION]` Guardrail: tirar só `EXPORTACAO` da varredura "fora de escopo" → o resto continua proibido (motivo: M10 a M14 medidos vivos se a varredura for ampliada).

## Validação do `@po` (checklist de 10 pontos, `validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (linguagem simples e código, arquivo:linha conferidos) | OK |
| 3 | ACs testáveis (esperado à mão, entrada e saída explícitas; não em Given/When/Then, prática do projeto) | OK |
| 4 | Escopo (dentro e fora listados; decisão do dono respeitada: `results-local`, `exames-manuais` e `reference-values.ts` fora) | OK |
| 5 | Dependências (B-47 e B-110 concluídas no plano; `web/` e `supabase/` iguais ao `main` `e450a74`) | OK |
| 6 | Estimativa (0,25 d, palpite declarado) | OK |
| 7 | Valor | OK |
| 8 | Riscos (R1 a R6) | OK |
| 9 | Critério de pronto (AC10, T6, gate do `@qa`) | OK |
| 10 | Alinhamento com a linha B-105 e a decisão do dono (divergências declaradas) | Parcial: o ajuste 2 do guardrail era mais largo que o necessário (M19 e M20 vivos, medido) e os hashes truncados não estavam medidos; corrigido nas C1 e C2 |

**Nota: 9/10. GO.** Status: Draft → Ready. Confiança alta: o ponto de mudança é uma linha, a saída foi medida célula a célula e os hashes novos estão provados contra os construtores.

- Executor e gate: `@dev` executa, `@qa` faz o gate (prática do projeto; os campos `executor`/`quality_gate` do template não são usados nas stories `REL-FIX`).
- CodeRabbit: habilitado em `core-config.yaml` (`installation_mode: wsl`), CLI só no WSL do dono; não exigido aqui, como nas stories anteriores.
- Segurança: a story não toca autorização, `clinic_id`, service role, cron nem migration; o rótulo da espécie não é dado pessoal; testes com valores sintéticos.
- `.aiox/accumulated-context.md` não existe no repositório; coerência conferida com a `REL-FIX-050` (guardrail AC10) e a `REL-FIX-054` (mapa "Cão"/"Gato").
- Não conferido pelo `@po`: M1 a M8 com o teste da entrega (o teste não existe; o `@qa` refaz), `npm run lint` completo do protótipo, Node 22.18.0 da CI, abertura do arquivo no Excel ou no LibreOffice.

## Dev Agent Record (`@dev`, 2026-12-09)

Árvore: worktree `local/b105` sobre `95d4dd6` (story validada; `web/` e `supabase/` iguais ao `main` `e450a74`), Node 22.23.5. Evidências fora do repositório em `/tmp/claude-0/s/933048846366/scratchpad/dev-b105/` (não versionadas).

**T0 Base.** `git status --short` vazio; `npm test` **2211/2211**, "Piso de cobertura: OK.".

**T1 Vermelho.** `web/tests/unit/lab-export-especie.test.ts` contra o código de hoje: 3 vermelhos, 2 verdes. AC1 (CSV) e AC2 (XLSX) falham em `canino` (sai `canino` nas quatro linhas, esperado `Cão`); AC3 falha em `cao` (sai `cao`, esperado `Cao`; `Canino` já passava). Os dois de AC5 (construtores repassam; `export-*.ts` não citam o módulo) passam hoje e seguem passando. Nenhum erro de harness.

**T2 Rota.** `import { especieLabel } from '@/lib/lab/especie-paciente'` e `especie: especieLabel(pet.especie),` (mais uma linha de comentário acima). Testes novos verdes (5/5). `select('nome, especie')`, nome do arquivo e construtores sem mudança.

**T3 e AC8: asserções reescritas (antes → depois; fixtures de entrada intactas, `felino` e `canino`).**

| Teste | Antes | Depois |
|---|---|---|
| `export capturado (CSV)` (`lab-export-output.test.ts`) | `sha256 === CAPTURED.csv` (`0eaeaa48...`) | `CAPTURED_ROTA.csv` (`7ea23c29...`) |
| idem, quatro `startsWith` de linha inteira até a coluna Espécie | `...,Elevado,felino,` / `Reduzido,felino,` / `Normal,felino,` / `—,felino,` | `...,Gato,` nas quatro |
| idem, última linha (igualdade exata) | `',Bioquímica Renal,Fósforo,5,,,,—,felino,,bioquimica'` | `...,—,Gato,,bioquimica'` |
| idem, truncado | `CAPTURED.csvTruncated` (`b5954603...`) | `CAPTURED_ROTA.csvTruncated` (`2f7cf8d2...`) |
| `export capturado (XLSX)` | `CAPTURED.xlsx` (`sharedStrings` `19e7c406...`) e `CAPTURED.xlsxTruncated` (`16fb5fd8...`) | `CAPTURED_ROTA.xlsx` (`a8599642...`) e `.xlsxTruncated` (`4a9a922c...`); as outras cinco entradas, inclusive `sheet1.xml`, herdadas de `CAPTURED` |
| `GET /api/lab/export [LAB-FIX-012 AC5]` (`api-handlers-lab.test.ts`, via `support/laudo-items-nao-lista.ts`) | `LINHA_CSV_COM_UNIDADES`/`SEM_UNIDADES` com `,canino,` (comparadas com `deepEqual` da linha inteira) | `,Cão,` |
| guardrail `AC10: ... a exportação escreve o valor cru` | `especie: pet.especie,` = 1 | renomeado; `especie: pet.especie,` = 0, `especie: especieLabel(pet.especie),` = 1, `especieLabel(` = 1 |
| guardrail `AC5/AC10: só o formulário e as cinco telas...` | importadores = 6 arquivos; `especieLabel(` só em `USOS` | renomeado; importadores = 6 + `EXPORTACAO`; chamadas = `USOS` + `USOS_FORA_DO_LAB` (`EXPORTACAO`: 1, import exato) |
| guardrail `AC10: rotas, exportação, referência...` | regex sobre o texto inteiro de cada arquivo | C1: `EXPORTACAO` segue na varredura (afirmado), descontados uma vez cada o import exato e `especie: especieLabel(pet.especie),`; o resto não pode citar o módulo; guarda `> 20` mantida |

`CAPTURED_ROTA` é constante própria, sem `export`; `CAPTURED` (já `export`) e os testes diretos dos construtores com `'felino'` ficaram sem mudança. Comentários do cabeçalho e de `ROUTE_ITEMS` ajustados.

**AC4: prova de que só a coluna mudou.** Teste novo em `lab-export-output.test.ts`: `buildCsv`/`buildXlsx` com `ROUTE_ITEMS` e **só** `especie: 'Gato'` produzem exatamente os quatro conjuntos de `CAPTURED_ROTA` (CSV, CSV truncado, as seis entradas do XLSX e do XLSX truncado); os mesmos itens com `'felino'` seguem produzindo `CAPTURED` (testes de hoje, verdes). Como a única diferença de entrada entre os dois conjuntos é a espécie, a recaptura difere do hash antigo só na coluna "Espécie"; no XLSX só `xl/sharedStrings.xml` muda. Os quatro hashes conferem com os medidos pelo `@po`.

**T4 Guardrail (AC7).** Ajustes 1 e 3 do `@sm` e C1 do `@po`; item 4 (varredura do `/lab`) sem mudança. Autoteste do desconto (fonte sintética): o uso permitido sozinho passa; segundo import do mapa, da lista, outra chamada, import com mais nomes, uso repetido e import ausente reprovam. Arquivo: 45/45.

**T5 Comentários (AC9).** Cabeçalho de `especie-paciente.ts` (só comentário; nenhuma linha de código do módulo no diff) e comentário de `ExamItem.especie`.

**T6 Verde (gate local na raiz do worktree).** `npm run lint` 0; `npm run typecheck` 0; `npm test` **2211 → 2218** (2218/2218, +7: 5 do arquivo novo, 1 da prova do AC4, 1 autoteste do guardrail), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos). `git diff --stat` só nos arquivos da File List; `.github/`, `supabase/`, `.aiox-core/` e `coverage-floor.json` sem diff.

**T7 Mutantes** (um por vez, cópia de `git archive HEAD` mais os arquivos da entrega, fora da árvore, `npm test` completo; restaurado da árvore e conferido com `cmp` a cada um; cópia apagada ao fim).

| # | Aplicação | `npm test` |
|---|---|---|
| M1 | rota volta a `especie: pet.especie,` | 9 vermelhos (AC1, AC2, AC3, os dois capturados, não-lista, três do guardrail) |
| M2 | `especieLabel` devolve `.completo` | 5 (AC1, AC2 e testes do módulo) |
| M3 | rota capitaliza o cru | 9 |
| M4 | rótulo sem acento | 6 |
| M5 | rótulo em caixa alta | 8 |
| M6 | `felino` com `curto: 'Felino'` | 7 |
| M7 | rota crua e só `buildCsv` rotula | 10 (inclui AC2 e AC5) |
| M8 | rota crua e só `buildXlsx` rotula | 10 (inclui AC1 e AC5) |
| M9 | rota rotula e `buildXlsx` rotula de novo | 5 (AC5 e guardrail) |
| M10 | `results-local` grava `especieLabel(pet.especie)` | 7 |
| M11 | `exames-manuais` idem | 7 |
| M12 | `reference-values.ts` importa o módulo | 8 |
| M13 | `export-csv.ts` importa e chama | 6 |
| M14 | `pets/route.ts` importa o módulo | 2 |
| M15 | vazio sai vazio | 3 (AC3 e guardrail) |
| M16 | rótulo só na primeira linha | 7 |
| M17 | rótulo calculado de `pet.nome` | 8 |
| M19 | segundo import `ESPECIE_PACIENTE_ROTULOS` usado | 1 (guardrail C1) |
| M20 | segundo import `ESPECIES_PACIENTE` | 1 (guardrail C1) |
| M21 | segunda chamada `especieLabel` no nome do arquivo | 6 |

Todos mortos no `npm test`. Variante da M17 só com `select('nome')`: **viva no `npm test`** (o banco falso do harness devolve a linha inteira, ignora as colunas do `select`), **morta no `npm run typecheck`** (`TS2339: Property 'especie' does not exist on type '{ nome: string; }'`), que é gate. Não acrescentei teste para ela (orientação do dono via orquestrador: sem ampliar além dos ACs). M18 é revisão do `@qa`.

**T8 Higiene (AC10).** Arquivo novo: nenhum não ASCII fora de comentário (acentos por escape); sem `export`. Linhas editadas de `lab-export-output.test.ts` só trocam `felino` por `Gato` (o `Bioquímica` e o `—` já eram literais na linha). `support/laudo-items-nao-lista.ts` já usa literais (`Bioquímica`, `—`): `Cão` segue o estilo dele, como o AC10 permite. Sem caractere invisível nem emoji. `guardrails-sem-import.test.ts` verde. Sem PII (valores sintéticos).

**Desvios.** (i) Um comentário de uma linha acima de `especie: especieLabel(pet.especie),` na rota (fora do "uma linha de código"; não muda código). (ii) Teste extra da prova do AC4 e autoteste do guardrail (a T4 pede autoteste da lógica nova). (iii) A cópia dos mutantes foi tirada antes de eu converter os literais do teste novo em escapes (mesmo texto em tempo de execução; arquivo final reconferido: 5/5). (iv) M17 só com `select` morta pelo `typecheck`, não pelo `npm test` (acima).

`[AUTO-DECISION]` Tabela de usos da rota → `USOS_FORA_DO_LAB` com `EXPORTACAO: 1` (motivo: a story manda tabela própria, fora de `USOS`).
`[AUTO-DECISION]` Prova do AC4 → teste automático em vez de só registro (motivo: torna permanente a equivalência rota = construtores com "Gato").

## File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/src/app/api/lab/export/route.ts` | import de `especieLabel`; `especie: especieLabel(pet.especie),` (com uma linha de comentário) |
| `web/src/lib/lab/export-format.ts` | só comentário em `ExamItem.especie` |
| `web/src/lib/lab/especie-paciente.ts` | só comentário do cabeçalho |
| `web/tests/unit/lab-export-especie.test.ts` | novo: AC1, AC2, AC3, AC5 |
| `web/tests/unit/lab-export-output.test.ts` | `CAPTURED_ROTA` (sem `export`), linhas de leitura humana com `Gato`, prova do AC4, comentários |
| `web/tests/unit/support/laudo-items-nao-lista.ts` | `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` com `Cão` |
| `web/tests/unit/guardrails/especie-paciente.test.ts` | ajustes 1 e 3, C1 e autoteste do desconto |
| `docs/stories/REL-FIX-062.exportacao-do-lab-escreve-o-rotulo-da-especie.md` | status, tarefas, Dev Agent Record, File List |

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Rascunho (Draft): decisão do dono de 2026-12-08 registrada; exportação reproduzida nos nove valores e nos dois formatos (valor cru); protótipo de um ponto na rota medido (`npm test` 2205/2211, 6 vermelhos legítimos); guardrail precisa reconhecer o uso (três ajustes); 18 mutantes; D1 a D6 para o `@po`; texto da linha B-105 proposto | River (`@sm`) |
| 2026-12-09 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Decisões D1 a D6 e correções C1 a C4 do `@po`: guardrail com a rota na varredura e desconto exato do uso (mata M19 e M20, medidos vivos no ajuste do `@sm`); hashes da rota medidos, inclusive os truncados, em constante própria; M19 a M21; texto da linha B-105 corrigido | Pax (`@po`) |
| 2026-12-09 | 0.3 | Implementada (TDD): um ponto na rota; teste novo; recaptura dos hashes da rota com prova; guardrail (C1); `npm test` 2211 → 2218, piso OK; M1 a M17 e M19 a M21 mortos. Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-09 | 1.0 | PR #130 mesclado (`5028aa6`); CI do PR: run `48300613638` (`pull_request`, cabeça `36c7a51`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2228 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48302010827` (`push`, `5028aa6`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2228 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8409337456` success (12:29 UTC) no commit. Plano atualizado (B-105 concluída), bloco `closure_rel_fix_062` colado no gate da `REL-FIX-050`; Status: Ready for Review → Done | orquestrador (`@devops`) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-09, iteração 1. **Veredito: PASS (APPROVED).** Gate: `docs/qa/gates/REL-FIX-062-exportacao-do-lab-escreve-o-rotulo-da-especie.yml`. Revisados `6983e4e` (código e testes) e `6238a21` (story) contra `95d4dd6`. Status não alterado (o `@qa` só escreve esta seção; o orquestrador põe Done depois do merge).

**Escopo.** `git diff 95d4dd6..HEAD`: em `web/src` só a rota de exportação (import, uma linha de código e um comentário) e comentários em `export-format.ts` e `especie-paciente.ts`; `.github/`, `supabase/`, `.aiox-core/`, `coverage-floor.json`, `results-local`, `exames-manuais`, `reference-values.ts`, `pets` e os construtores sem diff. Nenhum `only`, `skip` ou `todo`; nenhum caractere invisível, combinante ou emoji (varredura por ponto de código). Cada linha removida dos testes foi trocada por esperado novo exato (hash ou linha inteira) ou por asserção mais estrita; nenhuma afrouxa.

**Comportamento.** Sonda própria em cópia, pela rota real: a rota de `95d4dd6` contra a entregue, 14 valores (nove do enum, `Canino`, `cao`, vazio, só espaços, `constructor`), CSV e XLSX, seis linhas de dados: só a coluna "Espécie" muda, com os rótulos da story em todas as linhas; cabeçalhos HTTP, BOM, cabeçalho da planilha, demais células e entradas do XLSX iguais. Hashes de `CAPTURED_ROTA` iguais aos do AC4; a prova automática (construtores com `'Gato'`) está verde. O guardrail segue proibindo o rótulo nas gravações (M10 e Q7 morrem).

**Mutantes** (cópia `git archive`, um por vez, `npm test` completo, restaurados e conferidos com `cmp`). Da story: M1, M2, M4, M6, M7, M9, M10, M12, M14, M15, M16, M19, M20 e M21 morrem; M17 com `select('nome')` vive no `npm test` e morre no `typecheck` (gate), como o `@dev` declarou. Próprios: Q1 (`in` no lugar de `Object.hasOwn`), Q2 (sem `trim`), Q3 (rótulo só no CSV), Q4 (`toLowerCase` antes do rótulo), Q5 (`buildXlsx` em minúsculas), Q6 (redução do teste: `Reptil`), Q7 (reexportação por outro módulo em `results-local`), Q8 (rótulo cortado) e Q9 (segundo import por namespace na rota): 9 de 9 mortos.

**Gate local** (raiz do worktree): `lint` 0, `typecheck` 0, `npm test` 2218/2218 (2211 + 7), "Piso de cobertura: OK.", `check:migrations` PASS.

**Achados (nenhum bloqueante).** INFO-RF62-01: literais acentuados nas cinco linhas editadas de `lab-export-output.test.ts` já existiam nessas linhas (aceito). INFO-RF62-02: M17b só cai no `typecheck` (aceito; sem teste novo, pela orientação do dono). INFO-RF62-03: frase da D4 no corpo do PR. DOC-RF62-01: a linha do plano mantém a dependência "B-47" da linha atual.

**Condições.** COND-RF62-01: CI do PR verde na cabeça mesclada. COND-RF62-02: o dono abre um arquivo exportado no Excel ou no LibreOffice (não executável aqui).

**Não executado.** Excel e LibreOffice; CI e Node 22.18.0; `build`, `check:predeploy` e E2E; M3, M5, M8, M11, M13 e M17 (`pet.nome`) refeitos só pelo `@dev`; CodeRabbit, diagnóstico SYNAPSE e `checklist-runner` (fora da missão).
