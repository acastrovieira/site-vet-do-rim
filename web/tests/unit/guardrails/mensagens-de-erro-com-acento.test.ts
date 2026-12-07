// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: mensagens de erro com acento nos módulos compartilhados de `src/lib/**` (REL-FIX-021,
// B-59, AC11) e nas rotas de `src/app/**` (REL-FIX-022, B-63, AC8): um só guardrail, 20 arquivos.
//
// Limite declarado (D8 da REL-FIX-021): só vigia a lista fechada abaixo. Mensagem sem acento num
// arquivo novo, texto montado de variável, comentário, palavra que sem acento ainda é palavra
// (`esta`, `e`, `a`, `faca` sozinha) e literal em minúsculas sem espaço não são pegos (por
// exemplo a chave `'endereco'` usada como rótulo em `tutores/[id]/route.ts`, resíduo D1 da
// REL-FIX-022). O primeiro argumento literal de um método `.select(...)` (lista de colunas do
// Supabase) também não é varrido (D4 da REL-FIX-022): mensagem passada ali não seria pega.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')

/** Lista fechada (D8): os 8 arquivos da REL-FIX-021 e as 12 rotas da REL-FIX-022. */
const ARQUIVOS = [
  'src/lib/server-api-response.ts',
  'src/lib/api-validation.ts',
  'src/lib/lab/lab-submission.ts',
  'src/lib/lab/local-extraction/reviewed-result.ts',
  'src/lib/lab/manual-entry.ts',
  'src/lib/lab/ai-review.ts',
  'src/lib/lab/laudo-reservation.ts',
  'src/lib/tenant-write-rpc.ts',
  'src/app/api/laudos/[id]/review/route.ts',
  'src/app/api/laudos/[id]/review/reject/route.ts',
  'src/app/api/laudos/[id]/abandon/route.ts',
  'src/app/api/laudos/[id]/status/route.ts',
  'src/app/api/laudos/reserve/route.ts',
  'src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts',
  'src/app/api/lab/active-clinic/route.ts',
  'src/app/auth/redefinir-senha/concluir/route.ts',
  'src/app/api/pets/route.ts',
  'src/app/api/pets/[id]/route.ts',
  'src/app/api/tutores/route.ts',
  'src/app/api/tutores/[id]/route.ts',
] as const

/**
 * Palavras sem acento proibidas em mensagem (lista fechada do AC11 (e) da REL-FIX-021, mais as
 * 9 do AC8 (d) da REL-FIX-022). `referencia` reprova SEMPRE (D5 da REL-FIX-022). Única ressalva
 * gramatical: o verbo na frase exata "não referencia página" ("Lançamento manual não referencia
 * página de PDF", AC6 da REL-FIX-021) é removido do texto antes do teste (`FRASE_VERBO`).
 * Limite declarado: o substantivo escrito sem acento nessa frase exata também passaria.
 * Homógrafos verbais (`evidencia`, `sequencia`, `pagina`, `contem`, `clinica`, `invalida`,
 * `invalido`) ficam na lista sem isenção (D6, falha fechada): isenção nova só por frase e com teste.
 */
const SEM_ACENTO = new RegExp(
  [
    'nao', 'invalid[oa]s?', 'obrigatori[oa]s?', 'requisic(?:ao|oes)', 'autorizac(?:ao|oes)', 'clinic[ao]s?',
    'possiv(?:el|eis)', 'parametros?', 'paginas?', 'maximo', 'minimo', 'maxima', 'minima', 'sessao',
    'extracao', 'referencia', 'evidencia', 'lancamento', 'lancado', 'operacao', 'confirmacao', 'correcao',
    'recuperacao', 'alteracoes', 'sequencia', 'obito', 'auditavel', 'indisponiv(?:el|eis)', 'revisao',
    'laboratorio', 'endereco', 'raca', 'especie', 'contem', 'avancou', 'ja', 'servico',
    'Faca login', 'anterior a data',
    'usuarios?', 'interpretacao', 'automatica', 'solicitacao', 'formularios?', 'lancar', 'lancados',
    'extraidos', 'simbolos?',
  ].map((palavra) => `\\b${palavra}\\b`).join('|'),
  'i',
)

/** Verbo "referenciar" na frase exata "não referencia página" (D5): sai do texto antes do teste. */
const FRASE_VERBO = /\bnão referencia(?= página\b)/giu

type Trecho = { linha: number; texto: string }

/** Literal com espaço ou que começa com maiúscula (Unicode) é texto de mensagem (AC11 (d)). */
function ehMensagem(texto: string) {
  return /\s/u.test(texto) || /^\p{Lu}/u.test(texto)
}

