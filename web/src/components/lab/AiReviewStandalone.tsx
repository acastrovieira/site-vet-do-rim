'use client'

import { useRouter } from 'next/navigation'
import { AiResultReview } from './AiResultReview'

/** Revisão aberta pela lista de laudos: confirmar volta à evolução; descartar, à lista. */
export function AiReviewStandalone({
  laudoId,
  petId,
  result,
}: {
  laudoId: string
  petId: string
  result: unknown
}) {
  const router = useRouter()
  return (
    <AiResultReview
      laudoId={laudoId}
      result={result}
      onConfirmed={() => {
        router.push(`/lab/pacientes/${petId}#evolucao-laboratorial`)
        router.refresh()
      }}
      onRejected={() => {
        router.push(`/lab/pacientes/${petId}/laudos`)
        router.refresh()
      }}
    />
  )
}
