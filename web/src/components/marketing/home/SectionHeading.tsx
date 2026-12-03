/* ── Componente de seção heading ──────────────────────────────── */
export function SectionHeading({
  id,
  label,
  title,
  description,
  light = false,
}: {
  id?: string
  label: string
  title: string
  description?: string
  light?: boolean
}) {
  return (
    <div className="text-center mb-14">
      <p
        className={`text-xs font-semibold uppercase tracking-[0.12em] mb-3 ${
          light ? 'text-sky-300' : 'text-navy-600 dark:text-sand-300'
        }`}
      >
        {label}
      </p>
      <div className={`section-divider mb-4 ${light ? 'section-divider-sand' : 'section-divider'}`} />
      <h2
        id={id}
        className={`font-display text-3xl sm:text-4xl font-bold ${
          light ? 'text-white' : 'text-science-900 dark:text-navy-100'
        }`}
      >
        {title}
      </h2>
      {description && (
        <p
          className={`mt-4 max-w-xl mx-auto leading-relaxed ${
            light ? 'text-white/60' : 'text-science-500 dark:text-navy-300'
          }`}
        >
          {description}
        </p>
      )}
    </div>
  )
}
