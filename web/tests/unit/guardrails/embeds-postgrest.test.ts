// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: embeds do PostgREST com dica de FK quando o par de tabelas tem mais de uma FK (REL-FIX-061).
//
// Por que existe: `pets` tem duas FKs para `tutores` (`pets_tutor_id_fkey`, simples, e
// `fk_pets_tutor_same_clinic`, composta de tenancy). Sem dica, o PostgREST recusa o embed
// `tutores(nome)` por ambiguidade; o `tsc` não pega quando a página converte o resultado com
// `as { ... }`, e os testes com Supabase simulado também não. Este guardrail lê os pares de
// tabelas e os nomes das FKs de `src/types/database.generated.ts` (por AST) e varre os
// `.select('...')` literais de `web/src` e `supabase/functions`.
//
// Reprova: embed entre tabelas com mais de uma FK e sem dica; embed entre tabelas sem FK
// conhecida; dica que não é nome de FK do par (dica por coluna, como `tutores!tutor_id`,
// também reprova: só nome de FK); modificador sozinho (`!inner`, `!left`) não é dica; embed
// cujo `.from(...)` não é literal. A mensagem cita arquivo, linha do `.select`, par e motivo.
//
// Limites (escritos de propósito, sem regra):
// - `.select(variavel)`, crase com `${}` e concatenação (`'id, ' + 'tutores(nome)'`) não são lidos.
// - O par vem do gerado: uma FK que existe no banco e falta no gerado não é vista.
// - Dica na outra FK do mesmo par passa: hoje as duas FKs de `pets` -> `tutores` dão o mesmo
//   tutor. A FK escolhida na página (a simples) depende do modelo de vínculo pet-tutor, que pode
//   ser redesenhado; a clínica é garantida pelo filtro `clinic_id` e pela RLS, não pela dica.
// - `.rpc()` fica fora.
// - Agregado do PostgREST com parênteses (`count()`) reprova como embed sem FK conhecida
//   (falha fechado).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const repoRoot = resolve(webRoot, '..')
const GERADO = resolve(webRoot, 'src/types/database.generated.ts')
const PAGINA_PACIENTES = resolve(webRoot, 'src/app/lab/pacientes/page.tsx')

interface Fk { tabela: string; nome: string; ref: string }

function lerFks(): Fk[] {
  const sf = ts.createSourceFile(GERADO, readFileSync(GERADO, 'utf8'), ts.ScriptTarget.Latest, true)
  const fks: Fk[] = []
  const visita = (n: ts.Node): void => {
    if (ts.isPropertySignature(n) && n.name.getText(sf) === 'Relationships' && n.type && ts.isTupleTypeNode(n.type)) {
      const tabela = (n.parent.parent as ts.PropertySignature).name.getText(sf)
      for (const el of n.type.elements) {
        const campos: Record<string, string> = {}
        if (!ts.isTypeLiteralNode(el)) continue
        for (const m of el.members) {
          if (ts.isPropertySignature(m) && m.type) campos[m.name.getText(sf)] = m.type.getText(sf).replace(/^"|"$/g, '')
        }
        fks.push({ tabela, nome: campos.foreignKeyName, ref: campos.referencedRelation })
      }
    }
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return fks
}

const chave = (a: string, b: string) => [a, b].sort().join('|')
function fksDoPar(fks: Fk[], a: string, b: string): string[] {
  return fks.filter((f) => chave(f.tabela, f.ref) === chave(a, b)).map((f) => f.nome)
}

interface Embed { pai: string; nome: string; dica: string | null }

// Lê "id, nome, alias:tutores!dica!inner(nome, sub(x))", inclusive `...tutores(...)`.
function embedsDe(select: string, raiz: string): Embed[] {
  const out: Embed[] = []
  let i = 0
  const ler = (pai: string): void => {
    let item = ''
    while (i < select.length) {
      const c = select[i++]
      if (c === ',' || c === ')') {
        item = ''
        if (c === ')') return
        continue
      }
      if (c === '(') {
        const limpo = item.trim().replace(/^\.\.\./, '').replace(/^[^:!]*:(?!:)/, '')
        const [nome, ...mods] = limpo.split('!').map((p) => p.trim())
        const dica = mods.find((m) => m !== 'inner' && m !== 'left') ?? null
        out.push({ pai, nome, dica })
        item = ''
        ler(nome)
        continue
      }
      item += c
    }
  }
  ler(raiz)
  return out
}

function ehLiteral(a: ts.Expression | undefined): a is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral {
  return a !== undefined && (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a))
}

