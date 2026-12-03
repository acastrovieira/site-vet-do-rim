import Image from 'next/image'

/* ════════════════════════════════════════════════════════
    MANIFESTO — Foto P&B de fundo, quote de autoridade
════════════════════════════════════════════════════════ */
export function ManifestoSection() {
  return (
    <section className="relative overflow-hidden" style={{ minHeight: '500px' }} aria-label="Manifesto do Dr. Anderson">
      {/* Foto P&B como fundo — sobriedade e drama premium */}
      <div className="absolute inset-0">
        <Image
          src="/images/dr-anderson-pb.jpg"
          alt=""
          fill
          className="object-cover object-top"
          sizes="100vw"
          aria-hidden
        />
        {/* Overlay navy escuro com vinheta nas bordas */}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(135deg, rgba(9,21,48,0.90) 0%, rgba(9,21,48,0.70) 45%, rgba(9,21,48,0.88) 100%)' }}
          aria-hidden
        />
      </div>

      {/* Conteúdo centralizado */}
      <div className="relative z-10 flex items-center justify-center min-h-[500px] px-6 py-20">
        <div className="max-w-3xl text-center">
          {/* Separador dourado */}
          <div className="flex items-center gap-4 justify-center mb-10" aria-hidden>
            <div className="h-px w-16" style={{ background: 'rgba(200,169,122,0.45)' }} />
            <div className="w-2 h-2 rounded-full" style={{ background: '#C8A97A' }} />
            <div className="h-px w-16" style={{ background: 'rgba(200,169,122,0.45)' }} />
          </div>

          <blockquote>
            <p className="font-display text-2xl sm:text-3xl lg:text-[2.4rem] font-bold leading-snug text-white mb-8">
              “Cada diagnóstico renal é uma oportunidade de{' '}
              <span style={{ color: '#C8A97A' }}>prolongar uma vida</span>{' '}
              com qualidade e dignidade.”
            </p>
            <footer>
              <p className="text-sm font-bold" style={{ color: '#C8A97A' }}>Dr. Anderson de Castro Vieira</p>
              <p className="text-xs mt-1.5" style={{ color: 'rgba(200,225,255,0.45)' }}>Especialista em Nefrologia e Urologia Veterinária · +18 anos de experiência</p>
            </footer>
          </blockquote>

          {/* Separador dourado */}
          <div className="flex items-center gap-4 justify-center mt-10" aria-hidden>
            <div className="h-px w-16" style={{ background: 'rgba(200,169,122,0.45)' }} />
            <div className="w-2 h-2 rounded-full" style={{ background: '#C8A97A' }} />
            <div className="h-px w-16" style={{ background: 'rgba(200,169,122,0.45)' }} />
          </div>
        </div>
      </div>
    </section>
  )
}
