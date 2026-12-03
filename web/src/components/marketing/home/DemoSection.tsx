import { ProductDemo } from '@/components/marketing/ProductDemo'
import { SectionHeading } from './SectionHeading'

/* ════════════════════════════════════════════════════════
    DEMO — Navy institucional sóbrio (seção escura moderada)
════════════════════════════════════════════════════════ */
export function DemoSection() {
  return (
    <section
      id="demo"
      className="py-24 relative overflow-hidden"
      aria-labelledby="demo-heading"
      style={{ background: 'linear-gradient(180deg, #1A3A6B 0%, #0F2244 100%)' }}
    >
      <div className="aurora" aria-hidden />
      {/* Grid de pontos brancos muito sutis */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          id="demo-heading"
          label="Lab Evolution em ação"
          title="Veja como funciona"
          description="Desde o cadastro do tutor até a interpretação do laudo por IA — tudo em uma plataforma fluida e intuitiva."
          light
        />
        <ProductDemo />
      </div>
    </section>
  )
}
