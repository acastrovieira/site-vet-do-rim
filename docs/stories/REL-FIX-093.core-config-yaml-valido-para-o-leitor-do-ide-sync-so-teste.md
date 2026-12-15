# REL-FIX-093 — `core-config.yaml` lido como YAML de verdade: o que o `ide-sync` não consegue carregar passa a reprovar (só teste)

**Status:** Done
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

**Depois da D9 (`@po`):** o arquivo de T1 (168 linhas) reprova também 35 das 40 formas da mesma classe que o protótipo aprovava nas 181 medidas; as 5 restantes ficam declaradas (ver "Ataque do `@po`"); no arquivo real, 32 formas derrubam o `AC1` (eram 19), entre elas P5, P5b e CRcodex (U+000D sozinho).

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

**Onde o teste mora: `web/tests/unit/core-config-yaml-valido.test.ts`** (raiz de `tests/unit`, ao lado de `coverage-floor.test.ts` e dos testes de feature), **fora de `guardrails/`**. Medido em cópia (o protótipo copiado para dentro da pasta, rodado `guardrails-sem-import.test.ts`): caem **2 dos 3** testes dele, com `core-config-yaml-valido.test.ts: import de yaml` (o import de pacote só admite `node:*` e `typescript`, `:14`) e `core-config-yaml-valido.test.ts sem o cabeçalho de guardrail` (`:58-64`). O primeiro é a regra 3 da seção 1.5 de `docs/qa/estrategia-de-testes-e-cobertura.md`; mudar a regra seria mexer em guardrail (proibido pela linha). Na raiz de `tests/unit` o glob `tests/unit/**/*.test.ts` o inclui sem lista manual (o runner compara com a varredura e `npm test` ficou verde com 2544), e a pasta `guardrails` segue com 1008 testes e os mesmos arquivos. O arquivo **não é guardrail** pela definição da 1.5 (regra 1: asserção sobre texto sem executar o que protege); ele executa um leitor de YAML sobre o arquivo, o mesmo tipo de leitura que o `ide-sync` faz. Não conta para a cobertura (o piso olha só `src/**`; "Piso de cobertura: OK." no protótipo).

**A regra** (função `yamlProblem(text)`, devolve o problema ou `undefined`):

1. `parseAllDocuments(text)` com mais de um documento ou nenhum: `documentos: N`.
2. Algum erro no documento: `erro: linha N` (a linha de `linePos`, sem o texto).
3. `doc.toJS()` lança (alias sem âncora): `objeto: falha ao converter`.
4. Valor que não é objeto não nulo nem lista: `raiz: não é mapa`.

Mensagens só com o tipo e o número da linha, **nunca o texto da linha** (o arquivo é configuração, mas a regra da casa vale: sem conteúdo em relatório). Os códigos de erro do `yaml` (`BAD_INDENT`, `DUPLICATE_KEY`...) **não são fixados** no teste: `web/package.json` declara `^2.9.0` e uma atualização pode renomear ou reclassificar.

**Amostras partem de um recorte embutido** (`RECORTE`, 29 linhas com `mcp`, `ide`, `ideSync` e dois alvos), não do arquivo real (lição da `TEST-RF85-04`: amostra sobre o arquivo real quebra por acaso quando o arquivo muda). O arquivo real só entra no AC1. `variant(from, to)` exige o trecho uma única vez no recorte.

### Protótipo medido do `@sm` (cópia fora da árvore; **substituído** pelo arquivo de T1, ver D9; fica como registro)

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

Reescritos pelo `@po` (D9: regra endurecida depois do ataque). O texto exato do arquivo está em "Textos exatos e regra de parada do gate" (T1) e **prevalece**. Todos em `web/tests/unit/core-config-yaml-valido.test.ts` (e na story). Amostras sintéticas, sem PII, como texto; caractere especial só por escape.

1. **AC1 (o arquivo real).** O teste `REL-FIX-093 AC1` lê `.aiox-core/core-config.yaml` e exige `yamlProblem` indefinido; o mesmo para o recorte embutido. Hoje: verde.
2. **AC2 (o que faz o `ide-sync` cair no padrão reprova).** O teste `REL-FIX-093 AC2` exige, para cada uma das **24 amostras**, o tipo e o formato certos. Tipo `erro` (12): chave repetida em `mcp`; chave `1` e `"1"` em `mcp`; chave `true` e `"true"` em `mcp`; linha funda sob `source`; linha funda sob `slashPrefix`; alvo `gemini` na coluna 0; aspas abertas antes de `ideSync`; aspas abertas em `path`; aspas abertas em `ideSync.enabled`; `? x` como valor de `path`; U+0085 depois de `{}`; U+3000 depois de `{}`. Tipo `aviso` (3): tag desconhecida em `path`; `!!int` em texto; `%YAML 2.0`. Tipo `caractere` (3): U+0001 em valor; U+007F em valor; U+000D sozinho e `enabled` repetida em `gemini`. Tipo `objeto` (3): alias sem âncora em `format` e em `path`; `<<` com escalar em `ide`. Tipo `documentos` (2): dois documentos; arquivo vazio. Tipo `raiz` (1): raiz em lista. Medido (`final-samples.txt`): o `js-yaml` 4.3.2 lança nas 22 primeiras; arquivo vazio e lista ele lê, e o `ide-sync` cai no padrão sem aviso (`root-out.txt`).
3. **AC3 (legítimas seguem aprovadas).** O teste `REL-FIX-093 AC3` exige `undefined` para as **10 formas**: CRLF no arquivo todo; `gemini: # c`; TAB antes do comentário do `enabled`; comentário na linha de `ideSync`; `%YAML 1.2` e `---` no começo; BOM no começo; chave com aspas legítima em `mcp`; âncora e `<<` em `ide`; chaves `1` e `2` em `mcp`; U+0085 e TAB dentro de valor com aspas. O `js-yaml` lê as 10 (medido).
4. **AC4 (mensagem sem texto).** `yamlProblem` devolve só o tipo e o número da linha (`erro`, `aviso`, `caractere`) ou o tipo (`objeto`, `raiz`, `documentos: N`); o `AC2` confere por expressão regular. Nenhum teste fixa código de erro do `yaml`.
5. **AC5 (cabeçalho e comentários).** Iguais **letra a letra** a T1; cada frase com a sustentação da tabela T2.
6. **AC6 (totais).** `grep -c '^test('` do arquivo novo = 3; `npm test` = **base + 3** (isolado sobre `c4a1944`: 2541 → 2544); `guardrails/` segue 1008 e 25 arquivos; `ide-config-e-agents-md.test.ts` segue 7 e **igual byte a byte**.
7. **AC7 (nada fora do arquivo novo).** `git diff --numstat origin/main` (ou a base do momento) mostra `web/tests/unit/core-config-yaml-valido.test.ts` com 168 adições e 0 remoções e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). **Nada** em `.aiox-core/` (nem `core-config.yaml`), `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json`, `web/package-lock.json` nem em outro teste. Nenhuma dependência nova.
8. **AC8 (regra da casa).** O arquivo fica fora de `guardrails/` e `guardrails-sem-import.test.ts` segue verde sem edição; importa só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `yaml` (`isScalar`, `parseAllDocuments`).
9. **AC9 (formas aplicadas ao arquivo real).** Em cópia, cada uma das **32** formas que o `js-yaml` lança ou que ligam alvo (P1, P1d, P2, P3, P3b, P4, P5, P5b, CRcodex, P6, P7, P18, P19, ALVO0, Z1 a Z6, Z2p, Z4b, K1, K2, T1, T2, T3, G1, C1, C2, C3, CRc; receitas em `scripts/forms.mjs` do `@po`) deixa o `REL-FIX-093 AC1` vermelho (e só ele); as 9 legítimas (CRLF, P8, P9, P10, P11, P16, P17, P20, QK), REAL e MIS (é da D-09) deixam os 3 verdes. O `@dev` registra a tabela refeita.
10. **AC10 (mutantes).** Cada mutante da tabela abaixo, um por vez em cópia, deixa o teste indicado vermelho.
11. **AC11 (vermelho antes do verde).** Com os três testes e `yamlProblem` devolvendo sempre `undefined`, cai só o `AC2` (1 de 3); com a regra, 3 de 3.
12. **AC12 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura por Python). U+0001, U+007F, U+0085, U+3000, U+000D e BOM entram só como escape.
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

Medidos pelo `@po` no protótipo final (`scripts/mutants.mjs`, `final-mutants.txt`; cada um em árvore temporária com o `core-config.yaml` real).

| # | Mutante (no teste novo, um por vez) | Cai | Medido |
|---|---|---|---|
| M0 | `yamlProblem` neutra (AC11) | `AC2` | 1/3 |
| M1 | `docs.length !== 1` vira `docs.length < 1` | `AC2` (dois documentos) | 1/3 |
| M2 | ignorar `doc.errors` | `AC2` | 1/3 |
| M3 | `value = doc.toJS()` vira `value = {}` | `AC2` (alias, `<<`) | 1/3 |
| M4 | raiz aceita lista e escalar (`value === null` só) | `AC2` (raiz em lista) | 1/3 |
| M5 | arquivo vazio aprovado (`docs.length > 1`) | `AC2` (vazio) | 1/3 |
| M7 | `erro` sem o número da linha | `AC2` (formato) | 1/3 |
| M9 | sem `merge: true` | `AC2` (`<<` com escalar) | 1/3 |
| M10 | sem `uniqueKeys: sameKey` | `AC2` (`1` e `"1"`) | 1/3 |
| M11 | ignorar `doc.warnings` | `AC2` (tag, `%YAML 2.0`) | 1/3 |
| M12 | ignorar `badCharLine` | `AC2` (U+0001) | 1/3 |
| M13 | sem U+000D sozinho | `AC2` (U+000D) | 1/3 |
| M14 | U+0085 recusado (sem `c !== 0x85`) | `AC2` e `AC3` (U+0085) | 2/3 |
| M15 | sem a faixa alta (U+007F a U+009F, U+FFFE, U+FFFF) | `AC2` (U+007F) | 1/3 |
| M16 | `sameKey` compara o valor, não o texto | `AC2` (`1` e `"1"`) | 1/3 |
| M17 | `caractere` sem o número da linha | `AC2` (formato) | 1/3 |
| M18 | `aviso` sem o número da linha | `AC2` (formato) | 1/3 |
| M19 | sem a faixa de controle (U+0000 a U+001F) | `AC2` (U+0001) | 1/3 |
| M20 | U+000D antes de U+000A também conta como sozinho | `AC3` (CRLF) | 1/3 |
| M8 (do `@qa`) | trocar o arquivo real por outro caminho ou deixar de lê-lo | `AC1` só pelas formas do AC9 | não medido |

Um mutante `slice(0, 1)` sobre os documentos foi descartado como equivalente pelo `@sm` (só difere de M1 com mais de um documento, que o `AC2` já pega).

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story (sobretudo "Decisões do `@po`" e "Textos exatos e regra de parada do gate"), as linhas D-08 e D-09 do plano e `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (cabeçalho, `:1-30`).
- [x] Base: `npm test` (o total do momento), `lint`, `typecheck`, pasta `guardrails` (1008), arquivo do guardrail (7); cópia `git archive HEAD` fora da árvore, `web/node_modules` por link (nunca deixar link na árvore).
- [x] **Vermelho (AC11):** os três testes com `yamlProblem` neutra; ver só o `AC2` cair.
- [x] **Verde:** o arquivo de T1 letra a letra; 3/3; `npm test` base + 3; conferir por script que o arquivo é igual a T1 (sha256 em T1).
- [x] AC9: as 32 formas e as legítimas aplicadas ao arquivo real em cópia; registrar a tabela.
- [x] AC10: os mutantes, um por vez; registrar `falhou/total`; apagar a cópia.
- [x] AC7, AC8, AC12 e AC13; marcar as caixas, File List real, Dev Agent Record e Change Log.

## Riscos

- **O `yaml` e o `js-yaml` divergem em borda** (medido pelo `@po`: 5 formas que o `js-yaml` recusa e o teste aprova, todas implausíveis numa edição do arquivo; falsos positivos do lado seguro). Mitigação: a regra endurecida (D9) aproxima o `yaml` do `js-yaml` em caractere, chave repetida, aviso e `<<`; o que sobra fica declarado no cabeçalho (T1) e o conserto de raiz é a D-12 (`ide-sync` falhar fechado).
- **Atualização do `yaml`** (`^2.9.0`): pode mudar o que é erro. Mitigação: o teste não fixa códigos; só o tipo e o formato. Uma amostra que passasse a aprovar vira vermelho com o rótulo dela.
- **Arquivo de configuração muda de propósito** (nova seção): continua válido; o teste só lê. Se um dia usar tag customizada (`!!algo`), o `yaml` pode reprovar o que o `js-yaml` aceita; não existe hoje (`grep '!!'` no arquivo: 0 linhas).
- **Dois leitores, uma verdade só no `ide-sync`:** o que o `ide-sync` de fato carrega depende do `js-yaml` instalado onde ele roda (`.aiox-core/package.json` `^4.3.0`); o teste aproxima, não substitui.

## Fora de escopo

- Qualquer edição de `.aiox-core/` (inclusive o `core-config.yaml`) e de `.claude/CLAUDE.md` (restrição do dono).
- Mudar o guardrail de texto (ele segue reprovando U+000D sozinho, como hoje; o teste novo passa a reprovar também, D9).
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
| `web/tests/unit/core-config-yaml-valido.test.ts` | **novo** (real: `54ba1ca`, `168 0`, sha256 igual ao de T1; iteração 2: `e0c2e3d`, `88 21` contra `54ba1ca`, `235 0` contra `c4a1944`, sha256 igual ao de T1-it2), igual a T1 (`git diff --no-index --numstat /dev/null` do arquivo de T1 dá `168 0`; esperado 168 adições e 0 remoções no `git diff --numstat` contra a base; o protótipo de 123 linhas do `@sm` foi substituído) |
| `docs/stories/REL-FIX-093.core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Total esperado do `npm test`: **base do `main` no momento + 3** (isolado sobre `c4a1944`: 2541 + 3 = 2544, medido). Nenhum arquivo de `.aiox-core/`, `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json` nem `web/package-lock.json`.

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

