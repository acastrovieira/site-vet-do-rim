/**
 * LAB-ING-002 (AC5): pré-processamento simples da foto, só para o OCR.
 *
 * Funções puras sobre buffers de pixels (sem canvas). A saída é uma cópia
 * derivada usada APENAS como entrada do Tesseract: não é exibida como
 * original, não entra no PDF e não é enviada (ADR-003 §7, inv. 10).
 */

/** Pesos de luminância ITU-R BT.601. */
const LUMA_R = 0.299
const LUMA_G = 0.587
const LUMA_B = 0.114

/** Percentis usados no estiramento de contraste (cortam 1% de cada ponta). */
export const CONTRAST_LOW_PERCENTILE = 0.01
export const CONTRAST_HIGH_PERCENTILE = 0.99
/** Abaixo desta faixa de tons a imagem é tratada como uniforme e não é esticada. */
export const MIN_CONTRAST_RANGE = 16

/**
 * Maior inclinação corrigida, em graus. Estimativas no limite do intervalo
 * são tratadas como inseguras (a inclinação real pode ser maior) e a imagem
 * não é girada.
 */
export const MAX_DESKEW_DEGREES = 8
/** Alcance da busca; estimativas fora de `MAX_DESKEW_DEGREES` viram `null`. */
export const DESKEW_SEARCH_LIMIT_DEGREES = 30
/** Passos da busca de inclinação: grossa, depois fina ao redor do melhor ângulo. */
export const DESKEW_COARSE_STEP_DEGREES = 0.5
export const DESKEW_FINE_STEP_DEGREES = 0.1
/**
 * Tolerância documentada da estimativa em imagem sintética com linhas de
 * texto nítidas (o teste usa este valor). Não é medida em fotos reais.
 */
export const DESKEW_TOLERANCE_DEGREES = 0.5
/** Inclinações menores que isto não justificam reamostrar a imagem. */
export const MIN_DESKEW_APPLY_DEGREES = 0.3
/** Lado maior da cópia reduzida usada só para estimar a inclinação. */
export const DESKEW_ANALYSIS_MAX_SIDE = 800
/** Fração mínima e máxima de pixels escuros para haver texto analisável. */
const MIN_DARK_FRACTION = 0.002
const MAX_DARK_FRACTION = 0.5
/** Ganho mínimo do perfil sobre o ângulo zero para aceitar uma rotação. */
const MIN_PROFILE_GAIN = 1.05

export interface GrayImage {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** RGBA (canvas `ImageData`) para tons de cinza, um byte por pixel. */
export function toGrayscale(rgba: Uint8ClampedArray, width: number, height: number): GrayImage {
  if (rgba.length !== width * height * 4) throw new RangeError('Buffer RGBA inválido')
  const data = new Uint8ClampedArray(width * height)
  for (let pixel = 0, offset = 0; pixel < data.length; pixel += 1, offset += 4) {
    data[pixel] = Math.round(LUMA_R * rgba[offset] + LUMA_G * rgba[offset + 1] + LUMA_B * rgba[offset + 2])
  }
  return { data, width, height }
}

/** Tons de cinza de volta para RGBA opaco, para `putImageData`. */
export function grayToRgba(image: GrayImage): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(image.width * image.height * 4)
  for (let pixel = 0, offset = 0; pixel < image.data.length; pixel += 1, offset += 4) {
    const value = image.data[pixel]
    rgba[offset] = value
    rgba[offset + 1] = value
    rgba[offset + 2] = value
    rgba[offset + 3] = 255
  }
  return rgba
}

function histogram(data: Uint8ClampedArray) {
  const counts = new Uint32Array(256)
  for (let index = 0; index < data.length; index += 1) counts[data[index]] += 1
  return counts
}

function percentile(counts: Uint32Array, total: number, fraction: number) {
  const target = Math.max(1, Math.ceil(total * fraction))
  let accumulated = 0
  for (let value = 0; value < 256; value += 1) {
    accumulated += counts[value]
    if (accumulated >= target) return value
  }
  return 255
}

/**
 * Estiramento linear de contraste entre os percentis 1% e 99%. Monotônico
 * (não inverte a ordem dos tons). Imagem uniforme ou quase uniforme volta sem
 * alteração, para não transformar ruído em texto.
 */
