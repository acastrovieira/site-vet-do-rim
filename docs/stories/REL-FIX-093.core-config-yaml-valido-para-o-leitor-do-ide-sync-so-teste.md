# REL-FIX-093 — `core-config.yaml` lido como YAML de verdade: o que o `ide-sync` não consegue carregar passa a reprovar (só teste)

**Status:** Draft (2026-12-14)
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **D-08** de `docs/plano-conclusao-2026-12.md:215` (o que sobra da `REL-FIX-085`, D-07): achados `P3b`, `P18` e `P19` da story de origem (`docs/stories/REL-FIX-085.guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.md`, tabela do ataque do `@po`, `:259-277`) e `TEST-RF85-02` (`low`) do gate `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml` (`:267-289`; o caso "CR sozinho antes de um alvo" do `TEST-RF85-03` também foi apontado para a D-08 no gate, `:290-315`; ver Divergência 6). Story anterior da mesma família: `docs/stories/REL-FIX-078.coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.md` (Done, no `main`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-085` (D-07, Done, mesclada, `47fd84b`). Árvore do levantamento: `origin/main` em `c4a1944`, worktree `wt-d08`, branch `local/d08`.
**Numeração:** `REL-FIX-093` indicada pelo orquestrador; `REL-FIX-089` a `REL-FIX-092` não existem nesta árvore (`docs/stories/` termina em `REL-FIX-088`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`, sem `.aiox-core/` (nem o `core-config.yaml`), sem `.claude/CLAUDE.md`, sem dependência nova.** Cria **um** arquivo de teste: `web/tests/unit/core-config-yaml-valido.test.ts`. Nenhum teste da pasta `guardrails/` muda.
**Como foi conferido:** leitura mais **execução**, tudo em cópia fora da árvore (`git archive HEAD` do repositório inteiro, `web/node_modules` por link, Node v22.23.5). Nela: (a) a base (`npm test`, `lint`, `typecheck`, o arquivo do guardrail); (b) **34 formas** aplicadas ao `core-config.yaml` real e lidas pelo `js-yaml` 4.3.2, pela função `loadConfig` do `ide-sync` (recortada do arquivo real e executada com esse `js-yaml`) e pelo pacote `yaml` 2.9.0, mais o guardrail de hoje (os 7 testes sobre cada texto); (c) o **protótipo** (um arquivo, 3 testes) com `lint`, `typecheck`, `npm test`, as 34 formas e 6 mutantes; (d) **20000 edições** de uma linha (semente fixa) comparando o `js-yaml` com a regra do protótipo.

## Problema

### Em linguagem simples (para o dono)

O arquivo `.aiox-core/core-config.yaml` diz, entre outras coisas, quais ferramentas de IDE o comando `ide-sync` pode recriar. Hoje só a do Claude Code está ligada; as outras foram desligadas de propósito (ITER-006). O `ide-sync` lê o arquivo com uma biblioteca de YAML e, **se a leitura dá erro, ele ignora o arquivo inteiro e usa o padrão do próprio script, que liga todas as sete**. Ou seja: um erro de digitação em qualquer linha do arquivo, mesmo longe do trecho que importa, faz o comando recriar as pastas de IDE que foram removidas.

Já existe um teste que protege esse arquivo (o guardrail da `REL-FIX-078`, endurecido pela `REL-FIX-085`), mas ele **lê o arquivo como texto, só em alguns blocos**, e não sabe o que é YAML válido. É como conferir um contrato só nas cláusulas 1 a 5 e não ver que a cláusula 40 está ilegível: o contrato inteiro é recusado e ninguém avisa. Este item acrescenta um teste que **abre o arquivo com um leitor de YAML de verdade** e reprova se o arquivo tem erro, mais de um documento ou algo que não vira objeto. Hoje o arquivo está certo e continua passando; o teste é só a trava para daqui para frente.

### No código (conferido em `c4a1944`)

| Peça | Onde | O que faz |
|---|---|---|
| Leitor do `ide-sync` | `.aiox-core/infrastructure/scripts/ide-sync/index.js:22` e `:115` | `const yaml = require('js-yaml')` e `yaml.load(content)` dentro de `loadConfig` (`:53-126`); o `catch` (`:121-123`) avisa "Could not load config, using defaults" e a função devolve `defaultConfig` (`:57-110`: sete alvos, todos `enabled: true`) no `:125` |
| Se `ideSync` não existe no arquivo | `:117-118`, `:125` | também devolve o padrão, **sem aviso** (medido, tabela abaixo) |
| Guardrail de texto | `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (422 linhas, 7 testes) | lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e o corpo de cada alvo; o cabeçalho (`:16-22`) declara que segue sem ver YAML inválido "em linha mais funda" e valor que o `js-yaml` não lê, "pendência D-08" |
| Regra da casa dos guardrails | `web/tests/unit/guardrails/guardrails-sem-import.test.ts:13-14` e `:50`, `:58` | só `node:*` e `typescript` em tempo de execução; cabeçalho de guardrail obrigatório |
| Pacote `yaml` | `web/package.json:63` (em `dependencies`, chave única), `web/package-lock.json` (raiz `^2.9.0`) | instalado em `2.9.0`; já usado por `web/src/lib/blog.ts:3` |
| `js-yaml` | `web/package.json:84` (só em `overrides`, `4.3.2`); `.aiox-core/package.json:45` (`^4.3.0`) | no `package-lock.json` é `dev: true` (transitivo, via eslint); **não** é dependência direta do `web` |

## Estado de hoje, medido (base `c4a1944`, cópia fora da árvore)

| Medida | Valor |
|---|---|
| `npm test` (da raiz) | **2541/2541**, `fail 0`, "Piso de cobertura: OK." (o plano esperava 2541; confere) |
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `guardrails/ide-config-e-agents-md.test.ts` sozinho | 7/7 (`grep -c '^test('` = 7) |
| pasta `web/tests/unit/guardrails` (25 arquivos) | 1008/1008 |
| `.aiox-core/core-config.yaml` real | 396 linhas, 0 CR, lido sem erro pelos três leitores (linha REAL abaixo) |
| Leitor que o `ide-sync` usa | `js-yaml` (`index.js:22`). Medi com o `js-yaml` **4.3.2** de `web/node_modules`; `.aiox-core/` não tem `node_modules` nem `node_modules` na raiz nesta árvore, então a versão que o `ide-sync` carregaria numa instalação própria não foi conferida |
| Pacote `yaml` | dependência direta do `web` (`dependencies`, 1 ocorrência da chave em `package.json`), `^2.9.0`, instalado **2.9.0** (confirmado por `require` do `package.json`, do lock e de `node_modules/yaml/package.json`) |

### Reprodução (cada linha: um trecho do `core-config.yaml` real trocado; contagem 1 conferida por script)

Colunas: **`js-yaml`** = `yaml.load` 4.3.2; **`ide-sync`** = a função `loadConfig` recortada do arquivo real e executada com esse `js-yaml` (quantos alvos ficam ligados; "padrão" = caiu no `catch`, 7 ligados); **`yaml`** = `parseAllDocuments` 2.9.0 (docs, erros, e se `toJS` lança); **guardrail** = os 7 testes de hoje sobre o texto trocado; **novo** = os 3 testes do protótipo sobre o texto trocado (o AC1 lê o arquivo real).

| # | Forma | `js-yaml` | `ide-sync` | `yaml` 2.9.0 | guardrail hoje | novo |
|---|---|---|---|---|---|---|
| REAL | arquivo de hoje | ok | só `claude-code` | 1 doc, 0 erro | 7/7 | 3/3 |
| CRLF | arquivo inteiro com CRLF | ok | só `claude-code` | 0 erro | 7/7 | 3/3 |
| **P3b** | `enabled` repetida em `mcp` | lança (chave duplicada) | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **P18** | linha funda sob `ideSync.source` | lança (recuo) | **padrão** | 2 erros | **7/7 (passa)** | AC1 cai |
| **P19** | linha funda sob `slashPrefix` | lança (recuo) | **padrão** | 2 erros | **7/7 (passa)** | AC1 cai |
| **ALVO0** | alvo `codex:` levado para a coluna 0 | lança (recuo) | **padrão** | 7 erros | **7/7 (passa)** | AC1 cai |
| **Z1** | `zz: "a` logo antes de `ideSync:` | lança (aspas abertas) | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **Z5** | `path:` de um alvo com aspas abertas | lança | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **Z6** | `ideSync.enabled: "true` (aspas abertas) | lança | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **Z2** | alias sem âncora em `format` | lança (alias) | **padrão** | **0 erro**, `toJS` lança | **7/7 (passa)** | AC1 cai |
| **Z2p** | alias sem âncora em `path` | lança (alias) | **padrão** | **0 erro**, `toJS` lança | **7/7 (passa)** | AC1 cai |
| **Z3** | `? x` como valor de `path` | lança | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **Z4** | U+0085 depois de `{}` em `redirects` | lança | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| **Z4b** | U+3000 depois de `{}` em `redirects` | lança | **padrão** | 1 erro | **7/7 (passa)** | AC1 cai |
| P2 | `---` e um segundo documento | lança (um documento só) | padrão | **2 docs, 0 erro** | 4/7 (reprova) | AC1 cai |
| P1 | `"targets":` com aspas em `ideSync` | lança | padrão | 1 erro | 4/7 (reprova) | AC1 cai |
| P1d | `enabled` repetida em `ideSync` | lança | padrão | 1 erro | 4/7 (reprova) | AC1 cai |
| P3 | `mcp:` repetida na raiz | lança | padrão | 1 erro | 4/7 (reprova) | AC1 cai |
| P4 | `targets:#x` | lança | padrão | 7 erros | 4/7 (reprova) | AC1 cai |
| P6 | NBSP numa linha de `ide.configs` | lança | padrão | 1 erro | 5/7 (reprova) | AC1 cai |
| P7 | `? ideSync` na raiz | lança | padrão | 1 erro | 4/7 (reprova) | AC1 cai |
| P5 | U+000D sozinho leva `vscode` a ligado | **ok, liga `vscode`** | `claude-code` e `vscode` | **0 erro** | 4/7 (reprova) | **3/3 (não pega)** |
| P5b | U+000D sozinho, `enabled` repetida | lança | padrão | **0 erro** | 4/7 (reprova) | **3/3 (não pega)** |
| CRcodex | U+000D sozinho antes de `codex:` (`TEST-RF85-03`) | lança (recuo) | padrão | **0 erro** | 4/7 (reprova) | **3/3 (não pega)** |
| P10, P11, P17, P20 | comentário colado com espaço ou TAB (`gemini: # c`, `false<TAB># c`, `ideSync: # c`, `targets:<TAB># c`) | ok | só `claude-code` | 0 erro | 7/7 | 3/3 |
| P8, P9 | `%YAML 1.2` e `---` no começo; BOM (U+FEFF) no começo | ok | só `claude-code` | 0 erro | 4/7 (custo declarado da 085) | 3/3 |
| P16 | `<<: *a` com âncora em `ide` | ok | só `claude-code` | 0 erro | 5/7 (custo declarado) | 3/3 |
| QK | `"mcp":` com aspas (legítimo, fora dos blocos lidos) | ok | só `claude-code` | 0 erro | 4/7 (custo declarado) | 3/3 |
| MIS | `gemini` ligado só em `ideSync.targets`, tirado de `ide.configs` (RF78-04) | ok, **liga `gemini`** | `claude-code` e `gemini` | 0 erro | **7/7 (passa)** | 3/3 (não é desta story; é a D-09) |

Os ids `ALVO0`, `Z1` a `Z6`, `CRcodex`, `QK` e `MIS` são meus (os de `P1` a `P20` são os da story da 085). Arquivos de apoio: `scratchpad/sm-d08/measure.mjs` e `measure2.mjs` (medição), `measure-out.txt`, `measure2-out.txt` (saídas), `fuzz.mjs`, `fuzz-out.txt`, `root.mjs` (todos em `/tmp/claude-0/s/033409223554/scratchpad/sm-d08/`).

**Raiz que não é mapa** (`root.mjs`, `loadConfig` real): arquivo vazio, só comentário, lista (`- a`), escalar (`x`) e `ideSync:` sem corpo carregam **sem erro e sem aviso**, e o `ide-sync` devolve o padrão com os sete alvos ligados (`index.js:117-118`, `:125`). O guardrail de hoje já reprova essas raízes (sem `ide:` e `ideSync:`); o teste novo as reprova também (AC2) porque o plano manda reprovar "falha ao converter em objeto".

**Falsos positivos do teste novo** (20000 edições de uma linha sobre o arquivo real, semente fixa 20261214; inserir, apagar, recuar, acrescentar no fim, duplicar; `fuzz-out.txt`): 7910 os dois aprovam, 12088 o `js-yaml` lança e o novo reprova, **0** em que o `js-yaml` lança e o novo aprova, **2** em que o `js-yaml` lê e o novo reprova. Os dois: (i) uma linha só com TAB logo depois do corpo do escalar `|` de `qa_story_review_committed:` (o `yaml` dá `BAD_INDENT`); (ii) `#` colado em `redirects: {}` (`{}#`; o `yaml` dá `MISSING_CHAR`). É o lado seguro (reprova o que o `js-yaml` aceita), declarado no cabeçalho do teste, sem amostra que o fixe (AC5). As formas de U+000D sozinho (P5, P5b, CRcodex) foram medidas à parte: o `yaml` aprova e o `js-yaml` lança ou lê outro mapa; o guardrail as reprova (`rejectLoneCr`). A amostra de 20000 edições **não gera** U+000D sozinho (a linha `\r` inserida vem seguida de `\n`), então não mede essa classe.

## Divergências entre a linha D-08 do plano e o que medi

1. A linha diz que o `yaml` 2.9.0 dá "0 erro em `parseAllDocuments` e só lança em `toJS` ou `parse`" para alias sem âncora: **confirmado** (Z2 e Z2p, "0 erro", `toJS` lança). Sem divergência.
2. A linha diz "dependência direta do `web`, chave única": **confirmado** (`web/package.json:63`, em `dependencies`, 1 ocorrência; instalada 2.9.0). Acréscimo: `web/src/lib/blog.ts:3` já a importa em produção.
3. A linha diz que o conserto é "reprovar erro, mais de um documento ou falha ao converter em objeto": **as três são necessárias e medidas** (P2: 2 docs e 0 erro; Z2: 0 erro e `toJS` lança; M1, M2 e M3 do protótipo morrem um a um). Faltava dizer que **arquivo vazio e raiz que não é mapa** passam as três e fazem o `ide-sync` cair no padrão **sem aviso** (tabela acima): entram como quarta regra (D2).
4. A linha lista o critério "chave repetida em `mcp`, linha funda sob escalar, alvo na coluna 0, aspas abertas em linha lida, alias sem âncora em `format` e `? x` como valor reprovam": **todas reproduzem** (P3b; P18 e P19; ALVO0; Z1, Z5 e Z6; Z2; Z3). O critério da linha não lista, e entram no AC2, U+0085 e U+3000 depois de `{}` (o corpo da linha os cita), mais de um documento, arquivo vazio e raiz em lista.
5. A linha diz "`@architect` decide onde o teste mora": **medi o que a decisão precisa** (o guardrail `guardrails-sem-import` reprova um import de `yaml` na pasta, e o arquivo sem o cabeçalho de guardrail; ver "Onde o teste mora"). Proponho o `@po` fechar na D1 com essa medida; chamar o `@architect` fica como alternativa.
6. O gate da `REL-FIX-085` (`TEST-RF85-03`, `recommendation`, `:315`) diz que o "CR sozinho antes de um alvo" é caso da D-08 e que "o conserto da D-08 o fecha". **Não fecha**: CRcodex, P5 e P5b dão **0 erro** no `yaml` 2.9.0 e o teste novo fica 3/3 (tabela). O que reprova U+000D sozinho é o guardrail de texto (`rejectLoneCr`, iteração 2 da 085), que segue como está. A própria linha D-08 já faz essa ressalva ("o guardrail de texto segue valendo e é ele que reprova U+000D sozinho"); o gate diz o contrário.
7. A linha diz "nenhum teste da pasta `guardrails` muda": **compatível**, mas o cabeçalho do guardrail (`:16-22`) cita "pendência D-08" e fica desatualizado quando esta story entrar. Ver D4 e a relação com a D-09.
8. A linha diz "0,1 d": palpite do plano; o protótipo tem 123 linhas e 3 testes, sem lógica nova de parser.

## Valor

Fecha a classe "arquivo que o `js-yaml` não carrega": hoje **12** das 34 formas medidas passam no guardrail de texto (7/7) e fazem o `ide-sync` cair no padrão com as sete IDE ligadas (P3b, P18, P19, ALVO0, Z1, Z2, Z2p, Z3, Z4, Z4b, Z5, Z6); o teste novo reprova essas 12 e mais 7 que o texto já pegava (P1, P1d, P2, P3, P4, P6, P7): 19 formas, todas ilegíveis para o `js-yaml`. Custo: 123 linhas de teste e nenhuma dependência nova. Não muda o arquivo de configuração.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**Onde o teste mora: `web/tests/unit/core-config-yaml-valido.test.ts`** (raiz de `tests/unit`, ao lado de `coverage-floor.test.ts` e dos testes de feature), **fora de `guardrails/`**. Medido em cópia (o protótipo copiado para dentro da pasta, rodado `guardrails-sem-import.test.ts`): caem **2 dos 3** testes dele, com `core-config-yaml-valido.test.ts: import de yaml` (o import de pacote só admite `node:*` e `typescript`, `:14`) e `core-config-yaml-valido.test.ts sem o cabeçalho de guardrail` (`:58-64`). O primeiro é a regra 3 da seção 1.5 de `docs/qa/estrategia-de-testes-e-cobertura.md`; mudar a regra seria mexer em guardrail (proibido pela linha). Na raiz de `tests/unit` o glob `tests/unit/**/*.test.ts` o inclui sem lista manual (o runner compara com a varredura e `npm test` ficou verde com 2544), e a pasta `guardrails` segue com 1008 testes e os mesmos arquivos. O arquivo **não é guardrail** pela definição da 1.5 (regra 1: asserção sobre texto sem executar o que protege); ele executa um leitor de YAML sobre o arquivo, o mesmo tipo de leitura que o `ide-sync` faz. Não conta para a cobertura (o piso olha só `src/**`; "Piso de cobertura: OK." no protótipo).

**A regra** (função `yamlProblem(text)`, devolve o problema ou `undefined`):

1. `parseAllDocuments(text)` com mais de um documento ou nenhum: `documentos: N`.
2. Algum erro no documento: `erro: linha N` (a linha de `linePos`, sem o texto).
3. `doc.toJS()` lança (alias sem âncora): `objeto: falha ao converter`.
4. Valor que não é objeto não nulo nem lista: `raiz: não é mapa`.

Mensagens só com o tipo e o número da linha, **nunca o texto da linha** (o arquivo é configuração, mas a regra da casa vale: sem conteúdo em relatório). Os códigos de erro do `yaml` (`BAD_INDENT`, `DUPLICATE_KEY`...) **não são fixados** no teste: `web/package.json` declara `^2.9.0` e uma atualização pode renomear ou reclassificar.

**Amostras partem de um recorte embutido** (`RECORTE`, 29 linhas com `mcp`, `ide`, `ideSync` e dois alvos), não do arquivo real (lição da `TEST-RF85-04`: amostra sobre o arquivo real quebra por acaso quando o arquivo muda). O arquivo real só entra no AC1. `variant(from, to)` exige o trecho uma única vez no recorte.

### Protótipo medido (cópia fora da árvore; **não é a implementação**, a forma final é do `@dev`)

```ts
// REL-FIX-093 (D-08): o `.aiox-core/core-config.yaml` tem de ser YAML que o `ide-sync` lê. O
// `ide-sync` carrega o arquivo com `js-yaml` (`yaml.load`) e, se o carregamento lança, cai no
// padrão do script com todos os alvos ligados. Aqui o arquivo é lido por um leitor de YAML de
// verdade, o pacote `yaml` (dependência direta do `web`), e reprova mais de um documento, erro de
// leitura e falha ao converter em objeto. Não é guardrail de texto: fica fora de `guardrails/`
// porque importa o pacote `yaml` (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`).
// Limite: o pacote `yaml` não parte a linha em U+000D sozinho e o `js-yaml` parte; quem reprova
// U+000D sozinho é o guardrail ide-config-e-agents-md.test.ts. A mensagem diz o tipo e a linha,
// nunca o texto da linha.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { parseAllDocuments } from 'yaml'