## Texto proposto para o plano (proposta do `@sm`; **substituída** pelo texto do `@po` em "Texto proposto para o plano (do `@po`)")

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

## Validação do `@po`

**Veredito: GO 9/10.** Pax (`@po`), 2026-12-14, tarefa `validate-next-story` em modo autônomo, sobre `aa6d1d4` (story Draft em `7d89dae`, decisão D1 do `@architect` em `aa6d1d4`, base `c4a1944`).

**Como foi conferido.** Cópia `git archive HEAD` do repositório inteiro fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/po-d08/cp`), `web/node_modules` por link só na cópia, Node v22.23.5, `js-yaml` 4.3.2 e `yaml` 2.9.0 de `web/node_modules`. Scripts e saídas em `/tmp/claude-0/s/033409223554/scratchpad/po-d08/` (`scripts/attack.mjs`, `scripts/attack2.mjs`, `scripts/forms.mjs`, `scripts/mutants.mjs`, `scripts/samples.mjs`, `scripts/fuzz2.mjs`, `scripts/root.mjs`; saídas `final-*.txt`, `final-*.log`, `attack2-out.txt`, `fuzz2-out.txt`, `root-out.txt`). `scripts/rule.mjs` carrega `yamlProblem` do próprio arquivo de teste (tipos removidos por `stripTypeScriptTypes`), então a sonda mede o texto de T1, não uma cópia à mão.

**Afirmações centrais do `@sm`, conferidas:**

| Afirmação | Resultado do `@po` |
|---|---|
| Protótipo da story igual ao arquivo rodado | **Confirmado**: o bloco `ts` da story e `sm-d08/cp/web/tests/unit/core-config-yaml-valido.test.ts` são iguais (script Python, 123 linhas) |
| P3b, P18, P19, ALVO0, Z1 a Z6 passam no guardrail e o `ide-sync` cai no padrão | **Confirmado** na coluna `ide-sync` (`final-forms.txt`: "padrão (aviso) 7 ligados"); guardrail não refeito por mim (número do `@sm`) |
| Vazio, só comentário, lista, escalar e `ideSync:` sem corpo: padrão sem aviso | **Confirmado** (`root-out.txt`: "aviso: false", sete alvos ligados nos cinco) |
| 20000 edições: 0 burla, 2 falsos positivos (TAB depois de `\|`, `{}#`) | **Confirmado no tipo**, com contagem diferente: o meu gerador com a mesma semente e o mesmo pool dá 8017 / 11981 / **0** / **2**, os mesmos dois exemplos (`ins@232`, `append@342`); o `@sm` registrou 7910 / 12088 / 0 / 2. Não investiguei a diferença |
| U+000D sozinho não é pego pelo protótipo | Número do `@sm` (P5, P5b, CRcodex 3/3 no protótipo dele; não refiz com o protótipo dele) e **fechado** pela D9 (as três derrubam o `AC1` no arquivo de T1) |
| `npm test` 2544, `lint` 0, `typecheck` 0 | **Confirmado** com o arquivo de T1: `npm test` 2544/2544, "Piso de cobertura: OK.", `npm run lint` saída 0, `npm run typecheck` saída 0; pasta `guardrails` 1008/1008 (25 arquivos); `ide-config-e-agents-md.test.ts` 7 |
| Nome do `AC2` do protótipo ("o que o js-yaml (o ide-sync) lança e o guardrail de texto não vê") | **Falso em parte**: o `js-yaml` lê arquivo vazio e lista (o `ide-sync` cai no padrão sem lançar), e o guardrail de texto já reprova dois documentos, vazio e lista (tabela do `@sm`). Trocado em T1 por "o que faz o ide-sync cair no padrão reprova" |

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | arquivo, efeito e "só teste" no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono e `arquivo:linha` conferidos em `c4a1944` |
| 3 | ACs testáveis | 1 | 24 + 10 amostras nomeadas, formato da mensagem, 32 formas no arquivo real, 19 mutantes medidos |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; nada em `.aiox-core/`, `.claude/CLAUDE.md` nem `guardrails/` |
| 5 | Dependências | 1 | D-07 Done; base `c4a1944` medida; D-09 depois, arquivo diferente |
| 6 | Estimativa | 1 | 0,1 d, palpite declarado (D8) |
| 7 | Valor | 1 | o dano (sete IDE religadas) medido na `loadConfig` real |
| 8 | Riscos | 1 | dois leitores; limites e falsos positivos medidos e escritos no cabeçalho |
| 9 | Critério de pronto | 1 | AC13, totais "base + 3", regra de parada do gate |
| 10 | Alinhamento com o plano | 0 | o Draft deixava 40 burlas da mesma classe em 181 formas (ataque abaixo) e um nome de teste falso; corrigido pelo `@po` (D9, T1), mas a correção é desenho novo depois do Draft |

**Nota 9/10, GO.** Status: Draft → Ready.

## Ataque do `@po`

**(a) Burlas: o `js-yaml` 4.3.2 lança (o `ide-sync` cai no padrão) e o protótipo do `@sm` aprova.** 181 formas aplicadas ao `core-config.yaml` real (`scripts/attack.mjs` mais `scripts/attack2.mjs`; `attack2-out.txt`): o protótipo deixa **40 burlas**, em cinco famílias que a story não declarava (só U+000D sozinho estava declarado):

| Família | Exemplos medidos | Por que o `yaml` aprova |
|---|---|---|
| Caractere que o `js-yaml` recusa | U+0000, U+0001 (em valor, aspas simples ou duplas, bloco `\|`), U+0007 (em chave), U+000B, U+000C, U+007F, U+0080, U+FFFE, U+FFFF | o `yaml` não confere caractere não imprimível; o `js-yaml` lança "the stream contains non-printable characters" ou "null byte is not allowed" |
| U+000D sozinho em comentário | `# a\rb` antes de `ideSync:` | o `yaml` não parte a linha em U+000D (a classe já declarada, também fora de alvo) |
| Chave repetida com tipos diferentes | `1` e `"1"`, `true` e `"true"`, `null` e `"null"`, `Null` e `null`, `.inf` e `Infinity`, `.nan` e `NaN`, `[a]` e `a` | o `js-yaml` compara o texto da chave (`String(chave)`); o `yaml` compara o valor |
| `<<` que não aponta para mapa | `<<: 1`, `<<: *s` com âncora de escalar, `<<: [1]` | sem `merge: true`, o `yaml` lê `<<` como chave comum |
| Tag e diretiva | `!foo`, `!!foo`, `!!int x`, `!!bool 2`, `!!float x`, `!!map` em escalar, `!!seq` e `!!str` em mapa, `!!null x`, `!<tag:x>`, `!!omap` em mapa, `!!js/function`, `!!binary` que não é base64, `!!merge x`, `%YAML 2.0`, `%YAML` repetida, `%TAG` repetida | o `yaml` só põe tag que não resolve e diretiva desconhecida em `doc.warnings`, que o protótipo não olha |

Na amostra de 20000 edições com um pool que inclui esses átomos (semente 20261215, `fuzz2-out.txt`), o protótipo do `@sm` deixa **344** textos em que o `js-yaml` lança e o teste aprova.

**Destino: fechadas nesta story (D9)**, com quatro ajustes pequenos na regra: `badCharLine` (o intervalo de caracteres não imprimíveis do `js-yaml` mais U+000D fora de CRLF), `uniqueKeys: sameKey` (chave comparada como texto), `merge: true` e `doc.warnings`. Arquivo de T1: **5** burlas nas 181 formas e **0** nas duas amostras de 20000 edições (`final-attack2.txt`, `final-fuzz-sm.txt`, `final-fuzz-po.txt`).

**(b) Burlas que ficam (declaradas no cabeçalho, frase "passam aqui e o `js-yaml` lança"):** `%YAML` repetida, `%TAG` repetida, `!!binary` com texto que não é base64, `!!merge` em escalar, chave repetida em que uma das duas é lista (`[a]` e `a`). Todas exigem escrever tag, diretiva ou chave complexa que o arquivo não usa (`grep '!!'` no arquivo real: 0 linha, medido pelo `@sm`). **Destino:** só o cabeçalho; o conserto completo é o `ide-sync` falhar fechado, fora do alcance desta story (restrição do dono sobre `.aiox-core/`): **linha nova D-12**.

**(c) Falsos positivos: o `js-yaml` lê e o teste reprova.** No arquivo real de hoje: **0** (`AC1` verde). Em edições plausíveis (amostras de 20000): os 2 do `@sm` (TAB sozinho depois de `|`, `{}#`) e, no pool do `@po`, chave de mais de 1024 caracteres e `{}#` (34 de 20000). Nas 181 formas, o arquivo de T1 reprova a mais: caractere de controle em comentário, U+000D sozinho dentro de aspas, no fim do arquivo ou no lugar de cada U+000A, `%YAML 1.0` ou `1.3`, diretiva desconhecida (`%FOO`), `!!float` em inteiro, chave data repetida entre aspas, dois `<<` no mesmo mapa, `#` colado depois de `{}`, `]` ou aspas, coleção em fluxo de várias linhas com TAB ou recuo 0, aspas de várias linhas com recuo 0, escape `\U` acima de U+10FFFF, chave com mais de 1024 caracteres e `--- a: 1`. Arquivo só com `---`, `...`, `~`, escalar ou espaços também reprova, mas por desenho (D2: o `ide-sync` cai no padrão sem aviso). **Destino:** todos declarados no cabeçalho (frase "Reprova a mais"), sem amostra que os fixe (D7); reprovar a mais é o lado seguro e o guardrail de texto já reprova U+000D sozinho em qualquer ponto.

