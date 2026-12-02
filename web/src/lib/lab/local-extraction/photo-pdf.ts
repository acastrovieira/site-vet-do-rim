import {
  assertPhotoPdfSafe,
  photoPdfPageSize,
  PhotoIntakeError,
  readJpegDimensions,
  stripJpegMetadata,
} from './photo-intake.ts'

/**
 * LAB-ING-002 (D1 = A, AC3, AC11): monta o `original.pdf` a partir da cópia
 * sanitizada da foto.
 *
 * O `jsPDF` 4.2.1 embute o JPEG byte a byte (filtro DCTDecode, sem
 * reprocessar). Por isso a montagem sempre passa pela trava "a"
 * (`stripJpegMetadata`) antes do `addImage` e pela trava "b"
 * (`assertPhotoPdfSafe`) sobre os bytes finais. O documento é gerado sem
 * compressão de stream (`compress: false`), para que a trava "b" enxergue os
 * bytes da imagem como estão.
 *
 * As propriedades do PDF são fixas: nunca recebem o nome do arquivo.
 */
export const PHOTO_PDF_PROPERTIES = Object.freeze({
  title: 'Laudo laboratorial (foto)',
  subject: 'Cópia sanitizada de foto de laudo',
  creator: 'Vet do Rim',
})

/**
 * Embute o JPEG recebido numa página proporcional à imagem, SEM sanitizar.
 * NÃO use no aplicativo: o `jsPDF` copia o JPEG byte a byte, metadados
 * inclusive. Só `buildSanitizedPhotoPdf` pode gerar a evidência. O nome
 * `unsafe` existe para que um uso indevido apareça na revisão; a exportação
 * serve ao teste que prova que a trava "b" enxerga o vazamento.
 */
export async function unsafeEmbedJpegInPdf(jpeg: Uint8Array): Promise<Uint8Array> {
  const dimensions = readJpegDimensions(jpeg)
  if (!dimensions) throw new PhotoIntakeError('PHOTO_CORRUPT')
  const page = photoPdfPageSize(dimensions.width, dimensions.height)
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({
    orientation: page.orientation,
    unit: 'pt',
    format: [page.width, page.height],
    compress: false,
  })
  doc.setProperties({ ...PHOTO_PDF_PROPERTIES })
  doc.addImage(jpeg, 'JPEG', 0, 0, page.width, page.height, undefined, 'NONE')
  return new Uint8Array(doc.output('arraybuffer'))
}

/** Trava "a" + montagem + trava "b". Lança `PhotoIntakeError` com código fixo. */
export async function buildSanitizedPhotoPdf(jpeg: Uint8Array): Promise<Uint8Array> {
  const sanitized = stripJpegMetadata(jpeg)
  let pdf: Uint8Array
  try {
    pdf = await unsafeEmbedJpegInPdf(sanitized)
  } catch (reason) {
    if (reason instanceof PhotoIntakeError) throw reason
    throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
  }
  assertPhotoPdfSafe(pdf)
  return pdf
}
