import { SectionHeading } from './SectionHeading'
import { especialidades } from './home-data'

/* ════════════════════════════════════════════════════════
    ESPECIALIDADES — Off-white clínico
════════════════════════════════════════════════════════ */
export function SpecialtiesSection() {
  return (
    <section
      id="especialidades"
      className="py-24 relative overflow-hidden bg-theme-light transition-colors duration-300"
      aria-labelledby="especialidades-heading"
    >
      <div className="aurora-light" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">

        <SectionHeading
          id="especialidades-heading"
          label="Áreas de atuação"
          title="Especialidades veterinárias"
          description="Diagnóstico preciso e manejo clínico especializado para as condições mais complexas do sistema renal e urinário."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {especialidades.map(({ icon: Icon, title, description, color, bg }) => (
            <article
              key={title}
              className="group p-6 rounded-2xl card-clinical"
            >
              {/* Ícone com cor específica da especialidade */}
              <div
                className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-110"
                style={{ background: bg, color: color }}
              >
                <Icon className="h-6 w-6" strokeWidth={1.8} aria-hidden />
              </div>
              <h3
                className="font-display font-semibold mb-2 text-sm leading-snug transition-colors duration-300"
                style={{ color: '#0D1F3C' }}
              >
                {title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: '#4F72A6' }}>
                {description}
              </p>

              {/* Acento de cor no rodapé do card */}
              <div
                className="mt-5 h-0.5 w-8 rounded-full group-hover:w-14 transition-all duration-400"
                style={{ background: color, opacity: 0.4 }}
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
