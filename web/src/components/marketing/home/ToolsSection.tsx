import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { FerramentasShowcase } from '@/components/marketing/FerramentasShowcase'
import { SectionHeading } from './SectionHeading'

/* ════════════════════════════════════════════════════════
    FERRAMENTAS — Verde clínico profundo
════════════════════════════════════════════════════════ */
export function ToolsSection() {
  return (
    <section
      id="ferramentas"
      className="py-24 relative overflow-hidden"
      aria-labelledby="ferramentas-heading"
      style={{ background: 'linear-gradient(180deg, #0F2244 0%, #091530 100%)' }}
    >
      <div className="aurora" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">

        <SectionHeading
          id="ferramentas-heading"
          label="Ferramentas clínicas"
          title="Ferramentas públicas e profissionais"
          description="Recursos clínicos para a rotina da nefrologia veterinária. Parte funciona sem cadastro; ferramentas ainda não homologadas ficam indisponíveis e exibem claramente o status de revisão."
          light
        />

        <FerramentasShowcase />

        <div className="text-center mt-8">
          <Link
            href="/ferramentas"
            className="inline-flex items-center gap-2 text-sm font-semibold transition-all duration-200 hover:gap-3"
            style={{ color: 'rgba(200,169,122,0.85)' }}
          >
            Ver todas as ferramentas
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}
