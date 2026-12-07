// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: texto pronto do WhatsApp do botão "Falar com suporte" do envio de laudo com acento
// (LAB-FIX-015, B-64). Lê `SUPPORT_HREF` de `LaudoUploader.tsx` por AST, monta o link com o mesmo
// `encodeURIComponent` e compara o texto decodificado por igualdade.
//
// Limite declarado (AC3 e D6 da LAB-FIX-015): o número do link é comparado com o de
// `WhatsAppFloat.tsx`; trocar o número nos dois arquivos ao mesmo tempo passa aqui. Ao mudar o
// número, atualizar os dois e conferir `Footer.tsx` e `HeroSection.tsx` à mão. Se `SUPPORT_HREF`
// for extraída ou o componente for dividido (D-04), migrar este teste para importar o módulo novo.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const UPLOADER = 'src/components/lab/LaudoUploader.tsx'
const FLOAT = 'src/components/marketing/WhatsAppFloat.tsx'

// Escapes de propósito: nenhum editor ou normalizador troca a forma sem o teste ver (AC4).
const A_AGUDO = '\u00e1'
const A_TIL = '\u00e3'
const TEXTO_ESPERADO =
  'Ol\u00e1! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. ' +
  'N\u00e3o enviarei dados do paciente por aqui.'
const COMBINANTES = /[\u0301\u0303]/
const INICIO_DO_LINK = /^https:\/\/wa\.me\/(\d+)\?text=$/

function ler(relativo: string): string {
  return readFileSync(resolve(webRoot, relativo), 'utf8')
}

function parse(arquivo: string, source: string): ts.SourceFile {
  return ts.createSourceFile(arquivo, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

type Suporte = {
  problemas: string[]
  numero?: string
  literal?: string
  href?: string
}

// Detector único (AC1, AC2, AC4): usado no arquivo real e nas amostras do autoteste (AC6).
function lerSuporte(arquivo: string, source: string): Suporte {
  const sf = parse(arquivo, source)
  const problemas: string[] = []
  const declaracoes: ts.VariableDeclaration[] = []
  let usos = 0
  const visitar = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'SUPPORT_HREF') {
      declaracoes.push(node)
    } else if (
      ts.isJsxAttribute(node) &&
      node.name.getText(sf) === 'href' &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression &&
      ts.isIdentifier(node.initializer.expression) &&
      node.initializer.expression.text === 'SUPPORT_HREF'
    ) {
      usos += 1
    }
    ts.forEachChild(node, visitar)
  }
  visitar(sf)

  if (usos !== 1) problemas.push(`AC2 (e): ${usos} usos de href={SUPPORT_HREF}, esperado 1`)
  if (declaracoes.length !== 1) {
    problemas.push(`AC2 (a): ${declaracoes.length} declarações de SUPPORT_HREF, esperado 1`)
    return { problemas }
  }
  const [decl] = declaracoes
  const statement = decl.parent?.parent
  if (!statement || !ts.isVariableStatement(statement) || statement.parent !== sf) {
    problemas.push('AC2 (a): SUPPORT_HREF não é declaração de nível superior')
  }

  const init = decl.initializer
  if (!init || !ts.isTemplateExpression(init) || init.templateSpans.length !== 1) {
    problemas.push('AC2 (b): SUPPORT_HREF não é template literal com um trecho ${...}')
    return { problemas }
  }
  const [span] = init.templateSpans
  const cauda = span.literal.text
  if (cauda !== '') problemas.push('AC2 (b): cauda do template não é vazia')

  const chamada = span.expression
  if (
    !ts.isCallExpression(chamada) ||
    !ts.isIdentifier(chamada.expression) ||
    chamada.expression.text !== 'encodeURIComponent' ||
    chamada.arguments.length !== 1 ||
    !ts.isStringLiteralLike(chamada.arguments[0])
  ) {
    problemas.push('AC2 (c): o trecho não é encodeURIComponent com um literal de texto')
    return { problemas }
  }
  const literal = (chamada.arguments[0] as ts.StringLiteralLike).text

  const inicio = INICIO_DO_LINK.exec(init.head.text)
  if (!inicio) {
    problemas.push('AC2 (d): início do template não casa https://wa.me/<dígitos>?text=')
    return { problemas, literal }
  }
  const numero = inicio[1]
  const href = `${init.head.text}${encodeURIComponent(literal)}${cauda}`

  // AC1: texto decodificado por igualdade.
  const url = new URL(href)
  const texto = url.searchParams.get('text')
  if (texto !== TEXTO_ESPERADO) problemas.push('AC1: texto decodificado diferente do esperado')

  // AC4: NFC, letras compostas, sem acento combinante.
  if (literal !== literal.normalize('NFC')) problemas.push('AC4: literal fora de NFC')
  if (COMBINANTES.test(literal)) problemas.push('AC4: literal com acento combinante')
  if (!literal.startsWith(`Ol${A_AGUDO}!`)) problemas.push('AC4: "Olá" sem U+00E1 composto')
  if (!literal.includes(`N${A_TIL}o enviarei`)) problemas.push('AC4: "Não" sem U+00E3 composto')
  if (!href.includes('%C3%A1') || !href.includes('%C3%A3')) problemas.push('AC4: link sem %C3%A1 ou %C3%A3')
  if (href.includes('%CC%81') || href.includes('%CC%83')) problemas.push('AC4: link com %CC%81 ou %CC%83')

  return { problemas, numero, literal, href }
}