export function stretchContrast(image: GrayImage): GrayImage {
  const total = image.data.length
  if (total === 0) return { ...image, data: new Uint8ClampedArray(0) }
  const counts = histogram(image.data)
  const low = percentile(counts, total, CONTRAST_LOW_PERCENTILE)
  const high = percentile(counts, total, CONTRAST_HIGH_PERCENTILE)
  if (high - low < MIN_CONTRAST_RANGE) return { ...image, data: new Uint8ClampedArray(image.data) }
  const lookup = new Uint8ClampedArray(256)
  for (let value = 0; value < 256; value += 1) {
    lookup[value] = Math.round(((value - low) * 255) / (high - low))
  }
  const data = new Uint8ClampedArray(total)
  for (let index = 0; index < total; index += 1) data[index] = lookup[image.data[index]]
  return { data, width: image.width, height: image.height }
}

/** Limiar de Otsu sobre o histograma (separa tinta de papel). */
export function otsuThreshold(image: GrayImage) {
  const counts = histogram(image.data)
  const total = image.data.length
  let sumAll = 0
  for (let value = 0; value < 256; value += 1) sumAll += value * counts[value]
  let sumBackground = 0
  let weightBackground = 0
  let best = 0
  let bestVariance = -1
  for (let value = 0; value < 256; value += 1) {
    weightBackground += counts[value]
    if (weightBackground === 0) continue
    const weightForeground = total - weightBackground
    if (weightForeground === 0) break
    sumBackground += value * counts[value]
    const meanBackground = sumBackground / weightBackground
    const meanForeground = (sumAll - sumBackground) / weightForeground
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2
    if (variance > bestVariance) {
      bestVariance = variance
      best = value
    }
  }
  return best
}

function downscaleNearest(image: GrayImage, maxSide: number): GrayImage {
  const factor = Math.min(1, maxSide / Math.max(image.width, image.height))
  if (factor === 1) return image
  const width = Math.max(1, Math.round(image.width * factor))
  const height = Math.max(1, Math.round(image.height * factor))
  const data = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(image.height - 1, Math.floor(y / factor))
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(image.width - 1, Math.floor(x / factor))
      data[y * width + x] = image.data[sourceY * image.width + sourceX]
    }
  }
  return { data, width, height }
}

function profileScore(xs: Float64Array, ys: Float64Array, count: number, degrees: number, bins: number, offset: number) {
  const radians = (degrees * Math.PI) / 180
  const sin = Math.sin(radians)
  const cos = Math.cos(radians)
  const profile = new Float64Array(bins)
  for (let index = 0; index < count; index += 1) {
    const row = Math.round(ys[index] * cos - xs[index] * sin) + offset
    if (row >= 0 && row < bins) profile[row] += 1
  }
  let score = 0
  for (let row = 0; row < bins; row += 1) score += profile[row] * profile[row]
  return score
}

/**
 * Estima a inclinação das linhas de texto, em graus (positivo = linhas descem
 * da esquerda para a direita, com y crescendo para baixo), pelo perfil de
 * projeção horizontal dos pixels escuros. Devolve `null` quando não dá para
 * estimar com segurança: imagem uniforme, pouca ou muita tinta, perfil sem
 * ganho claro ou estimativa no limite do intervalo.
 */
