# REL-FIX-123 — Hook que nega edição de migration do `main`: resíduos do gate da `REL-FIX-098` (D-14), um a um: links, `GIT_*` no ambiente e quatro ramos sem amostra (D-18)

**Status:** Draft (2026-12-15)
**Tipo:** teste (parte A, sem dono) e, só se o dono autorizar, script de hook (parte B) (SDC) · **Data:** 2026-12-15
**Origem:** item **D-18** de `docs/plano-conclusao-2026-12.md:268` (linha que começa com `| D-18 |`), resíduos da D-14 (`REL-FIX-098`, Done, PR #170, merge `6860232`): story `docs/stories/REL-FIX-098.protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.md` e gate `docs/qa/gates/REL-FIX-098-protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.yml` (CONCERNS não bloqueante: SEC-RF98-01, SEC-RF98-02 e TEST-RF98-01 viram os itens 1, 2 e 3 da D-18).
**Executor:** `@dev` · **Gate:** `@qa` · **Validação:** `@po` · **Estimativa:** a do plano, 0,25 d (palpite, não medido); esta story não mediu esforço.
**Dependência:** D-14 no `main` (`6860232` é ancestral da base: `git log` lista os commits `dc8e65c`, `c7d4933`, `972a50e` do hook e do teste). Sem dependência de outra linha. **D-17 (vizinha) fica fora**: ver "Fora de escopo".
**Árvore do levantamento:** worktree `wt-d18`, branch `local/d18`, base `origin/main` `477e044` (`git rev-parse origin/main`). Sem push. O script, o `settings.json` e o teste são **idênticos** aos de `53e940f`, a cabeça medida pelo gate (`git diff --stat 53e940f HEAD -- <os três>` vazio).
**Numeração:** `REL-FIX-123` indicada pelo orquestrador. Linha nova proposta do plano (opcional, só conforme as decisões): **D-23** (D-22 já usada).
**Esta story não edita** `.claude/CLAUDE.md`, `.aiox-core/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, migrations nem o manifesto.

## Fronteira de autoridade (leia primeiro)

O script do hook mora em `.claude/hooks/block-existing-migration-edit.cjs`, **dentro de `.claude/`**. O dono só autorizou propor mudança no script e nos testes se ficarem fora de `.claude/CLAUDE.md` e de `.aiox-core/`; e a regra desta rodada manda que **qualquer arquivo sob `.claude/`** vire "depende de autorização do dono", separado do resto. Onde vive cada peça:

| Peça | Onde | Quem pode editar sem autorização |
|---|---|---|
| Script do hook (decide negar ou passar) | `.claude/hooks/block-existing-migration-edit.cjs` (122 linhas) | **ninguém**: depende do dono |
| Registro e `matcher` | `.claude/settings.json:12` (`"matcher": "Write\|Edit"`) e `:16` (`command`) | **ninguém**: depende do dono. Nenhum item da D-18 pede mudar o `matcher` |
| Testes da `REL-FIX-098` | `web/tests/unit/hook-migration-existente.test.ts` (286 linhas, 25 casos, `:149` a `:286`) | `@dev` (L4, `web/`), **só acrescentando** |

Consequência: o item (3) da D-18 (só amostras) é **parte A**, sem o dono. Os itens (1) e (2) pedem mexer no script: são **parte B, depende de autorização do dono**. A parte B **não é tarefa do `@dev`** até o dono responder; a story separa as duas para a A não esperar a B.

## Problema

### Em linguagem simples (para o dono)

Existe um "porteiro" (o hook) que recusa o Claude Code de editar uma migration que já está no `main`. O porteiro foi testado e funciona para o caminho normal. O `@qa` achou, no gate, três tipos de pendência pequena:

1. **Atalhos por link.** Se alguém, antes, criar um "atalho" de arquivo (link) apontando para uma migration do `main`, usando o terminal ou um programa fora do Claude Code, e depois pedir ao Claude Code para editar o atalho, o porteiro não reconhece o destino e deixa passar. Medi três formas de atalho; duas o porteiro ainda poderia reconhecer com uma correção no script, e a terceira (link físico, em que dois nomes são o mesmo arquivo) não tem correção simples medida. Se o próprio Claude Code já "arruma" o caminho antes de chamar o porteiro, o problema nem chega: **isso eu não consegui conferir**.
2. **Variável de ambiente do git.** O porteiro usa o programa `git` para saber o que está no `main`. Se a variável `GIT_DIR` (ou `GIT_WORK_TREE`) estiver definida no ambiente em que o porteiro roda, o `git` responde sobre outro lugar e o porteiro deixa passar. Hoje ninguém sabe dizer se algum agente consegue definir essa variável no ambiente do porteiro (não conferido). O conserto é pequeno (o script deixar de repassar variáveis `GIT_*` ao `git`).
3. **Quatro caminhos do porteiro sem teste.** O porteiro faz a coisa certa nesses quatro casos (conferi), mas nenhum teste protege: se alguém mexer no script e quebrar um deles, a suíte continua verde. Isto é só acrescentar testes e **não precisa do senhor**.

Nada disso muda o que o porteiro promete hoje: o cabeçalho do script já diz que ele "não vê Bash" nem edição fora do Claude Code (`.claude/hooks/block-existing-migration-edit.cjs:8`), e a rede de trás (o `check:migrations` do CI) continua valendo.

### No repositório (conferido em `477e044`)

| Peça | Onde | O que é |
|---|---|---|
| Caminho do alvo | `.claude/hooks/block-existing-migration-edit.cjs:68-80` | `path.resolve` (`:70`) tira o `..` antes de qualquer link ser seguido; depois `existsSync` (`:73`) sobe até o ancestral que existe e `realpathSync.native` (`:79`) |
| Chamada do `git` | mesmo arquivo `:36-44` | `spawnSync('git', ['-C', cwd, ...args], { encoding, stdio, timeout })`: **sem `env`**, herda o ambiente inteiro |
| Raiz do repositório | `:86-91` | `rev-parse --show-toplevel` com `git -C <pasta do alvo>`; se o relativo sai do prefixo, passa (`:91`) |
| Referência | `:93-101` | `origin/main`, depois `HEAD`; sem as duas, R2 (`:101`) |
| Lista do `main` | `:103-107` | `ls-tree`; se falha, R2 (`:104`) |
| Filtro de ferramenta | `:61-62` | `tool_name` que não é texto: R2; que não é `Write` nem `Edit`: passa |
| Teste do hook | `web/tests/unit/hook-migration-existente.test.ts` | `envLimpo()` (`:46-53`) apaga todo `GIT_*` do ambiente dos casos e põe `GIT_CEILING_DIRECTORIES`; isso esconde o item (2) |

## Medidas (refeitas em `477e044`, cópia `git archive` fora da árvore)

Cópia `/tmp/claude-0/s/944647417887/scratchpad/sm-d18/base` (`git archive HEAD`), `web/node_modules` por link só na cópia, Node v22.23.5, git 2.43.0. Repositórios de brinquedo em `os.tmpdir()` (nenhuma migration real tocada, nenhuma escrita na árvore). Harness: `.../sm-d18/tools/medida.mjs` (hook por argumento), `mutantes.py`, `amostras2.test.ts`, `.../sm-d18/proto/hook-proto.cjs`.

**Base de hoje:** `npm test` da raiz na cópia: **2778 testes, 2778 pass, 0 fail, 0 skipped, "Piso de cobertura: OK.", exit 0**. Arquivo do hook isolado (`node --experimental-strip-types --test tests/unit/hook-migration-existente.test.ts`, no `web/`): **25 de 25**. Hashes (sha256, 12 primeiros): script `a89d9a092285`, teste `aaacb1c73b5e`, `settings.json` `ed462eca018c`.

### Item (1): três formas de link (decisão do hook, e o que o sistema de arquivos faz com a mesma entrada)

| Forma | `Edit` e `Write` pelo hook | Efeito medido no sistema de arquivos |
|---|---|---|
| 1a. link de diretório para `supabase/migrations`, seguido de `..` (`<fora>/migdir/../migrations/<do main>`) | **passa** (código 0, stdout vazio) | `fs.readFileSync` lê a migration; `fs.writeFileSync` **mudou** a migration do repositório de brinquedo |
| 1b. link pendente (alvo `supabase/migrations/<do main>` presente em `origin/main`, ausente do disco) | **passa** | `fs.writeFileSync` no link **criou** a migration no repositório de brinquedo |
| 1c. link físico (`fs.linkSync`; `nlink` 2) fora do repositório | **passa** | `fs.writeFileSync` **mudou** a migration |
| contrastes (já negam, R1) | link simbólico de arquivo e link de diretório **sem** `..`: R1; `migdir/../tests/x.sql` (destino fora do prefixo): passa, correto | |

Se o Claude Code normaliza o `file_path` antes do hook e da escrita: **não conferido** (o `claude` não roda aqui). O link precisa existir antes: só `Bash` ou fora do Claude Code o criam; `Write` e `Edit` não criam link.

### Item (2): `GIT_*` no ambiente do hook (alvo = migration do `main`, `cwd` = repositório)

| Ambiente do hook | Decisão |
|---|---|
| sem `GIT_*` | R1 (nega) |
| `GIT_DIR` = `.git` de **outro** repositório | **passa** (`Edit` e `Write`) |
| `GIT_DIR` = `.git` do **próprio** repositório | **passa** (a linha do plano diz "outro"; medi também o próprio: o `--show-toplevel` devolve a pasta de `-C`) |
| `GIT_WORK_TREE` = outra pasta, sozinho | **passa** |
| `GIT_DIR` de outro + `GIT_WORK_TREE` = o repositório | **passa** |
| `GIT_DIR` inexistente; `GIT_CEILING_DIRECTORIES` = o repositório; `GIT_OBJECT_DIRECTORY` vazio | R2 (nega: lado fechado) |
| `GIT_NAMESPACE=x` | R1 (sem efeito) |

### Item (3): os quatro ramos (hook da base correto por sonda; nenhum caso protege)

| Ramo | Linha | Sonda na base | Mutante (troca de texto, só na cópia) | Os 25 casos existentes com o mutante |
|---|---|---|---|---|
| Q8 sem `origin/main` e sem `HEAD` (repositório sem commit) | `:101` | R2 | `if (ref === null) return null;` | **25 de 25 (vivo)** |
| Q7 `ls-tree` que falha depois do `rev-parse` (árvore do commit ausente do `.git/objects`; `rev-parse --verify HEAD^{commit}` sai 0, `ls-tree` sai 128) | `:104` | R2 | `if (listing === null) return null;` | **25 de 25 (vivo)** |
| Q14 `tool_name` que não é texto (número, ausente, `null`, lista) | `:61` | R2 nos quatro | `if (!isObject(input)) return R2;` (sem o `typeof`) | **25 de 25 (vivo)** |
| Q9 `web/supabase/migrations/<nome do main>` (aninhada fora da raiz; canônico tem `/supabase/migrations/`, relativo não) | `:91` | passa (correto) | `return null` trocado por `return R1` na linha `:91` | **25 de 25 (vivo)** |
| Q9b linha `:91` removida | `:91` | | | 25 de 25 e **também 5 de 5 com as amostras**: equivalente por leitura (sem a linha o nome relativo, que não começa pelo prefixo, nunca é igual a um nome do `ls-tree -- supabase/migrations/`); **não entra na lista** |

[AUTO-DECISION] O gate não escreve o texto dos mutantes Q7, Q8, Q9 e Q14, só a descrição → defini a troca de texto de cada um como na tabela (motivo: precisa ser refeito por qualquer um; o `@po` pode trocar o texto, e Q9 é o mais livre: o gate diz só "nega com R1").

**Protótipo das amostras do item (3)** (`.../sm-d18/tools/amostras.test.ts`, copiado para a cópia `mut`; **não** é o texto final): 5 casos (Q8, Q7, Q14 com 4 entradas, Q9, mais um controle R1) passam na base (**5 de 5**) e, com cada mutante, falha exatamente 1 caso (Q7: o caso Q7; Q8: o caso Q8; Q9: o caso Q9; Q14: o caso Q14); Q9b continua 5 de 5.

### Protótipo do conserto de (1a), (1b) e (2) (só na cópia; **não** é o texto final e **não** foi aplicado ao `.claude/`)

`.../sm-d18/proto/hook-proto.cjs`: o `git` roda com o ambiente sem `GIT_*` e o caminho é resolvido segmento a segmento (`lstat` e `readlink`, o `..` só depois do link), com o ancestral existente vindo depois. Medido: 1a e 1b passam a **R1**; item (2) todas as linhas da tabela passam a R1; o link físico (1c) **continua passando**; **os 25 casos existentes: 25 de 25**; amostras novas 8 de 9 (só a do 1c falha). Mutantes do protótipo, mortos pelas amostras: voltar a herdar `process.env` falha a amostra do item (2); voltar a `path.resolve` antes do realpath falha as de 1a e 1b. Um erro de sintaxe no protótipo (cometi um, `raw` repetido) fez o script sair com **código 1 e a ação prosseguiria** (o cabeçalho do script `:10-12` diz que código diferente de 0 e 2 deixa passar): qualquer mudança no script precisa do arquivo de teste inteiro, não só das amostras novas.

Hard links: a cópia tem **0** arquivos com `nlink` maior que 1 fora de `web/node_modules` (`find -links +1`) e 0 em `supabase/migrations/`. Isso diz só que uma regra por `nlink` não mexeria em nenhum arquivo do repositório; **não medi** uma regra por `nlink`.

## Opções por item (medidas; a escolha é do `@po` e, onde marcado, do dono)

| Item | Opção A: fechar por código e amostra | Opção B: aceitar pelo dono, com motivo | Opção C (só teste) |
|---|---|---|---|
| (1a) link de diretório + `..` | muda o script (`:68-80`): **depende do dono**. Protótipo fecha (acima) | dono aceita; motivo dele. Fatos que pesam, só medidos: exige link criado antes por `Bash` ou fora; o cabeçalho `:8` já declara que não vê `Bash`; Claude Code normaliza antes? não conferido | amostra que fixa "passa" como limite aceito (não fecha; precisa ser editada se o código mudar depois) |
| (1b) link pendente | idem; protótipo fecha | idem | idem |
| (1c) link físico | **sem regra medida**. Candidata (não medida): negar alvo existente com `nlink` > 1 | dono aceita o limite | idem |
| (2) `GIT_*` | muda o script (`:36-44`, uma opção `env`): **depende do dono**. Protótipo fecha | dono aceita; fato: ninguém conferiu se um agente define `GIT_*` no ambiente do hook | amostra que fixa o limite |
| (3) quatro ramos | testes novos em `web/tests/unit/` (**sem dono**), Q7, Q8, Q9 e Q14 mortos | `@po` aceita os quatro vivos com motivo: custo é nenhum código novo, mas a suíte segue verde se alguém quebrar um ramo | |

Se a opção A for a escolhida em (1) ou (2), a amostra é escrita **antes** do código (vermelha na base: medido, 4 de 4 vermelhas para 1a, 1b, 1c e 2 contra o script da base) e o código a deixa verde.

## Critérios de Aceitação

**Parte A (item 3, sem dono).**

1. **AC1 (amostras dos quatro ramos).** Quatro amostras, uma por ramo (Q8 repositório sem commit com a migration no disco: R2; Q7 árvore do commit ausente: R2; Q14 `tool_name` número, ausente, `null` e lista: R2; Q9 `web/supabase/migrations/<nome do main>`: passa), todas verdes contra o script **da base**, sem mudar o script.
2. **AC2 (mutantes mortos).** Q7, Q8, Q9 e Q14 (textos da tabela do item 3), refeitos em cópia `git archive` do commit da story: cada um faz **pelo menos um** caso novo falhar; cada um deixa os 25 casos existentes em 25 de 25 (vivos na base, medido). Q9b fica fora (equivalente).
3. **AC3 (nenhum caso existente editado).** `git diff` de `web/tests/unit/hook-migration-existente.test.ts` com **0 linhas removidas** (as amostras vão ao fim do arquivo ou em arquivo novo `web/tests/unit/hook-migration-existente-ramos.test.ts`, a escolha é do `@po`, D2); os 25 nomes `test('...')` existentes iguais (conferência por script); nenhum `skip`, `todo` ou `only`; asserção alguma afrouxada.
4. **AC4 (`.claude/` intacto na parte A).** `git diff --stat` do PR da parte A sem nenhuma linha sob `.claude/` e sem `.aiox-core/`; script e `settings.json` com o mesmo sha256 da base.
5. **AC5 (contagem e gates).** `npm test` = **2778 + N**, N = número de `test(` novos, declarado pelo `@dev`, 0 fail, "Piso de cobertura: OK."; `npm run lint`, `npm run typecheck` e `npm run check:migrations` verdes; a base é a de `main` no momento (re-medir se `main` andou).

**Parte B (itens 1 e 2, só depois de o dono autorizar editar `.claude/hooks/block-existing-migration-edit.cjs`).**

6. **AC6 (item 1a e 1b).** Duas amostras (negam com R1) vermelhas contra o script da base e verdes depois; o `..` só é resolvido depois dos links; mutante "voltar a `path.resolve` antes do realpath" morto; os 25 casos existentes e os do AC1 seguem verdes.
7. **AC7 (item 1c).** Ou regra com amostra que nega o link físico, medida contra falsos positivos (`find -links +1` no repositório: 0 hoje), ou limite aceito pelo dono com motivo e a frase do script ajustada para dizer a verdade. Sem terceira via.
8. **AC8 (item 2).** `GIT_*` fora do ambiente do `git` do script; amostra com `GIT_DIR` de outro repositório (e uma com `GIT_WORK_TREE`) no ambiente **do hook** (o `envLimpo` do teste apaga `GIT_*`: a amostra injeta depois dele, **sem editar `envLimpo`**) nega com R1; mutante "voltar a herdar `process.env`" morto; os 25 casos existentes verdes (medido no protótipo: 25 de 25).
9. **AC9 (o que o dono aceitar fica escrito).** Cada forma aceita aparece com o motivo do dono na seção "Decisões do dono" desta story e na frase da linha do plano; nenhuma frase do script, da story ou do plano afirma mais do que foi medido.
10. **AC10 (linhas do plano).** Linhas D-18 e D-23 conforme o texto fixado pelo `@po`, com marcadores preenchidos pelo orquestrador depois do merge.
11. **AC11 (caracteres invisíveis).** Varredura Python (categorias Unicode `Cf` e `Zs` fora de U+0020, e CR) nos arquivos tocados: 0.

## Mutantes candidatos

Parte A (medidos vivos na base, 25 de 25 cada): **Q7**, **Q8**, **Q9** e **Q14** (textos acima). Equivalente por leitura: Q9b.

Parte B (condicionais, medidos só no protótipo): **MG** (o `spawnSync` volta a herdar `process.env`) e **MR** (o caminho volta a `path.resolve` antes do `realpath`). Mortos pelas amostras do protótipo; **não** refeitos com o código do `@dev`.

## Tarefas (ordem TDD)

**Parte A**
- [ ] Escrever as quatro amostras (AC1) e rodar contra o script da base: verdes.
- [ ] Refazer Q7, Q8, Q9 e Q14 em cópia `git archive` (AC2); registrar o que cada um derruba.
- [ ] Conferir AC3 e AC4 por script; rodar o gate (AC5) e a varredura (AC11).

**Parte B (bloqueada até o dono autorizar `.claude/`)**
- [ ] Amostras vermelhas dos itens escolhidos (1a, 1b, 1c, 2), contra o script da base.
- [ ] Editar o script **só** depois da autorização; rodar o arquivo inteiro de teste (AC6 a AC8).
- [ ] Registrar no gate o que ficou aceito pelo dono, com motivo (AC9).

## Riscos

- **Comportamento do Claude Code não conferido.** Se ele normaliza `file_path` antes do hook, os itens 1a e 1b nunca chegam ao script e a opção B fica mais fácil de aceitar; se não, são alcançáveis por quem cria o link antes.
- **Script que quebra deixa passar.** Erro de sintaxe ou exceção fora do `try` sai com código diferente de 0 e 2, e a ação prossegue (cabeçalho `:10-12`; medido no protótipo). Parte B exige o arquivo de teste inteiro verde.
- **`GIT_CEILING_DIRECTORIES` do teste.** O `envLimpo` do teste põe essa variável para isolar o teste de um repositório acima de `os.tmpdir()`; se o script passar a apagar `GIT_*`, o caso T-E6 (alvo fora de repositório) passa a depender de não haver repositório acima da pasta temporária. No protótipo os 25 passaram (pasta temporária em `/tmp`, sem repositório acima); outras máquinas: não conferido.
- **Amostra de limite (opção C) envelhece.** Se o código for consertado depois, a amostra precisa ser editada por decisão registrada.
- **Estimativa de 0,25 d** é palpite do plano; a parte A é pequena (5 casos no protótipo), a B depende da escolha do dono.

## Fora de escopo

- **D-17** (linha vizinha, `plano:267`): P1 deny rules em worktrees fora da raiz, P2 `MultiEdit` e `NotebookEdit` fora do `matcher` (`.claude/settings.json:12`), P3 `origin/main` desatualizada, P4 `node` fora do `PATH` e estouro do `timeout`, P5 `check:migrations` sem base, P6 macOS e Windows, P7 releitura do `settings.json`, subagentes e `bypassPermissions`. Nenhum deles é tocado aqui.
- Editar `.claude/settings.json` ou o `matcher`: nenhum item da D-18 pede.
- `.claude/CLAUDE.md`, `.aiox-core/`, plano, STATUS, migrations, manifesto.
- Camada 3 (`CODEOWNERS`, D-15) e frase do L4 (D-16).

## Não conferido (registro do `@sm`)

- **Comportamento do Claude Code** (normalização de `file_path`, se define ou herda `GIT_*` no ambiente do hook, se honra a negação): o `claude` não roda aqui.
- **Link físico (1c):** nenhuma regra medida; a regra por `nlink` é só candidata.
- **macOS e Windows** (links, caixa, `\`): só Linux, Node v22.23.5, git 2.43.0; a CI usa Node 22.18.0 (não rodado).
- **Mutantes** medidos por arquivo isolado, não pela suíte inteira (a suíte inteira foi rodada uma vez, sem mutante, na base).
- **Protótipo do conserto:** não passou por `lint`, `typecheck` nem pela suíte inteira; é medida, não o texto final.
- **Texto de Q9:** definido por mim (ver [AUTO-DECISION]); o gate não o fixa.
- **Número de migrations ativas e manifesto:** `check:migrations` não rodado (a story não toca migrations).
- CI, E2E, CodeRabbit (CLI só no WSL do dono), diagnóstico SYNAPSE: não rodados.

## Invariantes respeitados

Migrations append-only (1): nenhuma migration nem o manifesto tocados; as medidas usam repositórios de brinquedo em pasta temporária. Tenancy, service role, cron, calculadoras (2 a 5): sem relação. Produção (6): nenhuma ação, sem runbook necessário. PII (7): amostras com nomes sintéticos, razões fixas do hook sem caminho nem conteúdo. Constituição: Story-Driven (III), No Invention (IV: números só de saída de comando desta sessão), Quality First (V). Fronteira L1/L2/L3: nada em `.aiox-core/` nem em `CLAUDE.md`; `.claude/hooks/` e `.claude/settings.json` só pela parte B e só com autorização.

## File List

| Arquivo | Ação | Parte |
|---|---|---|
| `docs/stories/REL-FIX-123.hook-migration-residuos-da-d14-links-git-dir-e-ramos-sem-amostra-d18.md` | esta story | |
| `web/tests/unit/hook-migration-existente.test.ts` **ou** `web/tests/unit/hook-migration-existente-ramos.test.ts` | amostras do item 3 (só acrescentar; escolha do `@po`, D2) | A |
| `.claude/hooks/block-existing-migration-edit.cjs` | **depende de autorização do dono** | B |
| `docs/qa/gates/REL-FIX-123-*.yml` | `@qa` | |

## Decisões pedidas

| Id | Quem | Pergunta |
|---|---|---|
| D1 | `@po` | Dividir em parte A (já) e parte B (espera o dono)? Proposta do `@sm`: sim; a B vira a linha **D-23** `[Dono]` |
| D2 | `@po` | Amostras no fim do arquivo existente (só acrescenta) ou em arquivo novo? |
| D3 | `@po` | Texto de Q9 (`return R1` na `:91`) serve, ou prefere outro? |
| D4 | **dono** | Autoriza editar `.claude/hooks/block-existing-migration-edit.cjs` para fechar 1a, 1b e 2? Resposta por item |
| D5 | **dono** | Link físico (1c): quer uma regra (candidata por `nlink`, não medida) ou aceita o limite? Em ambos os casos, o motivo é seu |
| D6 | **dono** | Se aceitar algum limite (1a, 1b, 1c, 2): o motivo, para a story e o plano |

## Textos propostos das linhas do plano (uma linha física, 6 colunas, 7 barras; marcadores preenchidos pelo orquestrador)

D-18 (substitui a atual quando a parte A for mesclada; só se o `@po` mantiver a divisão de D1; os itens (1) e (2) seguem nomeados aqui para a frase da D-14 ("na D-18") continuar verdadeira):

```text
| D-18 | **Item (3) implementado pela `REL-FIX-123` (PR #{PR}, `{merge}`; CI do PR {CI}); itens (1) e (2) esperam o dono (D-23).** Resíduos do gate da `REL-FIX-098` (D-14), sem frase falsa, refeitos em `477e044` (script, `settings.json` e teste iguais aos de `53e940f`): (1) um link criado antes (só por `Bash` ou fora do Claude Code) leva `Write` ou `Edit` a uma migration do `main` sem negação: link de diretório seguido de `..`, link pendente e link físico; se o Claude Code normaliza o `file_path` antes do hook: não conferido; (2) `GIT_DIR` ou `GIT_WORK_TREE` no ambiente do hook faz a migration do `main` passar (o script não limpa `GIT_*`); (3) amostras para os quatro ramos (repositório sem commit, `ls-tree` que falha, `tool_name` que não é texto, `supabase/migrations/` aninhada fora da raiz) com Q7, Q8, Q9 e Q14 mortos, nenhum caso existente editado. Baixa prioridade | `@po` prioriza; `@dev` `@qa`; dono para (1) e (2) | D-14 | 0,25 d (palpite, não medido) | Item (3) com as amostras e os quatro mutantes mortos; (1) e (2) por código com amostra (depende do dono, D-23) ou aceitos pelo dono com motivo; `lint`, `typecheck` e `test` verdes |
```

D-23 (nova; só se o `@po` mantiver a divisão de D1):

```text
| D-23 | **[Dono]** Itens (1) e (2) da D-18: autorizar ou não a edição de `.claude/hooks/block-existing-migration-edit.cjs` (arquivo sob `.claude/`, o `@dev` não o edita sem o dono) para fechar o link de diretório seguido de `..`, o link pendente e o `GIT_*` no ambiente, com amostra; e decidir o link físico (regra por `nlink`, não medida, ou limite aceito com motivo). Sem resposta, ficam como estão, declarados | Dono responde; `@po` `@dev` `@qa` se autorizado | D-18 (item 3) | sem estimativa (decisão do dono; o trabalho está na D-18) | Resposta do dono por item registrada no STATUS; se autorizado, amostras e código como nos AC6 a AC8 da `REL-FIX-123`; se aceito, a frase de limite com o motivo do dono |
```

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (D-18, `plano:268`), dependência (D-14 no `main`), fronteira de autoridade em tabela |
| 2. Guia técnico | PASS | arquivo e linha de cada ramo, mutantes com troca de texto, protótipo medido |
| 3. Referências | PASS | script `:8`, `:36-44`, `:61`, `:68-80`, `:91`, `:101`, `:104`; `settings.json:12,16`; teste `:46-53`; gate e story da `REL-FIX-098` lidos |
| 4. Auto-contenção | PARTIAL | as escolhas D1 a D6 são do `@po` e do dono; o texto das amostras finais e de Q9 é do `@po` |
| 5. Testabilidade | PASS | cada AC com número medido (2778; 25 de 25; Q7, Q8, Q9, Q14 vivos) |
| 6. CodeRabbit | N/A | CLI só no WSL do dono |

Resultado: **READY para o `@po`** (GO condicionado a D1 a D3; a parte B espera D4 a D6 do dono). Números só de saída de comando desta sessão; o que não conferi está em "Não conferido".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1.0 | Draft: medidas refeitas em `477e044`, opções por item, partes A e B, linhas D-18 e D-23 propostas | River (`@sm`) |
