import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import * as nodeModule from 'node:module'
import { relative, resolve, sep } from 'node:path'
import { SECURITY_HEADERS } from '../../src/lib/security-headers'

/**
 * LAB-ING-002 (AC2, AC3, AC6, AC14): E2E público, sem login e sem banco.
 *
 * Uma página de teste servida pela interceptação do Playwright, na MESMA
 * origem do app e com os MESMOS cabeçalhos de segurança (CSP e
 * Permissions-Policy de `security-headers.ts`), carrega os módulos reais do
 * fluxo de foto (`web/src/lib/lab/local-extraction/*`, apenas com os tipos
 * removidos) e roda o Tesseract com os assets same-origin de
 * `/vendor/tesseract`, como `local-ocr-assets.spec.ts`.
 *
 * Imagens 100% sintéticas, desenhadas em canvas; valores e GPS fictícios.
 */

// `stripTypeScriptTypes` existe no Node >= 22.13 (engines do projeto: >= 22.18),
// mas ainda não está nos tipos de @types/node instalados.
const { stripTypeScriptTypes } = nodeModule as unknown as {
  stripTypeScriptTypes: (code: string, options?: { mode?: 'strip' | 'transform' }) => string
}

const HARNESS_PREFIX = '/__e2e-photo__'
const webRoot = resolve(process.cwd())
const srcRoot = resolve(webRoot, 'src')

const HARNESS_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Harness LAB-ING-002</title>
<script type="importmap">{"imports":{"tesseract.js":"${HARNESS_PREFIX}/shim/tesseract.js","jspdf":"${HARNESS_PREFIX}/shim/jspdf.js"}}</script>
<script src="${HARNESS_PREFIX}/vendor/tesseract.min.js"></script>
<script src="${HARNESS_PREFIX}/vendor/jspdf.umd.min.js"></script>
<script type="module" src="${HARNESS_PREFIX}/harness.js"></script>
</head>
<body><p>harness</p></body>
</html>`

const SHIMS: Record<string, string> = {
  'shim/tesseract.js': 'const T = globalThis.Tesseract; export const createWorker = T.createWorker; export const OEM = T.OEM; export const PSM = T.PSM; export default T;',
  'shim/jspdf.js': 'const J = globalThis.jspdf; export const jsPDF = J.jsPDF; export default J.jsPDF;',
  'harness.js': [
    `import * as extractor from '${HARNESS_PREFIX}/src/lib/lab/local-extraction/image-extractor.client.ts'`,
    `import * as intake from '${HARNESS_PREFIX}/src/lib/lab/local-extraction/photo-intake.ts'`,
    'window.__photo = { extractor, intake }',
    'window.__photoReady = true',
  ].join('\n'),
}

const VENDOR: Record<string, string> = {
  'vendor/tesseract.min.js': 'node_modules/tesseract.js/dist/tesseract.min.js',
  'vendor/jspdf.umd.min.js': 'node_modules/jspdf/dist/jspdf.umd.min.js',
}

async function openHarness(page: Page) {
  const headers: Record<string, string> = Object.fromEntries(
    SECURITY_HEADERS.map(({ key, value }) => [key, value]),
  )
  await page.route(`**${HARNESS_PREFIX}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.slice(HARNESS_PREFIX.length + 1)
    if (path === 'harness.html') {
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers, body: HARNESS_HTML })
    }
    if (SHIMS[path]) {
      return route.fulfill({ status: 200, contentType: 'text/javascript', headers, body: SHIMS[path] })
    }
    if (VENDOR[path]) {
      return route.fulfill({ status: 200, contentType: 'text/javascript', headers, body: readFileSync(resolve(webRoot, VENDOR[path]), 'utf8') })
    }
    if (path.startsWith('src/') && path.endsWith('.ts')) {
      const file = resolve(webRoot, path)
      if (relative(srcRoot, file).startsWith('..') || !file.startsWith(srcRoot + sep)) {
        return route.fulfill({ status: 404, body: '' })
      }
      const code = stripTypeScriptTypes(readFileSync(file, 'utf8'), { mode: 'strip' })
      return route.fulfill({ status: 200, contentType: 'text/javascript', headers, body: code })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  await page.goto(`${HARNESS_PREFIX}/harness.html`)
  await page.waitForFunction(() => (window as unknown as { __photoReady?: boolean }).__photoReady === true)
}