const repoRoot = resolve(import.meta.dirname, '../../..')

// Devolve o problema ("documentos", "erro", "objeto" ou "raiz", com a linha quando há) ou undefined.
function yamlProblem(text: string): string | undefined {
  const docs = parseAllDocuments(text)
  if (docs.length !== 1) return `documentos: ${docs.length}`
  const [doc] = docs
  if (doc.errors.length > 0) return `erro: linha ${doc.errors[0].linePos?.[0].line ?? '?'}`
  let value: unknown
  try {
    value = doc.toJS()
  } catch {
    return 'objeto: falha ao converter'
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'raiz: não é mapa'
  return undefined
}

// Recorte embutido (não o arquivo real): as amostras não dependem do que o arquivo real tem hoje.
const RECORTE = [
  'markdownExploder: true',
  'mcp:',
  '  enabled: true',
  '  docker_mcp:',
  '    presets:',
  '      minimal:',
  '        servers:',
  '          - context7',
  'ide:',
  '  selected:',
  '    - claude-code',
  '  configs:',
  '    gemini: false',
  '    claude-code: true',
  'slashPrefix: AIOX',
  'ideSync:',
  '  enabled: true',
  '  source: .aiox-core/development/agents',
  '  targets:',
  '    claude-code:',
  '      enabled: true',
  '      path: .claude/commands/AIOX/agents',
  '      format: full-markdown-yaml',
  '    gemini:',
  '      enabled: false',
  '      path: .gemini/rules/AIOX/agents',
  '      format: full-markdown-yaml',
  '  redirects: {}',
  'squadsLocation: squads',
  '',
].join('\n')

// Troca um trecho que aparece uma única vez no recorte.
function variant(from: string, to: string): string {
  assert.equal(RECORTE.split(from).length, 2, `trecho não aparece uma única vez: ${JSON.stringify(from)}`)
  return RECORTE.replace(from, () => to)
}

test('REL-FIX-093 AC1: o core-config.yaml real é um documento YAML sem erro que vira objeto', () => {
  const real = readFileSync(resolve(repoRoot, '.aiox-core/core-config.yaml'), 'utf8')
  assert.equal(yamlProblem(real), undefined)
  assert.equal(yamlProblem(RECORTE), undefined)
})

test('REL-FIX-093 AC2: o que o js-yaml (o ide-sync) lança e o guardrail de texto não vê reprova', () => {
  const samples: Array<[string, string, string]> = [
    ['chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  enabled: false\n'), 'erro'],
    ['linha funda sob source', variant('  source: .aiox-core/development/agents\n', '  source: .aiox-core/development/agents\n    x: 1\n'), 'erro'],
    ['linha funda sob slashPrefix', variant('slashPrefix: AIOX\n', 'slashPrefix: AIOX\n  x: 1\n'), 'erro'],
    ['alvo gemini na coluna 0', variant('    gemini:\n', 'gemini:\n'), 'erro'],
    ['aspas abertas antes de ideSync', variant('ideSync:\n', 'zz: "a\nideSync:\n'), 'erro'],
    ['aspas abertas em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ".gemini/rules/AIOX/agents\n'), 'erro'],
    ['aspas abertas em ideSync.enabled', variant('ideSync:\n  enabled: true\n', 'ideSync:\n  enabled: "true\n'), 'erro'],
    ['? x como valor de path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ? x\n'), 'erro'],
    ['U+0085 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u0085\n'), 'erro'],
    ['U+3000 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u3000\n'), 'erro'],
    ['alias sem âncora em format', variant('      format: full-markdown-yaml\n    gemini:', '      format: *x\n    gemini:'), 'objeto'],
    ['alias sem âncora em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: *x\n'), 'objeto'],
    ['dois documentos', variant('squadsLocation: squads', 'squadsLocation: squads\n---\nx: 1'), 'documentos'],
    ['arquivo vazio', '', 'documentos'],
    ['raiz é lista', '- a\n- b\n', 'raiz'],
  ]
  const shape: Record<string, RegExp> = {
    erro: /^erro: linha \d+$/,
    objeto: /^objeto: falha ao converter$/,
    documentos: /^documentos: \d+$/,
    raiz: /^raiz: não é mapa$/,
  }
  for (const [label, text, kind] of samples) {
    assert.match(yamlProblem(text) ?? 'aprovado', shape[kind], label)
  }
})