**(d) Seguem pegas sem ajuste** (o protótipo do `@sm` já pegava; o arquivo de T1 também): escape inválido em aspas (`\q`, `\x4`), aspas simples abertas, vírgula dupla e fluxo aberto, chave repetida em fluxo, indicador de bloco `|0`, `|10`, `|-+`, `---` ou `...` no meio, `@`, `` ` `` e `%` no começo de valor, recuo com TAB, U+0085 ou U+2028 como fim de linha geral, diretiva sem `---`, chave repetida com o mesmo valor (`1` e `1.0`, `0x10` e `16`, `1e2` e `100`, `yes` e `"yes"`).

## Decisões do `@po` (prevalecem sobre o Desenho)

| # | Decisão | Motivo e o que sustenta |
|---|---|---|
| D1 | **Fechada pelo `@architect`** (`aa6d1d4`): `web/tests/unit/core-config-yaml-valido.test.ts`, fora de `guardrails/`, sem subpasta | Registrada como fechada. Reconferido: com o arquivo na raiz, pasta `guardrails` 1008/1008 e 25 arquivos; `npm test` 2544/2544 |
| D2 | **Sim**: reprovar arquivo vazio (`documentos: 0`) e raiz que não é mapa (`raiz: não é mapa`) | O `ide-sync` cai no padrão **sem aviso** nos dois (`root-out.txt`); amostras do `AC2`; M4 e M5 mortos |
| D3 | **Sim**: mensagem só com tipo e linha; nenhum código de erro do `yaml` fixado | `^2.9.0` pode renomear códigos; regra da casa (sem conteúdo em saída); M7, M17 e M18 mortos pelo formato |
| D4 | **Fica para a D-09** (o cabeçalho do guardrail não muda aqui) | A linha D-08 diz "nenhum teste da pasta `guardrails` muda" e a D-09 já edita o cabeçalho do mesmo arquivo (P7b e frase de custo). A frase que fica defasada no `main` ("pendência D-08", duas vezes, `ide-config-e-agents-md.test.ts:18` e `:22`) ganha dono no texto da D-09 abaixo. As frases "segue sem ver" continuam **verdadeiras** (o guardrail de texto segue sem ver); só "pendência" envelhece |
| D5 | **Não** ler com o `js-yaml` | Não é dependência direta do `web` (`web/package.json` só em `overrides`; transitivo `dev` no lock); declará-lo é dependência nova (proibida). A D9 aproxima o `yaml` do `js-yaml` sem importá-lo |
| D6 | **Sim**: amostras sobre o recorte embutido; o arquivo real só no `AC1` | Lição da `TEST-RF85-04`; as 32 formas do AC9 sobre o arquivo real ficam como medida em cópia, não como amostra |
| D7 | **Sim**: falsos positivos aceitos, declarados no cabeçalho, sem amostra | Lado seguro; 0 no arquivo real; fixar com amostra ata o teste a detalhe do `yaml` |
| D8 | **Manter 0,1 d** (palpite) | O arquivo de T1 está pronto e medido; o `@dev` copia, mede e registra |
| D9 | **Nova (do ataque): regra endurecida** em quatro pontos: `badCharLine`, `uniqueKeys: sameKey`, `merge: true`, `doc.warnings`; e o nome do `AC2` corrigido | Fecha 35 das 40 burlas medidas nas 181 formas e 344 de 344 na amostra do pool do `@po`; custo: 45 linhas (123 → 168), 0 falso positivo no arquivo real, 19 mutantes mortos. Fecha também o que o gate da `REL-FIX-085` (`TEST-RF85-03`) atribuía à D-08 (U+000D sozinho antes de um alvo: CRcodex derruba o `AC1`), o que resolve a Divergência 6 do `@sm` |

`[AUTO-DECISION]` Endurecer a regra nesta story em vez de abrir linha nova → motivo: a classe é a mesma que a story promete fechar ("o que o `ide-sync` não consegue carregar passa a reprovar"), o custo é pequeno e medido, e deixar 40 burlas conhecidas tornaria o título falso.
`[AUTO-DECISION]` Ler `doc.warnings` mesmo com falso positivo em diretiva desconhecida e `!!float` em inteiro → motivo: o arquivo real não tem tag nem diretiva; o lado seguro vale mais que esses dois casos.
`[AUTO-DECISION]` Repetir no teste novo a reprovação de U+000D sozinho que o guardrail já faz → motivo: custa uma condição e torna verdadeira a frase do gate `TEST-RF85-03`; o guardrail segue igual.

## Textos exatos e regra de parada do gate

### T1. O arquivo inteiro, letra a letra

`web/tests/unit/core-config-yaml-valido.test.ts`, 168 linhas, termina com uma quebra de linha, sha256 `c48e0cb6e889dc28a5d0a37db48bd257e40bc4c333b64db68c7883dca00f7c3b`. O `@dev` cria o arquivo **igual a este bloco** (conferir por script: extrair o bloco, comparar com o arquivo e o sha256). Conferido pelo `@po` por script: o bloco abaixo é igual ao arquivo rodado (`/tmp/claude-0/s/033409223554/scratchpad/po-d08/proto2.test.ts`). Caractere especial só por escape (`\u0001`, `\u007f`, `\u0085`, `\u3000`, `\ufeff`, `\r`, `\t`).

```ts
// REL-FIX-093 (D-08): o `.aiox-core/core-config.yaml` tem de ser YAML que o `ide-sync` carrega. O
// `ide-sync` lê o arquivo com o `js-yaml` (`yaml.load`) e, se a leitura lança, cai no padrão do
// script com os sete alvos ligados; arquivo vazio e raiz que não é mapa também caem no padrão, sem
// aviso. Aqui o arquivo é lido pelo pacote `yaml` (dependência direta do `web`), outro leitor,
// ajustado para chegar perto do `js-yaml`, e reprova: caractere que o `js-yaml` recusa e U+000D
// sozinho, em qualquer ponto; mais de um documento ou nenhum; erro de leitura, com chave repetida
// comparada como texto, como no `js-yaml` (`1` e `"1"` são a mesma chave); aviso (tag que não
// resolve, diretiva desconhecida, `%YAML` de outra versão); falha ao converter em objeto (alias sem
// âncora, `<<` que não aponta para mapa); e raiz que não é mapa. Fica fora de `guardrails/` porque
// importa o pacote `yaml` (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`). Não
// confere valores nem o mapa de alvos: isso é do guardrail `ide-config-e-agents-md.test.ts`.
// Limites (medidos com `js-yaml` 4.3.2 e `yaml` 2.9.0, sem amostra que os fixe): passam aqui e o
// `js-yaml` lança `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é base64, `!!merge` em
// escalar e chave repetida em que uma das duas é lista (`[a]` e `a`). Reprova a mais (o `js-yaml`
// lê): caractere de controle em comentário, U+000D sozinho dentro de aspas, no fim do arquivo ou no
// lugar de cada U+000A, `%YAML 1.0` ou `1.3`, diretiva desconhecida, `!!float` em inteiro, chave
// data repetida entre aspas, dois `<<` no mesmo mapa, linha só com TAB depois de escalar `|`, `#`
// colado depois de `{}`, `]` ou aspas, coleção em fluxo de várias linhas com TAB ou recuo 0, aspas
// de várias linhas com recuo 0, escape `\U` acima de U+10FFFF, chave com mais de 1024 caracteres e
// `--- a: 1`. A mensagem diz o tipo e a linha, nunca o texto da linha.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { isScalar, parseAllDocuments } from 'yaml'

const repoRoot = resolve(import.meta.dirname, '../../..')

// Linha do primeiro caractere não imprimível para o `js-yaml` 4.3.2 (o intervalo dele, sem os
// substitutos UTF-16, que a leitura em UTF-8 não produz) ou de U+000D fora de CRLF.
function badCharLine(text: string): number | undefined {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    const control = c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f)
    const high = (c >= 0x7f && c <= 0x9f && c !== 0x85) || c === 0xfffe || c === 0xffff
    const loneCr = c === 0x0d && text.charCodeAt(i + 1) !== 0x0a
    if (control || high || loneCr) return text.slice(0, i).split('\n').length
  }
  return undefined
}

// Chave repetida como no `js-yaml`, que compara o texto da chave (`1`, `1.0` e `"1"` são a mesma).
function sameKey(a: unknown, b: unknown): boolean {
  return a === b || (isScalar(a) && isScalar(b) && String(a.value) === String(b.value))
}

// Devolve o problema (tipo e linha quando há) ou undefined.
function yamlProblem(text: string): string | undefined {
  const charLine = badCharLine(text)
  if (charLine !== undefined) return `caractere: linha ${charLine}`
  const docs = parseAllDocuments(text, { merge: true, uniqueKeys: sameKey })
  if (docs.length !== 1) return `documentos: ${docs.length}`
  const [doc] = docs
  if (doc.errors.length > 0) return `erro: linha ${doc.errors[0].linePos?.[0].line ?? '?'}`
  if (doc.warnings.length > 0) return `aviso: linha ${doc.warnings[0].linePos?.[0].line ?? '?'}`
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

test('REL-FIX-093 AC2: o que faz o ide-sync cair no padrão reprova', () => {
  const samples: Array<[string, string, string]> = [
    ['chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  enabled: false\n'), 'erro'],
    ['chave 1 e "1" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  "1": b\n'), 'erro'],
    ['chave true e "true" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  true: a\n  "true": b\n'), 'erro'],
    ['linha funda sob source', variant('  source: .aiox-core/development/agents\n', '  source: .aiox-core/development/agents\n    x: 1\n'), 'erro'],
    ['linha funda sob slashPrefix', variant('slashPrefix: AIOX\n', 'slashPrefix: AIOX\n  x: 1\n'), 'erro'],
    ['alvo gemini na coluna 0', variant('    gemini:\n', 'gemini:\n'), 'erro'],
    ['aspas abertas antes de ideSync', variant('ideSync:\n', 'zz: "a\nideSync:\n'), 'erro'],
    ['aspas abertas em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ".gemini/rules/AIOX/agents\n'), 'erro'],
    ['aspas abertas em ideSync.enabled', variant('ideSync:\n  enabled: true\n', 'ideSync:\n  enabled: "true\n'), 'erro'],
    ['? x como valor de path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ? x\n'), 'erro'],
    ['U+0085 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u0085\n'), 'erro'],
    ['U+3000 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u3000\n'), 'erro'],
    ['tag desconhecida em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: !x .gemini/rules/AIOX/agents\n'), 'aviso'],
    ['tag !!int em texto', variant('slashPrefix: AIOX\n', 'slashPrefix: !!int AIOX\n'), 'aviso'],
    ['diretiva %YAML 2.0', variant('markdownExploder: true', '%YAML 2.0\n---\nmarkdownExploder: true'), 'aviso'],
    ['U+0001 em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0001OX\n'), 'caractere'],
    ['U+007F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u007fOX\n'), 'caractere'],
    ['U+000D sozinho e enabled repetida em gemini', variant('      enabled: false\n', '      enabled: false\r      enabled: true\n'), 'caractere'],
    ['alias sem âncora em format', variant('      format: full-markdown-yaml\n    gemini:', '      format: *x\n    gemini:'), 'objeto'],
    ['alias sem âncora em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: *x\n'), 'objeto'],
    ['<< com escalar em ide', variant('ide:\n', 'ide:\n  <<: 1\n'), 'objeto'],
    ['dois documentos', variant('squadsLocation: squads', 'squadsLocation: squads\n---\nx: 1'), 'documentos'],
    ['arquivo vazio', '', 'documentos'],
    ['raiz é lista', '- a\n- b\n', 'raiz'],
  ]
  const shape: Record<string, RegExp> = {
    erro: /^erro: linha \d+$/,
    aviso: /^aviso: linha \d+$/,
    caractere: /^caractere: linha \d+$/,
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
    ['diretiva %YAML 1.2 e --- no começo', variant('markdownExploder: true', '%YAML 1.2\n---\nmarkdownExploder: true')],
    ['BOM no começo', variant('markdownExploder: true', '\ufeffmarkdownExploder: true')],
    ['chave com aspas legítima em mcp', variant('true\nmcp:\n', 'true\n"mcp":\n')],
    ['âncora e << em ide', variant('ide:\n', 'x-a: &a\n  configs:\n    gemini: true\nide:\n  <<: *a\n')],
    ['chaves 1 e 2 em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  2: b\n')],
    ['U+0085 e TAB dentro de valor com aspas', variant('slashPrefix: AIOX\n', 'slashPrefix: "AI\u0085\tOX"\n')],
  ]
  for (const [label, text] of samples) {
    assert.equal(yamlProblem(text), undefined, label)
  }
})
```

### T2. Sustentação de cada frase

| Frase (cabeçalho e comentários de T1) | Sustentada por |
|---|---|
| "o `ide-sync` lê o arquivo com o `js-yaml` (`yaml.load`) e, se a leitura lança, cai no padrão do script com os sete alvos ligados" | `.aiox-core/infrastructure/scripts/ide-sync/index.js:22`, `:115`, `:121-125`; `final-forms.txt`: as 31 formas em que o `js-yaml` lança dão "padrão (aviso) 7 ligados" |
| "arquivo vazio e raiz que não é mapa também caem no padrão, sem aviso" | `root-out.txt` (vazio, só comentário, lista, escalar: "aviso: false", sete ligados) |
| "o pacote `yaml` (dependência direta do `web`)" | `web/package.json:63` (`dependencies`) |
| "reprova: caractere que o `js-yaml` recusa e U+000D sozinho, em qualquer ponto" | `AC2` (U+0001, U+007F, U+000D); C1, C2, C3, CRc, P5, P5b, CRcodex no AC9; `final-attack2.txt` (U+0000, U+0007 em chave, U+000B, U+000C, U+0080, U+FFFE, U+FFFF, U+000D em comentário); M12, M13, M15, M19 |
| "mais de um documento ou nenhum" | `AC2` (dois documentos, vazio); M1, M5 |
| "erro de leitura, com chave repetida comparada como texto, como no `js-yaml` (`1` e `"1"` são a mesma chave)" | `AC2` (12 do tipo `erro`, entre elas `1` e `"1"`, `true` e `"true"`); K1, K2 no AC9; o `js-yaml` lança "duplicated mapping key" nas duas; M2, M10, M16 |
| "aviso (tag que não resolve, diretiva desconhecida, `%YAML` de outra versão)" | `AC2` (tag `!x`, `!!int` em texto, `%YAML 2.0`); T1, T2, T3 no AC9; `%FOO` dá `aviso` (`final-attack2.txt`); M11 |
| "falha ao converter em objeto (alias sem âncora, `<<` que não aponta para mapa)" | `AC2` (dois alias, `<<: 1`); Z2, Z2p, G1 no AC9; `<<` com alias de escalar e `<<: [1]` em `final-attack2.txt`; M3, M9 |
| "e raiz que não é mapa" | `AC2` (lista); M4 |
| "Fica fora de `guardrails/` porque importa o pacote `yaml` (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`)" | medido pelo `@sm` e pelo `@architect` (dentro da pasta caem 2 de 3 de `guardrails-sem-import`); `guardrails-sem-import.test.ts:14` (`ALLOWED_RUNTIME_MODULE`) |
| "Não confere valores nem o mapa de alvos: isso é do guardrail `ide-config-e-agents-md.test.ts`" | MIS (gemini ligado só em `ideSync`, o `js-yaml` lê e liga `gemini`): 3/3 no AC9 |
| "passam aqui e o `js-yaml` lança `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é base64, `!!merge` em escalar e chave repetida em que uma das duas é lista (`[a]` e `a`)" | `final-attack2.txt`, linhas `BURLA` (as 5, e só elas) |
| "Reprova a mais (o `js-yaml` lê): ..." (a lista inteira) | `final-attack2.txt`, linhas `FALSO POSITIVO` (todas, exceto as 5 de raiz e arquivo sem documento, que são D2); TAB depois de `\|` e `{}#` em `final-fuzz-sm.txt`; chave longa e `{}#` em `final-fuzz-po.txt` |
| "A mensagem diz o tipo e a linha, nunca o texto da linha" | `AC2` (expressões regulares de `shape`); M7, M17, M18 |
| "o intervalo dele, sem os substitutos UTF-16, que a leitura em UTF-8 não produz" | `web/node_modules/js-yaml/lib/loader.js:20` (`PATTERN_NON_PRINTABLE`); `Buffer.from([0x61, 0xed, 0xa0, 0x80, 0x62]).toString('utf8')` dá U+FFFD três vezes, sem substituto |
| "(`1`, `1.0` e `"1"` são a mesma)" | K1; `1` e `1.0` reprovam e o `js-yaml` lança (`final-attack2.txt`) |
| "Recorte embutido (não o arquivo real): as amostras não dependem do que o arquivo real tem hoje" | D6; amostras só sobre `RECORTE` (leitura de T1) |
| "Troca um trecho que aparece uma única vez no recorte" | a asserção de `variant`; com `mcp:\n` (que aparece em `docker_mcp:`) ela falhou no meu primeiro rascunho |