// Tabela do `.from(...)` da cadeia do `.select`; null quando não há `.from` literal.
function raizDa(call: ts.CallExpression): string | null {
  let e: ts.Expression = (call.expression as ts.PropertyAccessExpression).expression
  while (ts.isCallExpression(e) || ts.isPropertyAccessExpression(e) || ts.isAwaitExpression(e) || ts.isParenthesizedExpression(e)) {
    if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'from') {
      const a = e.arguments[0]
      return ehLiteral(a) ? a.text : null
    }
    e = e.expression
  }
  return null
}

function listar(dir: string): string[] {
  const r: string[] = []
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const f = join(dir, d.name)
    if (d.isDirectory()) r.push(...listar(f))
    else if (/\.(ts|tsx)$/.test(d.name)) r.push(f)
  }
  return r
}

function problemas(fonte: string, nomeArq: string, fks: Fk[]): string[] {
  const kind = nomeArq.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(nomeArq, fonte, ts.ScriptTarget.Latest, true, kind)
  const out: string[] = []
  const visita = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'select') {
      const a = n.arguments[0]
      if (ehLiteral(a) && a.text.includes('(')) {
        const raiz = raizDa(n)
        // Linha do `.select` (não a do início da cadeia): é a linha a corrigir.
        const linha = sf.getLineAndCharacterOfPosition(n.expression.name.getStart(sf)).line + 1
        const onde = `${nomeArq}:${linha}`
        if (!raiz) out.push(`${onde} embed sem .from('tabela') literal`)
        else for (const e of embedsDe(a.text, raiz)) {
          const nomes = fksDoPar(fks, e.pai, e.nome)
          if (nomes.length === 0) out.push(`${onde} ${e.pai} -> ${e.nome}: nenhuma FK conhecida`)
          else if (e.dica && !nomes.includes(e.dica)) out.push(`${onde} ${e.pai} -> ${e.nome}: dica ${e.dica} não é FK do par`)
          else if (!e.dica && nomes.length > 1) out.push(`${onde} ${e.pai} -> ${e.nome}: ${nomes.length} FKs sem dica`)
        }
      }
    }
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return out
}

const fks = lerFks()

test('AC2: embeds de web/src e supabase/functions têm dica de FK quando o par é ambíguo', () => {
  const arquivos = [...listar(resolve(webRoot, 'src')), ...listar(resolve(repoRoot, 'supabase/functions'))]
  const todos = arquivos.flatMap((f) => problemas(readFileSync(f, 'utf8'), relative(repoRoot, f), fks))
  assert.deepEqual(todos, [])
})