function ignorado(node: ts.Node) {
  const pai = node.parent
  if (!pai) return false
  if ((ts.isImportDeclaration(pai) || ts.isExportDeclaration(pai)) && pai.moduleSpecifier === node) return true
  if (ts.isExternalModuleReference(pai)) return true
  if (ts.isElementAccessExpression(pai) && pai.argumentExpression === node) return true
  if (
    (ts.isPropertyAssignment(pai) || ts.isPropertySignature(pai) || ts.isPropertyDeclaration(pai)
      || ts.isMethodDeclaration(pai) || ts.isEnumMember(pai) || ts.isGetAccessor(pai) || ts.isSetAccessor(pai))
    && pai.name === node
  ) return true
  // D4 da REL-FIX-022: lista de colunas do Supabase. Só o PRIMEIRO argumento, literal sem
  // substituição, de uma chamada de MÉTODO chamado `select` (`x.select('id, nome')`).
  if (
    ts.isCallExpression(pai)
    && ts.isPropertyAccessExpression(pai.expression)
    && pai.expression.name.text === 'select'
    && pai.arguments[0] === node
    && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
  ) return true
  return false
}

/** Trechos de texto de todos os literais (inclusive partes de template) que são mensagem. */
function trechosDeMensagem(arquivo: string, fonte: string): Trecho[] {
  const sf = ts.createSourceFile(arquivo, fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const trechos: Trecho[] = []
  const visitar = (node: ts.Node) => {
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
        || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))
      && !ignorado(node)
      && ehMensagem(node.text)
    ) {
      trechos.push({ linha: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, texto: node.text })
    }
    ts.forEachChild(node, visitar)
  }
  visitar(sf)
  return trechos
}

/** Problemas: palavra sem acento da lista ou texto fora de NFC. */
function problemasDeAcento(arquivo: string, fonte: string): string[] {
  const problemas: string[] = []
  for (const { linha, texto } of trechosDeMensagem(arquivo, fonte)) {
    if (SEM_ACENTO.test(texto.replace(FRASE_VERBO, 'não'))) problemas.push(`${arquivo}:${linha}: sem acento: ${JSON.stringify(texto)}`)
    if (texto.normalize('NFC') !== texto) problemas.push(`${arquivo}:${linha}: fora de NFC: ${JSON.stringify(texto)}`)
  }
  return problemas
}

const LETRA_ACENTUADA = /[À-ÿ]/u

function ler(arquivo: string) {
  const caminho = resolve(webRoot, arquivo)
  assert.ok(existsSync(caminho), `${arquivo} não existe (lista fechada do guardrail desatualizada?)`)
  return readFileSync(caminho, 'utf8')
}

test('AC11 (b) da REL-FIX-021 e AC8 (a) da REL-FIX-022: os 20 arquivos da lista fechada existem', () => {
  assert.equal(ARQUIVOS.length, 20)
  assert.equal(new Set(ARQUIVOS).size, 20, 'arquivo repetido na lista')
  for (const arquivo of ARQUIVOS) ler(arquivo)
})

test('AC11 (e), (f) e AC8 (e): nenhum texto de mensagem dos 20 arquivos fica sem acento nem fora de NFC', () => {
  const problemas = ARQUIVOS.flatMap((arquivo) => problemasDeAcento(arquivo, ler(arquivo)))
  assert.deepEqual(problemas, [])
})

test('AC11 (g) e AC8 (e): controle positivo, cada um dos 20 arquivos tem ao menos uma mensagem acentuada', () => {
  for (const arquivo of ARQUIVOS) {
    const acentuadas = trechosDeMensagem(arquivo, ler(arquivo)).filter(({ texto }) => LETRA_ACENTUADA.test(texto))
    assert.ok(acentuadas.length > 0, `${arquivo}: nenhuma mensagem acentuada (arquivo esvaziado ou varredura quebrada)`)
  }
})

