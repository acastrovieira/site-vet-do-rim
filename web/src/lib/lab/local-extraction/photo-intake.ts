/**
 * LAB-ING-002 — entrada de exame por foto na extração local.
 *
 * Funções puras (sem DOM, sem canvas) para:
 * - decidir o tipo do arquivo pela assinatura (AC2), nunca pela extensão ou
 *   pelo `type` informado pelo navegador;
 * - ler largura e altura do cabeçalho (JPEG SOF, PNG IHDR) antes de decodificar;
 * - remover do JPEG os segmentos de metadados (trava "a" do AC3);
 * - procurar marcadores de metadado de imagem nos bytes finais do PDF
 *   (trava "b" do AC3), que cancela o envio se encontrar algum;
 * - calcular a escala que respeita um teto de pixels (AC6).
 *
 * Erros usam códigos fixos e mensagens fixas (AC15): nenhuma mensagem
 * carrega nome de arquivo, bytes, texto do OCR, metadados ou coordenadas.
 */

/** Mesmo limite do PDF (`LaudoUploader`) e do bucket `laudos` (10485760). */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
/** O PDF montado a partir da foto segue o limite do bucket. */
export const MAX_PHOTO_PDF_BYTES = 10 * 1024 * 1024
/** Lado mínimo: abaixo disso o texto de um laudo não fica legível para o OCR. */
export const MIN_PHOTO_SIDE_PX = 400
/** Lado máximo aceito no cabeçalho, antes de qualquer decodificação. */
export const MAX_PHOTO_SIDE_PX = 12_000
/**
 * Total máximo de pixels aceito no cabeçalho (25 MP). Decodificar a imagem
 * custa cerca de 4 bytes por pixel: 25 MP são ~100 MB, o que cobre as fotos
 * padrão de celular (12 MP e 24 MP) sem arriscar travar a aba. Uma imagem
 * pequena em bytes pode declarar dimensões enormes; por isso o limite vale
 * antes de qualquer decodificação. Não calibrado em aparelho real (V3).
 */
export const MAX_PHOTO_PIXELS = 25_000_000
/** Teto de pixels da cópia sanitizada que vira evidência (PDF) e é exibida. */
export const MAX_EVIDENCE_PIXELS = 8_000_000
/** Teto de pixels da imagem entregue ao OCR; mesma referência do PDF escaneado. */
export const MAX_OCR_IMAGE_PIXELS = 2_500_000
/** Qualidade do reencode JPEG da cópia sanitizada. */
export const SANITIZED_JPEG_QUALITY = 0.85
/** Nome fixo do PDF gerado: o nome do arquivo original nunca é usado. */
export const PHOTO_PDF_FILE_NAME = 'laudo-foto.pdf'

export type PhotoIntakeErrorCode =
  | 'PHOTO_EMPTY'
  | 'PHOTO_TOO_LARGE'
  | 'PHOTO_HEIC'
  | 'PHOTO_UNSUPPORTED_FORMAT'
  | 'PHOTO_PDF_IN_IMAGE_INPUT'
  | 'PHOTO_UNKNOWN_SIGNATURE'
  | 'PHOTO_CORRUPT'
  | 'PHOTO_DIMENSIONS_TOO_SMALL'
  | 'PHOTO_DIMENSIONS_TOO_LARGE'
  | 'PHOTO_DECODE_FAILED'
  | 'PHOTO_ENCODE_FAILED'
  | 'PHOTO_PDF_TOO_LARGE'
  | 'PHOTO_METADATA_IN_PDF'
  | 'PHOTO_OCR_FAILED'
  | 'PHOTO_CANCELLED'