test('AC2: autoteste do leitor de embeds com o gerado de verdade', () => {
  const p = (fonte: string) => problemas(fonte, 'a.ts', fks)
  // Reprova.
  assert.deepEqual(p("s.from('pets').select('id, tutores(nome)')"), ['a.ts:1 pets -> tutores: 2 FKs sem dica'])
  assert.deepEqual(p("s.from('pets').select('id, tutores!nao_existe(nome)')"), ['a.ts:1 pets -> tutores: dica nao_existe não é FK do par'])
  assert.equal(p("s.from('pets').select('id, tutores!fk_triagens_pet_same_clinic(nome)')").length, 1)
  assert.equal(p("s.from('pets').select('id, t:tutores(nome)')").length, 1)
  assert.equal(p("s.from('pets').select('id, ...tutores(nome)')").length, 1)
  assert.equal(p("s.from('pets').select('id, tutores!inner(nome)')").length, 1)
  assert.deepEqual(p("s.from('pets').select('id, tutores!tutor_id(nome)')"), ['a.ts:1 pets -> tutores: dica tutor_id não é FK do par'])
  assert.equal(p("s.from('pets').select('id, nome::text, tutores(nome)')").length, 1)
  assert.equal(p("s.from('laudos_pdf').select('id, pets(nome)')").length, 1)
  assert.equal(p("s.from('tutores').select('id, pets(nome)')").length, 1)
  assert.deepEqual(p("s.from('pets').select('id, tutor(nome)')"), ['a.ts:1 pets -> tutor: nenhuma FK conhecida'])
  assert.deepEqual(
    p("s\n  .from('triagens')\n  .select(`id,\n    pets!triagens_pet_id_fkey(nome, tutores(nome))`)"),
    ['a.ts:3 pets -> tutores: 2 FKs sem dica'],
  )
  assert.deepEqual(p("s.from('triagens').select(`id,\n pets(nome)`)"), ['a.ts:1 triagens -> pets: 3 FKs sem dica'])
  assert.equal(p("s.from('pets').insert(x).select('id, tutores(nome)')").length, 1)
  assert.equal(p("const r = (await s.from('pets').select('id, tutores(nome)')).data").length, 1)
  assert.equal(p('s.from("pets").select("id, tutores(nome)")').length, 1)
  assert.deepEqual(p("s.from(t).select('id, tutores(nome)')"), ["a.ts:1 embed sem .from('tabela') literal"])
  // Passa.
  assert.deepEqual(p("s.from('pets').select('id, tutores!pets_tutor_id_fkey(nome)')"), [])
  assert.deepEqual(p("s.from('pets').select('id, tutores!fk_pets_tutor_same_clinic(nome)')"), [])
  assert.deepEqual(p("s.from('pets').select('id, tutores!pets_tutor_id_fkey!inner(nome)')"), [])
  assert.deepEqual(p("s.from('pets').select('id, ...tutores!pets_tutor_id_fkey(nome)')"), [])
  assert.deepEqual(p("s.from('pets').select('id, nome')"), [])
  assert.deepEqual(p("s.from('pets').select(colunas)"), [])
})

test('AC3: as FKs de tenancy nomeadas no gerado existem em migration', () => {
  const dir = resolve(repoRoot, 'supabase/migrations')
  const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
  const tenancy = fks.filter((f) => /^fk_.*_same_clinic$|^fk_triagens_pet_tutor_same_clinic$/.test(f.nome))
  assert.ok(tenancy.length > 0, 'nenhuma FK de tenancy lida do gerado: leitura quebrada')
  for (const f of tenancy) assert.ok(sql.includes(f.nome), `${f.nome} não aparece em supabase/migrations`)
})

// AC4 (D1): o ramo de erro da lista de pacientes loga só { code: safeLogCode(error.code) }.
function logsDaLista(fonte: string): string[] {
  const sf = ts.createSourceFile('page.tsx', fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out: string[] = []
  const visita = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'console') {
      const [rotulo, obj, ...resto] = n.arguments
      const campo = obj && ts.isObjectLiteralExpression(obj) && obj.properties.length === 1 ? obj.properties[0] : undefined
      const ok = n.expression.name.text === 'error' && resto.length === 0
        && rotulo !== undefined && ts.isStringLiteral(rotulo) && rotulo.text === '[Pacientes] list_query_failed'
        && campo !== undefined && ts.isPropertyAssignment(campo) && campo.name.getText(sf) === 'code'
        && ts.isCallExpression(campo.initializer)
        && campo.initializer.expression.getText(sf) === 'safeLogCode'
        && campo.initializer.arguments.length === 1
        && campo.initializer.arguments[0].getText(sf) === 'error.code'
      out.push(ok ? 'ok' : n.getText(sf))
    }
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return out
}

test('AC4: a lista de pacientes loga só o código do erro, numa única chamada console', () => {
  assert.deepEqual(logsDaLista(readFileSync(PAGINA_PACIENTES, 'utf8')), ['ok'])
})