test('AC11 (h): o detector reprova texto sem acento e deixa passar chave, token e code', () => {
  const amostra = [
    "const a = 'Nao autenticado'",
    'const b = `${campo} invalido`',
    "const c = optionalText(x, 'Laboratorio', 120)",
    "const d = 'Chave de envio inválida. Recarregue a pagina e tente novamente.'",
    "const e = 'Data do resultado anterior a data de coleta'",
    "const f = 'Sessao expirada. Faca login novamente.'",
    `const g = 'Na${'\u0303'}o autenticado'`,
    "const ok1 = 'Não autenticado'",
    "const ok2 = 'laboratorio'",
    "const ok3 = 'invalid_request'",
    "if (x.includes('pet_not_found')) y = 'obito'",
    "const ok4 = { code: 'CLINIC_REQUIRED', status: 403 }",
    "const ok5 = `${campo} inválido`",
    "const ok6 = r['Referencia minima']",
    "const ok7 = { 'Nao autenticado': 1 }",
    "import x from 'nao sei'",
    "const ok8 = 'É obrigatório'",
    "const ok9 = 'Lançamento manual não referencia página de PDF'",
    'const h = `Faixa de referencia ${n} inválida`',
    "const i = 'Selecione: nao referencia'",
  ].join('\n')

  assert.deepEqual(problemasDeAcento('amostra.ts', amostra), [
    'amostra.ts:1: sem acento: "Nao autenticado"',
    'amostra.ts:2: sem acento: " invalido"',
    'amostra.ts:3: sem acento: "Laboratorio"',
    'amostra.ts:4: sem acento: "Chave de envio inválida. Recarregue a pagina e tente novamente."',
    'amostra.ts:5: sem acento: "Data do resultado anterior a data de coleta"',
    'amostra.ts:6: sem acento: "Sessao expirada. Faca login novamente."',
    `amostra.ts:7: fora de NFC: ${JSON.stringify('Na\u0303o autenticado')}`,
    'amostra.ts:19: sem acento: "Faixa de referencia "',
    'amostra.ts:20: sem acento: "Selecione: nao referencia"',
  ])

  // Regra (d): maiúscula em Unicode também conta como mensagem.
  assert.deepEqual(trechosDeMensagem('u.ts', "const x = 'Ébano'").map(({ texto }) => texto), ['Ébano'])
  assert.deepEqual(problemasDeAcento('u.ts', "const x = 'Éla nao'"), ['u.ts:1: sem acento: "Éla nao"'])
  // Sem a regra (d) a chave e o token seriam reprovados: o detector não pode varrer tudo.
  assert.deepEqual(trechosDeMensagem('k.ts', "const k = ['laboratorio', 'pet_not_found', 'obito', 'invalid_request']"), [])
})

test('AC8 (b) da REL-FIX-022 (D4): só o primeiro argumento literal de um método `.select` é ignorado', () => {
  const amostra = [
    "const { data } = await supabase.from('pets').select('id, nome, especie, raca').eq('id', id)",
    "foo('Nao autenticado')",
    "select('Nao autenticado')",
    "x.select('a').y('Nao autenticado')",
    "x.select('id', 'Nao autenticado')",
    'x.select(`Nao ${a} autenticado`)',
    "const ok = x.select(`id, especie, raca`)",
  ].join('\n')

  assert.deepEqual(problemasDeAcento('select.ts', amostra), [
    'select.ts:2: sem acento: "Nao autenticado"',
    'select.ts:3: sem acento: "Nao autenticado"',
    'select.ts:4: sem acento: "Nao autenticado"',
    'select.ts:5: sem acento: "Nao autenticado"',
    'select.ts:6: sem acento: "Nao "',
  ])
})

test('AC8 (c) da REL-FIX-022 (D5): `referencia` reprova sempre; só a frase "não referencia página" é isenta', () => {
  const reprovam = [
    'Valor não referencia válida',
    'Faixa de referencia 1 inválida',
    'Selecione: nao referencia',
    'Lançamento manual nao referencia pagina de PDF',
    'Lançamento manual não referencia páginas',
    'Sem referencia',
  ]
  const aceitas = [
    'Lançamento manual não referencia página de PDF',
    'NÃO referencia página',
    'Faixa de referência 1 inválida',
  ]
  const amostra = [...reprovam, ...aceitas].map((texto, i) => `const t${i} = ${JSON.stringify(texto)}`).join('\n')
  assert.deepEqual(
    problemasDeAcento('ref.ts', amostra),
    reprovam.map((texto, i) => `ref.ts:${i + 1}: sem acento: ${JSON.stringify(texto)}`),
  )
})

test('AC8 (d) da REL-FIX-022 (D6): as 9 palavras novas reprovam sem acento e passam com acento', () => {
  const pares: Array<[string, string]> = [
    ['Usuario sem acesso', 'Usuário sem acesso'],
    ['Sem usuarios ativos', 'Sem usuários ativos'],
    ['Falha na interpretacao', 'Falha na interpretação'],
    ['Leitura automatica indisponível', 'Leitura automática indisponível'],
    ['Solicitacao recusada', 'Solicitação recusada'],
    ['Erro no formulario', 'Erro no formulário'],
    ['Revise os formularios', 'Revise os formulários'],
    ['Não foi possível lancar o exame', 'Não foi possível lançar o exame'],
    ['Itens lancados', 'Itens lançados'],
    ['Valores extraidos', 'Valores extraídos'],
    ['Sem simbolo', 'Sem símbolo'],
    ['Sem simbolos', 'Sem símbolos'],
  ]
  const amostra = pares.flatMap(([sem, com]) => [sem, com]).map((texto, i) => `const t${i} = ${JSON.stringify(texto)}`).join('\n')
  assert.deepEqual(
    problemasDeAcento('novas.ts', amostra),
    pares.map(([sem], i) => `novas.ts:${2 * i + 1}: sem acento: ${JSON.stringify(sem)}`),
  )
})