export const PHOTO_ERROR_MESSAGES: Readonly<Record<PhotoIntakeErrorCode, string>> = {
  PHOTO_EMPTY: 'O arquivo de imagem está vazio.',
  PHOTO_TOO_LARGE: 'A imagem deve ter no máximo 10 MB.',
  PHOTO_HEIC: 'Fotos em HEIC/HEIF ainda não são aceitas. Exporte a foto em JPEG ou, no iPhone, use Ajustes > Câmera > Formatos > "Mais compatível" e tire a foto novamente.',
  PHOTO_UNSUPPORTED_FORMAT: 'Formato de imagem não aceito. Use uma foto em JPEG ou PNG.',
  PHOTO_PDF_IN_IMAGE_INPUT: 'Este arquivo é um PDF. Use a opção de enviar o laudo em PDF.',
  PHOTO_UNKNOWN_SIGNATURE: 'O arquivo não é uma imagem JPEG ou PNG válida.',
  PHOTO_CORRUPT: 'A imagem parece corrompida ou incompleta. Tire a foto novamente.',
  PHOTO_DIMENSIONS_TOO_SMALL: `A imagem é pequena demais para leitura. Use uma foto com pelo menos ${MIN_PHOTO_SIDE_PX} pixels em cada lado.`,
  PHOTO_DIMENSIONS_TOO_LARGE: 'A imagem tem dimensões acima do limite aceito. Reduza a resolução e tente novamente.',
  PHOTO_DECODE_FAILED: 'Não foi possível abrir a imagem neste aparelho. Tente outra foto.',
  PHOTO_ENCODE_FAILED: 'Não foi possível preparar a imagem neste aparelho. Feche outras abas e tente novamente.',
  PHOTO_PDF_TOO_LARGE: 'O PDF gerado a partir da foto passou de 10 MB. Use uma foto com resolução menor.',
  PHOTO_METADATA_IN_PDF: 'O envio foi cancelado por segurança: a cópia da foto ainda continha metadados. Tente outra foto.',
  PHOTO_OCR_FAILED: 'Não foi possível ler a foto localmente. Confira a imagem ou lance os valores manualmente.',
  PHOTO_CANCELLED: 'Leitura cancelada. Nenhum valor foi salvo.',
}

export class PhotoIntakeError extends Error {
  readonly code: PhotoIntakeErrorCode

  constructor(code: PhotoIntakeErrorCode) {
    super(PHOTO_ERROR_MESSAGES[code])
    this.name = 'PhotoIntakeError'
    this.code = code
  }
}

/**
 * Mensagem segura para a interface. Qualquer erro que não seja um
 * `PhotoIntakeError` vira mensagem genérica: o texto original (que pode vir do
 * navegador, do Tesseract ou do jsPDF e citar arquivo ou conteúdo) nunca é
 * repassado ao usuário.
 */
export function photoErrorMessage(reason: unknown, fallback: PhotoIntakeErrorCode = 'PHOTO_OCR_FAILED') {
  if (reason instanceof PhotoIntakeError) return PHOTO_ERROR_MESSAGES[reason.code]
  if (isAbortError(reason)) return PHOTO_ERROR_MESSAGES.PHOTO_CANCELLED
  return PHOTO_ERROR_MESSAGES[fallback]
}

export function isAbortError(reason: unknown) {
  return typeof reason === 'object'
    && reason !== null
    && (reason as { name?: unknown }).name === 'AbortError'
}

export type ImageSignature =
  | { kind: 'jpeg' }
  | { kind: 'png' }
  | { kind: 'rejected'; code: PhotoIntakeErrorCode }

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const
const HEIF_BRANDS = new Set([
  'heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1',
])

function ascii(bytes: Uint8Array, start: number, length: number) {
  let out = ''
  for (let index = start; index < start + length && index < bytes.length; index += 1) {
    out += String.fromCharCode(bytes[index])
  }
  return out
}

function startsWith(bytes: Uint8Array, signature: readonly number[]) {
  return bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte)
}

