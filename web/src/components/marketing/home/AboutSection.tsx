import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { diferenciais } from './home-data'

/* ════════════════════════════════════════════════════════
    SOBRE A DRA. — Foto + Bio profissional
════════════════════════════════════════════════════════ */
export function AboutSection() {
  return (
    <section
      id="sobre"
      className="py-24 relative overflow-hidden bg-theme-blue transition-colors duration-300"
      aria-labelledby="sobre-heading"
    >
      <div className="aurora-light" aria-hidden />
      <div className="sobre-light-content relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

          {/* ── Foto da Dra. ──────────────────────────────────── */}
          <div className="relative flex justify-center lg:justify-start order-2 lg:order-1">

            {/* Decoração: retângulo navy atrás da foto */}
            <div
              className="sobre-deco-bg absolute -bottom-6 -left-6 w-3/4 h-4/5 rounded-2xl hidden lg:block"
              style={{ background: '#EEF3FA', border: '1px solid #D4E2F5' }}
              aria-hidden
            />

            {/* Foto — slot para imagem real */}
            <div
              className="relative z-10 w-full max-w-sm lg:max-w-none rounded-2xl overflow-hidden"
              style={{
                boxShadow: '0 20px 60px rgba(26,58,107,0.15), 0 4px 16px rgba(26,58,107,0.08)',
                border: '3px solid rgba(200,169,122,0.2)',
                aspectRatio: '3/4',
              }}
            >
              {/* Foto do Dr. Anderson — jaleco, clima clínico e acolhedor */}
              <Image
                src="/images/dr-anderson-jaleco.jpg"
                alt="Dr. Anderson de Castro Vieira"
                fill
                className="object-cover object-top"
                sizes="(max-width: 1024px) 400px, 500px"
              />

              {/* Badge dourado — CRM */}
              <div
                className="absolute bottom-5 left-5 right-5 rounded-xl px-4 py-3 flex items-center gap-3"
                style={{
                  background: 'rgba(12,30,61,0.88)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(200,169,122,0.25)',
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(200,169,122,0.15)' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="#C8A97A" strokeWidth="1.8" aria-hidden>
                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: '#C8A97A' }}>CRMV-ES 0839</p>
                  <p className="text-xs" style={{ color: 'rgba(200,225,255,0.6)' }}>Nefrologia &amp; Urologia Veterinária</p>
                </div>
              </div>
            </div>
          </div>

          {/* ── Bio profissional ──────────────────────────────── */}
          <div className="order-1 lg:order-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: '#1A3A6B' }}>
              Conheça o especialista
            </p>
            <div className="section-divider mb-5" style={{ margin: '0 0 1.25rem 0' }} />
            <h2
              id="sobre-heading"
              className="font-display text-3xl sm:text-4xl font-bold mb-1"
              style={{ color: '#0D1F3C' }}
            >
              Dr. Anderson de Castro Vieira
            </h2>
            <p className="text-sm font-medium mb-5" style={{ color: '#7A9BC8' }}>
              Médico Veterinário · CRMV-ES 0839 · Especialista em Nefrologia e Urologia Veterinária
            </p>
            <p className="text-base leading-relaxed mb-4" style={{ color: '#4F72A6' }}>
              Graduado em <strong style={{ color: '#1A3A6B' }}>Medicina Veterinária pela Universidade Vila Velha (UVV)</strong> em 2005,
              atua na área de nefrologia e urologia veterinária desde <strong style={{ color: '#1A3A6B' }}>2006</strong> — mais de
              18 anos dedicados ao diagnóstico e tratamento de doenças renais e urológicas em cães e gatos.
            </p>
            <p className="text-base leading-relaxed mb-8" style={{ color: '#4F72A6' }}>
              Fundador do <strong style={{ color: '#1A3A6B' }}>Lab Evolution</strong>, plataforma digital que une tecnologia,
              inteligência artificial e empatia clínica para oferecer ao tutor um acompanhamento contínuo e
              transparente da saúde do seu animal.
            </p>

            {/* Formação acadêmica */}
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] mb-4" style={{ color: '#1A3A6B' }}>
                Formação
              </p>
              <ul className="space-y-3">
                {[
                  { titulo: 'Graduação em Medicina Veterinária', inst: 'Universidade Vila Velha — UVV, 2005' },
                  { titulo: 'Pós-Graduação em Medicina Intensiva e Emergência de Pequenos Animais', inst: 'Universidade Federal do Semi Árido — UFERSA' },
                  { titulo: 'Pós-Graduação em Nefrologia e Urologia', inst: 'Unileya' },
                  { titulo: 'Pós-Graduação em Videocirurgia', inst: 'UFAPE — Universidade Federal do Agreste de Pernambuco' },
                ].map((item) => (
                  <li key={item.titulo} className="flex items-start gap-3">
                    <div
                      className="check-icon-bg w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: '#EEF3FA' }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="#1A3A6B" strokeWidth="2.5" aria-hidden>
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-sm font-semibold block" style={{ color: '#0D1F3C' }}>{item.titulo}</span>
                      <span className="text-xs" style={{ color: '#7A9BC8' }}>{item.inst}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Diferenciais compactos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              {diferenciais.slice(0, 4).map(({ text, icon: Icon }) => (
                <div
                  key={text}
                  className="flex items-start gap-3 p-3 rounded-xl card-clinical group"
                >
                  <div
                    className="diff-icon-bg w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{ background: '#EEF3FA', color: '#1A3A6B' }}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden />
                  </div>
                  <span className="text-xs font-medium" style={{ color: '#2B4A7A' }}>{text}</span>
                </div>
              ))}
            </div>

            <Link
              href="/lab"
              className="inline-flex items-center gap-2 text-sm font-semibold transition-all duration-200 hover:gap-3"
              style={{ color: '#1A3A6B' }}
            >
              Conhecer o Lab Evolution
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
