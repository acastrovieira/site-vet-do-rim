# REL-FIX-123 — Hook que nega edição de migration do `main`: resíduos do gate da `REL-FIX-098` (D-14), um a um: links, `GIT_*` no ambiente e quatro ramos sem amostra (D-18)

**Status:** Done (2026-12-15; PR #195, `bfd0709`)
**Tipo:** teste (parte A, sem dono). A parte B (script do hook) **saiu desta story** por decisão do orquestrador e virou pergunta ao dono na linha D-23 (SDC) · **Data:** 2026-12-15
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

1. **AC1 (amostras dos quatro ramos).** O patch fixado em "Texto exato das amostras (fixado pelo `@po`)" aplicado **sem mudança de byte**: quatro casos no fim de `web/tests/unit/hook-migration-existente.test.ts`, um por ramo (T-E7 repositório sem commit com a migration no disco: R2; T-E8 árvore do commit ausente de `.git/objects`: R2; T-E9 `tool_name` número, `null`, lista e ausente: R2; T-P10 `web/supabase/migrations/<nome do main>`: passa), todos verdes contra o script **da base**, sem mudar o script. Arquivo final com sha256 `2372abaa9b7c20407fcff0ff3efd186ff9253677fcb8ab554202dc0585b67807` (326 linhas); `git diff --numstat` do arquivo: 40 linhas acrescentadas e 0 removidas. Arquivo isolado (`node --experimental-strip-types --test tests/unit/hook-migration-existente.test.ts`, no `web/`): 29 de 29.
2. **AC2 (mutantes mortos, lista fechada).** Q7, Q8, Q9 e Q14 (textos exatos em "Lista fechada de mutantes"), refeitos em cópia `git archive` do commit do `@dev`, arquivo isolado: cada um derruba **exatamente** o seu caso (Q7: T-E8; Q8: T-E7; Q9: T-P10; Q14: T-E9), 28 de 29; sem as amostras, cada um deixa os 25 casos existentes em 25 de 25. Q9b fica fora (equivalente). Nenhum outro mutante entra nesta story.
3. **AC3 (nenhum caso existente editado).** `git diff` de `web/tests/unit/hook-migration-existente.test.ts` com **0 linhas removidas** e as 40 linhas acrescentadas depois da linha 286 (decisão D2 do `@po`: fim do arquivo existente, que reaproveita `envLimpo`, `git`, `chamar`, `executar` e `base`; arquivo novo exigiria duplicar esses auxiliares); os 25 nomes `test('...')` existentes iguais (conferência por script); nenhum `skip`, `todo` ou `only`; asserção alguma afrouxada.
4. **AC4 (`.claude/` intacto).** `git diff --stat` do PR sem nenhuma linha sob `.claude/` e sem `.aiox-core/`; script (`a89d9a092285...`) e `settings.json` (`ed462eca018c...`) com o mesmo sha256 da base. As amostras rodam o git e o hook com `envLimpo()` (independem de `GIT_*` do ambiente) e escrevem só dentro de `base` (pasta de `mkdtempSync`, apagada pelo `after`).
5. **AC5 (contagem e gates).** `npm test` = **base + 4** (N = 4), 0 fail, "Piso de cobertura: OK."; medido pelo `@po` sobre `477e044`: **2782** (2778 + 4). Se a branch for refeita sobre o `main` de hoje (`8cc1b12`, 2779 segundo o orquestrador, não medido pelo `@po`), o esperado é **2783**. `npm run lint`, `npm run typecheck` e `npm run check:migrations` verdes.
6. **AC10 (linhas do plano).** Linhas D-18 e D-23 conforme o texto fixado pelo `@po` em "Textos fixados das linhas do plano", com marcadores preenchidos pelo orquestrador depois do merge.
7. **AC11 (caracteres invisíveis).** Varredura Python (categorias Unicode `Cf` e `Zs` fora de U+0020, e CR) nos arquivos tocados: 0.

**Parte B (itens 1 e 2): FORA desta story (decisão do orquestrador, registrada pelo `@po`).** Os AC6 a AC9 abaixo **não** são critérios desta story nem tarefa do `@dev`: ficam como insumo de uma story futura, só se o dono autorizar na D-23 editar `.claude/hooks/block-existing-migration-edit.cjs`. O gate desta story não os avalia.

- **AC6 (item 1a e 1b).** Duas amostras (negam com R1) vermelhas contra o script da base e verdes depois; o `..` só é resolvido depois dos links; mutante "voltar a `path.resolve` antes do realpath" morto; os 25 casos existentes e os do AC1 seguem verdes.
- **AC7 (item 1c).** Ou regra com amostra que nega o link físico, medida contra falsos positivos (`find -links +1` no repositório: 0 hoje), ou limite aceito pelo dono com motivo e a frase do script ajustada para dizer a verdade. Sem terceira via.
- **AC8 (item 2).** `GIT_*` fora do ambiente do `git` do script; amostra com `GIT_DIR` de outro repositório (e uma com `GIT_WORK_TREE`) no ambiente **do hook** (o `envLimpo` do teste apaga `GIT_*`: a amostra injeta depois dele, **sem editar `envLimpo`**) nega com R1; mutante "voltar a herdar `process.env`" morto; os 25 casos existentes verdes (medido no protótipo: 25 de 25).
- **AC9 (o que o dono aceitar fica escrito).** Cada forma aceita aparece com o motivo do dono na story futura e na frase da linha do plano; nenhuma frase do script, da story ou do plano afirma mais do que foi medido.

## Mutantes candidatos

Parte A (medidos vivos na base, 25 de 25 cada): **Q7**, **Q8**, **Q9** e **Q14** (textos acima). Equivalente por leitura: Q9b.

Parte B (fora desta story, D-23; condicionais, medidos só no protótipo): **MG** (o `spawnSync` volta a herdar `process.env`) e **MR** (o caminho volta a `path.resolve` antes do `realpath`). Mortos pelas amostras do protótipo; **não** refeitos com o código do `@dev`.

## Tarefas (ordem TDD)

**Parte A**
- [x] Aplicar o patch de "Texto exato das amostras (fixado pelo `@po`)" sem mudar byte (`git apply`), conferir sha256 e numstat (AC1) e rodar o arquivo isolado contra o script da base: 29 de 29.
- [x] Refazer Q7, Q8, Q9 e Q14 (textos exatos) em cópia `git archive` (AC2); registrar o caso que cada um derruba.
- [x] Conferir AC3 e AC4 por script; rodar o gate (AC5) e a varredura (AC11).

**Parte B: fora desta story (D-23).** Sem tarefa do `@dev` aqui. Se o dono autorizar, uma story nova parte daqui: amostras vermelhas dos itens escolhidos (1a, 1b, 1c, 2) contra o script da base, script editado só depois, arquivo de teste inteiro verde, e o que o dono aceitar escrito com o motivo dele.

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
| `web/tests/unit/hook-migration-existente.test.ts` | 4 casos no fim do arquivo, só acrescentar (D2 do `@po`; patch fixado) | A |
| `.claude/hooks/block-existing-migration-edit.cjs` | **não tocado nesta story** (parte B fora; D-23, depende do dono) | |
| `docs/qa/gates/REL-FIX-123-*.yml` | `@qa` | |

Conferido pelo `@dev`: `git diff --stat 484f2dd 1027280` lista só `web/tests/unit/hook-migration-existente.test.ts` (40 inserções); o commit seguinte toca só esta story; nenhum arquivo sob `.claude/` ou `.aiox-core/`.

## Decisões pedidas

| Id | Quem | Pergunta |
|---|---|---|
| D1 | `@po` | Dividir em parte A (já) e parte B (espera o dono)? Proposta do `@sm`: sim; a B vira a linha **D-23** `[Dono]`. **Resposta (`@po`, com a decisão do orquestrador):** sim; a parte B sai desta story e vira a D-23 |
| D2 | `@po` | Amostras no fim do arquivo existente (só acrescenta) ou em arquivo novo? **Resposta:** fim do arquivo existente (reaproveita `envLimpo`, `git`, `chamar`, `executar`, `base` e o `after`; arquivo novo duplicaria auxiliares e a limpeza) |
| D3 | `@po` | Texto de Q9 (`return R1` na `:91`) serve, ou prefere outro? **Resposta:** serve; texto exato fixado em "Lista fechada de mutantes" (o `[AUTO-DECISION]` do `@sm` vira decisão do `@po`) |
| D4 | **dono** (D-23) | Autoriza editar `.claude/hooks/block-existing-migration-edit.cjs` para fechar 1a, 1b e 2? Resposta por item |
| D5 | **dono** (D-23) | Link físico (1c): quer uma regra (candidata por `nlink`, não medida) ou aceita o limite? Em ambos os casos, o motivo é seu |
| D6 | **dono** (D-23) | Se aceitar algum limite (1a, 1b, 1c, 2): o motivo, para a story e o plano |

## Textos fixados das linhas do plano (`@po`; uma linha física, 6 colunas, 7 barras; marcadores `{PR}`, `{merge}` e `{CI}` preenchidos pelo orquestrador)

D-18 (substitui a atual depois do merge desta story; os itens (1) e (2) seguem nomeados para a frase da D-14 ("na D-18") continuar verdadeira):

```text
| D-18 | **Item (3) implementado pela `REL-FIX-123` (PR #{PR}, `{merge}`; CI do PR {CI}); itens (1) e (2) seguem abertos na D-23 (pergunta ao dono).** Resíduos do gate da `REL-FIX-098` (D-14), sem frase falsa, refeitos em `477e044` (script, `settings.json` e teste iguais aos de `53e940f`): (1) um link criado antes (só por `Bash` ou fora do Claude Code) leva `Write` ou `Edit` a uma migration do `main` sem negação: link de diretório seguido de `..`, link pendente e link físico; se o Claude Code normaliza o `file_path` antes do hook: não conferido; (2) `GIT_DIR` ou `GIT_WORK_TREE` no ambiente do hook faz a migration do `main` passar (o script não limpa `GIT_*`); (1) e (2) sem amostra de limite até o dono responder; (3) quatro casos novos no fim de `web/tests/unit/hook-migration-existente.test.ts` (T-E7 repositório sem commit, T-E8 `ls-tree` que falha, T-E9 `tool_name` que não é texto, T-P10 `supabase/migrations/` aninhada fora da raiz), cada um morto pelo seu mutante (Q8, Q7, Q14, Q9), nenhum caso existente editado, nada sob `.claude/` alterado. Baixa prioridade | `@po` prioriza; `@dev` `@qa` | D-14 | 0,25 d (palpite, não medido) | Item (3) feito: 4 casos novos, Q7, Q8, Q9 e Q14 mortos, nenhum caso existente editado, `lint`, `typecheck` e `test` verdes; itens (1) e (2) transferidos à D-23 |
```

D-23 (nova; pergunta ao dono, em linguagem simples):

```text
| D-23 | **[Dono]** Itens (1) e (2) da D-18, que só se fecham mudando o script do "porteiro" das migrations (`.claude/hooks/block-existing-migration-edit.cjs`, arquivo sob `.claude/` que nenhum agente edita sem o senhor). (a) O senhor autoriza editar o script para que ele reconheça o atalho de pasta seguido de `..` (1a) e o atalho que aponta para migration ausente do disco (1b), e para que ele ignore as variáveis `GIT_*` do ambiente (2)? Resposta por item. (b) O link físico (1c: dois nomes para o mesmo arquivo) não tem correção medida: prefere uma regra nova (candidata: recusar arquivo com mais de um nome, não medida) ou aceita o limite, com o seu motivo? Sem resposta, os três seguem abertos e declarados, e a rede de trás (o `check:migrations` do CI) continua valendo | Dono responde; `@sm` `@po` `@dev` `@qa` se autorizado | D-18 (item 3) | sem estimativa (depende da resposta do dono) | Resposta do dono por item registrada no STATUS; se autorizado, story nova com amostra vermelha antes do código e o arquivo de teste inteiro verde; se aceito, a frase de limite com o motivo do dono |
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

## Validação do `@po` (2026-12-15, só a parte A)

Pax (`@po`), `validate-next-story` em modo autônomo. Escopo pelo orquestrador: parte A (item 3, só `web/tests/unit/hook-migration-existente.test.ts`); parte B fora (D-23). Medidas refeitas por mim em cópia `git archive` de `9826cf7` (`/tmp/claude-0/s/944647417887/scratchpad/po-d18.DmBjd2`, pasta de `mktemp -d` conferida não vazia e com o prefixo esperado antes de qualquer escrita; `web/node_modules` por link só na cópia), Node v22.23.5, git 2.43.0. Scripts: `/tmp/claude-0/s/944647417887/scratchpad/po-d18-tools/mutantes.py` e `/tmp/claude-0/s/944647417887/scratchpad/po-d18-tools/amostras.diff`. Nada escrito na árvore além desta story.

### Medidas do `@po`

| Medida | Resultado |
|---|---|
| sha256 na base (`9826cf7`, iguais a `477e044`) | script `a89d9a092285708ef65de2249fc0dd0d4905996e86760493905af69c3f65adb3`; `settings.json` `ed462eca018c3aaad0d82ef9e8ed928170f157b0d371167f7b1e6afc0bea672e`; teste `aaacb1c73b5eb601a03e6f24a04092d1db6615233a4cec7ad9b08443084a307c` |
| `main` andou (`8cc1b12`) | `git diff --stat 477e044 8cc1b12 -- web/tests/unit/hook-migration-existente.test.ts .claude/`: vazio; `477e044` é ancestral de `8cc1b12` |
| Os 25 casos existentes, script da base | 25 de 25 |
| Mutantes Q7, Q8, Q9, Q9b, Q14 contra os 25 existentes | 25 de 25 cada (vivos na base: confirmado) |
| Arquivo com o patch, script da base | **29 de 29** (os quatro ramos: T-E7 R2, T-E8 R2, T-E9 R2 nas quatro entradas, T-P10 passa) |
| Q7 / Q8 / Q9 / Q14 com o patch | 28 de 29 cada; derrubam só T-E8 / T-E7 / T-P10 / T-E9, respectivamente |
| Q9b com o patch | 29 de 29 (equivalente por leitura; fora da lista) |
| Ambiente hostil: `GIT_DIR` e `GIT_WORK_TREE` de outro repositório e `TMPDIR` próprio (pasta de `mktemp -d`) | 29 de 29; `TMPDIR` vazio depois da execução (0 entradas); o outro repositório sem mudança (`git status --short`: 0 linhas) |
| `npm run lint` e `npm run typecheck` (cópia com o patch) | exit 0 e exit 0 |
| `npm test` da raiz (cópia com o patch) | **2782** testes, 2782 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 (= 2778 + 4) |
| `npm run check:migrations` (cópia) | PASS, 46 arquivos ativos, exit 0 |
| `git apply --check` do patch no worktree `wt-d18` | aplica (`web/tests/unit/hook-migration-existente.test.ts`); worktree sem mudança depois |
| Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo final | 0 |

### Texto exato das amostras (fixado pelo `@po`)

Patch completo (o `@dev` aplica com `git apply`, sem mudar byte; nenhum caso existente editado, nenhum import novo: `mkdtempSync`, `rmSync`, `spawnSync`, `join`, `assert`, `envLimpo`, `git`, `escrever`, `chamar`, `executar`, `assertNega`, `assertPassa`, `base`, `repo`, `DO_MAIN`, `R2` já existem no arquivo). `git diff --numstat`: 40 acrescentadas, 0 removidas. sha256 do arquivo final: `2372abaa9b7c20407fcff0ff3efd186ff9253677fcb8ab554202dc0585b67807` (326 linhas). sha256 do patch: `5275d82b781b380531132b06e1a33091ed541759d15b543366050dbfa02d43ef` (48 linhas, conforme gravado em `amostras.diff`). Contagem esperada: base + 4 (2782 sobre `477e044`; 2783 se a base for `8cc1b12` com 2779, número do orquestrador).

```diff
diff --git a/web/tests/unit/hook-migration-existente.test.ts b/web/tests/unit/hook-migration-existente.test.ts
index b23ba91..6676865 100644
--- a/web/tests/unit/hook-migration-existente.test.ts
+++ b/web/tests/unit/hook-migration-existente.test.ts
@@ -284,3 +284,43 @@ test('AC6: .claude/settings.json igual ao objeto fixado e script apontado existe
   assert.ok(caminho)
   assert.ok(existsSync(resolve(raizDoProjeto, caminho[1])))
 })