/** Tipo decidido só pelos primeiros bytes (AC2). */
export function detectImageSignature(bytes: Uint8Array): ImageSignature {
  if (bytes.length === 0) return { kind: 'rejected', code: 'PHOTO_EMPTY' }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { kind: 'jpeg' }
  if (startsWith(bytes, PNG_SIGNATURE)) return { kind: 'png' }
  if (ascii(bytes, 0, 5) === '%PDF-') return { kind: 'rejected', code: 'PHOTO_PDF_IN_IMAGE_INPUT' }
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const brands = [ascii(bytes, 8, 4)]
    // Marcas compatíveis vêm depois da versão menor (offset 16), até o fim da caixa.
    const boxSize = (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0
    for (let offset = 16; offset + 4 <= Math.min(boxSize, bytes.length, 64); offset += 4) {
      brands.push(ascii(bytes, offset, 4))
    }
    if (brands.some((brand) => HEIF_BRANDS.has(brand))) return { kind: 'rejected', code: 'PHOTO_HEIC' }
    return { kind: 'rejected', code: 'PHOTO_UNSUPPORTED_FORMAT' }
  }
  if (ascii(bytes, 0, 4) === 'GIF8') return { kind: 'rejected', code: 'PHOTO_UNSUPPORTED_FORMAT' }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return { kind: 'rejected', code: 'PHOTO_UNSUPPORTED_FORMAT' }
  }
  const head = ascii(bytes, 0, 256).replace(/^﻿|^ï»¿/, '').trimStart().toLowerCase()
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return { kind: 'rejected', code: 'PHOTO_UNSUPPORTED_FORMAT' }
  }
  return { kind: 'rejected', code: 'PHOTO_UNKNOWN_SIGNATURE' }
}

const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
])

function isStandaloneJpegMarker(marker: number) {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)
}

export interface ImageDimensions {
  width: number
  height: number
}

/** Largura e altura do JPEG lidas do segmento SOF; null se truncado ou corrompido. */
export function readJpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (!startsWith(bytes, [0xff, 0xd8])) return null
  let offset = 2
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return null
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
    if (offset >= bytes.length) return null
    const marker = bytes[offset]
    offset += 1
    if (isStandaloneJpegMarker(marker)) continue
    if (marker === 0xd9 || marker === 0xda) return null
    if (offset + 2 > bytes.length) return null
    const length = (bytes[offset] << 8) | bytes[offset + 1]
    if (length < 2 || offset + length > bytes.length) return null
    if (JPEG_SOF_MARKERS.has(marker)) {
      if (length < 7) return null
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4]
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6]
      return width > 0 && height > 0 ? { width, height } : null
    }
    offset += length
  }
  return null
}

/** Largura e altura do PNG lidas do IHDR; null se truncado ou corrompido. */
export function readPngDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (!startsWith(bytes, PNG_SIGNATURE) || bytes.length < 24) return null
  const chunkLength = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0
  if (chunkLength !== 13 || ascii(bytes, 12, 4) !== 'IHDR') return null
  const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0
  const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0
  return width > 0 && height > 0 ? { width, height } : null
}

export type PhotoValidation =
  | { ok: true; kind: 'jpeg' | 'png'; width: number; height: number }
  | { ok: false; code: PhotoIntakeErrorCode }

/** Assinatura, tamanho e dimensões, tudo antes de decodificar (AC2). */
export function validatePhotoBytes(bytes: Uint8Array): PhotoValidation {
  if (bytes.length === 0) return { ok: false, code: 'PHOTO_EMPTY' }
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, code: 'PHOTO_TOO_LARGE' }
  const signature = detectImageSignature(bytes)
  if (signature.kind === 'rejected') return { ok: false, code: signature.code }
  const dimensions = signature.kind === 'jpeg' ? readJpegDimensions(bytes) : readPngDimensions(bytes)
  if (!dimensions) return { ok: false, code: 'PHOTO_CORRUPT' }
  const { width, height } = dimensions
  if (width < MIN_PHOTO_SIDE_PX || height < MIN_PHOTO_SIDE_PX) {
    return { ok: false, code: 'PHOTO_DIMENSIONS_TOO_SMALL' }
  }
  if (width > MAX_PHOTO_SIDE_PX || height > MAX_PHOTO_SIDE_PX || width * height > MAX_PHOTO_PIXELS) {
    return { ok: false, code: 'PHOTO_DIMENSIONS_TOO_LARGE' }
  }
  return { ok: true, kind: signature.kind, width, height }
}