test('REL-FIX-093 AC3: formas legítimas que o js-yaml lê seguem aprovadas', () => {
  const samples: Array<[string, string]> = [
    ['CRLF no arquivo todo', RECORTE.replace(/\n/g, '\r\n')],
    ['comentário colado com espaço após o nome do alvo', variant('    gemini:\n', '    gemini: # c\n')],
    ['TAB antes do comentário do enabled', variant('      enabled: false\n', '      enabled: false\t# c\n')],
    ['comentário na linha de ideSync', variant('ideSync:\n', '# c\nideSync: # c\n')],
    ['diretiva %YAML e --- no começo', variant('markdownExploder: true', '%YAML 1.2\n---\nmarkdownExploder: true')],
    ['BOM no começo', variant('markdownExploder: true', '\ufeffmarkdownExploder: true')],
    ['chave com aspas legítima em mcp', variant('true\nmcp:\n', 'true\n"mcp":\n')],
    ['âncora e << em ide', variant('ide:\n', 'x-a: &a\n  configs:\n    gemini: true\nide:\n  <<: *a\n')],
  ]
  for (const [label, text] of samples) {
    assert.equal(yamlProblem(text), undefined, label)
  }
})
```

Medido: 3 testes verdes; com `yamlProblem` trocada por `return undefined` o `AC2` cai (e `AC1` e `AC3` ficam verdes por desenho); `lint` 0, `typecheck` 0, `npm test` **2544/2544**, "Piso de cobertura: OK.".

## Critérios de Aceitação

Todos em `web/tests/unit/core-config-yaml-valido.test.ts` (e na story). Amostras sintéticas, sem PII, como texto; caractere especial só por escape.

1. **AC1 (o arquivo real).** O teste `REL-FIX-093 AC1` lê `.aiox-core/core-config.yaml` e exige `yamlProblem` indefinido (1 documento, 0 erro, vira mapa); o mesmo para o recorte embutido. Hoje: verde.
2. **AC2 (reprovadas).** O teste `REL-FIX-093 AC2` exige, para cada uma das **15 amostras**, o tipo e o formato certos (`erro: linha N`, `objeto: falha ao converter`, `documentos: N`, `raiz: não é mapa`): chave repetida em `mcp`; linha funda sob `source`; linha funda sob `slashPrefix`; alvo na coluna 0; aspas abertas antes de `ideSync:`; aspas abertas em `path`; aspas abertas em `ideSync.enabled`; `? x` como valor; U+0085 depois de `{}`; U+3000 depois de `{}` (tipo `erro`); alias sem âncora em `format` e em `path` (tipo `objeto`); dois documentos e arquivo vazio (tipo `documentos`); raiz em lista (tipo `raiz`). Com `yamlProblem` neutra (AC11), o `AC2` cai na primeira amostra.
3. **AC3 (legítimas seguem aprovadas).** O teste `REL-FIX-093 AC3` exige `undefined` para as **8 formas**: CRLF no arquivo todo; `gemini: # c`; TAB antes do comentário do `enabled`; comentário na linha de `ideSync`; `%YAML 1.2` e `---` no começo; BOM no começo; chave com aspas legítima em `mcp`; âncora e `<<` em `ide`. O arquivo real de hoje é verde (AC1).
4. **AC4 (mensagem sem texto).** `yamlProblem` devolve só o tipo e o número da linha; o `AC2` confere o formato por expressão regular (a linha tem de ser número). Nenhum teste fixa código de erro do `yaml`.
5. **AC5 (limites declarados no cabeçalho do teste).** O comentário de abertura diz, em frases que o `@dev` confere por execução: (a) que o `ide-sync` lê com `js-yaml` e cai no padrão se a leitura lança; (b) que o teste usa o pacote `yaml` e por isso fica fora de `guardrails/`; (c) que U+000D sozinho **não** é pego aqui (o `yaml` não parte a linha nele; o `js-yaml` parte) e quem reprova é o guardrail `ide-config-e-agents-md.test.ts`; (d) que o teste reprova a mais do que o `js-yaml` (linha só com TAB depois de escalar `|` e `#` colado depois de `{}`; 2 casos medidos em 20000 edições); (e) que ele **não** confere valores nem o mapa de alvos (isso é do guardrail); (f) que o `js-yaml` do `ide-sync` e o `yaml` do teste são leitores diferentes. Sem amostra que fixe (d).
6. **AC6 (totais só crescendo).** `grep -c '^test('` do arquivo novo = 3; `npm test` de **2541** para **2544** ("2541 + 3"); `guardrails/` segue 1008 e `ide-config-e-agents-md.test.ts` segue 7 e **igual byte a byte**. Se o `main` andar antes, medir de novo a base: "base mais 3".
7. **AC7 (nada fora do arquivo novo).** `git diff --stat origin/main` mostra só o arquivo de teste novo e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). **Nada** em `.aiox-core/` (nem `core-config.yaml`), `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json`, `web/package-lock.json` nem em outro teste. Nenhuma dependência nova (o `yaml` já está em `dependencies`).
8. **AC8 (regra da casa respeitada).** O arquivo fica fora de `guardrails/` (confere-se por `ls` e por `guardrails-sem-import`) e `guardrails-sem-import.test.ts` segue verde sem edição; o arquivo importa só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `yaml`.
9. **AC9 (formas aplicadas ao arquivo real).** Em cópia, cada uma das **19** formas da tabela com "AC1 cai" (P1, P1d, P2, P3, P3b, P4, P6, P7, P18, P19, ALVO0, Z1, Z2, Z2p, Z3, Z4, Z4b, Z5, Z6) aplicada ao `core-config.yaml` deixa o `REL-FIX-093 AC1` vermelho (e só ele); as **9** legítimas (CRLF, P8, P9, P10, P11, P16, P17, P20, QK), P5, P5b e CRcodex (limite: o guardrail as reprova) e MIS (é da D-09) deixam os 3 verdes. O `@dev` registra a tabela refeita.
10. **AC10 (mutantes).** Cada mutante do protótipo, aplicado um por vez em cópia, deixa o `AC2` vermelho: M1 (`docs.length < 1` em vez de `!== 1`), M2 (ignorar `doc.errors`), M3 (trocar `doc.toJS()` por `{}`), M4 (aceitar lista e escalar na raiz), M5 (aceitar arquivo vazio), M7 (tirar a linha da mensagem). Medido: 6 de 6 mortos, 2/3 (só o `AC2`).
11. **AC11 (vermelho antes do verde).** Com os três testes e `yamlProblem` devolvendo sempre `undefined`, cai só o `AC2` (1 de 3); com a regra, 3 de 3.
12. **AC12 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura por Python). U+0085, U+3000 e BOM entram só como escape (`\u0085`, `\u3000`, `\ufeff`).
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante (no teste novo, um por vez) | Cai | Medido no protótipo |
|---|---|---|---|
| M1 | `docs.length !== 1` vira `docs.length < 1` | `AC2` (dois documentos) | 2/3 |
| M2 | ignorar `doc.errors` | `AC2` (10 amostras `erro`) | 2/3 |
| M3 | `value = doc.toJS()` vira `value = {}` | `AC2` (alias) | 2/3 |
| M4 | raiz aceita lista e escalar (`value === null` só) | `AC2` (raiz em lista) | 2/3 |
| M5 | arquivo vazio aprovado | `AC2` (vazio) | 2/3 |
| M7 | mensagem sem o número da linha | `AC2` (formato) | 2/3 |
| M8 (do `@qa`) | trocar o arquivo real por outro caminho ou deixar de lê-lo | `AC1` | não medido |

