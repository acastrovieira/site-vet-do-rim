import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertPhotoPdfSafe,
  detectImageSignature,
  findImageMetadataMarkers,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_SIDE_PX,
  MIN_PHOTO_SIDE_PX,
  PHOTO_ERROR_MESSAGES,
  PHOTO_PDF_FILE_NAME,
  photoErrorMessage,
  photoPdfPageSize,
  PhotoIntakeError,
  readJpegDimensions,
  readPngDimensions,
  scaleToPixelBudget,
  inspectJpegStructure,
  inspectPdfEmbeddedJpegs,
  MAX_PHOTO_PIXELS,
  stripJpegMetadata,
  validatePhotoBytes,
  validatePhotoFile,
  MAX_OCR_IMAGE_PIXELS,
} from '../../src/lib/lab/local-extraction/photo-intake.ts'
import {
  buildSanitizedPhotoPdf,
  unsafeEmbedJpegInPdf,
} from '../../src/lib/lab/local-extraction/photo-pdf.ts'
import {
  deskewGray,
  DESKEW_TOLERANCE_DEGREES,
  estimateSkewDegrees,
  preprocessForOcr,
  stretchContrast,
  toGrayscale,
  type GrayImage,
} from '../../src/lib/lab/local-extraction/photo-preprocess.ts'
import {
  applyPhotoOcrConfidence,
  ocrLinesFromBlocks,
  PHOTO_LOW_CONFIDENCE_FLAG,
  PHOTO_LOW_WORD_CONFIDENCE,
  photoItemConfidence,
  valueWordConfidence,
} from '../../src/lib/lab/local-extraction/photo-confidence.ts'
import {
  buildLocalReviewBody,
  canSaveLocalReview,
  localReviewPresentation,
  selectedReviewItems,
} from '../../src/lib/lab/local-extraction/local-review.ts'
import {
  buildReviewedLocalResult,
  parseReviewedLocalExtractionPayload,
} from '../../src/lib/lab/local-extraction/reviewed-result.ts'
import { parseLocalLabText } from '../../src/lib/lab/local-extraction/text-parser.ts'
import { takeIdempotencyKey } from '../../src/lib/lab/lab-submission.ts'

// ---------------------------------------------------------------------------
// Imagens sintéticas montadas byte a byte. Nenhuma foto real no repositório;
// nomes, coordenadas e valores são fictícios.
// ---------------------------------------------------------------------------

const SENTINEL_FILE_NAME = 'SENTINELA-Paciente-Fulano-Tutor-123.jpg'
const FAKE_GPS = 'GPSLatitude=-23.5505199;GPSLongitude=-46.6333094'

function latin1(text: string) {
  return [...Buffer.from(text, 'latin1')]
}

function segment(marker: number, payload: number[]) {
  const length = payload.length + 2
  return [0xff, marker, length >> 8, length & 0xff, ...payload]
}

function syntheticJpeg({
  width = 800,
  height = 600,
  exif = true,
  xmp = false,
  iptc = false,
  comment = false,
}: { width?: number; height?: number; exif?: boolean; xmp?: boolean; iptc?: boolean; comment?: boolean } = {}) {
  const bytes = [
    0xff, 0xd8,
    ...segment(0xe0, latin1('JFIF\0\x01\x01\0\0\x01\0\x01\0\0')),
    ...(exif ? segment(0xe1, latin1(`Exif\0\0MM\0*${FAKE_GPS};Make=CameraFicticia`)) : []),
    ...(xmp ? segment(0xe1, latin1('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">ficticio</x:xmpmeta>')) : []),
    ...(iptc ? segment(0xed, latin1('Photoshop 3.0\x008BIM\x04\x04\0\0\0\0')) : []),
    ...(comment ? segment(0xfe, latin1('comentario ficticio')) : []),
    ...segment(0xdb, [0x00, ...new Array(64).fill(1)]),
    ...segment(0xc0, [8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1, 1, 0x11, 0]),
    ...segment(0xc4, [0x00, ...new Array(16).fill(0), 0]),
    ...segment(0xda, [1, 1, 0, 0, 63, 0]),
    0x12, 0x34, 0x56, 0x78,
    0xff, 0xd9,
  ]
  return new Uint8Array(bytes)
}

function syntheticPng(width = 800, height = 600) {
  const be32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...be32(13), ...latin1('IHDR'), ...be32(width), ...be32(height), 8, 2, 0, 0, 0,
    0, 0, 0, 0,
  ])
}

function heicHeader(brand = 'heic', compatible: string[] = []) {
  const brands = compatible.flatMap((item) => latin1(item))
  const size = 16 + brands.length
  return new Uint8Array([0, 0, 0, size, ...latin1('ftyp'), ...latin1(brand), 0, 0, 0, 0, ...brands, 0, 0, 0, 8])
}

function contains(haystack: Uint8Array, text: string) {
  return Buffer.from(haystack).includes(Buffer.from(text, 'latin1'))
}

async function captureConsole<T>(run: () => Promise<T> | T) {
  const calls: string[] = []
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const
  const originals = methods.map((method) => console[method])
  methods.forEach((method) => {
    console[method] = (...args: unknown[]) => { calls.push(args.map((arg) => String(arg)).join(' ')) }
  })
  try {
    const value = await run()
    return { value, calls }
  } finally {
    methods.forEach((method, index) => { console[method] = originals[index] })
  }
}

// ---------------------------------------------------------------------------
// AC2 — assinatura, tamanho e dimensões
// ---------------------------------------------------------------------------