/**
 * Lê o arquivo escolhido e valida. O tamanho é conferido antes de ler os
 * bytes; o nome do arquivo nunca é lido.
 */
export async function validatePhotoFile(file: Blob): Promise<PhotoValidation & { bytes?: Uint8Array }> {
  if (file.size <= 0) return { ok: false, code: 'PHOTO_EMPTY' }
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, code: 'PHOTO_TOO_LARGE' }
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return { ok: false, code: 'PHOTO_CORRUPT' }
  }
  const validation = validatePhotoBytes(bytes)
  return validation.ok ? { ...validation, bytes } : validation
}

/**
 * Trava "a" do AC3 — lista de segmentos PERMITIDOS (tudo o mais é removido):
 * tabelas e quadros necessários para decodificar (SOFn, DHT, DAC, DQT, DRI,
 * DNL, SOS com os dados comprimidos), APP0 só quando é o cabeçalho JFIF e
 * APP14 só quando é o marcador Adobe de 12 bytes (interpretação das cores).
 * APP0 "JFXX" (miniatura), APP1 a APP13, APP15, COM e qualquer segmento
 * desconhecido saem. Nada depois do EOI é mantido.
 */
function isAllowedJpegSegment(marker: number, bytes: Uint8Array, payloadStart: number, payloadEnd: number) {
  if (marker >= 0xc0 && marker <= 0xcf) return marker !== 0xc8
  if (marker === 0xdb || marker === 0xdd || marker === 0xdc || marker === 0xda) return true
  if (marker === 0xe0) return payloadEnd - payloadStart >= 5 && ascii(bytes, payloadStart, 4) === 'JFIF' && bytes[payloadStart + 4] === 0
  if (marker === 0xee) return payloadEnd - payloadStart === 12 && ascii(bytes, payloadStart, 5) === 'Adobe'
  return false
}

interface JpegSegment {
  marker: number
  /** Início do segmento (primeiro 0xFF) e fim exclusivo (inclui os dados comprimidos, no SOS). */
  start: number
  end: number
  allowed: boolean
}

/**
 * Percorre a estrutura do JPEG a partir de `from` até o EOI. No SOS, avança
 * pelos dados comprimidos (0xFF00, RSTn e preenchimento fazem parte deles)
 * até o próximo marcador, para que nenhum trecho seja copiado sem ser lido.
 * Lança `PHOTO_CORRUPT` se a estrutura estiver quebrada ou não houver EOI.
 */
function walkJpegSegments(bytes: Uint8Array, from = 0): { segments: JpegSegment[]; end: number } {
  if (bytes[from] !== 0xff || bytes[from + 1] !== 0xd8) throw new PhotoIntakeError('PHOTO_CORRUPT')
  const segments: JpegSegment[] = []
  let offset = from + 2
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) throw new PhotoIntakeError('PHOTO_CORRUPT')
    const start = offset
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
    if (offset >= bytes.length) throw new PhotoIntakeError('PHOTO_CORRUPT')
    const marker = bytes[offset]
    offset += 1
    if (marker === 0xd9) return { segments, end: offset }
    if (isStandaloneJpegMarker(marker)) continue
    if (offset + 2 > bytes.length) throw new PhotoIntakeError('PHOTO_CORRUPT')
    const length = (bytes[offset] << 8) | bytes[offset + 1]
    if (length < 2 || offset + length > bytes.length) throw new PhotoIntakeError('PHOTO_CORRUPT')
    const payloadStart = offset + 2
    let end = offset + length
    const allowed = isAllowedJpegSegment(marker, bytes, payloadStart, end)
    if (marker === 0xda) {
      // Dados comprimidos: param no primeiro 0xFF seguido de marcador real.
      while (end < bytes.length) {
        if (bytes[end] !== 0xff) { end += 1; continue }
        const next = bytes[end + 1]
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) { end += 2; continue }
        if (next === 0xff) { end += 1; continue }
        break
      }
      if (end >= bytes.length) throw new PhotoIntakeError('PHOTO_CORRUPT')
    }
    segments.push({ marker, start, end, allowed })
    offset = end
  }
  throw new PhotoIntakeError('PHOTO_CORRUPT')
}

