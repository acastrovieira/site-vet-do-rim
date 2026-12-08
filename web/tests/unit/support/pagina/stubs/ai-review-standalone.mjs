// Stub do componente cliente `AiReviewStandalone`: só marca que foi renderizado e para qual laudo.
import { createElement } from 'react'

export function AiReviewStandalone({ laudoId }) {
  return createElement('div', { 'data-stub': 'ai-review', 'data-laudo': laudoId })
}