### Regra de parada do gate

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase falsa que vai para o `main`:** qualquer frase de T1 que uma execução desminta (forma que o cabeçalho diz reprovar e passa, ou que diz passar e reprova; nome de teste que a amostra desminta).
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; `AC1` vermelho com o `core-config.yaml` do `main`; diff fora do arquivo novo e da story (AC7); qualquer byte mudado em `guardrails/`, `.aiox-core/` ou `.claude/CLAUDE.md`.
3. **Teste afrouxado ou diferente de T1:** amostra do `AC2` ou do `AC3` tirada ou trocada, condição de `yamlProblem` removida, `skip`/`todo`/`only`, arquivo diferente de T1 sem aviso ao `@po`.
4. **Burla da classe que a story fecha que o cabeçalho não declara:** texto que o `js-yaml` 4.3.2 recusa (ou que faz a `loadConfig` do `ide-sync` cair no padrão) e o teste aprova, fora das 5 formas da frase "passam aqui e o `js-yaml` lança".
5. Mutante **da tabela** vivo e não equivalente.

**Não pede iteração** (vai para linha nova do plano, ou para a D-12, ou fica no gate como observação): cobertura que falta **sem** frase falsa (forma nova fora da classe acima); falso positivo novo do lado seguro (o `js-yaml` lê e o teste reprova) fora do arquivo real (a frase "Reprova a mais" ganha o trecho na linha nova); mutante vivo fora da tabela ou equivalente; frase larga mas verdadeira; CI, CodeRabbit e versões de `js-yaml` ou `yaml` diferentes das medidas.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado (sem terceira iteração automática).

### Iteração 2 (retorno do 1º gate do `@qa`; prevalece sobre T1, T2 e a regra de parada acima)

Pax (`@po`), 2026-12-14, sobre `d87056e` (teste em `54ba1ca`, igual a T1; gate CONCERNS em `docs/qa/gates/REL-FIX-093-core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.yml`). Tudo medido em cópia fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/po-d08/cp`, Node v22.23.5, `js-yaml` 4.3.2, `yaml` 2.9.0); arquivo da iteração 2 em `/tmp/claude-0/s/033409223554/scratchpad/po-d08/it2/proto3.test.ts`, saídas em `it2/` (`attack-out.txt`, `fuzz-sm.txt`, `fuzz-po.txt`, `fuzz-qa.txt`, `confirm-out.txt`, `emptykey-out.txt`, `flow-out.txt`, `plausible-out.txt`, `forms-out.txt`, `header-out.txt`, `samples-out.txt`, `mutants-out.txt`, `lint.log`, `tc.log`, `test.log`, `sha.txt`). As receitas do `@qa` (`confirm`, `emptykey`, `flow`, `plausible`, `fuzz`) foram rodadas com cópia dos scripts dele apontada para o arquivo novo (`scripts/qa/`).

**Reprodução dos achados no arquivo de `54ba1ca`:** confere. B1, B1b, B1c, B2, B2b, B3, B4, B4b, B5, B6, `[a]` e `a` e o par sem chave: o `js-yaml` lança, a `loadConfig` cai no padrão com aviso e sete alvos, e os 3 testes ficam verdes (`it2/confirm-old-out.txt` e `it2/emptykey-old-out.txt`: receitas do `@qa` com o arquivo de T1; B8e, B6b e B7b já reprovavam). O par sem chave reproduz em B8 a B8d.

**Decisões da iteração 2:**

| Achado | Decisão | Como, e o que mostra |
|---|---|---|
| TEST-RF93-01 par sem chave | **Fecha** | Analisador do `yaml` (`Parser` e `CST.visit`): item com `:` sem chave e sem `?`. Amostras: `: .aiox-core/development/agents` em `ideSync` e `: false` no corpo de `gemini`; linha conferida (`chave: linha 18`). As 5 receitas do `@qa` derrubam o `AC1` (`it2/emptykey-out.txt`). Custo: `{: a}` (o `js-yaml` lê) reprova, declarado |
| TEST-RF93-02 chave não escalar | **Fecha** | `visit` do documento: chave de par que não é escalar reprova. Amostras: mapa como chave repetida, alias como chave repetida, `? [[a]]`, `[a]` e `a`, `?` com mapa antes de linha mais funda. Fecha também o limite antigo "chave repetida com lista". Custo: chave única que é mapa, lista ou alias (o `js-yaml` lê) reprova, declarado |
| TEST-RF93-04 chave de várias linhas | **Fecha** | Mesmo item do analisador: sem `?`, quebra de linha no texto da chave ou antes do `:`. Amostras: `{aiox-developer` / `db-sage: data-engineer}` e `{aiox-developer` / `: aiox-master}` (esta é a "chave sem valor quebrada" do `flow.mjs` do `@qa`, que o primeiro rascunho deixava passar). Chave explícita `? \|` e `?` sem nome seguem aprovadas (amostras no `AC3`) |
| TEST-RF93-03 `0b11` e `3`, data e data-hora | **Declara** | O `js-yaml` resolve esses tipos pelo esquema dele (inteiro binário, timestamp) e o `yaml` os lê como texto; aproximar exigiria reimplementar o esquema do `js-yaml`. Implausíveis no arquivo (chaves de configuração são nomes). A frase "como no `js-yaml`" sai: o cabeçalho passa a dizer só o que o `yaml` faz ("chave escalar repetida comparada pelo texto do valor lido") e o comentário de `sameKey` cita só `1`, `1.0` e `"1"`, medidos |
| TEST-RF93-05 M8 | **Fecha** | `assert.ok(real.split('\n').length > RECORTE.split('\n').length, ...)` no `AC1`; M8 (`const real = RECORTE`) morre pelo `AC1` (`it2/mutants-out.txt`). M8c (asserção trocada) é mutante de asserção: quem pega é a revisão "nada afrouxou" (regra de parada, item 2) |
| TEST-RF93-06 bordas | **Fecha** | Amostras U+0008, U+000B, U+001F, U+FFFE, U+FFFF; número da linha conferido em `caractere: linha 15` e `chave: linha 18`. M28 a M34 morrem |
| TEST-RF93-07 falsos positivos não listados | **Declara** | U+000D antes de U+000D U+000A, `!!int 0b11`, `!<!> x` entram na lista "reprovam aqui e o `js-yaml` lê" (medidos em `it2/header-out.txt`) |
| Frases (lição da REL-FIX-092) | **Reescritas por enumeração** | O cabeçalho lista as formas que reprova, cada uma com amostra no `AC2`, e diz que a comparação com o `js-yaml` é por amostras, que outra forma pode existir sem amostra e que isso é pendência da D-12. Nenhuma frase universal ("como no `js-yaml`" saiu) |

`[AUTO-DECISION]` Fechar o par sem chave pelo analisador (`CST`) e não declarar → motivo: é a forma mais plausível do gate (nome de chave apagado), o custo medido é só `{: a}`, e a recomendação do `@qa` é não declarar.
`[AUTO-DECISION]` Declarar `0b11`/`3` e data/data-hora → motivo: fechar exige tipar chaves pelo esquema do `js-yaml`, que o `yaml` 2.9.0 não traz; o arquivo não usa número nem data como chave.

**O ataque ao conserto** (antes de fixar):

| Medida | Arquivo de `54ba1ca` (T1) | Arquivo da iteração 2 |
|---|---|---|
| 181 formas do `@po` (`attack3.mjs`) | 5 burlas, 27 falsos positivos | **4 burlas** (`!!binary` que não é base64, `%YAML` repetida, `!!merge` em escalar, `%TAG` repetida), 29 falsos positivos (os 27 mais chave única que é mapa e alias como chave única, declarados) |
| 20000 edições, pool do `@sm` (semente 20261214) | 0 burla, 2 falsos positivos | 0 burla, 2 falsos positivos (TAB depois de `\|`, `{}#`) |
| 20000 edições, pool do `@po` (semente 20261215) | 0 burla, 34 falsos positivos | 0 burla, 34 falsos positivos (chave de mais de 1024 caracteres e `{}#`) |
| 10000 textos do `@qa` (semente 93, `fuzz.mjs` dele) | 730 burlas, 500 falsos positivos (números do gate) | **66 burlas, todas `x: !!merge y`** (declarada); 756 falsos positivos: 500 `# U+0001` (controle em comentário), 106 `[a]: x`, 90 `{b: 2}: y`, 39 `? {b: 2}`, 21 `? {a: 1}` (chave única que é mapa ou lista), todos declarados; o pool do `@qa` é feito desses átomos |
| Receitas do gate (`confirm`, `emptykey`, `flow`) | B1 a B8 passam | B1, B1b, B1c, B2, B2b, B5, B6, B6b, L5 e B8 a B8e derrubam o `AC1`; B3, B4 e B4b seguem 3/3 (declaradas); "chave sem valor quebrada" do `flow` reprova; B7 do `emptykey` (o `js-yaml` lê) reprova, chave única que é mapa, declarado |
| 27 edições plausíveis do `@qa` | 0 falso positivo | **0** falso positivo (27 "concorda") |
| Arquivo real (`AC1`) e AC9 | 3/3; 32 formas derrubam só o `AC1` | 3/3; as mesmas 32 derrubam só o `AC1`, as 9 legítimas, REAL e MIS 3/3 (`it2/forms-out.txt`) |
| Amostras | 24 no `AC2`, 10 no `AC3` | 38 no `AC2` (36 o `js-yaml` lança; vazio e lista ele lê e a `loadConfig` cai no padrão sem aviso) e 2 conferências de linha exata; 13 no `AC3`, todas o `js-yaml` lê (`it2/samples-out.txt`) |
| Gate local | `lint` 0, `typecheck` 0, 2544 | `npm run lint` saída 0, `npm run typecheck` saída 0, `npm test` **2544/2544** sobre `c4a1944`, "Piso de cobertura: OK." |

#### T1-it2. O arquivo inteiro, letra a letra

`web/tests/unit/core-config-yaml-valido.test.ts`, 235 linhas, termina com uma quebra de linha, sha256 `5ee961fdc571e974d83033c61f835c4afe1c4bacb8ba6e96228f7d3221768049`. O `@dev` troca o arquivo de `54ba1ca` por **este bloco**, conferido por script (bloco igual ao arquivo e sha256). Conferido pelo `@po` por script: o bloco é igual ao arquivo rodado. Caractere especial só por escape.

Nomes dos testes (iguais aos de `54ba1ca`): `REL-FIX-093 AC1: o core-config.yaml real é um documento YAML sem erro que vira objeto`, `REL-FIX-093 AC2: o que faz o ide-sync cair no padrão reprova`, `REL-FIX-093 AC3: formas legítimas que o js-yaml lê seguem aprovadas`.