function numeroDoBotaoFlutuante(): string {
  const sf = parse(FLOAT, ler(FLOAT))
  const numeros: string[] = []
  const visitar = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'phone' &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      numeros.push(node.initializer.text)
    }
    ts.forEachChild(node, visitar)
  }
  visitar(sf)
  assert.equal(numeros.length, 1, `${FLOAT}: esperado um "const phone = '...'"`)
  // Asserções booleanas de propósito: a falha não imprime o número (AC9, sem telefone em log).
  assert.equal(/^\d+$/.test(numeros[0]), true, `${FLOAT}: phone não é só dígitos`)
  return numeros[0]
}

const real = lerSuporte(UPLOADER, ler(UPLOADER))

test('AC1: o texto decodificado do link de suporte é o texto esperado, com "Olá" e "Não"', () => {
  assert.ok(real.href, `${UPLOADER}: link de SUPPORT_HREF não montado: ${real.problemas.join('; ')}`)
  const texto = new URL(real.href).searchParams.get('text')
  assert.equal(texto, TEXTO_ESPERADO)
})

test('AC2: SUPPORT_HREF é uma constante de nível superior, template com encodeURIComponent e usada uma vez no href', () => {
  const problemasDeForma = real.problemas.filter((p) => p.startsWith('AC2'))
  assert.deepEqual(problemasDeForma, [], `${UPLOADER}: forma de SUPPORT_HREF mudou; atualizar este guardrail`)
})

test('AC3: protocolo https, host wa.me e número igual ao do botão flutuante', () => {
  assert.ok(real.href && real.numero, `${UPLOADER}: link de SUPPORT_HREF não montado`)
  const url = new URL(real.href)
  assert.equal(url.protocol, 'https:')
  assert.equal(url.host, 'wa.me')
  assert.equal(url.pathname === `/${real.numero}`, true, 'caminho do link não é só o número')
  assert.equal(
    real.numero === numeroDoBotaoFlutuante(),
    true,
    `número de ${UPLOADER} diferente do de ${FLOAT}: atualizar os dois (e conferir Footer e HeroSection)`,
  )
})

test('AC4: o literal está em NFC, com U+00E1 e U+00E3 compostos, e o link usa %C3%A1 e %C3%A3', () => {
  assert.ok(real.literal !== undefined && real.href, `${UPLOADER}: literal de SUPPORT_HREF não encontrado`)
  assert.equal(real.literal, real.literal.normalize('NFC'))
  assert.equal(COMBINANTES.test(real.literal), false)
  assert.ok(real.literal.includes(`Ol${A_AGUDO}!`))
  assert.ok(real.literal.includes(`N${A_TIL}o enviarei`))
  assert.ok(real.href.includes('%C3%A1') && real.href.includes('%C3%A3'))
  assert.equal(real.href.includes('%CC%81') || real.href.includes('%CC%83'), false)
  assert.deepEqual(real.problemas, [])
})

test('AC6: o detector reprova a amostra sem acento e aprova a amostra com acento', () => {
  const amostra = (texto: string) =>
    [
      "const SUPPORT_HREF = `https://wa.me/0?text=${encodeURIComponent(",
      `  '${texto}',`,
      ')}`',
      'export function X() {',
      '  return <a href={SUPPORT_HREF}>Falar com suporte</a>',
      '}',
    ].join('\n')
  const semAcento = TEXTO_ESPERADO.replace(A_AGUDO, 'a').replace(A_TIL, 'a')
  const decompostoNoOla = TEXTO_ESPERADO.replace(A_AGUDO, 'a\u0301')

  assert.deepEqual(lerSuporte('amostra.tsx', amostra(TEXTO_ESPERADO)).problemas, [])
  const reprovada = lerSuporte('amostra.tsx', amostra(semAcento)).problemas
  assert.ok(reprovada.includes('AC1: texto decodificado diferente do esperado'), reprovada.join('; '))
  assert.ok(reprovada.includes('AC4: "Olá" sem U+00E1 composto'), reprovada.join('; '))
  const nfd = lerSuporte('amostra.tsx', amostra(decompostoNoOla)).problemas
  assert.ok(nfd.includes('AC4: literal fora de NFC'), nfd.join('; '))
  assert.ok(nfd.includes('AC1: texto decodificado diferente do esperado'), nfd.join('; '))
})