Um mutante `slice(0, 1)` sobre os documentos foi descartado como equivalente (só difere de M1 com mais de um documento, que o `AC2` já pega).

## Tarefas (ordem TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, as linhas D-08 e D-09 do plano, a `REL-FIX-085` (tabela do ataque do `@po`, gate `TEST-RF85-02`) e `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (cabeçalho, `:1-30`).
- [ ] Base: `npm test` (2541), `lint`, `typecheck`, pasta `guardrails` (1008), arquivo do guardrail (7); cópia `git archive HEAD` fora da árvore, `web/node_modules` por link (nunca deixar link na árvore).
- [ ] **Vermelho (AC11):** os três testes com `yamlProblem` neutra; ver só o `AC2` cair.
- [ ] **Verde:** a regra de 4 passos; 3/3; `npm test` 2544.
- [ ] Cabeçalho do teste (AC5): cada frase conferida por execução.
- [ ] AC9: as 19 formas e as legítimas aplicadas ao arquivo real em cópia; registrar a tabela.
- [ ] AC10: os mutantes, um por vez; registrar `falhou/total`; apagar a cópia.
- [ ] AC7, AC8, AC12 e AC13; marcar as caixas, File List real, Dev Agent Record e Change Log.

## Riscos

- **O `yaml` e o `js-yaml` divergem em borda** (U+000D sozinho; 2 falsos positivos medidos). Mitigação: U+000D já é do guardrail; os falsos positivos são o lado seguro e ficam declarados (AC5 d).
- **Atualização do `yaml`** (`^2.9.0`): pode mudar o que é erro. Mitigação: o teste não fixa códigos; só o tipo e o formato. Uma amostra que passasse a aprovar vira vermelho com o rótulo dela.
- **Arquivo de configuração muda de propósito** (nova seção): continua válido; o teste só lê. Se um dia usar tag customizada (`!!algo`), o `yaml` pode reprovar o que o `js-yaml` aceita; não existe hoje (`grep '!!'` no arquivo: 0 linhas).
- **Dois leitores, uma verdade só no `ide-sync`:** o que o `ide-sync` de fato carrega depende do `js-yaml` instalado onde ele roda (`.aiox-core/package.json` `^4.3.0`); o teste aproxima, não substitui.