```ts
// REL-FIX-093 (D-08): o `.aiox-core/core-config.yaml` tem de ser YAML que o `ide-sync` carrega. O
// `ide-sync` lê o arquivo com o `js-yaml` (`yaml.load`) e, se a leitura lança, cai no padrão do
// script com os sete alvos ligados; arquivo vazio e raiz que não é mapa também caem no padrão, sem
// aviso. Aqui o arquivo é lido pelo pacote `yaml` (dependência direta do `web`), outro leitor, com
// `<<` ligado e chave escalar repetida comparada pelo texto do valor lido. Reprova estas formas, cada
// uma com amostra no AC2 sobre o recorte: caractere U+0001, U+0008, U+000B, U+001F, U+007F, U+FFFE ou
// U+FFFF e U+000D sozinho; mais de um documento ou nenhum; erro de leitura do `yaml` em chave
// repetida (também `1` e `"1"`, `true` e `"true"`), linha funda sob escalar, alvo na coluna 0, aspas
// abertas, `? x` como valor, U+0085 ou U+3000 depois de `{}`; aviso do `yaml` em tag que não resolve
// (`!x`, `!!int` em texto) e em `%YAML 2.0`; chave sem nome (`: valor`), chave sem `?` escrita em
// duas linhas (o texto dela ou o `:` na linha seguinte), chave que é mapa, lista ou alias; alias sem
// âncora e `<<` com escalar; raiz em lista. Fica fora de `guardrails/` porque importa o pacote `yaml`
// (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`). Não confere valores nem o
// mapa de alvos: isso é do guardrail `ide-config-e-agents-md.test.ts`.
// A comparação com o `js-yaml` 4.3.2 é por amostras (as deste arquivo e as medidas na story
// REL-FIX-093), não prova que os dois leitores concordam: outra forma que o `js-yaml` recusa pode
// passar aqui sem amostra, e isso é pendência da D-12 (o `ide-sync` falhar fechado). Medidas que
// passam aqui e o `js-yaml` recusa: `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é
// base64, `!!merge` em escalar, chaves `0b11` e `3`, chaves `2001-01-01` e `2001-01-01 00:00:00`.
// Medidas que reprovam aqui e o `js-yaml` lê (lado seguro): caractere de controle em comentário,
// U+000D sozinho dentro de aspas, no fim do arquivo, no lugar de cada U+000A ou antes de U+000D
// U+000A, `%YAML 1.0` ou `1.3`, diretiva desconhecida, `!!float` em inteiro, `!!int 0b11`, `!<!> x`,
// chave data repetida entre aspas, dois `<<` no mesmo mapa, chave única que é mapa, lista ou alias,
// `{: a}`, linha só com TAB depois de escalar `|`, `#` colado depois de `{}`, `]` ou aspas, coleção
// em fluxo de várias linhas com TAB ou recuo 0, aspas de várias linhas com recuo 0, escape `\U`
// acima de U+10FFFF, chave com mais de 1024 caracteres e `--- a: 1`. A mensagem diz o tipo e a
// linha, nunca o texto da linha.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { CST, Parser, isNode, isScalar, parseAllDocuments, visit } from 'yaml'
import type { Document } from 'yaml'

const repoRoot = resolve(import.meta.dirname, '../../..')

// Número da linha (1 em diante) do deslocamento `offset` no texto.
function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length
}

// Linha do primeiro caractere do intervalo que o `js-yaml` 4.3.2 trata como não imprimível (sem os
// substitutos UTF-16, que a leitura em UTF-8 não produz) ou de U+000D fora de CRLF.
function badCharLine(text: string): number | undefined {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    const control = c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f)
    const high = (c >= 0x7f && c <= 0x9f && c !== 0x85) || c === 0xfffe || c === 0xffff
    const loneCr = c === 0x0d && text.charCodeAt(i + 1) !== 0x0a
    if (control || high || loneCr) return lineAt(text, i)
  }
  return undefined
}

// Chave escalar repetida comparada pelo texto do valor que o `yaml` leu: `1`, `1.0` e `"1"` contam
// como a mesma chave, e o `js-yaml` 4.3.2 também lança nas três (amostra de `1` e `"1"` no AC2).
function sameKey(a: unknown, b: unknown): boolean {
  return a === b || (isScalar(a) && isScalar(b) && String(a.value) === String(b.value))
}

// Linha do primeiro problema de chave que o `yaml` lê sem erro e o `js-yaml` 4.3.2 recusa nas amostras
// do AC2: par sem chave (`: valor` sem `?`), chave sem `?` escrita em mais de uma linha (quebra no
// texto da chave ou antes do `:`, lidas no analisador do `yaml`) e chave que não é escalar (mapa,
// lista ou alias).
function keyProblemLine(text: string, doc: Document.Parsed): number | undefined {
  let offset: number | undefined
  for (const token of new Parser().parse(text)) {
    if (token.type !== 'document') continue
    CST.visit(token, (item) => {
      const sep = item.sep ?? []
      const colon = sep.findIndex((t) => t.type === 'map-value-ind')
      if (colon < 0 || item.start.some((t) => t.type === 'explicit-key-ind')) return
      const brokenKey = item.key ? CST.stringify(item.key).includes('\n') : false
      if (!item.key || brokenKey || sep.slice(0, colon).some((t) => t.type === 'newline')) {
        offset = item.key ? item.key.offset : sep[colon].offset
        return CST.visit.BREAK
      }
    })
    if (offset !== undefined) return lineAt(text, offset)
  }
  visit(doc, {
    Pair(_, pair) {
      if (isScalar(pair.key)) return
      offset = isNode(pair.key) && pair.key.range ? pair.key.range[0] : 0
      return visit.BREAK
    },
  })
  return offset === undefined ? undefined : lineAt(text, offset)
}

// Devolve o problema (tipo e linha quando há) ou undefined.
function yamlProblem(text: string): string | undefined {
  const charLine = badCharLine(text)
  if (charLine !== undefined) return `caractere: linha ${charLine}`
  const docs = parseAllDocuments(text, { merge: true, uniqueKeys: sameKey })
  if (docs.length !== 1) return `documentos: ${docs.length}`
  const [doc] = docs
  if (doc.errors.length > 0) return `erro: linha ${doc.errors[0].linePos?.[0].line ?? '?'}`
  if (doc.warnings.length > 0) return `aviso: linha ${doc.warnings[0].linePos?.[0].line ?? '?'}`
  const keyLine = keyProblemLine(text, doc)
  if (keyLine !== undefined) return `chave: linha ${keyLine}`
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
  assert.ok(real.split('\n').length > RECORTE.split('\n').length, 'o AC1 lê o arquivo real, não o recorte')
  assert.equal(yamlProblem(real), undefined)
  assert.equal(yamlProblem(RECORTE), undefined)
})

test('REL-FIX-093 AC2: o que faz o ide-sync cair no padrão reprova', () => {
  const samples: Array<[string, string, string]> = [
    ['chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  enabled: false\n'), 'erro'],
    ['chave 1 e "1" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  "1": b\n'), 'erro'],
    ['chave true e "true" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  true: a\n  "true": b\n'), 'erro'],
    ['linha funda sob source', variant('  source: .aiox-core/development/agents\n', '  source: .aiox-core/development/agents\n    x: 1\n'), 'erro'],
    ['linha funda sob slashPrefix', variant('slashPrefix: AIOX\n', 'slashPrefix: AIOX\n  x: 1\n'), 'erro'],
    ['alvo gemini na coluna 0', variant('    gemini:\n', 'gemini:\n'), 'erro'],
    ['aspas abertas antes de ideSync', variant('ideSync:\n', 'zz: "a\nideSync:\n'), 'erro'],
    ['aspas abertas em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ".gemini/rules/AIOX/agents\n'), 'erro'],
    ['aspas abertas em ideSync.enabled', variant('ideSync:\n  enabled: true\n', 'ideSync:\n  enabled: "true\n'), 'erro'],
    ['? x como valor de path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ? x\n'), 'erro'],
    ['U+0085 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u0085\n'), 'erro'],
    ['U+3000 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u3000\n'), 'erro'],
    ['tag desconhecida em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: !x .gemini/rules/AIOX/agents\n'), 'aviso'],
    ['tag !!int em texto', variant('slashPrefix: AIOX\n', 'slashPrefix: !!int AIOX\n'), 'aviso'],
    ['diretiva %YAML 2.0', variant('markdownExploder: true', '%YAML 2.0\n---\nmarkdownExploder: true'), 'aviso'],
    ['U+0001 em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0001OX\n'), 'caractere'],
    ['U+0008 em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0008OX\n'), 'caractere'],
    ['U+000B em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u000bOX\n'), 'caractere'],
    ['U+001F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u001fOX\n'), 'caractere'],
    ['U+007F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u007fOX\n'), 'caractere'],
    ['U+FFFE em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\ufffeOX\n'), 'caractere'],
    ['U+FFFF em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\uffffOX\n'), 'caractere'],
    ['U+000D sozinho e enabled repetida em gemini', variant('      enabled: false\n', '      enabled: false\r      enabled: true\n'), 'caractere'],
    ['par sem chave em ideSync', variant('  source: .aiox-core/development/agents\n', '  : .aiox-core/development/agents\n'), 'chave'],
    ['par sem chave no corpo de gemini', variant('      enabled: false\n', '      : false\n'), 'chave'],
    ['chave em fluxo escrita em duas linhas', variant('  redirects: {}\n', '  redirects: {aiox-developer\n    db-sage: data-engineer}\n'), 'chave'],
    ['chave em fluxo com : na linha seguinte', variant('  redirects: {}\n', '  redirects: {aiox-developer\n    : aiox-master}\n'), 'chave'],
    ['mapa como chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  ? {a: 1}\n  : x\n  ? {b: 2}\n  : y\n'), 'chave'],
    ['alias como chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  &k a: 1\n  *k : 2\n'), 'chave'],
    ['lista aninhada como chave em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  ? [[a]]\n  : 1\n'), 'chave'],
    ['chave [a] e a na raiz', variant('slashPrefix: AIOX\n', '[a]: x\na: y\nslashPrefix: AIOX\n'), 'chave'],
    ['? com mapa antes de linha mais funda', variant('slashPrefix: AIOX\n', '? {a: 1}\n  x: 1\n'), 'chave'],
    ['alias sem âncora em format', variant('      format: full-markdown-yaml\n    gemini:', '      format: *x\n    gemini:'), 'objeto'],
    ['alias sem âncora em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: *x\n'), 'objeto'],
    ['<< com escalar em ide', variant('ide:\n', 'ide:\n  <<: 1\n'), 'objeto'],
    ['dois documentos', variant('squadsLocation: squads', 'squadsLocation: squads\n---\nx: 1'), 'documentos'],
    ['arquivo vazio', '', 'documentos'],
    ['raiz é lista', '- a\n- b\n', 'raiz'],
  ]
  const shape: Record<string, RegExp> = {
    erro: /^erro: linha \d+$/,
    aviso: /^aviso: linha \d+$/,
    chave: /^chave: linha \d+$/,
    caractere: /^caractere: linha \d+$/,
    objeto: /^objeto: falha ao converter$/,
    documentos: /^documentos: \d+$/,
    raiz: /^raiz: não é mapa$/,
  }
  for (const [label, text, kind] of samples) {
    assert.match(yamlProblem(text) ?? 'aprovado', shape[kind], label)
  }
  assert.equal(yamlProblem(variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0001OX\n')), 'caractere: linha 15')
  assert.equal(yamlProblem(variant('  source: .aiox-core/development/agents\n', '  : .aiox-core/development/agents\n')), 'chave: linha 18')
})

test('REL-FIX-093 AC3: formas legítimas que o js-yaml lê seguem aprovadas', () => {
  const samples: Array<[string, string]> = [
    ['CRLF no arquivo todo', RECORTE.replace(/\n/g, '\r\n')],
    ['comentário colado com espaço após o nome do alvo', variant('    gemini:\n', '    gemini: # c\n')],
    ['TAB antes do comentário do enabled', variant('      enabled: false\n', '      enabled: false\t# c\n')],
    ['comentário na linha de ideSync', variant('ideSync:\n', '# c\nideSync: # c\n')],
    ['diretiva %YAML 1.2 e --- no começo', variant('markdownExploder: true', '%YAML 1.2\n---\nmarkdownExploder: true')],
    ['BOM no começo', variant('markdownExploder: true', '\ufeffmarkdownExploder: true')],
    ['chave com aspas legítima em mcp', variant('true\nmcp:\n', 'true\n"mcp":\n')],
    ['âncora e << em ide', variant('ide:\n', 'x-a: &a\n  configs:\n    gemini: true\nide:\n  <<: *a\n')],
    ['chaves 1 e 2 em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  2: b\n')],
    ['U+0085 e TAB dentro de valor com aspas', variant('slashPrefix: AIOX\n', 'slashPrefix: "AI\u0085\tOX"\n')],
    ['chave explícita com ? e escalar de bloco', variant('slashPrefix: AIOX\n', '? |\n  a\n: 1\nslashPrefix: AIOX\n')],
    ['chave explícita com ? e sem nome', variant('slashPrefix: AIOX\n', '? \n: 1\nslashPrefix: AIOX\n')],
    ['redirects em fluxo de duas linhas', variant('  redirects: {}\n', '  redirects: {aiox-developer: aiox-master,\n    db-sage: data-engineer}\n')],
  ]
  for (const [label, text] of samples) {
    assert.equal(yamlProblem(text), undefined, label)
  }
})
```

#### T2-it2. Sustentação de cada frase nova ou trocada

| Frase | Sustentada por |
|---|---|
| "com `<<` ligado e chave escalar repetida comparada pelo texto do valor lido" | `merge: true` e `sameKey` no código; M9, M10, M16 |
| "Reprova estas formas, cada uma com amostra no AC2 sobre o recorte: caractere U+0001, U+0008, U+000B, U+001F, U+007F, U+FFFE ou U+FFFF e U+000D sozinho" | 7 amostras `caractere` e a de U+000D; M12, M13, M15, M19, M29 a M33 |
| "mais de um documento ou nenhum" | amostras "dois documentos" e "arquivo vazio"; M1, M5 |
| "erro de leitura do `yaml` em chave repetida (também `1` e `"1"`, `true` e `"true"`), linha funda sob escalar, alvo na coluna 0, aspas abertas, `? x` como valor, U+0085 ou U+3000 depois de `{}`" | as 12 amostras `erro`; M2, M7 |
| "aviso do `yaml` em tag que não resolve (`!x`, `!!int` em texto) e em `%YAML 2.0`" | as 3 amostras `aviso`; M11, M18 |
| "chave sem nome (`: valor`), chave sem `?` escrita em duas linhas (o texto dela ou o `:` na linha seguinte), chave que é mapa, lista ou alias" | as 9 amostras `chave` e `chave: linha 18`; M21 a M27, M34 |
| "alias sem âncora e `<<` com escalar" | as 3 amostras `objeto`; M3, M9 |
| "raiz em lista" | amostra "raiz é lista"; M4 |
| "A comparação com o `js-yaml` 4.3.2 é por amostras (...) não prova que os dois leitores concordam: outra forma que o `js-yaml` recusa pode passar aqui sem amostra, e isso é pendência da D-12" | frase de método, sem afirmação universal; as amostras e medidas citadas estão nesta seção |
| "Medidas que passam aqui e o `js-yaml` recusa: `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é base64, `!!merge` em escalar, chaves `0b11` e `3`, chaves `2001-01-01` e `2001-01-01 00:00:00`" | `it2/header-out.txt` (as 6, "js:lança", "regra:aprovado"); `it2/attack-out.txt` (4 `BURLA`); B3, B4 em `it2/confirm-out.txt` |
| "Medidas que reprovam aqui e o `js-yaml` lê (lado seguro): ..." | `it2/attack-out.txt` (29 `FALSO POSITIVO`, menos os 5 de raiz e arquivo sem documento, que são D2); U+000D U+000D U+000A, `!!int 0b11`, `!<!> x`, chave única mapa, lista e alias e `{: a}` em `it2/header-out.txt`; TAB depois de `\|` e `{}#` em `it2/fuzz-sm.txt`; chave longa em `it2/fuzz-po.txt` |
| Comentário de `lineAt` | M28 morre (`caractere: linha 15`, `chave: linha 18`) |
| Comentário de `sameKey`: "`1`, `1.0` e `"1"` contam como a mesma chave, e o `js-yaml` 4.3.2 também lança nas três (amostra de `1` e `"1"` no AC2)" | `final-attack2.txt` ("chave 1 e 1.0": o `js-yaml` lança); amostra `1` e `"1"` |
| Comentário de `keyProblemLine` | amostras `chave`; M22, M23, M24, M25 (o `?` explícito: amostra `? \|` no `AC3`), M26 |
| `assert.ok(... 'o AC1 lê o arquivo real, não o recorte')` | M8 morre pelo `AC1` |