/**
 * Devolve uma cópia do JPEG só com os segmentos permitidos, terminada no EOI
 * (dados depois do fim da imagem são descartados). Lança `PHOTO_CORRUPT` se a
 * estrutura de segmentos estiver quebrada.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  const { segments } = walkJpegSegments(bytes)
  const kept = segments.filter((segment) => segment.allowed)
  const total = 4 + kept.reduce((sum, segment) => sum + (segment.end - segment.start), 0)
  const out = new Uint8Array(total)
  out.set([0xff, 0xd8], 0)
  let position = 2
  for (const segment of kept) {
    out.set(bytes.subarray(segment.start, segment.end), position)
    position += segment.end - segment.start
  }
  out.set([0xff, 0xd9], position)
  return out
}

/**
 * Confere a estrutura de um JPEG embutido a partir de `from`: devolve os
 * marcadores (em hexadecimal, nunca o conteúdo) de segmentos fora da lista de
 * permitidos e a posição logo após o EOI.
 */
export function inspectJpegStructure(bytes: Uint8Array, from = 0): { disallowed: string[]; end: number } {
  const { segments, end } = walkJpegSegments(bytes, from)
  return {
    disallowed: segments.filter((segment) => !segment.allowed).map((segment) => `0x${segment.marker.toString(16)}`),
    end,
  }
}

/** Marcadores de metadado de imagem procurados nos bytes finais do PDF (trava "b"). */
export const PDF_IMAGE_METADATA_MARKERS: ReadonlyArray<{ name: string; bytes: Uint8Array }> = [
  { name: 'exif', bytes: new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]) },
  { name: 'xmp-namespace', bytes: new TextEncoder().encode('http://ns.adobe.com/xap') },
  { name: 'xmp-packet', bytes: new TextEncoder().encode('<x:xmpmeta') },
  { name: 'photoshop-iptc', bytes: new TextEncoder().encode('Photoshop 3.0') },
  { name: 'icc-profile', bytes: new TextEncoder().encode('ICC_PROFILE') },
  { name: 'jfxx-thumbnail', bytes: new Uint8Array([0x4a, 0x46, 0x58, 0x58, 0x00]) },
]

function indexOfBytes(haystack: Uint8Array, needle: Uint8Array) {
  if (needle.length === 0 || needle.length > haystack.length) return -1
  const first = needle[0]
  const last = haystack.length - needle.length
  for (let index = 0; index <= last; index += 1) {
    if (haystack[index] !== first) continue
    let match = true
    for (let inner = 1; inner < needle.length; inner += 1) {
      if (haystack[index + inner] !== needle[inner]) {
        match = false
        break
      }
    }
    if (match) return index
  }
  return -1
}

/** Nomes dos marcadores encontrados (nunca o conteúdo). */
export function findImageMetadataMarkers(bytes: Uint8Array): string[] {
  return PDF_IMAGE_METADATA_MARKERS
    .filter((marker) => indexOfBytes(bytes, marker.bytes) !== -1)
    .map((marker) => marker.name)
}

const PDF_STREAM_KEYWORD = new TextEncoder().encode('stream')
const PDF_ENDSTREAM_KEYWORD = new TextEncoder().encode('endstream')

function matchesAt(bytes: Uint8Array, offset: number, needle: Uint8Array) {
  if (offset < 0 || offset + needle.length > bytes.length) return false
  for (let index = 0; index < needle.length; index += 1) {
    if (bytes[offset + index] !== needle[index]) return false
  }
  return true
}

/**
 * Localiza cada JPEG embutido como stream do PDF (`stream` + fim de linha +
 * SOI) e confere a estrutura dele: só segmentos permitidos e, logo depois do
 * EOI, o `endstream`. Diferente da busca por texto, isto não depende de o
 * metadado trazer uma palavra conhecida: GPS em binário, miniatura ou dados
 * depois do fim da imagem aparecem como segmento não permitido ou como sobra
 * antes do `endstream`. Exige o PDF sem compressão de stream.
 */
