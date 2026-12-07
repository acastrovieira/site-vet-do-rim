// REL-FIX-023 (B-60): texto da tela de revisão local quando a leitura do PDF
// falha. Mensagens próprias do extrator saem da tabela por código; erro de
// terceiro (pdf.js, tesseract, navegador) recebe um texto fixo em português e
// nunca o `reason.message` cru; cancelamento segue a regra de hoje (D3).
// Literais escritos à mão, inclusive os números 20 e 10 (AC2).
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PDF_EXTRACTION_ERROR_MESSAGES,
  PDF_MAX_OCR_PAGES,
  PDF_MAX_PAGES,
  PdfExtractionError,
  pdfExtractionFailure,
} from '../../src/lib/lab/local-extraction/pdf-extraction-error.ts'
import type { PdfExtractionErrorCode } from '../../src/lib/lab/local-extraction/pdf-extraction-error.ts'

const UNKNOWN = 'Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.'
const CANCELLED = 'Extração cancelada. O PDF não foi alterado.'

// As seis mensagens de `pdf-extractor.client.ts` em 1c67568 (:53, :54, :66,
// :86, :109, :132), copiadas letra a letra, com 20 e 10 já resolvidos.
const OWN_MESSAGES: ReadonlyArray<[PdfExtractionErrorCode, string]> = [
  ['PDF_NOT_PDF', 'Apenas arquivos PDF são aceitos.'],
  ['PDF_TOO_LARGE', 'O PDF deve ter no máximo 10 MB.'],
  ['PDF_INVALID_SIGNATURE', 'O arquivo selecionado não possui assinatura PDF válida.'],
  ['PDF_PAGE_COUNT', 'O PDF deve ter entre 1 e 20 páginas.'],
  ['PDF_SCANNED_TOO_MANY_PAGES', 'O PDF parece escaneado. O OCR local aceita até 10 páginas por vez.'],
  ['PDF_OCR_CANVAS_UNAVAILABLE', 'Não foi possível preparar a página para OCR.'],
]

const LEAK = /SENTINELA|Invalid|password|worker|Failed|Array buffer/i

function assertUnknown(label: string, reason: unknown) {
  const failure = pdfExtractionFailure(reason)
  assert.deepEqual(failure, { cancelled: false, message: UNKNOWN }, label)
  assert.doesNotMatch(failure.message, LEAK, label)
}

test('REL-FIX-023 AC1: erro desconhecido da leitura do PDF recebe o texto fixo, nunca o texto cru', () => {
  const reasons: Array<[string, unknown]> = [
    ['pdf.js, PDF corrompido', new Error('Invalid PDF structure.')],
    ['pdf.js, PDF com senha', Object.assign(new Error('No password given'), { name: 'PasswordException' })],
    ['pdf.js, worker não sobe', new Error('Setting up fake worker failed: "SENTINELA_INTERNA_pdf".')],
    ['import dinâmico', new TypeError('Failed to fetch dynamically imported module: SENTINELA_INTERNA_pdf')],
    ['falta de memória', new RangeError('Array buffer allocation failed')],
    ['leitura do arquivo', new DOMException('SENTINELA_INTERNA_pdf', 'NotReadableError')],
    ['tesseract rejeita com string', 'Error: SENTINELA_INTERNA_pdf'],
    ['objeto com message', { message: 'SENTINELA_INTERNA_pdf' }],
    ['undefined', undefined],
    ['null', null],
  ]
  for (const [label, reason] of reasons) assertUnknown(label, reason)
})

test('REL-FIX-023 AC1/D2: o texto fixo é o decidido, sem jargão, travessão nem termo técnico em inglês', () => {
  const { message } = pdfExtractionFailure(new Error('x'))
  assert.equal(message, UNKNOWN)
  assert.doesNotMatch(message, /[—–]/)
  assert.doesNotMatch(message, /fetch|error|failed|network|localmente/i)
  assert.doesNotMatch(message, /nada foi salvo/i)
})

test('REL-FIX-023 AC2: as seis mensagens próprias do extrator seguem iguais, letra a letra', () => {
  for (const [code, text] of OWN_MESSAGES) {
    assert.deepEqual(pdfExtractionFailure(new PdfExtractionError(code)), { cancelled: false, message: text }, code)
  }
  // A tabela tem exatamente os seis códigos, com os mesmos textos.
  assert.deepEqual({ ...PDF_EXTRACTION_ERROR_MESSAGES }, Object.fromEntries(OWN_MESSAGES))
})

test('REL-FIX-023 AC2/M15: as constantes de páginas usadas nas condições do extrator são 20 e 10', () => {
  assert.equal(PDF_MAX_PAGES, 20)
  assert.equal(PDF_MAX_OCR_PAGES, 10)
})

test('REL-FIX-023 AC2: a classe controlada é um Error com nome, código e a mensagem da tabela', () => {
  for (const [code, text] of OWN_MESSAGES) {
    const error = new PdfExtractionError(code)
    assert.ok(error instanceof Error, code)
    assert.equal(error.name, 'PdfExtractionError', code)
    assert.equal(error.code, code)
    assert.equal(error.message, text, code)
  }
})

test('REL-FIX-023 AC2: o texto da tela vem do código, não do message da instância', () => {
  const error = new PdfExtractionError('PDF_PAGE_COUNT')
  error.message = 'SENTINELA_INTERNA_pdf'
  assert.deepEqual(pdfExtractionFailure(error), { cancelled: false, message: 'O PDF deve ter entre 1 e 20 páginas.' })
})

test('REL-FIX-023 AC3: cancelamento é só DOMException com nome AbortError (D3)', () => {
  assert.deepEqual(
    pdfExtractionFailure(new DOMException('Operação cancelada', 'AbortError')),
    { cancelled: true, message: CANCELLED },
  )
  const abortException = new Error('SENTINELA')
  abortException.name = 'AbortException'
  const notCancellation: Array<[string, unknown]> = [
    ['objeto com nome AbortError', { name: 'AbortError' }],
    ['Error comum com nome AbortError', Object.assign(new Error('SENTINELA_INTERNA_pdf'), { name: 'AbortError' })],
    ['AbortException do pdf.js', abortException],
    ['DOMException de outro tipo', new DOMException('SENTINELA_INTERNA_pdf', 'NotReadableError')],
    // Mutação própria do @dev: só o nome AbortError conta, não "qualquer DOMException menos X".
    ['DOMException TimeoutError', new DOMException('SENTINELA_INTERNA_pdf', 'TimeoutError')],
    ['DOMException NetworkError', new DOMException('SENTINELA_INTERNA_pdf', 'NetworkError')],
    ['DOMException sem nome', new DOMException('SENTINELA_INTERNA_pdf')],
  ]
  for (const [label, reason] of notCancellation) assertUnknown(label, reason)
})

test('REL-FIX-023 AC4: a classe controlada só se reconhece por instanceof, e só com código da tabela', () => {
  const impostor = new Error('SENTINELA_INTERNA_pdf')
  impostor.name = 'PdfExtractionError'
  Object.assign(impostor, { code: 'PDF_NOT_PDF' })
  assertUnknown('Error comum com nome e código', impostor)
  assertUnknown('objeto com nome, texto e código', { name: 'PdfExtractionError', message: 'SENTINELA_INTERNA_pdf', code: 'PDF_NOT_PDF' })

  for (const code of ['PDF_INEXISTENTE', 'toString', 'constructor', '__proto__', 'hasOwnProperty', '']) {
    const outside = new PdfExtractionError(code as PdfExtractionErrorCode)
    assertUnknown(`código fora da tabela: ${JSON.stringify(code)}`, outside)
  }
})