+
+// REL-FIX-123 (D-18, item 3): um caso por ramo do script que nenhum caso acima protegia.
+// Cada caso morre com um mutante nomeado na story (Q8, Q7, Q14, Q9). Os repositórios novos ficam
+// dentro de base, apagada pelo after; o git e o hook rodam com envLimpo(). Nenhum caso acima mudou.
+test('T-E7: repositório sem commit (sem origin/main e sem HEAD), Edit de migration no disco nega com R2', () => {
+  const semCommit = mkdtempSync(join(base, 'sem-commit-'))
+  git(semCommit, ['init', '-q'])
+  escrever(join(semCommit, 'supabase/migrations', DO_MAIN), 'select 1;\n')
+  assertNega(chamar('Edit', join(semCommit, 'supabase/migrations', DO_MAIN), semCommit), R2)
+})
+
+test('T-E8: ls-tree que falha (árvore do commit ausente de .git/objects) nega com R2', () => {
+  const semArvore = mkdtempSync(join(base, 'sem-arvore-'))
+  git(semArvore, ['init', '-q'])
+  escrever(join(semArvore, 'supabase/migrations', DO_MAIN), 'select 1;\n')
+  git(semArvore, ['add', '-A'])
+  git(semArvore, ['commit', '-q', '-m', 'head'])
+  const arvore = git(semArvore, ['rev-parse', 'HEAD^{tree}']).trim()
+  rmSync(join(semArvore, '.git/objects', arvore.slice(0, 2), arvore.slice(2)))
+  // O commit continua legível (o rev-parse do script acha HEAD); só o ls-tree falha.
+  git(semArvore, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'])
+  const lsTree = spawnSync('git', ['-C', semArvore, 'ls-tree', '-r', '--name-only', 'HEAD'], {
+    encoding: 'utf8',
+    env: envLimpo(),
+  })
+  assert.notEqual(lsTree.status, 0)
+  assertNega(chamar('Edit', join(semArvore, 'supabase/migrations', DO_MAIN), semArvore), R2)
+})
+
+test('T-E9: tool_name que não é texto (número, null, lista, ausente) nega com R2', () => {
+  const toolInput = { file_path: join(repo, 'supabase/migrations', DO_MAIN) }
+  for (const toolName of [42, null, ['Edit']]) {
+    assertNega(executar(JSON.stringify({ tool_name: toolName, tool_input: toolInput, cwd: repo })), R2)
+  }
+  assertNega(executar(JSON.stringify({ tool_input: toolInput, cwd: repo })), R2)
+})
+
+test('T-P10: web/supabase/migrations/<nome do main>, aninhada fora da raiz, passa', () => {
+  assertPassa(chamar('Edit', join(repo, 'web/supabase/migrations', DO_MAIN), repo))
+})
```

Texto exato dos comentários (já dentro do patch): as três linhas de cabeçalho (`// REL-FIX-123 (D-18, item 3): ...`, `// Cada caso morre com um mutante nomeado na story (Q8, Q7, Q14, Q9). ...`, `// dentro de base, apagada pelo after; ...`) e a linha `// O commit continua legível (o rev-parse do script acha HEAD); só o ls-tree falha.` em T-E8. Nenhum outro comentário.

Por que cada amostra é verdadeira: T-E7 (repositório com `git init` sem commit: `rev-parse --show-toplevel` funciona, `origin/main` e `HEAD` não existem, script `:101`); T-E8 (o objeto da árvore é apagado de `.git/objects`; o próprio teste prova que `rev-parse --verify HEAD^{commit}` sai 0 e que `ls-tree` sai diferente de 0, script `:104`); T-E9 (quatro entradas com `tool_name` que não é texto, script `:61`; usa `executar` porque `chamar` só aceita texto); T-P10 (`<repo>/web/supabase/migrations/<do main>` não existe no disco; o caminho canônico contém `/supabase/migrations/` e o relativo à raiz começa por `web/`, script `:91`; nada é escrito em `repo`).

### Lista fechada de mutantes (troca de texto no script, só em cópia)

| Id | Texto original (uma linha do script) | Texto do mutante | Morre em |
|---|---|---|---|
| Q7 | `  if (listing === null) return R2;` (`:104`) | `  if (listing === null) return null;` | T-E8 |
| Q8 | `  if (ref === null) return R2;` (`:101`) | `  if (ref === null) return null;` | T-E7 |
| Q9 | `  if (!relative.toLowerCase().startsWith(PREFIXO)) return null;` (`:91`) | `  if (!relative.toLowerCase().startsWith(PREFIXO)) return R1;` | T-P10 |
| Q14 | `  if (!isObject(input) \|\| typeof input.tool_name !== 'string') return R2;` (`:61`) | `  if (!isObject(input)) return R2;` | T-E9 |

Q9b (remover a linha `:91`) é **equivalente** e fica **fora** (29 de 29 com o patch; sem a linha, o relativo que não começa pelo prefixo nunca é igual a um nome do `ls-tree -- supabase/migrations/`). MG e MR são da parte B (D-23), fora. Nenhum outro mutante entra no gate desta story; mutante novo achado pelo `@qa` vai para linha nova do plano, não reabre esta story.

### Regra de parada para o gate do `@qa`

PASS só se tudo abaixo vale na cabeça do `@dev`: (1) sha256 do arquivo de teste = `2372abaa9b7c...b67807` e numstat 40/0; (2) script e `settings.json` com os sha256 da base e nenhum arquivo sob `.claude/` ou `.aiox-core/` no diff; (3) arquivo isolado 29 de 29; (4) Q7, Q8, Q9 e Q14 (textos acima) derrubam exatamente T-E8, T-E7, T-P10 e T-E9, e com os 25 casos sem o patch ficam 25 de 25; (5) `npm test` = base + 4 com 0 fail e "Piso de cobertura: OK.", `lint`, `typecheck`, `check:migrations` verdes; (6) varredura de invisíveis 0. Qualquer divergência de (1) a (4): FAIL e volta ao `@dev` para reaplicar o patch, sem negociar texto novo no gate. Se o arquivo de teste mudou no `main` antes da implementação (sha256 da base diferente de `aaacb1c73b5e...`), **para**: o `@po` refaz o patch, o `@dev` não adapta por conta própria. Máximo de 2 iterações de gate; na terceira, escala ao orquestrador. Achados sobre os itens (1) e (2) não bloqueiam este gate: vão para a D-23.

### Amostras de caracterização dos itens 1 e 2: **não entram agora**

[AUTO-DECISION] Amostras que só fixam o limite atual (o hook deixa passar 1a, 1b, 1c e `GIT_*`) entram já como caracterização? → **Não; só depois da resposta do dono na D-23** (motivo: um teste que exige "passa" cristaliza a brecha como comportamento esperado; se o dono autorizar o conserto, o teste fica vermelho e precisa ser editado, o que a regra 6 só permite por decisão registrada; se o dono aceitar o limite, a amostra de caracterização entra **com o motivo dele** no nome ou no comentário, e aí ela documenta uma decisão em vez de inventar uma. O limite já está escrito sem teste: cabeçalho do script `:8`, esta story, o gate da `REL-FIX-098` e a linha D-18; a rede de trás, `check:migrations` do CI, continua). A amostra do `GIT_*` ainda exigiria injetar variável no ambiente do hook depois do `envLimpo`, mudança de padrão do arquivo que é melhor fazer uma vez só, no conserto.

### Checklist de 10 pontos (`story-lifecycle`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | PASS | o título ainda cita links e `GIT_*`; o cabeçalho "Tipo" e a seção da parte B dizem que esses itens saíram (nome do arquivo mantido para não quebrar referência) |
| 2 | Descrição completa | PASS | "Problema" em linguagem simples para o dono e tabela com arquivo e linha |
| 3 | AC testáveis | PASS | AC1 a AC5 com sha256, numstat, contagem e mutante por caso |
| 4 | Escopo IN/OUT | PASS | parte B fora (D-23); D-17 fora; `.claude/` intacto (AC4) |
| 5 | Dependências | PASS | D-14 no `main`; `main` andou sem tocar os três arquivos (medido) |
| 6 | Estimativa | PARTIAL | 0,25 d do plano é palpite; a parte A é um patch de 40 linhas já medido |
| 7 | Valor | PASS | quatro ramos do porteiro deixam de poder quebrar com a suíte verde |
| 8 | Riscos | PASS | riscos do `@sm`; os da parte B ficam para a D-23 |
| 9 | Critério de pronto | PASS | regra de parada do gate acima |
| 10 | Alinhamento com o plano | PASS | D-18 item 3; textos D-18 e D-23 fixados (7 barras cada, uma linha física) |

**Decisão: GO, 9/10.** Status Draft → Ready (só a parte A).

### Não conferido pelo `@po`

- A contagem 2779 do `main` em `8cc1b12` (número do orquestrador); não rodei a suíte nessa base.
- Comportamento do Claude Code (normalização de `file_path`, `GIT_*` no ambiente do hook): fora da parte A.
- CI (Node 22.18.0), macOS e Windows; E2E; CodeRabbit; diagnóstico SYNAPSE.
- Que as amostras não escrevem fora de `base`: conferido por leitura do patch e pelo `TMPDIR` próprio vazio depois; não houve rastreio de chamadas de sistema.

## Dev Agent Record

Dex (`@dev`), `develop-story` em modo YOLO, só a parte A. Worktree `wt-d18`, branch `local/d18`, cabeça de partida `484f2dd`. Node v22.23.5, git 2.43.0 (os do `@po`; não reconferidos por mim). Nada sob `.claude/` nem `.aiox-core/` editado.

### Commits (locais, sem push)

| Commit | O quê |
|---|---|
| `1027280` | `test(hook)`: o patch do `@po` aplicado com `git apply`, sem mudança de byte |
| (o commit desta atualização da story) | `docs(story)`: tarefas, Dev Agent Record, File List, Change Log, Status InReview |

### Medidas

| Medida | Resultado |
|---|---|
| Patch extraído do bloco `diff` desta story × `po-d18-tools/amostras.diff` | `cmp` igual; sha256 `5275d82b781b380531132b06e1a33091ed541759d15b543366050dbfa02d43ef` nos dois; 48 linhas |
| `git apply --check` e `git apply` no worktree | aplica sem erro |
| Arquivo final | sha256 `2372abaa9b7c20407fcff0ff3efd186ff9253677fcb8ab554202dc0585b67807`, 326 linhas; `git diff --numstat`: 40 0 |
| AC3 por script (Python, nomes `test('...')`) | 25 nomes antigos; 29 no total; os 25 primeiros iguais; o arquivo antigo é prefixo exato de bytes do novo; `skip`, `todo`, `only`: 0 |
| AC4 | script `a89d9a092285...` e `settings.json` `ed462eca018c...` com o sha256 da base; `git diff --name-only 477e044 HEAD` sem `.claude/` nem `.aiox-core/` (0 linhas) |
| Arquivo isolado no worktree (`node --experimental-strip-types --test tests/unit/hook-migration-existente.test.ts`, no `web/`) | 29 de 29, 0 fail |
| Mutantes (cópia `git archive 1027280` em pasta de `mktemp -d`, mutante numa cópia do script dentro da cópia; script meu, `dev-d18.H8Y1t5/mut-dev.py`) | sem mutante: 25/25 (teste antigo) e 29/29 (com o patch). Q7: 25/25 e 28/29, cai só T-E8. Q8: 25/25 e 28/29, cai só T-E7. Q9: 25/25 e 28/29, cai só T-P10. Q14: 25/25 e 28/29, cai só T-E9. Q9b: 25/25 e 29/29 (equivalente, fora da lista). Script e teste da cópia restaurados ao sha256 original no fim |
| `npm run lint` / `npm run typecheck` (raiz do worktree, link temporário de `node_modules`) | exit 0 / exit 0 |
| `npm test` (raiz) | **2782** testes, 2782 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 (= 2778 + 4) |
| `npm run check:migrations` | PASS, 46 arquivos ativos, exit 0 |
| Link de `node_modules` | removido antes do commit da story; `git status --short` limpo |
| Varredura de invisíveis (Cf, Zs fora de U+0020, CR) | arquivo de teste: 0; esta story: 0 |

### Não conferido pelo `@dev`

- CI (Node 22.18.0), macOS e Windows; E2E; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE.
- Mutantes pela suíte inteira (só pelo arquivo isolado, como pede o AC2).
- Contagem sobre o `main` de hoje (`8cc1b12`): a branch não foi refeita; 2782 é sobre `477e044`.
- Rastreio de chamadas de sistema das amostras (escrita só dentro de `base`): só por leitura do patch.

## QA Results

### Data da revisão: 2026-12-15

### Revisado por: Quinn (`@qa`), gate da parte A, iteração 1

**Decisão: CONCERNS (não bloqueante; aprova sem retorno ao `@dev`).** Gate: `docs/qa/gates/REL-FIX-123-hook-migration-residuos-da-d14-links-git-dir-e-ramos-sem-amostra-d18.yml`.

Medido pelo `@qa` (worktree `68d8415` e cópias `git archive` de `477e044` e `68d8415` em `/tmp/claude-0/s/944647417887/scratchpad/qa-d18.APZf4x`, pasta de `mktemp -d` com prefixo conferido; Node v22.23.5, git 2.43.0):

| Medida | Resultado |
|---|---|
| Arquivo de teste | sha256 `2372abaa9b7c20407fcff0ff3efd186ff9253677fcb8ab554202dc0585b67807`, 326 linhas, numstat 40 0; as 40 linhas iguais às do patch da story; o arquivo de `477e044` é prefixo exato de bytes do novo |
| Casos | 25 nomes antigos iguais e na mesma ordem, 4 novos; 0 `skip`, `todo`, `only` |
| `.claude/` e `.aiox-core/` | sem diff; script `a89d9a092285...` e `settings.json` `ed462eca018c...` iguais à base |
| Arquivo isolado | 29 de 29 (antigo: 25 de 25) |
| Gate da raiz (worktree) | `lint` 0, `typecheck` 0, `npm test` 2782 pass, 0 fail, "Piso de cobertura: OK.", `check:migrations` PASS (46); base `477e044` rodada pelo `@qa`: 2778 |
| Lista fechada | Q7 só T-E8, Q8 só T-E7, Q9 só T-P10, Q14 só T-E9 (28 de 29 cada; 25 de 25 cada no arquivo antigo); Q9b 29 de 29 (equivalente) |
| Mutantes do `@qa` | X1 a X5 (cada entrada de T-E9 mata um), X6, X7, X8 (razão trocada) mortos só pelo seu caso; X9 e X10 equivalentes por leitura; **X11 (sem `^{commit}` na `:96`) vivo na base e na cabeça** (TEST-RF123-01, low, linha D-24 proposta) |
| Comentários | os quatro verdadeiros; o de T-E8 conferido por script instrumentado (`HEAD^{commit}` 0, `ls-tree` 128) |
| Escrita | os 4 casos novos com `TMPDIR` próprio: pasta vazia depois; `strace -f`: nenhuma escrita fora do `TMPDIR` |
| Plataforma | casos novos sem link; T-E8 supõe objeto solto (falha vira vermelho, nunca verde falso) |
| Invisíveis | 0 no teste, na story e no gate |

Não conferido: CI e Node 22.18.0, suíte sobre `8cc1b12` (esperado 2783), mutantes pela suíte inteira, varredura de mutantes exaustiva, comportamento do Claude Code, CodeRabbit. Condições para o PR: rebase com o CI = base do `main` + 4 (COND-RF123-01) e linhas D-18, D-23 e D-24 do gate no plano (COND-RF123-02). [AUTO-DECISION] Status fica InReview; o Done é do orquestrador depois do merge, como nas stories anteriores.

### Gate Status

Gate: CONCERNS → docs/qa/gates/REL-FIX-123-hook-migration-residuos-da-d14-links-git-dir-e-ramos-sem-amostra-d18.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1.0 | Draft: medidas refeitas em `477e044`, opções por item, partes A e B, linhas D-18 e D-23 propostas | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10), só a parte A: Status Draft → Ready; parte B fora (D-23); patch das amostras fixado (sha256 final `2372abaa9b7c`, 40/0, 2778 + 4 = 2782 medido), lista fechada Q7, Q8, Q9, Q14 com texto exato, regra de parada do gate, caracterização dos itens 1 e 2 adiada, linhas D-18 e D-23 fixadas | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Parte A implementada: patch aplicado sem mudança de byte (`1027280`; sha256 `2372abaa9b7c`, 40/0, 29 de 29), Q7, Q8, Q9 e Q14 mortos cada um no seu caso, gate 2782 verde; Status Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.3.1 | QA gate da parte A: CONCERNS não bloqueante (lista fechada morta, 2782 verde, comentários verdadeiros; X11 vivo vira D-24); Status segue InReview | Quinn (`@qa`) |
| 2026-12-15 | 1.0.0 | Status: InReview → Done. PR #195 mesclado (`bfd0709`); CI do PR run `49648376119` (cabeça `e6e9f62`), tentativa 1: 11 jobs success e 1 skipped, 2786 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49650157741` (`bfd0709`), tentativa 1, 11 jobs success e 1 skipped, 2786 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8581393876` success. Total do CI do PR = base do `main` (2782) + 4. O status `Vercel` do commit do PR ficou `failure` por limite da conta (mais de 100 deployments no dia), sem Preview; o CI do repositório não depende do Preview e o PR só muda teste e documento. A story fecha só a parte A (item (3) da D-18); os itens (1) e (2) dependem do dono (linha D-23); sobra low na linha D-24 | Orquestrador |