## Fora de escopo

- Qualquer edição de `.aiox-core/` (inclusive o `core-config.yaml`) e de `.claude/CLAUDE.md` (restrição do dono).
- U+000D sozinho (guardrail, fechado na iteração 2 da 085).
- **A D-09** (RF78-04, amostra do AC4, comentário da P7b, frase de custo): outra story, depois desta; ver "Relação com a D-09".
- Conferir **valores** (`enabled` booleano, mapa de alvos, divergência entre `ide.configs` e `ideSync.targets`): é do guardrail de texto e da D-09.
- Rodar o `ide-sync` de verdade, recriar pastas de IDE, mudar o script.
- Instalar ou declarar dependência (o `js-yaml` não é dependência direta; ver D5).

## Relação com a D-09

A D-09 (`docs/plano-conclusao-2026-12.md:216`) conserta **só** `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (regra do RF78-04, uma amostra de divergência no AC4, o comentário da P7b e a frase de custo do cabeçalho). Esta story cria **outro arquivo** e **não toca** esse. Logo: **não tocam o mesmo arquivo de teste**; sem conflito textual, e a ordem entre elas não importa para o código (o plano põe a D-09 depois). Dois pontos de contato: (1) o cabeçalho do guardrail (`:16-22`) chama de "pendência D-08" o que esta story cobre; quando ela entrar o texto fica defasado, e a atualização cabe à D-09 no mesmo arquivo (D4); (2) o RF78-04 (MIS na tabela: `gemini` ligado só em `ideSync`) não é pego por esta story, que só confere YAML válido (3/3); segue na D-09.

## Não conferido (registro do `@sm`)

- **Nenhum arquivo foi criado ou alterado na árvore de código**; tudo na cópia. O protótipo não é a implementação (forma final, nomes e texto do cabeçalho são do `@dev`). A story é o único arquivo novo na árvore.
- **O `ide-sync` não foi executado inteiro** (`fs-extra` e o resto não estão instalados): rodei só a função `loadConfig`, recortada do arquivo real, com o `js-yaml` 4.3.2 de `web/node_modules`. O que o `ide-sync` faz depois (recriar pastas) não foi executado; o dano "sete alvos ligados" é o do padrão do script (`index.js:57-110`).
- **A versão do `js-yaml` que o `ide-sync` carrega** em instalação própria do `.aiox-core` (`^4.3.0`) não foi conferida; medi 4.3.2.
- **As 20000 edições** são uma amostra (semente fixa, uma linha por edição), não o universo; o gate do `@qa` da 085 usou 123279 textos e outro gerador. Não repeti a comparação em massa dele.
- **Extensões de YAML 1.1** que o `js-yaml` aceita e o `yaml` não (além das 2 medidas): só o que as 20000 edições e as 34 formas mostraram; o `core-config.yaml` de hoje passa nos dois leitores.
- **CI, Node 22.18.0 do CI, outros sistemas, CodeRabbit** (CLI só no WSL do dono), E2E e Playwright: não executados; sem relação com a mudança.
- **O comportamento do `yaml` depois de `^2.9.0`**: só 2.9.0 medido.
- **A estimativa de 0,1 d** é palpite (a da linha), não medida. O `AC9` exige do `@dev` a tabela refeita; a minha foi com o protótipo.
- **`docs/STATUS.md`** cita `main` em `5d7b0cc`; `origin/main` aqui é `c4a1944` (STATUS atrás do `main`; fora do escopo, não conferi o resto).
- O mutante `M8` é proposta, não medido.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota nem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: o arquivo lido é configuração de ferramenta, as amostras são texto sintético e a mensagem do teste traz só tipo e número de linha.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/core-config-yaml-valido.test.ts` | **novo** (protótipo: `git diff --no-index --numstat /dev/null` dá `123 0`; esperado `+123 -0` no `git diff --numstat origin/main`, com variação do `@dev` no cabeçalho) |
| `docs/stories/REL-FIX-093.core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Total esperado do `npm test`: **2541 + 3 = 2544**. Nenhum arquivo de `.aiox-core/`, `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json` nem `web/package-lock.json`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| D1 | Onde o teste mora e quem decide (a linha diz `@architect`)? | **`web/tests/unit/core-config-yaml-valido.test.ts`, fora de `guardrails/`; o `@po` fecha com a medida desta story** (2 de 3 testes de `guardrails-sem-import` caem com o arquivo na pasta; na raiz `npm test` fica verde). Chamar o `@architect` só se o `@po` preferir outra pasta (subpasta nova inventaria convenção sem ganho) |
| D2 | Reprovar também arquivo vazio e raiz que não é mapa (lista, escalar)? | **Sim.** O `ide-sync` carrega esses sem erro e sem aviso e cai no padrão com sete alvos ligados (medido); o plano manda reprovar "falha ao converter em objeto"; custo: uma condição e duas amostras. O guardrail já reprova, então é redundância barata |
| D3 | Mensagem só com tipo e linha, sem fixar código de erro do `yaml`? | **Sim** (AC4). `^2.9.0` pode mudar códigos; texto de linha não vai para a saída |
| D4 | O cabeçalho do guardrail ("pendência D-08", `:16-22`) fica defasado: quem atualiza? | **A D-09**, no mesmo arquivo e no mesmo passo dos outros ajustes de cabeçalho dela (diz "coberto por `core-config-yaml-valido.test.ts`, REL-FIX-093"). Fazer aqui violaria "nenhum teste de `guardrails/` muda" e a ordem das duas stories fica solta. Alternativa: deixar defasado até a D-09 (aceitável, é só comentário) |
| D5 | Ler também com o `js-yaml` (o leitor real do `ide-sync`)? | **Não.** Não é dependência direta do `web` (só `overrides` e transitivo `dev`); declará-lo é dependência nova (proibido) e importar transitivo quebra num `npm install` que o remova. O `yaml` mede a mesma classe: 0 de 12088 edições (só de uma linha) em que o `js-yaml` lança e o novo aprova; U+000D sozinho foi medido à parte e é do guardrail |
| D6 | Amostras sobre recorte embutido (e não sobre o arquivo real)? | **Sim** (lição da `TEST-RF85-04`): amostra sobre o arquivo real quebra por acaso quando ele muda; o arquivo real só entra no AC1 |
| D7 | Aceitar os 2 falsos positivos medidos (TAB sozinho depois de `|`, `{}#`), declarados no cabeçalho e sem amostra? | **Sim.** Reprovar a mais é o lado seguro; fixar com amostra ata o teste a um detalhe do `yaml` |
| D8 | Estimativa: manter **0,1 d**? | **Manter** (palpite): um arquivo de 123 linhas, sem parser próprio |

