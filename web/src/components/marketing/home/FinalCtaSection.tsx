import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'

/* ════════════════════════════════════════════════════════
    CTA FINAL — Split-screen: conteúdo + estetoscópio
════════════════════════════════════════════════════════ */
export function FinalCtaSection() {
  return (
    <section
      className="relative overflow-hidden bg-theme-cta transition-colors duration-300"
      aria-labelledby="cta-heading"
    >
      <div className="aurora-light" aria-hidden />
      <div className="relative grid grid-cols-1 lg:grid-cols-2 min-h-[580px]">

        {/* Lado esquerdo — conteúdo CTA */}
        <div className="flex items-center justify-center px-8 sm:px-12 lg:px-16 py-20">
          <div className="cta-light-content max-w-md">
            {/* Logo símbolo */}
            <div className="mb-8">
              <Image
                src="/logo/symbol-gold.webp"
                alt=""
                width={56}
                height={56}
                loading="eager"
                className="w-12 h-auto object-contain logo-glow"
                aria-hidden
                draggable={false}
              />
            </div>

            <h2
              id="cta-heading"
              className="font-display text-3xl sm:text-4xl font-bold mb-4"
              style={{ color: '#0D1F3C' }}
            >
              Gerencie seus pacientes renais com inteligência
            </h2>
            <p className="text-lg mb-8 leading-relaxed" style={{ color: '#4F72A6' }}>
              O Lab Evolution centraliza laudos, histórico clínico e dashboards
              de biomarcadores renais em uma plataforma segura e intuitiva.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/auth/login"
                className="btn-primary shimmer-gold"
                id="cta-final-primary"
              >
                Acessar gratuitamente
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/ferramentas/estadiamento-iris"
                className="btn-secondary"
                id="cta-final-secondary"
              >
                Consultar faixas IRIS
              </Link>
            </div>
          </div>
        </div>

        {/* Lado direito — foto com estetoscópio */}
        <div className="relative hidden lg:block">
          <Image
            src="/images/dr-anderson-estetoscopio.jpg"
            alt="Dr. Anderson de Castro Vieira com estetoscópio"
            fill
            className="object-cover object-top"
            sizes="50vw"
          />
          {/* Gradient fade da esquerda para fundir com o conteúdo */}
          <div
            className="cta-fade-left absolute inset-y-0 left-0 w-24 z-10"
            style={{ background: 'linear-gradient(to right, #EBF1FC, transparent)' }}
            aria-hidden
          />
          {/* Overlay sutil — mantém leveza sem escurecer demais */}
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(9,21,48,0.06)' }}
            aria-hidden
          />
          {/* Badge de credencial no canto */}
          <div
            className="absolute bottom-8 left-8 right-8 rounded-2xl px-5 py-4 z-20"
            style={{
              background: 'rgba(9,21,48,0.85)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(200,169,122,0.2)',
            }}
          >
            <p className="text-xs font-bold mb-0.5" style={{ color: '#C8A97A' }}>Lab Evolution</p>
            <p className="text-xs leading-relaxed" style={{ color: 'rgba(200,225,255,0.65)' }}>
              Plataforma clínica digital desenvolvida pelo Dr. Anderson para o acompanhamento especializado de pacientes renais.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