export function inspectPdfEmbeddedJpegs(bytes: Uint8Array): { count: number; problems: string[] } {
  const problems: string[] = []
  let count = 0
  for (let index = 0; index + PDF_STREAM_KEYWORD.length + 3 < bytes.length; index += 1) {
    if (!matchesAt(bytes, index, PDF_STREAM_KEYWORD)) continue
    if (index >= 3 && matchesAt(bytes, index - 3, PDF_ENDSTREAM_KEYWORD)) continue
    let dataStart = index + PDF_STREAM_KEYWORD.length
    if (bytes[dataStart] === 0x0d) dataStart += 1
    if (bytes[dataStart] !== 0x0a) continue
    dataStart += 1
    if (bytes[dataStart] !== 0xff || bytes[dataStart + 1] !== 0xd8) continue
    count += 1
    let inspection: { disallowed: string[]; end: number }
    try {
      inspection = inspectJpegStructure(bytes, dataStart)
    } catch {
      problems.push('jpeg-structure')
      continue
    }
    for (const marker of inspection.disallowed) problems.push(`segment-${marker}`)
    let after = inspection.end
    if (bytes[after] === 0x0d) after += 1
    if (bytes[after] === 0x0a) after += 1
    if (!matchesAt(bytes, after, PDF_ENDSTREAM_KEYWORD)) problems.push('trailing-data')
    index = inspection.end
  }
  return { count, problems }
}

/**
 * Trava "b" do AC3: o PDF final precisa ter a assinatura `%PDF-`, caber no
 * limite do bucket, não conter marcador de metadado de imagem em texto e ter
 * exatamente uma imagem JPEG cuja estrutura só tem segmentos permitidos, sem
 * sobra depois do fim da imagem.
 */
export function assertPhotoPdfSafe(bytes: Uint8Array) {
  if (ascii(bytes, 0, 5) !== '%PDF-') throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
  if (bytes.length > MAX_PHOTO_PDF_BYTES) throw new PhotoIntakeError('PHOTO_PDF_TOO_LARGE')
  if (findImageMetadataMarkers(bytes).length > 0) throw new PhotoIntakeError('PHOTO_METADATA_IN_PDF')
  const embedded = inspectPdfEmbeddedJpegs(bytes)
  if (embedded.count !== 1) throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
  if (embedded.problems.length > 0) throw new PhotoIntakeError('PHOTO_METADATA_IN_PDF')
}

/**
 * Escala (<= 1) para que largura x altura caiba no teto de pixels, com as
 * dimensões resultantes arredondadas para baixo e nunca menores que 1.
 */
export function scaleToPixelBudget(width: number, height: number, maxPixels: number) {
  if (!(width > 0) || !(height > 0) || !(maxPixels > 0)) {
    throw new RangeError('Dimensões inválidas')
  }
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)))
  let targetWidth = Math.max(1, Math.floor(width * scale))
  let targetHeight = Math.max(1, Math.floor(height * scale))
  // Garante o teto mesmo com arredondamentos em proporções extremas.
  while (targetWidth * targetHeight > maxPixels && (targetWidth > 1 || targetHeight > 1)) {
    if (targetWidth >= targetHeight) targetWidth -= 1
    else targetHeight -= 1
  }
  return { scale, width: targetWidth, height: targetHeight }
}

/** Lado maior da página do PDF, em pontos (o lado maior de uma folha A4). */
export const PHOTO_PDF_LONG_SIDE_PT = 842

/** Página do PDF proporcional à imagem, com o lado maior igual a uma A4. */
export function photoPdfPageSize(width: number, height: number) {
  const factor = PHOTO_PDF_LONG_SIDE_PT / Math.max(width, height)
  return {
    width: Math.round(width * factor * 100) / 100,
    height: Math.round(height * factor * 100) / 100,
    orientation: width > height ? 'landscape' as const : 'portrait' as const,
  }
}