#### Mutantes da iteração 2 (`scripts/mutants2.mjs`, um por vez, 3 testes sobre o `core-config.yaml` real)

| # | Mutante | Cai | Medido |
|---|---|---|---|
| M0 | `yamlProblem` neutra (AC11) | `AC2` | 1/3 |
| M1 | `docs.length < 1` | `AC2` | 1/3 |
| M2 | ignora `doc.errors` | `AC2` | 1/3 |
| M3 | `toJS` vira `{}` | `AC2` | 1/3 |
| M4 | raiz aceita lista e escalar | `AC2` | 1/3 |
| M5 | vazio aprovado | `AC2` | 1/3 |
| M7 | `erro` sem linha | `AC2` | 1/3 |
| M8 | `const real = RECORTE` | `AC1` | 1/3 |
| M9 | sem `merge: true` | `AC2` | 1/3 |
| M10 | sem `sameKey` | `AC2` | 1/3 |
| M11 | ignora `doc.warnings` | `AC2` | 1/3 |
| M12 | ignora `badCharLine` | `AC2` | 1/3 |
| M13 | sem U+000D sozinho | `AC2` | 1/3 |
| M14 | U+0085 recusado | `AC2` e `AC3` | 2/3 |
| M15 | sem a faixa alta | `AC2` | 1/3 |
| M16 | `sameKey` compara o valor | `AC2` | 1/3 |
| M17 | `caractere` sem linha | `AC2` | 1/3 |
| M18 | `aviso` sem linha | `AC2` | 1/3 |
| M19 | sem a faixa de controle | `AC2` | 1/3 |
| M20 | CRLF conta como U+000D sozinho | `AC3` | 1/3 |
| M21 | ignora `keyProblemLine` | `AC2` | 1/3 |
| M22 | sem o par sem chave | `AC2` | 1/3 |
| M23 | sem a quebra no texto da chave | `AC2` | 1/3 |
| M24 | sem a quebra antes do `:` | `AC2` | 1/3 |
| M25 | ignora o `?` explícito | `AC3` | 1/3 |
| M26 | sem a chave que não é escalar | `AC2` | 1/3 |
| M27 | `chave` sem linha | `AC2` | 1/3 |
| M28 | `lineAt` dá a linha menos 1 | `AC2` | 1/3 |
| M29 | U+0008 fora | `AC2` | 1/3 |
| M30 | U+000B fora | `AC2` | 1/3 |
| M31 | U+001F fora | `AC2` | 1/3 |
| M32 | U+FFFE fora | `AC2` | 1/3 |
| M33 | U+FFFF fora | `AC2` | 1/3 |
| M34 | linha do par sem chave vira 0 | `AC2` | 1/3 |

34 de 34 mortos. Fora da tabela (não pedem iteração): Q1 do `@qa` (`sameKey` sem `a === b`, provável equivalente), mutantes de asserção (Q7, Q8, M8c).

#### Totais e numstat da iteração 2

- `grep -c '^test('` = 3 (nomes iguais); `AC2` com 38 amostras e 2 conferências de linha; `AC3` com 13.
- `npm test` isolado sobre `c4a1944`: **2541 + 3 = 2544** (medido). No `main`: **base do `main` no momento + 3** (hoje `d471b5f` com 2550, medido pelo `@qa`: 2553; com a B-131, +2, antes: 2552 + 3 = 2555, não medido).
- Numstat contra `c4a1944`: `web/tests/unit/core-config-yaml-valido.test.ts` com 235 adições e 0 remoções, mais a story e o gate.
- Numstat contra `54ba1ca`: o mesmo arquivo com 88 adições e 21 remoções (`git diff --no-index --numstat` entre o arquivo de T1 e o de T1-it2).
- `guardrails/` segue 1008 e 25 arquivos; `ide-config-e-agents-md.test.ts` igual byte a byte. Nenhuma dependência nova (`Parser`, `CST`, `visit` e `isNode` são do `yaml` 2.9.0 já instalado).

#### Regra de parada da iteração 2 (prevalece sobre a de cima)

O re-gate do `@qa` **só devolve** ao `@dev` por:
1. **Regressão:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; `AC1` vermelho com o `core-config.yaml` do `main`; diff fora do arquivo de teste e da story; byte mudado em `guardrails/`, `.aiox-core/` ou `.claude/CLAUDE.md`.
2. **Teste afrouxado:** amostra tirada ou trocada, condição removida, `skip`/`todo`/`only`, asserção editada.
3. **Texto diferente do fixado:** o arquivo não é igual a T1-it2 (sha256 acima).
4. **Mutante da tabela da iteração 2 vivo.**
5. **Frase falsa como escrita:** uma frase de T1-it2 que uma execução desminta no sentido em que está escrita (forma enumerada que não reprova; forma listada como "passa aqui" que reprova ou que o `js-yaml` lê; forma listada como "reprova aqui" que passa ou que o `js-yaml` recusa; nome de teste que uma amostra desminta).

**Não devolve:** forma nova que o `js-yaml` recusa e o teste aprova **sem** frase falsa (o cabeçalho já diz que a comparação é por amostras e que isso é pendência da D-12): vai para a D-12. Falso positivo novo fora do arquivo real e das edições plausíveis: D-12. Mutante fora da tabela, frase larga mas verdadeira, CI e CodeRabbit não rodados localmente: observação.

**Não há iteração 3.** Se o re-gate devolver por um item acima, **escala ao orquestrador** com o achado.

#### Textos propostos para o plano (iteração 2; substituem os de "Texto proposto para o plano (do `@po`)"; **não aplicados**)

**D-08** (6 colunas, 7 barras; o orquestrador põe na frente o estado e o resumo do gate final):

```text
| D-08 | `core-config.yaml` válido para o leitor do `ide-sync`, o que sobra da `REL-FIX-085` (D-07), story `REL-FIX-093`: o guardrail por texto só lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e os corpos dos alvos, e o `ide-sync` (`yaml.load` do `js-yaml`) cai no padrão do script com os sete alvos ligados quando a leitura lança, o arquivo está vazio ou a raiz não é mapa (medido na `loadConfig` real com `js-yaml` 4.3.2). Conserto, só teste: `web/tests/unit/core-config-yaml-valido.test.ts` (fora de `guardrails/`, que não importa pacote) lê o arquivo com o pacote `yaml` (dependência direta do `web`, 2.9.0, com `<<` ligado, chave escalar repetida comparada pelo texto do valor, avisos e o analisador lidos) e reprova as formas que o cabeçalho enumera, cada uma com amostra: caractere que o `js-yaml` trata como não imprimível e U+000D sozinho, mais de um documento ou nenhum, erro e aviso do `yaml`, chave sem nome (`: valor`), chave sem `?` em duas linhas, chave que é mapa, lista ou alias, alias sem âncora, `<<` com escalar e raiz que não é mapa (texto letra a letra na story, iteração 2 depois do 1º gate do `@qa`, TEST-RF93-01 a 07). A comparação com o `js-yaml` é por amostras: o cabeçalho lista 6 formas medidas que passam e o `js-yaml` recusa (`%YAML` ou `%TAG` repetida, `!!binary` que não é base64, `!!merge` em escalar, chaves `0b11` e `3`, chaves data e data-hora) e os falsos positivos medidos do lado seguro, 0 no arquivo real e em 27 edições plausíveis; forma nova sem amostra é pendência da D-12. Fecha também o U+000D sozinho antes de um alvo que o gate da `REL-FIX-085` (`TEST-RF85-03`) atribuía à D-08. Baixa prioridade | `@dev` `@qa` (local do teste decidido pelo `@architect`) | D-07 | 0,1 d | O arquivo igual ao texto da story (iteração 2); as 32 formas do AC9 derrubam o `AC1` sobre o arquivo real e as 9 legítimas não; o `core-config.yaml` de hoje segue verde; nenhum teste de `guardrails/` muda; `npm test` base do `main` no momento + 3 (isolado: 2541 -> 2544); lint, typecheck e test verdes |
```

**D-09, acréscimo** (com o ajuste do `@qa`: não dizer "reprovado" para forma que o teste novo declara como limite; o trecho do `:22` cita também âncora ou alias válidos em valor, que o teste novo aprova):

- Descrição, item novo: `(4) depois da REL-FIX-093 (D-08) no main, o cabeçalho de ide-config-e-agents-md.test.ts diz duas vezes "pendência D-08" (:18 e :22); as duas viram "ver core-config-yaml-valido.test.ts (REL-FIX-093, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no cabeçalho", e o resto das frases "segue sem ver" fica, porque o guardrail de texto segue sem ver`.
- Critério, acréscimo: `o cabeçalho do guardrail não diz mais "pendência D-08", aponta core-config-yaml-valido.test.ts e não diz "reprovado" para forma que aquele teste declara como limite`.

**D-12** (linha nova; D-11 é o maior número da série D em `c4a1944` e no `main` `0e92097`, e o `@qa` conferiu no `main` `d471b5f`):

```text
| D-12 | **[Dono]** `ide-sync` falhar fechado: `loadConfig` (`.aiox-core/infrastructure/scripts/ide-sync/index.js:53-126`) devolve o padrão com os sete alvos ligados quando o `js-yaml` lança (com aviso) e quando o arquivo está vazio, a raiz não é mapa ou `ideSync` falta, é nulo ou `false` (sem aviso; medido pelo `@qa`: `ideSync` ausente, `ideSync: ~` e `ideSync: false` passam no teste da D-08 e o guardrail de texto os reprova, 4/7), e o comando recria pastas de IDE que a ITER-006 tirou. O teste da `REL-FIX-093` (D-08) só aproxima o leitor (pacote `yaml`, outro leitor) por amostras: declara 6 formas medidas que o `js-yaml` recusa e o teste aprova (`%YAML` ou `%TAG` repetida, `!!binary` que não é base64, `!!merge` em escalar, chaves `0b11` e `3`, chaves `2001-01-01` e `2001-01-01 00:00:00`), e outra forma sem amostra pode existir. O conserto de raiz é o script parar com erro nesses casos, o que exige editar `.aiox-core/` (L2, restrição do dono). Formas novas achadas no teste da D-08 sem frase falsa entram aqui. Baixa prioridade | Dono decide; `@dev` implementa se aprovado; `@qa` confere | D-08 | 0,25 d | Decisão registrada; se aprovada, `ide-sync` com `core-config.yaml` ilegível, vazio, sem mapa na raiz ou sem `ideSync` sai com erro e não recria pasta; o caminho feliz segue igual |
```

#### Não conferido (iteração 2)

- `npm test`, `lint` e `typecheck` sobre o `main` `d471b5f` com o arquivo novo (só sobre `c4a1944`); a soma com a B-131.
- O guardrail de texto sobre as formas novas (não muda; a story não o toca).
- Versões do `js-yaml` além de 4.3.2 e do `yaml` além de 2.9.0; o `ide-sync` inteiro; CI (Node 22.18.0); CodeRabbit.