export function estimateSkewDegrees(image: GrayImage): number | null {
  if (image.width < 2 || image.height < 2) return null
  const small = downscaleNearest(image, DESKEW_ANALYSIS_MAX_SIDE)
  const counts = histogram(small.data)
  const total = small.data.length
  if (percentile(counts, total, CONTRAST_HIGH_PERCENTILE) - percentile(counts, total, CONTRAST_LOW_PERCENTILE) < MIN_CONTRAST_RANGE) {
    return null
  }
  const threshold = otsuThreshold(small)
  const xs = new Float64Array(total)
  const ys = new Float64Array(total)
  let count = 0
  const centerX = small.width / 2
  const centerY = small.height / 2
  for (let y = 0; y < small.height; y += 1) {
    for (let x = 0; x < small.width; x += 1) {
      if (small.data[y * small.width + x] <= threshold) {
        xs[count] = x - centerX
        ys[count] = y - centerY
        count += 1
      }
    }
  }
  const darkFraction = count / total
  if (darkFraction < MIN_DARK_FRACTION || darkFraction > MAX_DARK_FRACTION) return null

  const diagonal = Math.ceil(Math.hypot(small.width, small.height))
  const bins = diagonal * 2 + 1
  const offset = diagonal
  const scoreAt = (degrees: number) => profileScore(xs, ys, count, degrees, bins, offset)

  // Busca bem além do intervalo corrigido: uma inclinação real maior que o
  // limite precisa ser reconhecida como tal (e recusada), em vez de cair num
  // máximo local dentro do intervalo.
  const searchLimit = DESKEW_SEARCH_LIMIT_DEGREES
  let best = 0
  let bestScore = scoreAt(0)
  const zeroScore = bestScore
  for (let degrees = -searchLimit; degrees <= searchLimit + 1e-9; degrees += DESKEW_COARSE_STEP_DEGREES) {
    const score = scoreAt(degrees)
    if (score > bestScore) {
      bestScore = score
      best = degrees
    }
  }
  const coarseBest = best
  for (
    let degrees = coarseBest - DESKEW_COARSE_STEP_DEGREES;
    degrees <= coarseBest + DESKEW_COARSE_STEP_DEGREES + 1e-9;
    degrees += DESKEW_FINE_STEP_DEGREES
  ) {
    const score = scoreAt(degrees)
    if (score > bestScore) {
      bestScore = score
      best = degrees
    }
  }
  const rounded = Math.round(best * 10) / 10
  if (Math.abs(rounded) >= MAX_DESKEW_DEGREES) return null
  if (rounded === 0) return 0
  if (bestScore < zeroScore * MIN_PROFILE_GAIN) return null
  return rounded
}

/**
 * Gira a imagem para endireitar linhas inclinadas de `skewDegrees` (mesma
 * convenção de `estimateSkewDegrees`), com interpolação bilinear e fundo
 * branco. Mantém largura e altura.
 */
export function deskewGray(image: GrayImage, skewDegrees: number): GrayImage {
  const { width, height } = image
  const radians = (skewDegrees * Math.PI) / 180
  const sin = Math.sin(radians)
  const cos = Math.cos(radians)
  const centerX = (width - 1) / 2
  const centerY = (height - 1) / 2
  const data = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y += 1) {
    const dy = y - centerY
    for (let x = 0; x < width; x += 1) {
      const dx = x - centerX
      const sourceX = dx * cos - dy * sin + centerX
      const sourceY = dx * sin + dy * cos + centerY
      const x0 = Math.floor(sourceX)
      const y0 = Math.floor(sourceY)
      if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) {
        data[y * width + x] = 255
        continue
      }
      const fx = sourceX - x0
      const fy = sourceY - y0
      const top = image.data[y0 * width + x0] * (1 - fx) + image.data[y0 * width + x0 + 1] * fx
      const bottom = image.data[(y0 + 1) * width + x0] * (1 - fx) + image.data[(y0 + 1) * width + x0 + 1] * fx
      data[y * width + x] = Math.round(top * (1 - fy) + bottom * fy)
    }
  }
  return { data, width, height }
}

export interface OcrPreprocessResult {
  /** RGBA pronto para `putImageData`; cópia derivada, só para o OCR. */
  rgba: Uint8ClampedArray
  width: number
  height: number
  /** Inclinação estimada; `null` quando não foi possível estimar com segurança. */
  skewDegrees: number | null
  rotated: boolean
}

/** Cinza → contraste → correção de inclinação (só quando segura). */
export function preprocessForOcr(rgba: Uint8ClampedArray, width: number, height: number): OcrPreprocessResult {
  const gray = toGrayscale(rgba, width, height)
  const skewDegrees = estimateSkewDegrees(gray)
  let processed = stretchContrast(gray)
  const rotated = skewDegrees !== null && Math.abs(skewDegrees) >= MIN_DESKEW_APPLY_DEGREES
  if (rotated) processed = deskewGray(processed, skewDegrees)
  return { rgba: grayToRgba(processed), width, height, skewDegrees, rotated }
}
