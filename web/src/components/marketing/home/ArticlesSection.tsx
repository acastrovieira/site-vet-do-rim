import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { artigosFeatured } from './home-data'

/* ════════════════════════════════════════════════════════
    ARTIGOS — Off-white clínico
════════════════════════════════════════════════════════ */
export function ArticlesSection() {
  return (
    <section
      className="py-24 relative overflow-hidden bg-theme-artigos transition-colors duration-300"
      aria-labelledby="artigos-heading"
    >
      <div className="aurora-light" aria-hidden />
      <div className="artigos-content relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">

        {/* Header da seção */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12">
          <div>
            <p className="artigos-label text-xs font-semibold uppercase tracking-[0.12em] mb-2" style={{ color: '#1A3A6B' }}>
              Conteúdo científico
            </p>
            <div className="section-divider mb-3" style={{ margin: '0 0 0.75rem 0' }} />
            <h2
              id="artigos-heading"
              className="font-display text-3xl font-bold"
              style={{ color: '#0D1F3C' }}
            >
              Artigos em destaque
            </h2>
          </div>
          <Link
            href="/blog"
            className="artigos-link inline-flex items-center gap-1.5 text-sm font-semibold transition-all duration-200 hover:gap-2.5 shrink-0"
            style={{ color: '#1A3A6B' }}
          >
            Ver todos os artigos
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {/* Cards de artigos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {artigosFeatured.map((artigo) => {
            const Icon = artigo.icon
            return (
              <article
                key={artigo.slug}
                className="artigo-card group flex flex-col rounded-2xl card-clinical overflow-hidden"
              >
                {/* Thumb */}
                <div
                  className="h-40 flex items-center justify-center relative overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${artigo.accentBg} 0%, #F5F8FF 100%)`,
                    borderBottom: '1px solid #D4E2F5',
                  }}
                >
                  <div
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-400"
                    style={{
                      background: `radial-gradient(circle at 50% 50%, ${artigo.accentColor}0D 0%, transparent 65%)`,
                    }}
                    aria-hidden
                  />
                  <Icon
                    className="h-12 w-12 transition-all duration-300 group-hover:scale-110"
                    strokeWidth={1.4}
                    style={{
                      color: `${artigo.accentColor}60`,
                    }}
                    aria-hidden
                  />
                </div>

                {/* Conteúdo */}
                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        background: artigo.accentBg,
                        color: artigo.accentColor,
                        border: `1px solid ${artigo.accentColor}25`,
                      }}
                    >
                      {artigo.categoria}
                    </span>
                    <span className="artigo-time text-xs text-slate-500">
                      {artigo.leitura} de leitura
                    </span>
                  </div>
                  <h3
                    className="font-display font-bold text-base leading-snug mb-2 transition-colors duration-200"
                    style={{ color: '#0D1F3C' }}
                  >
                    {artigo.title}
                  </h3>
                  <p className="text-sm leading-relaxed flex-1" style={{ color: '#4F72A6' }}>
                    {artigo.excerpt}
                  </p>
                  <Link
                    href={`/blog/${artigo.slug}`}
                    className="artigo-cta mt-4 inline-flex items-center gap-1.5 text-xs font-semibold transition-all duration-200 hover:gap-2.5"
                    style={{ color: artigo.accentColor }}
                    aria-label={`Ler artigo: ${artigo.title}`}
                  >
                    Ler artigo
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