## Decisão do `@architect` (D1)

**Decisão:** o teste mora em `web/tests/unit/core-config-yaml-valido.test.ts` (raiz de `tests/unit`), fora de `guardrails/`. Sem subpasta nova, sem configuração nova. Aceita a proposta do `@sm`.

**Razão:** pela definição da seção 1.5 de `docs/qa/estrategia-de-testes-e-cobertura.md` (regra 1), o arquivo não é guardrail: ele executa um leitor de YAML (`yaml`, dependência direta do `web`) sobre o arquivo, e a regra 3 proíbe esse import dentro de `guardrails/`. Pôr o arquivo na pasta exigiria mudar a regra ou o `guardrails-sem-import`, o que a linha D-08 proíbe. Uma subpasta nova criaria convenção para um arquivo só. A raiz de `tests/unit` já reúne testes que executam algo e não são guardrails.

**O que conferi** (leitura em `7d89dae`; execução numa cópia `git archive HEAD` fora da árvore, com `web/node_modules` por link só na cópia e o protótipo do `@sm` copiado de `sm-d08/cp`):

- Entra no `npm test` sem configuração nova: o runner (`web/scripts/run-unit-tests.mjs`) usa `UNIT_TEST_GLOB = 'tests/unit/**/*.test.ts'` (`web/scripts/lib/unit-test-discovery.mjs`) e compara com a varredura da pasta. Executado: 136 arquivos, 2544/2544, os 3 testes `REL-FIX-093 AC*` presentes na saída.
- Piso de cobertura: só `src/**` entra (`--test-coverage-include=src/**`); o arquivo importa só `node:*` e `yaml`, nada de `src/`. Executado: "Piso de cobertura: OK.".
- Guardrails de estrutura: com o arquivo na raiz, a pasta `guardrails/` segue com 25 arquivos e 1008/1008 (executado). Com uma cópia dele dentro da pasta, `guardrails-sem-import.test.ts` dá 1 de 3 (caem `import de yaml` e "sem o cabeçalho de guardrail"), o que confirma a medida do `@sm`. `unit-test-discovery.test.ts` segue verde dentro do `npm test`.
- `lint` (`eslint` sobre o arquivo) e `typecheck` (`tsc --noEmit`, `tsconfig.json` inclui `**/*.ts`) executados na cópia: 0 erro.
- Fronteira L1 a L4: o teste só lê `.aiox-core/core-config.yaml` (`readFileSync`, nada de escrita no arquivo). Esse arquivo é L3 (`core-config.yaml`), não L1 (`.aiox-core/core/`, `constitution.md`), e a fronteira trata de modificação, não de leitura. Já existe precedente: `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts:38` lê o mesmo arquivo.

