import { PublicEvidenceCommitments } from '@/components/marketing/TestimonialsCarousel'
import { SectionHeading } from './SectionHeading'

/* ════════════════════════════════════════════════════════
    EVIDÊNCIA PÚBLICA — Azul clínico
════════════════════════════════════════════════════════ */
export function EvidenceSection() {
  return (
    <section
      className="py-24 relative overflow-hidden"
      aria-labelledby="evidencias-heading"
      style={{ background: 'linear-gradient(160deg, #1A3A6B 0%, #0F2244 100%)' }}
    >
      <div className="aurora" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          id="evidencias-heading"
          label="Transparência"
          title="Compromissos públicos verificáveis"
          description="Alegações de marketing clínico devem ter fonte, metodologia e consentimento antes da publicação."
          light
        />
        <PublicEvidenceCommitments />
      </div>
    </section>
  )
}
