import { PracticePrinciples } from '@/components/marketing/AnimatedStats'

/* ════════════════════════════════════════════════════════
    PRINCÍPIOS — Branco limpo
════════════════════════════════════════════════════════ */
export function PrinciplesSection() {
  return (
    <section
      aria-label="Princípios do Vet do Rim"
      className="bg-theme-white transition-colors duration-300"
      style={{ borderBottom: '1px solid var(--card-border, #D4E2F5)' }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <PracticePrinciples />
      </div>
    </section>
  )
}