## Pendências registradas

- **D-12** (nova): o `ide-sync` falhar fechado (parar com erro, sem padrão com os sete alvos ligados) quando a leitura lança, o arquivo está vazio ou a raiz não é mapa. É o conserto de raiz das 5 burlas que ficam e de qualquer diferença futura entre os dois leitores; exige editar `.aiox-core/infrastructure/scripts/ide-sync/index.js` (restrição do dono: decisão dele). Texto pronto abaixo.
- **D-09, acréscimo** (o cabeçalho do guardrail diz "pendência D-08"): texto pronto abaixo. Dono: a D-09.
- Versão do `js-yaml` que o `ide-sync` carrega numa instalação própria do `.aiox-core` (`^4.3.0`): não conferida (só 4.3.2).

## Texto proposto para o plano (do `@po`; **substituído** pelos textos da "Iteração 2"; não aplicado, o plano é do orquestrador)

**D-08, linha inteira substituída** (6 colunas, 7 barras):

```text
| D-08 | `core-config.yaml` válido para o leitor do `ide-sync`, o que sobra da `REL-FIX-085` (D-07), story `REL-FIX-093`: o guardrail por texto só lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e os corpos dos alvos, e o `ide-sync` (`yaml.load` do `js-yaml`) cai no padrão do script com os sete alvos ligados quando a leitura lança, o arquivo está vazio ou a raiz não é mapa (medido na `loadConfig` real com `js-yaml` 4.3.2). Passavam verde no guardrail: YAML inválido em linha mais funda (chave repetida em `mcp`, linha funda sob escalar, alvo na coluna 0), aspas abertas, alias sem âncora, `? x` como valor, U+0085 ou U+3000 depois de `{}`; e o ataque do `@po` achou mais 40 formas da mesma classe que o pacote `yaml` puro aprova (caractere não imprimível, chave repetida com tipos diferentes como `1` e `"1"`, `<<` que não aponta para mapa, tag que não resolve, `%YAML 2.0`, U+000D sozinho). Conserto, só teste: `web/tests/unit/core-config-yaml-valido.test.ts` (fora de `guardrails/`, que não importa pacote) lê o arquivo com o pacote `yaml` (dependência direta do `web`, 2.9.0) com chave comparada como texto, `<<` ligado e avisos lidos, e reprova caractere que o `js-yaml` recusa e U+000D sozinho, mais de um documento ou nenhum, erro, aviso, falha em `toJS` e raiz que não é mapa (texto letra a letra na story). Ficam 5 formas implausíveis declaradas no cabeçalho (`%YAML` ou `%TAG` repetida, `!!binary` que não é base64, `!!merge` em escalar, chave repetida com lista) e falsos positivos do lado seguro, 0 no arquivo real; o conserto de raiz é a D-12. Fecha também o U+000D sozinho antes de um alvo que o gate da `REL-FIX-085` (`TEST-RF85-03`) atribuía à D-08. Baixa prioridade | `@dev` `@qa` (local do teste decidido pelo `@architect`) | D-07 | 0,1 d | O arquivo igual ao texto da story; as 32 formas do AC9 derrubam o `AC1` sobre o arquivo real e as 9 legítimas não; o `core-config.yaml` de hoje segue verde; nenhum teste de `guardrails/` muda; `npm test` base do `main` no momento + 3 (isolado: 2541 -> 2544); lint, typecheck e test verdes |
```

**D-09, acréscimo** (o orquestrador põe na descrição, depois de "(3) TEST-RF85-07: ...", e no critério):

- Descrição, item novo: `(4) depois da REL-FIX-093 (D-08) no main, o cabeçalho de ide-config-e-agents-md.test.ts diz duas vezes "pendência D-08" (:18 e :22) para o YAML inválido em linha funda e para os valores que o js-yaml não lê; as duas viram "reprovado por core-config-yaml-valido.test.ts (REL-FIX-093, D-08)", e o resto das frases "segue sem ver" fica, porque o guardrail de texto segue sem ver`.
- Critério, acréscimo: `o cabeçalho do guardrail não diz mais "pendência D-08" e aponta core-config-yaml-valido.test.ts`.

**Linha nova D-12** (6 colunas, 7 barras; o maior número da série D no plano é D-11, conferido em `c4a1944` e no `main` `0e92097`):

```text
| D-12 | **[Dono]** `ide-sync` falhar fechado: `loadConfig` (`.aiox-core/infrastructure/scripts/ide-sync/index.js:53-126`) devolve o padrão com os sete alvos ligados quando o `js-yaml` lança (com aviso) e quando o arquivo está vazio, a raiz não é mapa ou `ideSync` falta (sem aviso), e o comando recria pastas de IDE que a ITER-006 tirou. O teste da `REL-FIX-093` (D-08) só aproxima o leitor (pacote `yaml`, outro leitor) e deixa 5 formas declaradas que o `js-yaml` recusa e o teste aprova (`%YAML` ou `%TAG` repetida, `!!binary` que não é base64, `!!merge` em escalar, chave repetida com lista). O conserto de raiz é o script parar com erro nesses casos, o que exige editar `.aiox-core/` (L2, restrição do dono). Baixa prioridade | Dono decide; `@dev` implementa se aprovado; `@qa` confere | D-08 | 0,25 d | Decisão registrada; se aprovada, `ide-sync` com `core-config.yaml` ilegível, vazio ou sem `ideSync` sai com erro e não recria pasta; o caminho feliz segue igual |
```

`docs/STATUS.md`: sem mudança proposta antes do merge.

## Não conferido (registro do `@po`)

- O guardrail de texto (7 testes) sobre as formas novas K1, K2, T1 a T3, G1, C1 a C3, CRc: não rodado (não muda a decisão; a story não toca o guardrail).
- O `ide-sync` inteiro (só a `loadConfig` recortada, como o `@sm`); a versão do `js-yaml` de uma instalação própria do `.aiox-core`; outras versões do `yaml` além de 2.9.0.
- A diferença entre a minha contagem das 20000 edições do `@sm` e a dele (8017 / 11981 contra 7910 / 12088; os dois com 0 burla e os mesmos 2 falsos positivos).
- Mapa como chave repetida (`{a: 1}` e `"[object Object]"`): não medido; a frase do cabeçalho fala só de lista.
- CI (Node 22.18.0), CodeRabbit, E2E: não executados. Máquina compartilhada: tempos não valem como medida.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-14, `dev-develop-story` em modo YOLO, worktree `wt-d08`, branch `local/d08`, sobre `10808f2` (base `c4a1944`). Node v22.23.5; `web/node_modules` por link temporário (removido antes de cada commit e no fim). Formas e mutantes só em cópia `git archive HEAD` fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/dev-d08/cp`), com os scripts do `@po` (`mutants.mjs`, `forms.mjs`, `rule.mjs`) copiados e apontados para a minha cópia e para o arquivo extraído de T1.

**IDS:** REUSE do arquivo de T1 (extraído da story por script, sem redigitar) e dos scripts de medição do `@po`; CREATE só do arquivo de teste previsto (D1 do `@architect`). Nenhuma outra criação.

**Commit do teste:** `54ba1ca` (`web/tests/unit/core-config-yaml-valido.test.ts`, `git show --numstat`: `168 0`).

### Medidas

| Medida | Resultado |
|---|---|
| Base (`npm test` da raiz, antes do arquivo) | 2541/2541, `fail 0`, "Piso de cobertura: OK." |
| T1 extraído da story por script | 168 linhas, sha256 `c48e0cb6e889dc28a5d0a37db48bd257e40bc4c333b64db68c7883dca00f7c3b` (igual ao da story); arquivo criado com o mesmo sha256 e igual byte a byte a `po-d08/proto2.test.ts` (`cmp`) |
| Vermelho (AC11): T1 com `if (text !== null) return undefined` no começo de `yamlProblem` | 1 de 3 cai: só `REL-FIX-093 AC2` (`# pass 2`, `# fail 1`) |
| Verde: T1 letra a letra | 3/3; `grep -c '^test('` = 3 |
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `npm test` (da raiz) | **2544/2544** (base + 3), `fail 0`, `skipped 0`, `todo 0`, "Piso de cobertura: OK."; os três `REL-FIX-093 AC*` na saída |
| `npm run check:migrations` | saída 0, "Migration integrity PASS: 45 active file(s)" |
| Pasta `web/tests/unit/guardrails` | 25 arquivos, 1008/1008; `ide-config-e-agents-md.test.ts` segue com 7 testes e sem diff |
| Imports do arquivo novo (AC8) | `node:assert/strict`, `node:fs`, `node:path`, `node:test`, `yaml` (`isScalar`, `parseAllDocuments`) |
| Invisíveis (AC12, Python: `Cf`, `Zs` fora de U+0020, `Zl`, `Zp`, CR) | 0 no arquivo de teste; 0 na story (varredura final) |
| Diff contra `c4a1944` (AC7) | só `web/tests/unit/core-config-yaml-valido.test.ts` (`168 0`) e esta story |

### AC9: formas aplicadas ao `core-config.yaml` real (cópia)

Colunas: `js-yaml` 4.3.2 (`yaml.load`); `ide-sync` = `loadConfig` recortada do arquivo real e executada com esse `js-yaml`; teste = os 3 testes do arquivo de T1 numa árvore temporária com o texto trocado.

| Formas | `js-yaml` | `ide-sync` | teste |
|---|---|---|---|
| REAL, CRLF, P8, P9, P10, P11, P16, P17, P20, QK | ok | 1 ligado | 3/3 |
| MIS (da D-09) | ok | 2 ligados | 3/3 |
| P5 | ok | 2 ligados | 2/3, cai só `AC1` |
| P1, P1d, P2, P3, P3b, P4, P5b, CRcodex, P6, P7, P18, P19, ALVO0, Z1, Z2, Z2p, Z3, Z4, Z4b, Z5, Z6, K1, K2, T1, T2, T3, G1, C1, C2, C3, CRc (31) | lança | padrão (aviso), 7 ligados | 2/3, cai só `AC1` |

Total: 32 formas derrubam só o `AC1`; as 9 legítimas, REAL e MIS ficam 3/3. Igual à tabela do `@po` (`final2-forms.txt`).

### AC10: mutantes (um por vez, em cópia)

| # | Resultado | Cai |
|---|---|---|
| M0, M1, M2, M3, M4, M5, M7, M9, M10, M11, M12, M13, M15, M16, M17, M18, M19 | falhou 1/3 | `AC2` |
| M14 | falhou 2/3 | `AC2` e `AC3` (U+0085 e TAB dentro de valor com aspas) |
| M20 | falhou 1/3 | `AC3` (CRLF no arquivo todo) |

19 de 19 mortos. **M8** (do `@qa`, a story dizia "não medido"), medido como `const real = RECORTE` no `AC1`: o teste fica 3/3 sobre o arquivo real e as 43 formas acima ficam todas 3/3; ou seja, só o procedimento do AC9 o detecta (as 32 formas deixam de derrubar o `AC1`), como a tabela previa.

### Desvios

- Nenhum no arquivo (igual a T1). Acréscimo de medida: M8 medido (acima).
- As tarefas pediam "apagar a cópia" depois dos mutantes: a cópia fica em `/tmp/claude-0/s/033409223554/scratchpad/dev-d08/` (fora da árvore) como evidência para o `@qa`; os diretórios temporários de cada mutante e forma foram apagados pelos scripts.

### Não conferido

- CI (Node 22.18.0), CodeRabbit (CLI só no WSL do dono), E2E: não executados.
- O `ide-sync` inteiro (só a `loadConfig` recortada); outras versões do `js-yaml` e do `yaml` além de 4.3.2 e 2.9.0.
- Os ataques de 181 formas e as amostras de 20000 edições do `@po` e do `@sm`: não refeitos (o arquivo é o mesmo que o `@po` mediu, conferido por `cmp`).

### Iteração 2 (`@dev`)

Dex (`@dev`), 2026-12-14, sobre `9b58a62` (base `c4a1944`). Commit do teste: `e0c2e3d`.

| Medida | Resultado |
|---|---|
| T1-it2 extraído da story por script | 235 linhas, sha256 `5ee961fdc571e974d83033c61f835c4afe1c4bacb8ba6e96228f7d3221768049` (igual ao da story); igual byte a byte a `po-d08/it2/proto3.test.ts` (`cmp`); arquivo no worktree com o mesmo sha256 |
| Arquivo isolado | 3/3 |
| Numstat do teste contra `c4a1944` | `235 0` |
| Numstat do teste contra `54ba1ca` | `88 21` |
| Mutantes M0 a M34 da tabela da iteração 2 (`mutants2.mjs` do `@po`, apontado para a minha cópia e para o arquivo extraído) | 34 de 34 mortos; M14 cai 2/3 (`AC2` e `AC3`), M20 e M25 caem só o `AC3`, M8 cai só o `AC1`, os outros 30 caem só o `AC2`; igual à tabela |
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `npm test` (da raiz; árvore = `c4a1944` mais a story e o teste) | **2544/2544** (2541 + 3), `fail 0`, `skipped 0`, `todo 0`, "Piso de cobertura: OK." |
| Pasta `guardrails/` | 25 arquivos, 1008/1008 |
| Invisíveis (Python) | 0 no teste e na story |

