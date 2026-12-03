import Link from 'next/link'
import Image from 'next/image'
import { BookOpen, ArrowRight, Sparkles } from 'lucide-react'

/* ════════════════════════════════════════════════════════
    HERO — Clinical Premium Light
    Fundo off-white, logo dourada centralizada,
    CTA verde clínico, texto grafite.
════════════════════════════════════════════════════════ */
export function HeroSection() {
  return (
    <section
      className="relative min-h-screen flex items-center overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, #F5F8FF 0%, #EBF1FC 45%, #E2ECFA 100%)',
      }}
      aria-labelledby="hero-heading"
    >
      {/* Aurora clínica muito discreta */}
      <div className="aurora-light" aria-hidden />

      {/* Grid de pontos sutis */}
      <div className="absolute inset-0 medical-grid" aria-hidden />

      {/* Luz difusa lateral direita */}
      <div
        className="absolute top-1/3 right-0 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(45,90,74,0.04) 0%, transparent 65%)',
          filter: 'blur(80px)',
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-32 lg:py-40">
        <div className="flex flex-col lg:flex-row items-center gap-14 lg:gap-20">

          {/* ── Coluna de texto ──────────────────────────── */}
          <div className="flex-1 text-center lg:text-left">

            {/* Badge navy */}
            <div
              className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-[0.1em] mb-8 animate-fade-up"
              style={{
                background: '#EEF3FA',
                border: '1px solid rgba(26,58,107,0.18)',
                color: '#1A3A6B',
              }}
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full animate-pulse"
                style={{ background: '#1E4D8C' }}
                aria-hidden
              />
              Nefrologia &amp; Urologia Veterinária
            </div>

            {/* Headline */}
            <h1
              id="hero-heading"
              className="font-display text-5xl sm:text-6xl lg:text-[4.5rem] font-bold leading-[1.06] text-balance animate-fade-up"
              style={{ animationDelay: '0.08s', color: '#0D1F3C' }}
            >
              Medicina renal{' '}
              <span className="text-gradient-sky">especializada</span>
              <br className="hidden sm:block" />
              {' '}para o seu animal
            </h1>

            {/* Subtítulo */}
            <p
              className="mt-6 text-lg sm:text-xl leading-relaxed text-balance max-w-2xl mx-auto lg:mx-0 animate-fade-up"
              style={{ animationDelay: '0.16s', color: '#2B4A7A' }}
            >
              Diagnóstico preciso e manejo clínico individualizado de doenças
              renais e urológicas em cães e gatos — com protocolos IRIS, empatia
              genuína e tecnologia de acompanhamento.
            </p>

            {/* CTAs */}
            <div
              className="mt-10 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start animate-fade-up"
              style={{ animationDelay: '0.24s' }}
            >
              <Link
                href="/ferramentas/estadiamento-iris"
                className="btn-primary shimmer-gold"
                id="hero-cta-primary"
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                Consultar faixas IRIS
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/blog"
                className="btn-secondary hero-light-button"
                id="hero-cta-secondary"
              >
                <BookOpen className="h-4 w-4" aria-hidden />
                Explorar artigos
              </Link>
            </div>

            {/* Credenciais */}
            <p
              className="mt-8 text-xs animate-fade-up"
              style={{ animationDelay: '0.32s', color: '#7A9BC8' }}
            >
              Nefrologia veterinária · Ciência aplicada · Educação continuada
            </p>

            {/* Sociais */}
            <div
              className="mt-5 flex items-center justify-center lg:justify-start gap-5 animate-fade-up"
              style={{ animationDelay: '0.38s' }}
            >
              <a
                href="https://www.instagram.com/vetdorim/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram @vetdorim"
                className="flex items-center gap-1.5 text-xs font-medium transition-colors duration-200 hover:text-pink-600"
                style={{ color: '#7A9BC8' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                @vetdorim
              </a>
              <span style={{ color: '#D4E2F5' }}>·</span>
              <a
                href="https://wa.me/5527997987058"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp (27) 99798-7058"
                className="flex items-center gap-1.5 text-xs font-medium transition-colors duration-200 hover:text-[#25D366]"
                style={{ color: '#7A9BC8' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.122 1.532 5.849L.057 23.486a.5.5 0 00.611.64l5.801-1.522A11.934 11.934 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.8 9.8 0 01-5.002-1.368l-.36-.213-3.726.977.996-3.635-.234-.374A9.774 9.774 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z" />
                </svg>
                (27) 99798-7058
              </a>
            </div>
          </div>

          {/* ── Coluna Dr. Anderson — terno navy, autoridade executiva ── */}
          <div
            className="relative flex-shrink-0 animate-fade-up hidden lg:block"
            style={{ animationDelay: '0.3s' }}
          >
            {/* Decoração: frame dourado atrás, levemente deslocado */}
            <div
              className="absolute -top-5 -right-5 w-full h-full rounded-3xl"
              style={{ background: 'rgba(200,169,122,0.07)', border: '1px solid rgba(200,169,122,0.18)' }}
              aria-hidden
            />

            {/* Frame da foto — terno navy, autoridade executiva */}
            <div
              className="relative overflow-hidden rounded-3xl"
              style={{
                width: '420px',
                height: '620px',
                boxShadow: '0 32px 80px rgba(9,21,48,0.28), 0 6px 24px rgba(9,21,48,0.15)',
                border: '2px solid rgba(200,169,122,0.25)',
              }}
            >
              <Image
                src="/images/dr-anderson-terno-azul.jpg"
                alt="Dr. Anderson de Castro Vieira — Especialista em Nefrologia Veterinária"
                fill
                priority
                className="object-cover object-top"
                sizes="420px"
              />
              {/* Badge identitário no bottom */}
              <div
                className="absolute bottom-0 inset-x-0 px-5 py-4"
                style={{
                  background: 'linear-gradient(to top, rgba(9,21,48,0.92) 0%, rgba(9,21,48,0.5) 60%, transparent 100%)',
                }}
              >
                <p className="text-xs font-bold" style={{ color: '#C8A97A' }}>Dr. Anderson de Castro Vieira</p>
                <p className="text-[11px] mt-0.5" style={{ color: 'rgba(200,225,255,0.65)' }}>Nefrologia &amp; Urologia Veterinária · CRMV-ES 0839</p>
              </div>
            </div>

            {/* Badge: +18 anos de experiência */}
            <div
              className="absolute -top-4 -left-4 flex flex-col items-center justify-center w-[72px] h-[72px] rounded-full z-20"
              style={{
                background: 'linear-gradient(135deg, #C8A97A 0%, #A8780A 100%)',
                boxShadow: '0 8px 24px rgba(200,169,122,0.45)',
              }}
            >
              <span className="text-lg font-bold leading-none" style={{ color: '#0C1E3D' }}>18+</span>
              <span className="text-[9px] font-semibold text-center leading-tight" style={{ color: 'rgba(12,30,61,0.75)' }}>anos de{' '}<br />experiência</span>
            </div>
          </div>
        </div>
      </div>

      {/* Transição suave para seção seguinte */}
      <div className="absolute bottom-0 inset-x-0 h-16" aria-hidden>
        <svg viewBox="0 0 1440 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="none">
          <path
            d="M0 64L1440 64L1440 24C1200 54 960 64 720 54C480 44 240 14 0 32L0 64Z"
            className="fill-current text-white dark:text-[#0c1e3d]"
          />
        </svg>
      </div>
    </section>
  )
}