test('AC2: o tipo é decidido pelos primeiros bytes (JPEG e PNG aceitos)', () => {
  assert.deepEqual(detectImageSignature(syntheticJpeg()), { kind: 'jpeg' })
  assert.deepEqual(detectImageSignature(syntheticPng()), { kind: 'png' })
  assert.deepEqual(validatePhotoBytes(syntheticJpeg({ width: 1200, height: 1600 })), {
    ok: true, kind: 'jpeg', width: 1200, height: 1600,
  })
  assert.deepEqual(validatePhotoBytes(syntheticPng(1000, 700)), { ok: true, kind: 'png', width: 1000, height: 700 })
})

test('AC2: HEIC/HEIF, GIF, WebP, SVG, PDF, vazio e desconhecido são recusados com código próprio', () => {
  const reject = (bytes: Uint8Array) => {
    const result = detectImageSignature(bytes)
    assert.equal(result.kind, 'rejected')
    return result.kind === 'rejected' ? result.code : null
  }
  assert.equal(reject(heicHeader('heic')), 'PHOTO_HEIC')
  assert.equal(reject(heicHeader('heix')), 'PHOTO_HEIC')
  assert.equal(reject(heicHeader('hevc')), 'PHOTO_HEIC')
  assert.equal(reject(heicHeader('mif1', ['heic'])), 'PHOTO_HEIC')
  assert.equal(reject(heicHeader('isom', ['mif1'])), 'PHOTO_HEIC')
  assert.equal(reject(heicHeader('avif')), 'PHOTO_UNSUPPORTED_FORMAT')
  assert.equal(reject(new Uint8Array(latin1('GIF89a\x01\0\x01\0'))), 'PHOTO_UNSUPPORTED_FORMAT')
  assert.equal(reject(new Uint8Array([...latin1('RIFF'), 0, 0, 0, 0, ...latin1('WEBPVP8 ')])), 'PHOTO_UNSUPPORTED_FORMAT')
  assert.equal(reject(new Uint8Array(latin1('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))), 'PHOTO_UNSUPPORTED_FORMAT')
  assert.equal(reject(new Uint8Array(latin1('\xEF\xBB\xBF  <?xml version="1.0"?><svg></svg>'))), 'PHOTO_UNSUPPORTED_FORMAT')
  assert.equal(reject(new Uint8Array(latin1('%PDF-1.7\n'))), 'PHOTO_PDF_IN_IMAGE_INPUT')
  assert.equal(reject(new Uint8Array(0)), 'PHOTO_EMPTY')
  assert.equal(reject(new Uint8Array(latin1('texto qualquer'))), 'PHOTO_UNKNOWN_SIGNATURE')

  // A recusa de HEIC orienta a exportar em JPEG ou usar "Mais compatível" (D3).
  assert.match(PHOTO_ERROR_MESSAGES.PHOTO_HEIC, /JPEG/)
  assert.match(PHOTO_ERROR_MESSAGES.PHOTO_HEIC, /Mais compatível/)
})

test('AC2: extensão e type trocados não enganam a validação (assinatura manda)', async () => {
  const gifDisguised = new File([new Uint8Array(latin1('GIF89a\x01\0\x01\0'))], 'laudo.jpg', { type: 'image/jpeg' })
  const pngAsJpeg = new File([syntheticPng()], 'laudo.jpg', { type: 'image/jpeg' })
  const jpegAsPdf = new File([syntheticJpeg()], 'laudo.pdf', { type: 'application/pdf' })
  assert.deepEqual(await validatePhotoFile(gifDisguised), { ok: false, code: 'PHOTO_UNSUPPORTED_FORMAT' })
  const png = await validatePhotoFile(pngAsJpeg)
  assert.equal(png.ok && png.kind, 'png')
  const jpeg = await validatePhotoFile(jpegAsPdf)
  assert.equal(jpeg.ok && jpeg.kind, 'jpeg')
})

test('AC2: tamanho acima de 10 MB e arquivo vazio são recusados antes de ler os bytes', async () => {
  const big = new Blob([new Uint8Array(MAX_PHOTO_BYTES + 1)])
  assert.deepEqual(await validatePhotoFile(big), { ok: false, code: 'PHOTO_TOO_LARGE' })
  assert.deepEqual(await validatePhotoFile(new Blob([])), { ok: false, code: 'PHOTO_EMPTY' })
  const oversizedBytes = new Uint8Array(MAX_PHOTO_BYTES + 1)
  oversizedBytes.set(syntheticJpeg())
  assert.deepEqual(validatePhotoBytes(oversizedBytes), { ok: false, code: 'PHOTO_TOO_LARGE' })
})

test('AC2: dimensões lidas do cabeçalho e limitadas por constantes nomeadas', () => {
  assert.deepEqual(readJpegDimensions(syntheticJpeg({ width: 4032, height: 3024 })), { width: 4032, height: 3024 })
  assert.deepEqual(readPngDimensions(syntheticPng(640, 480)), { width: 640, height: 480 })
  assert.deepEqual(
    validatePhotoBytes(syntheticJpeg({ width: MIN_PHOTO_SIDE_PX - 1, height: 900 })),
    { ok: false, code: 'PHOTO_DIMENSIONS_TOO_SMALL' },
  )
  assert.deepEqual(
    validatePhotoBytes(syntheticPng(MAX_PHOTO_SIDE_PX + 1, 1000)),
    { ok: false, code: 'PHOTO_DIMENSIONS_TOO_LARGE' },
  )
  // Lados dentro do limite, mas área acima do teto de pixels.
  assert.deepEqual(
    validatePhotoBytes(syntheticJpeg({ width: 9000, height: 9000 })),
    { ok: false, code: 'PHOTO_DIMENSIONS_TOO_LARGE' },
  )
  // Q-03: o teto é 25 MP. Uma foto padrão de 24 MP passa; uma imagem de
  // poucos bytes que declara 49 MP (7000 x 7000) é recusada antes de decodificar.
  assert.equal(MAX_PHOTO_PIXELS, 25_000_000)
  assert.equal(validatePhotoBytes(syntheticJpeg({ width: 6000, height: 4000 })).ok, true)
  const bomb = syntheticPng(7000, 7000)
  assert.ok(bomb.length < 1024)
  assert.deepEqual(validatePhotoBytes(bomb), { ok: false, code: 'PHOTO_DIMENSIONS_TOO_LARGE' })
  assert.deepEqual(
    validatePhotoBytes(syntheticJpeg({ width: 6000, height: 5000 })),
    { ok: false, code: 'PHOTO_DIMENSIONS_TOO_LARGE' },
  )
})

test('AC2: cabeçalho truncado ou corrompido é recusado sem lançar exceção', () => {
  const jpeg = syntheticJpeg()
  const sofIndex = Buffer.from(jpeg).indexOf(Buffer.from([0xff, 0xc0]))
  for (const cut of [3, 5, 20, sofIndex, sofIndex + 4]) {
    assert.deepEqual(validatePhotoBytes(jpeg.subarray(0, cut)), { ok: false, code: 'PHOTO_CORRUPT' }, `corte em ${cut}`)
  }
  const brokenLength = new Uint8Array(jpeg)
  brokenLength[4] = 0xff
  brokenLength[5] = 0xff
  assert.deepEqual(validatePhotoBytes(brokenLength), { ok: false, code: 'PHOTO_CORRUPT' })
  const garbageAfterSoi = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x01])
  assert.deepEqual(validatePhotoBytes(garbageAfterSoi), { ok: false, code: 'PHOTO_CORRUPT' })
  const png = syntheticPng()
  assert.deepEqual(validatePhotoBytes(png.subarray(0, 20)), { ok: false, code: 'PHOTO_CORRUPT' })
  const wrongChunk = new Uint8Array(png)
  wrongChunk[12] = 0x58
  assert.deepEqual(validatePhotoBytes(wrongChunk), { ok: false, code: 'PHOTO_CORRUPT' })
})

// ---------------------------------------------------------------------------
// AC3 e AC11 — metadados removidos e PDF real gerado pelo jsPDF
// ---------------------------------------------------------------------------

test('AC3 trava (a): remove APP1 (EXIF/XMP), APP13 (IPTC) e COM, mantendo os dados da imagem', () => {
  const jpeg = syntheticJpeg({ exif: true, xmp: true, iptc: true, comment: true })
  assert.ok(contains(jpeg, FAKE_GPS))
  const stripped = stripJpegMetadata(jpeg)

  assert.equal(contains(stripped, 'Exif\0\0'), false)
  assert.equal(contains(stripped, FAKE_GPS), false)
  assert.equal(contains(stripped, 'http://ns.adobe.com/xap'), false)
  assert.equal(contains(stripped, '<x:xmpmeta'), false)
  assert.equal(contains(stripped, 'Photoshop 3.0'), false)
  assert.equal(contains(stripped, 'comentario ficticio'), false)
  assert.equal(contains(stripped, 'JFIF'), true)
  assert.deepEqual(readJpegDimensions(stripped), { width: 800, height: 600 })
  // Dados comprimidos (a partir do SOS) idênticos.
  const sos = (bytes: Uint8Array) => Buffer.from(bytes).subarray(Buffer.from(bytes).indexOf(Buffer.from([0xff, 0xda])))
  assert.deepEqual(sos(stripped), sos(jpeg))
  assert.deepEqual(findImageMetadataMarkers(stripped), [])
  // Idempotente.
  assert.deepEqual(stripJpegMetadata(stripped), stripped)
  assert.throws(() => stripJpegMetadata(jpeg.subarray(0, 25)), (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_CORRUPT')
})

test('AC3/AC11: jsPDF real com JPEG de EXIF/GPS fictício — trava (a) limpa e trava (b) enxerga o vazamento', async () => {
  const jpeg = syntheticJpeg({ exif: true, xmp: true, iptc: true })

  // Sem a trava (a), o jsPDF embute o JPEG byte a byte e o GPS vai para o PDF.
  const leaked = await unsafeEmbedJpegInPdf(jpeg)
  assert.equal(Buffer.from(leaked.subarray(0, 5)).toString('latin1'), '%PDF-')
  assert.equal(contains(leaked, FAKE_GPS), true, 'o teste precisa enxergar o vazamento')
  assert.deepEqual(findImageMetadataMarkers(leaked), ['exif', 'xmp-namespace', 'xmp-packet', 'photoshop-iptc'])
  assert.throws(() => assertPhotoPdfSafe(leaked), (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_METADATA_IN_PDF')

  // Fluxo do aplicativo: trava (a) + jsPDF + trava (b).
  const pdf = await buildSanitizedPhotoPdf(jpeg)
  const text = Buffer.from(pdf).toString('latin1')
  assert.equal(text.slice(0, 5), '%PDF-')
  assert.deepEqual(findImageMetadataMarkers(pdf), [])
  assert.equal(contains(pdf, FAKE_GPS), false)
  assert.equal(contains(pdf, 'CameraFicticia'), false)
  assert.doesNotThrow(() => assertPhotoPdfSafe(pdf))
  // Uma página, com a imagem (DCTDecode) e dimensões proporcionais (800 x 600).
  assert.match(text, /\/Type \/Pages[\s\S]*?\/Count 1/)
  assert.match(text, /\/Filter \/DCTDecode/)
  const page = photoPdfPageSize(800, 600)
  assert.equal(page.width / page.height, 800 / 600)
  assert.match(text, new RegExp(`/MediaBox \\[0 0 ${Math.trunc(page.width)}\\.?\\d* ${Math.trunc(page.height)}\\.?\\d*\\]`))
  // Propriedades fixas: nada do nome do arquivo.
  assert.equal(text.includes('SENTINELA'), false)
  assert.match(text, /\/Title \(Laudo laboratorial \\\(foto\\\)\)/)
  assert.equal(PHOTO_PDF_FILE_NAME, 'laudo-foto.pdf')
})

test('AC11: PDF com assinatura errada ou acima de 10 MB é recusado antes do envio', () => {
  assert.throws(() => assertPhotoPdfSafe(new Uint8Array(latin1('nao e pdf'))), /preparar a imagem/)
  const huge = new Uint8Array(10 * 1024 * 1024 + 1)
  huge.set(latin1('%PDF-1.3'))
  assert.throws(() => assertPhotoPdfSafe(huge), (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_PDF_TOO_LARGE')
})

test('AC6: escala pelo teto de pixels (redução quando necessário, nunca ampliação)', () => {
  const twelveMp = scaleToPixelBudget(4032, 3024, MAX_OCR_IMAGE_PIXELS)
  assert.ok(twelveMp.width * twelveMp.height <= MAX_OCR_IMAGE_PIXELS)
  assert.ok(twelveMp.scale < 1)
  assert.ok(Math.abs(twelveMp.width / twelveMp.height - 4032 / 3024) < 0.01)
  assert.deepEqual(scaleToPixelBudget(1000, 800, MAX_OCR_IMAGE_PIXELS), { scale: 1, width: 1000, height: 800 })
  const extreme = scaleToPixelBudget(100_000, 3, 1_000)
  assert.ok(extreme.width * extreme.height <= 1_000)
  assert.throws(() => scaleToPixelBudget(0, 10, 100), RangeError)
})

// ---------------------------------------------------------------------------
// AC5 — pré-processamento puro
// ---------------------------------------------------------------------------

function rgbaFrom(pixels: Array<[number, number, number]>) {
  const rgba = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach(([r, g, b], index) => rgba.set([r, g, b, 255], index * 4))
  return rgba
}

/** Página sintética com "linhas de texto" (traços) inclinadas de `degrees`. */
function syntheticTextPage(width: number, height: number, degrees: number, ink = 20, paper = 235): GrayImage {
  const data = new Uint8ClampedArray(width * height).fill(paper)
  const radians = (degrees * Math.PI) / 180
  const centerX = (width - 1) / 2
  const centerY = (height - 1) / 2
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x - centerX
      const dy = y - centerY
      // Coordenadas no referencial do texto (linhas horizontais antes da inclinação).
      const u = dx * Math.cos(radians) + dy * Math.sin(radians) + centerX
      const v = -dx * Math.sin(radians) + dy * Math.cos(radians) + centerY
      const lineIndex = Math.floor((v - 60) / 36)
      const inLine = v >= 60 && v < height - 60 && (v - 60) % 36 < 9
      const inMargin = u > 60 && u < width - 60
      const wordGap = Math.floor((u + lineIndex * 17) / 28) % 5 === 4
      if (inLine && inMargin && !wordGap) data[y * width + x] = ink
    }
  }
  return { data, width, height }
}

test('AC5: tons de cinza corretos (BT.601)', () => {
  const gray = toGrayscale(rgbaFrom([[255, 255, 255], [0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255], [10, 20, 30]]), 6, 1)
  assert.deepEqual([...gray.data], [255, 0, 76, 150, 29, 18])
  assert.throws(() => toGrayscale(new Uint8ClampedArray(7), 2, 1), RangeError)
})

test('AC5: contraste monotônico, sem saturar tudo, e imagem uniforme intacta', () => {
  const values = Array.from({ length: 1000 }, (_, index) => 90 + Math.floor((index * 80) / 1000))
  const lowContrast: GrayImage = { data: new Uint8ClampedArray(values), width: 1000, height: 1 }
  const stretched = stretchContrast(lowContrast)
  for (let index = 1; index < values.length; index += 1) {
    assert.ok(stretched.data[index] >= stretched.data[index - 1], 'ordem dos tons preservada')
  }
  assert.ok(Math.max(...stretched.data) - Math.min(...stretched.data) > 200, 'faixa ampliada')
  const extremes = [...stretched.data].filter((value) => value === 0 || value === 255).length
  assert.ok(extremes < values.length * 0.05, 'não satura a imagem inteira')
  const mid = stretched.data[500]
  assert.ok(mid > 100 && mid < 155, 'tons médios continuam médios')

  const uniform: GrayImage = { data: new Uint8ClampedArray(500).fill(180), width: 50, height: 10 }
  assert.deepEqual([...stretchContrast(uniform).data], [...uniform.data])
})

test('AC5: inclinação sintética conhecida estimada dentro da tolerância e corrigida', () => {
  for (const degrees of [4, -3, 0]) {
    const page = syntheticTextPage(600, 420, degrees)
    const estimate = estimateSkewDegrees(page)
    assert.notEqual(estimate, null, `estimativa para ${degrees}°`)
    assert.ok(Math.abs((estimate ?? 99) - degrees) <= DESKEW_TOLERANCE_DEGREES, `${degrees}° estimado como ${estimate}°`)
    if (degrees !== 0) {
      const straightened = deskewGray(page, estimate ?? 0)
      const residual = estimateSkewDegrees(straightened)
      assert.ok(residual !== null && Math.abs(residual) <= DESKEW_TOLERANCE_DEGREES, `resíduo ${residual}°`)
    }
  }
})

test('AC5: imagem uniforme ou inclinação fora do intervalo não gira e o fluxo segue', () => {
  const uniform = new Uint8ClampedArray(300 * 200 * 4).fill(200)
  const result = preprocessForOcr(uniform, 300, 200)
  assert.equal(result.skewDegrees, null)
  assert.equal(result.rotated, false)
  assert.equal(result.rgba.length, uniform.length)

  for (const degrees of [12, 20, -25]) {
    assert.equal(estimateSkewDegrees(syntheticTextPage(600, 420, degrees)), null, `${degrees}° fora do intervalo`)
    const rgba = new Uint8ClampedArray(600 * 420 * 4)
    syntheticTextPage(600, 420, degrees).data.forEach((value, index) => rgba.set([value, value, value, 255], index * 4))
    assert.equal(preprocessForOcr(rgba, 600, 420).rotated, false)
  }
})

test('AC5: o pré-processamento devolve uma cópia derivada (não altera os pixels recebidos)', () => {
  const page = syntheticTextPage(400, 300, 4)
  const rgba = new Uint8ClampedArray(page.data.length * 4)
  page.data.forEach((value, index) => rgba.set([value, value, value, 255], index * 4))
  const before = new Uint8ClampedArray(rgba)
  const processed = preprocessForOcr(rgba, 400, 300)
  assert.deepEqual(rgba, before)
  assert.notEqual(processed.rgba, rgba)
  assert.equal(processed.rotated, true)
})

// ---------------------------------------------------------------------------
// AC10 — plano A: confiança por palavra do Tesseract
// ---------------------------------------------------------------------------

test('AC10: item de foto nunca passa de "medium" e cai para "low" abaixo do limiar', () => {
  assert.equal(photoItemConfidence('high', 99), 'medium')
  assert.equal(photoItemConfidence('high', null), 'medium')
  assert.equal(photoItemConfidence('medium', PHOTO_LOW_WORD_CONFIDENCE), 'medium')
  assert.equal(photoItemConfidence('medium', PHOTO_LOW_WORD_CONFIDENCE - 1), 'low')
  assert.equal(photoItemConfidence('low', 99), 'low')

  const draft = parseLocalLabText(['Creatinina 1,8 mg/dL 0,5 a 1,8\nUreia 85 mg/dL 21 a 60'], 'ocr')
  // Força o pior caso: mesmo um item "high" não pode sair acima de "medium".
  draft.items = draft.items.map((item) => ({ ...item, confidence: 'high' }))
  const blocks = [{
    paragraphs: [{
      lines: [
        { text: 'Creatinina 1,8 mg/dL 0,5 a 1,8\n', words: [{ text: 'Creatinina', confidence: 92 }, { text: '1,8', confidence: 41 }, { text: 'mg/dL', confidence: 90 }] },
        { text: 'Ureia 85 mg/dL 21 a 60\n', words: [{ text: 'Ureia', confidence: 95 }, { text: '85', confidence: 96 }] },
      ],
    }],
  }]
  const lines = ocrLinesFromBlocks(blocks)
  assert.equal(valueWordConfidence(lines, 'Creatinina 1,8 mg/dL 0,5 a 1,8', '1,8'), 41)
  assert.equal(valueWordConfidence(lines, 'linha inexistente', '1,8'), null)
  const adjusted = applyPhotoOcrConfidence(draft, lines)
  const creatinina = adjusted.items.find((item) => item.key === 'creatinina')
  const ureia = adjusted.items.find((item) => item.key === 'ureia')
  assert.equal(creatinina?.confidence, 'low')
  assert.ok(creatinina?.flags.includes(PHOTO_LOW_CONFIDENCE_FLAG))
  assert.equal(ureia?.confidence, 'medium')
  assert.ok(adjusted.items.every((item) => item.confidence !== 'high'))
  assert.deepEqual(ocrLinesFromBlocks(null), [])
  assert.deepEqual(ocrLinesFromBlocks([{ paragraphs: [{ lines: [{ text: 1 }] }] }]), [])
})

// ---------------------------------------------------------------------------
// AC7, AC8, AC12 — revisão, proveniência e IA
// ---------------------------------------------------------------------------

test('AC7: o salvar só habilita com conferência marcada, laudo enviado e seleção válida', () => {
  const ready = { disabled: false, saving: false, laudoId: 'laudo-1', confirmed: true, selectedCount: 2, duplicateSelected: false }
  assert.equal(canSaveLocalReview(ready), true)
  assert.equal(canSaveLocalReview({ ...ready, confirmed: false }), false)
  assert.equal(canSaveLocalReview({ ...ready, laudoId: null }), false)
  assert.equal(canSaveLocalReview({ ...ready, selectedCount: 0 }), false)
  assert.equal(canSaveLocalReview({ ...ready, duplicateSelected: true }), false)
  assert.equal(canSaveLocalReview({ ...ready, saving: true }), false)
  assert.equal(canSaveLocalReview({ ...ready, disabled: true }), false)
})

test('AC7/AC8/AC12: a revisão de foto fala em foto, mostra a origem e não oferece IA', () => {
  const photo = localReviewPresentation('photo', 'ocr')
  assert.equal(photo.sourceLabel, 'Leitura de foto (OCR local)')
  assert.match(photo.confirmationText ?? '', /comparando com a foto/)
  assert.match(photo.fixedWarning ?? '', /trocar dígitos ou perder vírgulas/)
  assert.equal(photo.offerAiAnalysis, false)

  const pdf = localReviewPresentation('pdf', 'pdf-text')
  assert.equal(pdf.sourceLabel, 'texto do PDF')
  assert.equal(pdf.fixedWarning, null)
  assert.equal(pdf.offerAiAnalysis, true)
  assert.equal(localReviewPresentation('pdf', 'ocr').sourceLabel, 'OCR local')
})

const photoItem = {
  key: 'creatinina', value: 1.8, valueText: '1,8', unit: 'mg/dL',
  referenceMin: 0.5, referenceMax: 1.8, referenceText: '0,5 - 1,8', page: 1,
}
const patient = { name: 'Paciente fictício', species: 'felino', breed: '', age: '', weightKg: null, tutor: '' }

test('AC8: payload de foto grava input_kind "photo" com source "ocr"', () => {
  const draft = parseLocalLabText(['Creatinina 1,8 mg/dL 0,5 a 1,8'], 'ocr')
  const body = buildLocalReviewBody(draft, selectedReviewItems(draft), 'photo', '7f1c2b8e-4a5d-4c3b-9e2f-1a2b3c4d5e6f')
  assert.equal(body.inputKind, 'photo')
  assert.equal(body.source, 'ocr')
  assert.equal(body.items[0]?.page, 1)

  const { rest } = takeIdempotencyKey(body as unknown as Record<string, unknown>)
  const payload = parseReviewedLocalExtractionPayload(rest)
  assert.equal(payload.inputKind, 'photo')
  const result = buildReviewedLocalResult(payload, patient)
  assert.equal(result.extracao_local?.input_kind, 'photo')
  assert.equal(result.extracao_local?.source, 'ocr')
  assert.equal(result.extracao_local?.schema_version, 2)
  assert.equal(result.extracao_local?.items[0]?.observation?.evidence.source, 'ocr')
})

test('AC8: inputKind com pdf-text, com manual, com outro valor ou tipo errado é recusado', () => {
  const base = { items: [photoItem], laboratory: null, collectionDate: null, resultDate: null }
  for (const invalid of [
    { ...base, source: 'pdf-text', inputKind: 'photo' },
    { ...base, source: 'manual', inputKind: 'photo' },
    { ...base, source: 'ocr', inputKind: 'camera' },
    { ...base, source: 'ocr', inputKind: true },
    { ...base, source: 'ocr', inputKind: null },
    { ...base, source: 'ocr', inputKind: ['photo'] },
  ]) {
    assert.throws(() => parseReviewedLocalExtractionPayload(invalid), /Meio de captura invalido|Origem da extracao invalida/)
  }
})

test('AC8: payload de PDF sem a chave produz resultado sem input_kind (idêntico ao atual)', () => {
  const draft = parseLocalLabText(['Creatinina 1,8 mg/dL 0,5 a 1,8'], 'pdf-text')
  const body = buildLocalReviewBody(draft, selectedReviewItems(draft), 'pdf', '7f1c2b8e-4a5d-4c3b-9e2f-1a2b3c4d5e6f')
  assert.equal('inputKind' in body, false)
  const payload = parseReviewedLocalExtractionPayload({ items: [photoItem], source: 'ocr' })
  assert.equal('inputKind' in payload, false)
  const result = buildReviewedLocalResult(payload, patient)
  assert.equal(result.extracao_local ? 'input_kind' in result.extracao_local : true, false)
  assert.deepEqual(Object.keys(result.extracao_local ?? {}), ['schema_version', 'parser_version', 'source', 'reviewed', 'items'])
})

test('AC12/AC4: os módulos do fluxo de foto não invocam IA, rede nem terceiros', () => {
  const files = [
    'src/lib/lab/local-extraction/photo-intake.ts',
    'src/lib/lab/local-extraction/photo-pdf.ts',
    'src/lib/lab/local-extraction/photo-preprocess.ts',
    'src/lib/lab/local-extraction/photo-confidence.ts',
    'src/lib/lab/local-extraction/local-review.ts',
    'src/lib/lab/local-extraction/image-extractor.client.ts',
    'src/lib/lab/local-extraction/ocr-worker.client.ts',
  ]
  for (const file of files) {
    const source = readFileSync(resolve(import.meta.dirname, '../..', file), 'utf8')
    assert.doesNotMatch(source, /invokeParseLaudo|parse-laudo|\/claim|functions\.invoke/, file)
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/, file)
    assert.doesNotMatch(source, /openai|gemini|cdn\.jsdelivr|unpkg/i, file)
    assert.doesNotMatch(source, /console\.(log|info|warn|error|debug)/, file)
  }
})

// ---------------------------------------------------------------------------
// AC15 — sem PII em mensagens e logs
// ---------------------------------------------------------------------------

test('AC15: caminhos de erro com nome sentinela não expõem o nome nem logam nada', async () => {
  const { value: messages, calls } = await captureConsole(async () => {
    const collected: string[] = []
    const invalidSignature = await validatePhotoFile(new File([new Uint8Array(latin1('GIF89a'))], SENTINEL_FILE_NAME, { type: 'image/jpeg' }))
    assert.equal(invalidSignature.ok, false)
    if (!invalidSignature.ok) collected.push(photoErrorMessage(new PhotoIntakeError(invalidSignature.code)))

    const corrupt = await validatePhotoFile(new File([syntheticJpeg().subarray(0, 30)], SENTINEL_FILE_NAME, { type: 'image/jpeg' }))
    assert.equal(corrupt.ok, false)
    if (!corrupt.ok) collected.push(photoErrorMessage(new PhotoIntakeError(corrupt.code)))

    try {
      assertPhotoPdfSafe(await unsafeEmbedJpegInPdf(syntheticJpeg({ exif: true })))
      assert.fail('a trava (b) deveria recusar')
    } catch (reason) {
      collected.push(photoErrorMessage(reason))
    }

    const cancelled = new DOMException(`cancelado ao ler ${SENTINEL_FILE_NAME}`, 'AbortError')
    collected.push(photoErrorMessage(cancelled))
    // Erro bruto (navegador, Tesseract, jsPDF) com nome e texto de OCR: nunca repassado.
    collected.push(photoErrorMessage(new Error(`decode failed: ${SENTINEL_FILE_NAME} Creatinina 1,8`)))
    collected.push(photoErrorMessage(new TypeError(SENTINEL_FILE_NAME), 'PHOTO_DECODE_FAILED'))
    return collected
  })

  assert.deepEqual(messages, [
    PHOTO_ERROR_MESSAGES.PHOTO_UNSUPPORTED_FORMAT,
    PHOTO_ERROR_MESSAGES.PHOTO_CORRUPT,
    PHOTO_ERROR_MESSAGES.PHOTO_METADATA_IN_PDF,
    PHOTO_ERROR_MESSAGES.PHOTO_CANCELLED,
    PHOTO_ERROR_MESSAGES.PHOTO_OCR_FAILED,
    PHOTO_ERROR_MESSAGES.PHOTO_DECODE_FAILED,
  ])
  for (const message of messages) {
    assert.equal(message.includes('SENTINELA'), false)
    assert.equal(message.includes('Creatinina'), false)
  }
  assert.deepEqual(calls, [])
  for (const message of Object.values(PHOTO_ERROR_MESSAGES)) {
    assert.doesNotMatch(message, /precis[ãa]o|confi[áa]vel|garantid/i, 'nenhuma promessa de acurácia')
  }
})

// ---------------------------------------------------------------------------
// QA gate LAB-ING-002, Q-01 — as travas valem sozinhas, sem depender do
// reencode do navegador. Casos que a busca por texto não enxergava.
// ---------------------------------------------------------------------------

/** GPS em TIFF binário, sem nenhuma das palavras procuradas pela trava por texto. */
const BINARY_GPS = [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x88, 0x25, 0xde, 0xad, 0xbe, 0xef, 0x17, 0x2f]

function adversarialJpeg(kind: 'app1-binary' | 'jfxx' | 'app14-payload' | 'app2' | 'trailer' | 'unknown-segment') {
  const head = [0xff, 0xd8, ...segment(0xe0, latin1('JFIF\0\x01\x01\0\0\x01\0\x01\0\0'))]
  const extra = kind === 'app1-binary' ? segment(0xe1, BINARY_GPS)
    : kind === 'jfxx' ? segment(0xe0, [...latin1('JFXX\0\x13'), ...BINARY_GPS])
    : kind === 'app14-payload' ? segment(0xee, [...latin1('Adobe'), ...BINARY_GPS])
    : kind === 'app2' ? segment(0xe2, [...latin1('MPF\0'), ...BINARY_GPS])
    : kind === 'unknown-segment' ? segment(0xf0, BINARY_GPS)
    : []
  const body = [
    ...segment(0xdb, [0x00, ...new Array(64).fill(1)]),
    ...segment(0xc0, [8, 600 >> 8, 600 & 0xff, 800 >> 8, 800 & 0xff, 1, 1, 0x11, 0]),
    ...segment(0xc4, [0x00, ...new Array(16).fill(0), 0]),
    ...segment(0xda, [1, 1, 0, 0, 63, 0]),
    // Dados comprimidos com byte stuffing e marcador de reinício: fazem parte da imagem.
    0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78,
    0xff, 0xd9,
  ]
  const trailer = kind === 'trailer' ? BINARY_GPS : []
  return new Uint8Array([...head, ...extra, ...body, ...trailer])
}

function containsBytes(haystack: Uint8Array, needle: number[]) {
  return Buffer.from(haystack).indexOf(Buffer.from(needle)) !== -1
}

const ADVERSARIAL_KINDS = ['app1-binary', 'jfxx', 'app14-payload', 'app2', 'trailer', 'unknown-segment'] as const

test('Q-01: a trava (a) remove metadado binário, miniatura, segmento desconhecido e sobra depois do fim da imagem', () => {
  for (const kind of ADVERSARIAL_KINDS) {
    const jpeg = adversarialJpeg(kind)
    assert.equal(containsBytes(jpeg, BINARY_GPS), true, `${kind}: a entrada precisa conter o metadado`)
    const stripped = stripJpegMetadata(jpeg)
    assert.equal(containsBytes(stripped, BINARY_GPS), false, `${kind}: metadado sobreviveu à trava (a)`)
    assert.deepEqual(inspectJpegStructure(stripped).disallowed, [], kind)
    assert.equal(inspectJpegStructure(stripped).end, stripped.length, `${kind}: nada depois do EOI`)
    assert.deepEqual([...stripped.subarray(-2)], [0xff, 0xd9])
    // Os dados comprimidos, com byte stuffing e RST, ficam intactos.
    assert.equal(containsBytes(stripped, [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]), true, kind)
    assert.deepEqual(readJpegDimensions(stripped), { width: 800, height: 600 })
    assert.deepEqual(stripJpegMetadata(stripped), stripped)
  }
  // APP14 Adobe legítimo (12 bytes) é mantido: é necessário para as cores.
  const adobe = new Uint8Array([
    0xff, 0xd8,
    ...segment(0xee, [...latin1('Adobe'), 0, 100, 0, 0, 0, 0, 1]),
    ...segment(0xdb, [0x00, ...new Array(64).fill(1)]),
    ...segment(0xc0, [8, 600 >> 8, 600 & 0xff, 800 >> 8, 800 & 0xff, 1, 1, 0x11, 0]),
    ...segment(0xda, [1, 1, 0, 0, 63, 0]),
    0x12, 0x34,
    0xff, 0xd9,
  ])
  assert.deepEqual(stripJpegMetadata(adobe), adobe)
  // Sem EOI a estrutura é recusada, em vez de copiada às cegas.
  const semFim = adversarialJpeg('trailer').subarray(0, -BINARY_GPS.length - 2)
  assert.throws(() => stripJpegMetadata(semFim), (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_CORRUPT')
})

test('Q-01: a trava (b) sozinha recusa o PDF quando a trava (a) é pulada, mesmo sem palavra conhecida', async () => {
  for (const kind of ADVERSARIAL_KINDS) {
    const jpeg = adversarialJpeg(kind)
    const leaked = await unsafeEmbedJpegInPdf(jpeg)
    assert.equal(containsBytes(leaked, BINARY_GPS), true, `${kind}: o teste precisa enxergar o vazamento`)
    const inspection = inspectPdfEmbeddedJpegs(leaked)
    assert.equal(inspection.count, 1, kind)
    assert.ok(inspection.problems.length > 0, `${kind}: a conferência estrutural não viu o problema`)
    assert.throws(
      () => assertPhotoPdfSafe(leaked),
      (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_METADATA_IN_PDF',
      kind,
    )
    // Com a trava (a), o mesmo arquivo gera um PDF limpo e aceito.
    const pdf = await buildSanitizedPhotoPdf(jpeg)
    assert.equal(containsBytes(pdf, BINARY_GPS), false, kind)
    assert.deepEqual(inspectPdfEmbeddedJpegs(pdf), { count: 1, problems: [] }, kind)
    assert.doesNotThrow(() => assertPhotoPdfSafe(pdf))
  }
  // PDF sem nenhuma imagem JPEG não é a evidência esperada.
  const semImagem = new TextEncoder().encode('%PDF-1.3\n1 0 obj\n<< >>\nendobj\n%%EOF\n')
  assert.throws(() => assertPhotoPdfSafe(semImagem), (error) => error instanceof PhotoIntakeError && error.code === 'PHOTO_ENCODE_FAILED')
})

test('Q-04: valor que o OCR leu com baixa confiança sai desmarcado e não entra no envio sem o veterinário marcar', () => {
  const draft = parseLocalLabText(['Creatinina 1,8 mg/dL 0,5 a 1,8\nUreia 85 mg/dL 21 a 60'], 'ocr')
  assert.ok(draft.items.length >= 2)
  assert.ok(draft.items.every((item) => item.selected), 'o parser seleciona os dois itens')
  const lines = [
    { text: 'Creatinina 1,8 mg/dL 0,5 a 1,8', words: [{ text: 'Creatinina', confidence: 95 }, { text: '1,8', confidence: PHOTO_LOW_WORD_CONFIDENCE - 1 }] },
    { text: 'Ureia 85 mg/dL 21 a 60', words: [{ text: 'Ureia', confidence: 95 }, { text: '85', confidence: PHOTO_LOW_WORD_CONFIDENCE }] },
  ]
  const adjusted = applyPhotoOcrConfidence(draft, lines)
  const creatinina = adjusted.items.find((item) => item.key === 'creatinina')
  const ureia = adjusted.items.find((item) => item.key === 'ureia')
  assert.equal(creatinina?.selected, false)
  assert.equal(creatinina?.confidence, 'low')
  assert.ok(creatinina?.flags.includes(PHOTO_LOW_CONFIDENCE_FLAG))
  // No limiar exato não é baixa confiança: segue selecionado.
  assert.equal(ureia?.selected, true)
  assert.deepEqual(selectedReviewItems(adjusted).map((item) => item.key), ['ureia'])
  // Sem evidência por palavra, a seleção do parser é preservada.
  assert.ok(applyPhotoOcrConfidence(draft, []).items.every((item) => item.selected))
  // Um item que o parser já desmarcou não é remarcado.
  const unselected = { ...draft, items: draft.items.map((item) => ({ ...item, selected: false })) }
  assert.ok(applyPhotoOcrConfidence(unselected, lines).items.every((item) => !item.selected))
})