Não refeitos nesta iteração: as formas do AC9, os ataques (181 formas, edições, receitas do `@qa`) e as 27 edições plausíveis (números do `@po`, com o mesmo arquivo, conferido por `cmp`); `npm test` sobre o `main` atual; CI, CodeRabbit. Desvios: nenhum.

## QA Results

**Veredito: CONCERNS, com volta ao `@dev` (iteração 1 de no máximo 2), pela regra de parada, item 4 (burla da classe que o cabeçalho não declara), e item 1 na mesma iteração (frase da chave repetida).** Quinn (`@qa`), 2026-12-14, gate em `docs/qa/gates/REL-FIX-093-core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.yml`. Cabeça `a5bd776` sobre a base `c4a1944`; `origin/main` em `d471b5f` (nada em `.aiox-core/` nem no arquivo novo).

**Como foi conferido.** Leitura do diff e **execução**, tudo em cópias `git archive` fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/qa-d08/`, `web/node_modules` por link só nas cópias, Node v22.23.5, `js-yaml` 4.3.2, `yaml` 2.9.0). Scripts próprios: `yamlProblem` carregada do arquivo de teste, `loadConfig` recortada do `ide-sync` e executada com o `js-yaml`, os 3 testes rodados numa árvore temporária com o `core-config.yaml` trocado, o guardrail de texto inteiro nas burlas. A árvore só ganha o gate e esta seção.

| Conferência | Resultado |
|---|---|
| Diff `c4a1944..HEAD` | só o teste (`+168 -0`, igual a T1 por script, sha256 `c48e0cb6...`) e a story; 0 linha em `.aiox-core/`, `.claude/`, `web/src`, `package.json`, lockfile, `guardrails/`, `.github/`, `supabase/`, plano, STATUS; sem `skip`, `todo` ou `only` |
| Gate local na cabeça | `lint` 0, `typecheck` 0, `npm test` **2544/2544** (base + 3), "Piso de cobertura: OK.", `check:migrations` PASS (45); `guardrails/` 1008/1008 em 25 arquivos |
| Sobre o `main` `d471b5f` | `npm test` 2550/2550; com o arquivo novo **2553/2553** (base do `main` no momento + 3), "Piso de cobertura: OK." |
| Frases do cabeçalho e nomes dos testes | conferem por execução, menos "chave repetida comparada como texto, como no `js-yaml`" (TEST-RF93-03); 24/24 amostras do `AC2` fazem o `ide-sync` cair no padrão; 10/10 do `AC3` o `js-yaml` lê; as 5 burlas declaradas e os 19 falsos positivos listados se confirmam |
| AC9 (receitas do `@qa`) | 32/32 derrubam só o `AC1`; 9 legítimas, REAL e MIS 3/3 |
| Mutantes da tabela (receitas do `@qa`) | 19/19 mortos; M8 vivo no `npm test`, como a linha da tabela previa |
| Falso positivo | 0 no arquivo real; 0 em 27 edições plausíveis |
| Ataque à classe | **8 famílias de burla não declaradas**: o `js-yaml` lança, o `ide-sync` cai no padrão com os sete alvos ligados e os 3 testes ficam verdes |

**Achados** (detalhe, receitas e saídas no gate):

- **TEST-RF93-01** (medium, pede iteração): par sem chave, `: valor` no lugar de `chave: valor` (nome apagado). Em bloco que o guardrail de texto não lê (`qa`) passa também nele (7/7). A mais plausível.
- **TEST-RF93-02** (low, pede iteração): chave que não é escalar: mapa como chave repetida, alias como chave repetida, lista aninhada como chave (`? [[a]]`), `?` com coleção seguido de linha mais funda.
- **TEST-RF93-03** (low, pede iteração): chaves `0b11` e `3`, data e data-hora: o `js-yaml` as acha repetidas e o teste não; desmente "como no `js-yaml`".
- **TEST-RF93-04** (low, pede iteração): chave implícita de várias linhas em fluxo (`redirects: {aiox-developer` e `db-sage: data-engineer}` na linha seguinte).
- **TEST-RF93-05** (low, não bloqueia): o `AC1` pode deixar de ler o arquivo real sem teste cair (M8 e M8c vivos). Furo real e barato; não aciona o item 5 (a tabela previa "só pelas formas do AC9"); recomendado na mesma iteração, senão D-12.
- **TEST-RF93-06** (low, não bloqueia): mutantes do `@qa` vivos nas bordas de `badCharLine` (U+0008, U+000B, U+001F, U+FFFE e U+FFFF) e no número da linha.
- **TEST-RF93-07** (low, não bloqueia): falsos positivos não listados em "Reprova a mais" (U+000D U+000D U+000A, `!!int 0b11`, `!<!> x`).

**D4.** "pendência D-08" em `ide-config-e-agents-md.test.ts:18` e `:22` não é frase falsa desta story (o arquivo não é tocado; o resto das frases segue verdadeiro); tem dono na D-09 (texto do `@po` nesta story, com um ajuste do `@qa` no gate).

**Não conferido:** CI e Node 22.18.0; o `ide-sync` inteiro e outras versões de `js-yaml` e `yaml`; as 20000 edições e as 181 formas do `@sm` e do `@po` (o `@qa` fez a sua amostra de 10000 e ataques dirigidos); CodeRabbit (CLI só no WSL do dono).

### Re-gate da iteração 2 (final)

**Veredito: PASS.** Quinn (`@qa`), 2026-12-14, cabeça `b39b3e7`, gate atualizado no mesmo arquivo. Nenhum item da regra de parada da iteração 2. Conferido por execução em cópias `git archive` fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/qa-d08/cp2`, `main2`, `main2plus`; saídas em `it2/`).

| Conferência | Resultado |
|---|---|
| Arquivo contra T1-it2 | igual ao bloco da story (script), 235 linhas, sha256 `5ee961fd...` confere; contra `54ba1ca` `+88 -21`, nenhuma linha de amostra ou asserção antiga ausente |
| Diff contra `c4a1944` | teste `+235 -0`, story e gate; nada em `.aiox-core/`, `.claude/`, `guardrails/`, `web/src`, `package.json`, lockfile, `.github/`, `supabase/`, plano, STATUS |
| Gate local | `lint` 0, `typecheck` 0, arquivo isolado 3/3, `npm test` **2544/2544**, "Piso de cobertura: OK.", `check:migrations` PASS (45), `guardrails/` 1008/1008 |
| Sobre o `main` `a347f49` | 2552/2552; com o arquivo novo **2555/2555** (base + 3), "Piso de cobertura: OK." |
| Achados do 1º gate | 01, 02, 04, 05 e 06 fechados (as receitas do 1º gate derrubam o `AC1`; M8 morre pelo `AC1`); 03 e 07 declarados com frase verdadeira |
| Frases | nenhuma falsa como escrita: 38/38 do `AC2` caem no padrão, 13/13 do `AC3` o `js-yaml` lê, as 6 que passam e as do lado seguro se confirmam, 31 variações das formas enumeradas reprovam |
| Mutantes da tabela (receitas do `@qa`) | 34/34 mortos |
| Amostra de 10000 do `@qa` | 66 burlas, todas `!!merge` em escalar (declarada) |
| Falso positivo | 0 no arquivo real; 0 em 27 edições plausíveis |

Resíduos low para a D-12, sem frase falsa: QA-RF93-R1 (U+0000, U+000C e U+0080 a U+0084 sem amostra: mutantes vivos fora da tabela) e QA-RF93-R2 (`{a: 1, : b}` e `{*k : 1}` reprovam e o `js-yaml` lê, da família já declarada). Não conferido: CI, Node 22.18.0, CodeRabbit, `ide-sync` inteiro, as amostras grandes do `@sm` e do `@po`.

## Change Log

| Data | Quem | O quê |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Story em Draft: base `c4a1944` medida (2541), 34 formas, protótipo (3 testes, `+123 -0`, 2544), 6 mutantes, 8 decisões para o `@po`. Nada aplicado na árvore além desta story |
| 2026-12-14 | `@architect` (Aria) | D1 decidida: teste em `web/tests/unit/core-config-yaml-valido.test.ts`, fora de `guardrails/`; conferido em cópia (2544/2544, piso OK, `guardrails/` 1008/1008, dentro da pasta `guardrails-sem-import` cai 2 de 3). ACs sem mudança |
| 2026-12-14 | `@po` (Pax) | Validated GO (9/10) — Status: Draft → Ready. Afirmações do `@sm` conferidas por execução (protótipo igual ao da story, padrão sem aviso, 2544, `lint` e `typecheck` 0); nome do `AC2` do protótipo corrigido (frase falsa). Ataque: 181 formas e 2 × 20000 edições; o protótipo deixava 40 burlas (caractere não imprimível, U+000D em comentário, chave repetida com tipos diferentes, `<<` sem mapa, tag e diretiva) e 344 na amostra do pool do `@po`; regra endurecida (D9: `badCharLine`, `sameKey`, `merge`, `doc.warnings`) fecha 35 e as 344; 5 implausíveis e os falsos positivos declarados no cabeçalho. D1 fechada (`@architect`), D2 a D9 decididas; ACs, mutantes (19 medidos, todos mortos) e tarefas reescritos; T1 (arquivo inteiro, 168 linhas, sha256 conferido) e regra de parada do gate (máximo 2 iterações). Linha D-08 substituída, acréscimo na D-09 ("pendência D-08" do guardrail) e linha nova D-12 propostos. Protótipo do `@po`: `npm test` 2544/2544, pasta `guardrails` 1008/1008, `lint` 0, `typecheck` 0, "Piso de cobertura: OK." |
| 2026-12-14 | `@dev` (Dex) | Implementada: arquivo de T1 extraído por script (sha256 conferido), vermelho com regra neutra (só `AC2` cai), verde 3/3; 32 formas derrubam só o `AC1` e as legítimas ficam 3/3; 19 mutantes mortos (M8 medido à parte); `lint` 0, `typecheck` 0, `npm test` 2541 -> 2544, "Piso de cobertura: OK.", `check:migrations` 0; `guardrails/` 1008/1008. Status: Ready → InReview |
| 2026-12-14 | `@qa` (Quinn) | Gate CONCERNS, volta ao `@dev` (iteração 1; regra de parada, itens 4 e 1): 8 famílias de burla não declaradas (TEST-RF93-01 a 04); diff, T1, frases e nomes conferidos por execução; AC9 32/32 e 19/19 mutantes com receitas do `@qa`; 0 falso positivo no real; `npm test` 2544 sobre `c4a1944` e 2553 sobre o `main` `d471b5f`; QA Results e gate. Status não alterado (InReview) |
| 2026-12-14 | `@po` (Pax) | Iteração 2 decidida e fixada (InReview → InProgress). Reproduzidos os achados do 1º gate com o arquivo de T1. Fecha TEST-RF93-01 (par sem chave, pelo analisador do `yaml`), 02 (chave que não é escalar), 04 (chave sem `?` em duas linhas, também `:` na linha seguinte), 05 (M8) e 06 (bordas e número da linha); declara 03 (`0b11`/`3`, data/data-hora) e 07 (falsos positivos). Cabeçalho reescrito por enumeração, com amostra por forma, e comparação com o `js-yaml` declarada como por amostras (pendência da D-12). Ataque ao conserto: 181 formas 5 → 4 burlas; 2 × 20000 edições 0 burla; 10000 do `@qa` 730 → 66 (todas `!!merge`, declarada); 27 edições plausíveis 0 falso positivo; arquivo real 3/3; 34 mutantes mortos. T1-it2 com 235 linhas, sha256 `5ee961fdc571...`; `lint` 0, `typecheck` 0, `npm test` 2544/2544 sobre `c4a1944`. Regra de parada da iteração 2 sem iteração 3. Textos de D-08, D-09 (ajuste do `@qa`) e D-12 atualizados |
| 2026-12-14 | `@dev` (Dex) | Iteração 2: arquivo trocado por T1-it2 extraído por script (sha256 conferido, igual ao protótipo do `@po`); isolado 3/3; numstat `235 0` contra `c4a1944` e `88 21` contra `54ba1ca`; 34 mutantes mortos; `lint` 0, `typecheck` 0, `npm test` 2544/2544, "Piso de cobertura: OK."; `guardrails/` 1008/1008. Status: InProgress → InReview |
| 2026-12-14 | `@qa` (Quinn) | Re-gate da iteração 2: PASS. Arquivo igual a T1-it2 (sha256 conferido); TEST-RF93-01, 02, 04, 05, 06 fechados, 03 e 07 declarados com frase verdadeira; 34/34 mutantes; 0 falso positivo no real e em 27 edições; `npm test` 2544 sobre `c4a1944` e 2555 sobre o `main` `a347f49` (2552 + 3). Status não alterado (InReview) |
| 2026-12-15 | Orquestrador | Status: InReview → Done. PR #167 mesclado (`2854bfd`); CI do PR run `49423887092` (cabeça `51f8d19`), tentativa 1: 11 jobs success e 1 skipped, 2676 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição; CI do `main`, run `49425407077`, tentativa 1, verde, 2676 testes, sem repetição; deployment de Production `8552707846` success. Sobras do gate nas linhas D-09 e D-12 do plano. |