test.describe('Entrada por foto (LAB-ING-002) com os módulos reais e OCR same-origin', () => {
  test('foto sintética com EXIF/GPS: sanitiza, gera PDF sem metadado e chega ao rascunho de revisão', async ({ page }) => {
    test.setTimeout(120_000)
    await openHarness(page)
    const appOrigin = new URL(page.url()).origin
    const externalRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (!['http:', 'https:'].includes(url.protocol)) return
      if (url.origin !== appOrigin) externalRequests.push(url.origin)
    })

    const outcome = await page.evaluate(async () => {
      type Api = {
        extractor: {
          preparePhotoEvidence: (file: Blob) => Promise<{ sanitizedImage: Blob; width: number; height: number; pdfFile: File }>
          extractLocalDraftFromImage: (image: Blob, options?: unknown) => Promise<{
            source: string; pageCount: number
            items: Array<{ key: string; value: number | null; page: number; confidence: string }>
          }>
        }
        intake: { findImageMetadataMarkers: (bytes: Uint8Array) => string[] }
      }
      const api = (window as unknown as { __photo: Api }).__photo

      // Laudo fictício, levemente inclinado e com contraste reduzido.
      const canvas = document.createElement('canvas')
      canvas.width = 1400
      canvas.height = 900
      const context = canvas.getContext('2d')!
      context.fillStyle = '#e8e4da'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.translate(700, 450)
      context.rotate((2 * Math.PI) / 180)
      context.translate(-700, -450)
      context.fillStyle = '#2b2b2b'
      context.font = '44px Arial'
      context.fillText('Laboratório: Teste Sintético', 80, 180)
      context.fillText('Creatinina 1,8 mg/dL 0,5 a 1,8', 80, 300)
      context.fillText('Ureia 85 mg/dL 21 a 60', 80, 420)
      const jpeg = await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), 'image/jpeg', 0.92))
      const original = new Uint8Array(await jpeg.arrayBuffer())

      // EXIF fictício com GPS, inserido logo depois do SOI.
      const payload = new TextEncoder().encode('Exif\0\0MM\0*GPSLatitude=-23.5505199;GPSLongitude=-46.6333094')
      const app1 = new Uint8Array(4 + payload.length)
      app1.set([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff])
      app1.set(payload, 4)
      const withExif = new Uint8Array(original.length + app1.length)
      withExif.set(original.subarray(0, 2))
      withExif.set(app1, 2)
      withExif.set(original.subarray(2), 2 + app1.length)
      const file = new File([withExif], 'SENTINELA-arquivo.jpg', { type: 'image/jpeg' })

      const prepared = await api.extractor.preparePhotoEvidence(file)
      const pdfBytes = new Uint8Array(await prepared.pdfFile.arrayBuffer())
      const imageBytes = new Uint8Array(await prepared.sanitizedImage.arrayBuffer())
      const pdfText = new TextDecoder('latin1').decode(pdfBytes)
      const draft = await api.extractor.extractLocalDraftFromImage(prepared.sanitizedImage)

      return {
        inputHadMarker: api.intake.findImageMetadataMarkers(withExif),
        pdfMarkers: api.intake.findImageMetadataMarkers(pdfBytes),
        imageMarkers: api.intake.findImageMetadataMarkers(imageBytes),
        pdfHasGps: pdfText.includes('GPSLatitude'),
        pdfHasName: pdfText.includes('SENTINELA'),
        pdfName: prepared.pdfFile.name,
        pdfType: prepared.pdfFile.type,
        pdfSignature: pdfText.slice(0, 5),
        pdfPageCount: (pdfText.match(/\/Type \/Page\b/g) ?? []).length,
        width: prepared.width,
        height: prepared.height,
        draft,
      }
    })

    // A entrada vem de `canvas.toBlob`: conforme o navegador, traz também um
    // perfil ICC (APP2), que a trava passou a reconhecer. O que importa é o EXIF.
    expect(outcome.inputHadMarker).toContain('exif')
    expect(outcome.pdfMarkers).toEqual([])
    expect(outcome.imageMarkers).toEqual([])
    expect(outcome.pdfHasGps).toBe(false)
    expect(outcome.pdfHasName).toBe(false)
    expect(outcome.pdfName).toBe('laudo-foto.pdf')
    expect(outcome.pdfType).toBe('application/pdf')
    expect(outcome.pdfSignature).toBe('%PDF-')
    expect(outcome.pdfPageCount).toBe(1)
    expect([outcome.width, outcome.height]).toEqual([1400, 900])

    // Comportamento, não acurácia: a leitura chega ao rascunho de revisão.
    expect(outcome.draft.source).toBe('ocr')
    expect(outcome.draft.pageCount).toBe(1)
    expect(outcome.draft.items.length).toBeGreaterThan(0)
    expect(outcome.draft.items.every((item) => item.page === 1)).toBe(true)
    expect(outcome.draft.items.every((item) => item.confidence !== 'high')).toBe(true)
    expect(outcome.draft.items.some((item) => item.key === 'creatinina')).toBe(true)
    expect(externalRequests).toEqual([])
  })

  test('assinatura trocada, HEIC e imagem corrompida são recusados com código fixo, sem travar', async ({ page }) => {
    test.setTimeout(60_000)
    await openHarness(page)

    const codes = await page.evaluate(async () => {
      type Api = {
        extractor: { preparePhotoEvidence: (file: Blob) => Promise<unknown> }
      }
      const api = (window as unknown as { __photo: Api }).__photo
      const attempt = async (bytes: Uint8Array, type: string) => {
        try {
          await api.extractor.preparePhotoEvidence(new File([bytes as BlobPart], 'SENTINELA.jpg', { type }))
          return { code: 'ACCEPTED', message: '' }
        } catch (reason) {
          const error = reason as { code?: string; message?: string }
          return { code: error.code ?? 'UNKNOWN', message: error.message ?? '' }
        }
      }
      const ascii = (text: string) => new Uint8Array([...text].map((char) => char.charCodeAt(0)))

      const gifAsJpeg = ascii('GIF89a\x01\x00\x01\x00')
      const heic = new Uint8Array([0, 0, 0, 24, ...ascii('ftypheic'), 0, 0, 0, 0, ...ascii('mif1heic')])
      // Cabeçalho JPEG válido (SOF 800 x 600) com dados que não decodificam.
      const seg = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload]
      const corrupt = new Uint8Array([
        0xff, 0xd8,
        ...seg(0xc0, [8, 0x02, 0x58, 0x03, 0x20, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]),
        ...seg(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]),
        0xde, 0xad, 0xbe, 0xef, 0xff, 0xd9,
      ])
      const started = performance.now()
      const results = {
        gifAsJpeg: await attempt(gifAsJpeg, 'image/jpeg'),
        heic: await attempt(heic, 'image/jpeg'),
        corrupt: await attempt(corrupt, 'image/jpeg'),
      }
      return { results, elapsedMs: performance.now() - started }
    })

    expect(codes.results.gifAsJpeg.code).toBe('PHOTO_UNSUPPORTED_FORMAT')
    expect(codes.results.heic.code).toBe('PHOTO_HEIC')
    expect(codes.results.heic.message).toMatch(/Mais compatível/)
    expect(codes.results.corrupt.code).toBe('PHOTO_DECODE_FAILED')
    for (const result of Object.values(codes.results)) expect(result.message).not.toContain('SENTINELA')
    // A página continua respondendo depois das recusas.
    expect(await page.evaluate(() => 1 + 1)).toBe(2)
    expect(codes.elapsedMs).toBeLessThan(10_000)
  })

  test('orientação EXIF é aplicada nos pixels e a tag some da cópia sanitizada', async ({ page }) => {
    test.setTimeout(60_000)
    await openHarness(page)

    const outcome = await page.evaluate(async () => {
      type Api = {
        extractor: { preparePhotoEvidence: (file: Blob) => Promise<{ sanitizedImage: Blob; width: number; height: number }> }
        intake: { findImageMetadataMarkers: (bytes: Uint8Array) => string[] }
      }
      const api = (window as unknown as { __photo: Api }).__photo
      const canvas = document.createElement('canvas')
      canvas.width = 1200
      canvas.height = 800
      const context = canvas.getContext('2d')!
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, 1200, 800)
      context.fillStyle = '#000000'
      context.fillRect(0, 0, 200, 200)
      const blob = await new Promise<Blob>((done) => canvas.toBlob((value) => done(value!), 'image/jpeg', 0.9))
      const raw = new Uint8Array(await blob.arrayBuffer())
      // EXIF mínimo (TIFF big-endian) com Orientation = 6 (girar 90° no sentido horário).
      const tiff = [
        0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
        0x00, 0x01,
        0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00,
      ]
      const payload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff]
      const app1 = [0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload]
      const rotated = new Uint8Array([...raw.subarray(0, 2), ...app1, ...raw.subarray(2)])
      const prepared = await api.extractor.preparePhotoEvidence(new File([rotated as BlobPart], 'x.jpg', { type: 'image/jpeg' }))
      const bitmap = await createImageBitmap(prepared.sanitizedImage)
      const probe = document.createElement('canvas')
      probe.width = bitmap.width
      probe.height = bitmap.height
      const probeContext = probe.getContext('2d')!
      probeContext.drawImage(bitmap, 0, 0)
      // Orientation 6: o quadrado preto do canto superior esquerdo vai para o superior direito.
      const topRight = probeContext.getImageData(bitmap.width - 50, 50, 1, 1).data[0]
      const topLeft = probeContext.getImageData(50, 50, 1, 1).data[0]
      return {
        width: prepared.width,
        height: prepared.height,
        topRight,
        topLeft,
        markers: api.intake.findImageMetadataMarkers(new Uint8Array(await prepared.sanitizedImage.arrayBuffer())),
      }
    })

    expect([outcome.width, outcome.height]).toEqual([800, 1200])
    expect(outcome.topRight).toBeLessThan(60)
    expect(outcome.topLeft).toBeGreaterThan(200)
    expect(outcome.markers).toEqual([])
  })
})