**Não conferido:** CI do GitHub (o arquivo não existe na árvore; nada foi enviado); `npm run lint` e `npm run typecheck` completos pela raiz (rodei `eslint` só no arquivo novo e `tsc` no `web` da cópia); o texto final do `@dev`, que pode diferir do protótipo.

## Texto proposto para o plano (proposta do `@sm`; **não aplicado**, o plano é do orquestrador)

Substituição da linha D-08 depois do `@po` fechar D1 a D8 (executor sem `@architect` se a D1 for aceita; critério com os totais medidos):

```text
| D-08 | `core-config.yaml` válido para o leitor do `ide-sync`, o que sobra da `REL-FIX-085` (D-07), story `REL-FIX-093`: o guardrail por texto só lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e os corpos dos alvos; YAML inválido em linha mais funda fora desses blocos (chave repetida em `mcp`, linha funda sob um escalar, alvo levado para a coluna 0), aspas abertas em linha lida, alias sem âncora em `path` ou `format`, `? x` como valor e U+0085 ou U+3000 depois de `{}` passam verde e o `ide-sync` (`yaml.load` do `js-yaml`) cai no padrão do script com os sete alvos ligados (medido na `loadConfig` do `ide-sync` com `js-yaml` 4.3.2: 12 formas passam no guardrail de texto; P3b, P18, P19, ALVO0, Z1 a Z6). Conserto, só teste: `web/tests/unit/core-config-yaml-valido.test.ts` (fora de `guardrails/`, que não importa pacote: `guardrails-sem-import` reprova `yaml` na pasta) lê o arquivo com o pacote `yaml` (dependência direta do `web`, 2.9.0) e reprova mais de um documento ou nenhum, erro de leitura, falha em `toJS` (alias sem âncora: 0 erro em `parseAllDocuments`) e raiz que não é mapa. Ressalva medida: o `yaml` não parte a linha em U+000D sozinho (P5, P5b e CRcodex dão 0 erro); quem reprova é o guardrail de texto, que segue como está; o gate da `REL-FIX-085` (`TEST-RF85-03`) dizia que a D-08 o fecha, e não fecha. Falso positivo medido em 20000 edições: 2 (linha só com TAB depois de escalar `|`; `{}#`). Baixa prioridade | `@dev` `@qa` | D-07 | 0,1 d | As 19 formas da tabela reprovam o `AC1` sobre o arquivo real e as legítimas (CRLF, `%YAML`, BOM, `<<`, comentário colado) não; o `core-config.yaml` de hoje segue verde; nenhum teste de `guardrails/` muda; `npm test` 2541 -> 2544; lint, typecheck e test verdes |
```

`docs/STATUS.md`: sem mudança proposta antes do merge.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, `arquivo:linha` conferido em `c4a1944`) | OK |
| Relação com o plano e dependência (D-07 concluída; D-09 separada, arquivos diferentes) | OK |
| Arquivos a mudar identificados (um teste novo e a story); sem variável de ambiente, API, workflow nem dependência | OK |
| Referências com seção (linhas D-08 e D-09 do plano; `REL-FIX-085` tabela do `@po` e gate `TEST-RF85-02`/`03`; `REL-FIX-078`) | OK |
| Autocontida: 34 formas nos dois leitores, na `loadConfig` e no guardrail, 20000 edições, protótipo com totais, mutantes | OK |
| Casos de borda: U+000D sozinho (limite), arquivo vazio, raiz em lista, alias sem âncora, dois documentos, BOM, `%YAML`, CRLF, `<<` | OK |
| Teste: vermelho pela regra neutra (AC11), arquivo real verde, legítimas verdes, mutantes mortos, falso positivo declarado | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução; o que não executei está em "Não conferido" | OK |
| Restrições do dono: nada em `.aiox-core/`, `.claude/CLAUDE.md` nem dependência nova (AC7) | OK |
| CodeRabbit | N/A (CLI só no WSL do dono; mesma prática das stories anteriores) |
| Pendências | oito decisões do `@po`; estimativa não medida; o total 2541 muda se outra story entrar antes |

`[AUTO-DECISION]` Teste novo fora de `guardrails/`, na raiz de `tests/unit` → motivo: `guardrails-sem-import` reprova `import de yaml` e a falta do cabeçalho na pasta (medido).
`[AUTO-DECISION]` Mensagem só com tipo e linha, sem fixar código do `yaml` → motivo: `^2.9.0` pode reclassificar; regra da casa de não pôr conteúdo em saída.
`[AUTO-DECISION]` Incluir "raiz não é mapa" → motivo: o `ide-sync` cai no padrão sem aviso nesses casos (medido); a linha pede "converter em objeto".
`[AUTO-DECISION]` Não usar o `js-yaml` no teste → motivo: transitivo `dev`, não direto; declará-lo seria dependência nova.
`[AUTO-DECISION]` Amostras sobre recorte embutido → motivo: `TEST-RF85-04`.
`[AUTO-DECISION]` Não mexer no cabeçalho do guardrail aqui → motivo: a linha D-08 diz que nenhum teste de `guardrails/` muda; fica para a D-09 (D4).

## Change Log

| Data | Quem | O quê |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story em Draft: base `c4a1944` medida (2541), 34 formas, protótipo (3 testes, `+123 -0`, 2544), 6 mutantes, 8 decisões para o `@po`. Nada aplicado na árvore além desta story |
| 2026-12-14 | `@architect` (Aria) | D1 decidida: teste em `web/tests/unit/core-config-yaml-valido.test.ts`, fora de `guardrails/`; conferido em cópia (2544/2544, piso OK, `guardrails/` 1008/1008, dentro da pasta `guardrails-sem-import` cai 2 de 3). ACs sem mudança |
