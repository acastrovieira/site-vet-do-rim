import type { Metadata } from 'next'
import Link from 'next/link'
import { Header } from '@/components/marketing/Header'
import { Footer } from '@/components/marketing/Footer'
import { Activity, ChevronRight, Lock, FlaskConical, Droplets, TestTube, Scale, UtensilsCrossed, Zap } from 'lucide-react'


export const metadata: Metadata = {
  title: 'Ferramentas Clínicas — Nefrologia Veterinária',
  description:
    'Ferramentas de nefrologia veterinária: calculadoras públicas, recursos freemium e ferramentas profissionais com login veterinário para cães e gatos.',
  keywords: [
    'ferramentas nefrologia veterinária',
    'estadiamento IRIS DRC',
    'injúria renal aguda cão gato',
    'doença renal crônica cão gato',
    'fluidoterapia veterinária',
    'ferramenta gratuita veterinária',
  ],
  alternates: { canonical: '/ferramentas' },
}

const activeTools = [
  {
    href: '/ferramentas/estadiamento-iris',
    icon: Activity,
    title: 'Estadiamento IRIS da DRC',
    subtitle: 'Doença Renal Crônica',
    description:
      'Compare marcadores com as faixas IRIS 2026 após diagnóstico de DRC. Inclui subestadiamento por UPC e pressão arterial.',
    tags: ['IRIS 2026', 'Proteinúria', 'Pressão arterial', 'Estadiamento'],
    iconBg: 'bg-gold-50',
    iconColor: 'text-gold-500',
    access: 'Sem cadastro',
    cta: 'Acessar ferramenta',
  },
  {
    href: '/ferramentas/injuria-renal-aguda',
    icon: Zap,
    title: 'Classificação de Injúria Renal Aguda',
    subtitle: 'IRIS AKI 2026 · Classificação por Grau',
    description:
      'Compare creatinina e débito urinário com a classificação IRIS AKI 2026 (Graus I–V). O resultado é apoio educacional e requer correlação com a avaliação clínica.',
    tags: ['IRIS AKI 2026', 'Débito urinário', 'Oligúria', 'Urgência renal'],
    iconBg: 'bg-red-50',
    iconColor: 'text-red-500',
    access: 'Login vet',
    cta: 'Entrar para acessar',
  },
  {
    href: '/ferramentas/planilha-laboratorial',
    icon: FlaskConical,
    title: 'Planilha Laboratorial',
    subtitle: 'Acompanhamento Evolutivo',
    description:
      'Cadastre pacientes e acompanhe a evolução dos exames laboratoriais com planilha visual interativa. Insira dados manualmente e exporte em PDF gratuitamente.',
    tags: ['Hemograma', 'Bioquímica', 'Urinálise', 'PDF Gratuito'],
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-500',
    access: 'Freemium',
    cta: 'Acessar ferramenta',
  },
  {
    href: '/ferramentas/fluidoterapia',
    icon: Droplets,
    title: 'Calculadora de Fluidoterapia',
    subtitle: 'Manutenção, Déficit e Ressuscitação',
    description:
      'Temporariamente indisponível enquanto fases, unidades e limites passam por revisão clínica independente.',
    tags: ['Revisão clínica', 'Unidades', 'Golden cases', 'Segurança'],
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-500',
    access: 'Em revisão',
    cta: 'Ver status',
  },
  {
    href: '/ferramentas/reposicao-eletrolitica',
    icon: TestTube,
    title: 'Reposição Eletrolítica',
    subtitle: 'K⁺ · HCO₃⁻ · Ca²⁺ · PO₄³⁻ · Mg²⁺',
    description:
      'Temporariamente indisponível enquanto fórmulas, produtos, unidades e limites passam por revisão clínica independente.',
    tags: ['Revisão clínica', 'Análise dimensional', 'Monitoramento', 'Segurança'],
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-500',
    access: 'Em revisão',
    cta: 'Ver status',
  },
  {
    href: '/ferramentas/controle-de-peso',
    icon: Scale,
    title: 'Controle de Peso',
    subtitle: 'Histórico Evolutivo · ECC',
    description:
      'Registre e acompanhe a evolução do peso corporal e do Escore de Condição Corporal (ECC) do paciente. Histórico visual com gráfico e exportação CSV gratuita. Sem cadastro necessário.',
    tags: ['Peso corporal', 'ECC WSAVA', 'Histórico', 'CSV Gratuito'],
    iconBg: 'bg-teal-50',
    iconColor: 'text-teal-600',
    access: 'Sem cadastro',
    cta: 'Acessar ferramenta',
  },
  {
    href: '/ferramentas/dieta-renal',
    icon: UtensilsCrossed,
    title: 'Dieta Terapêutica Renal',
    subtitle: 'Royal Canin · Hill\'s · Premier · Vet Life',
    description:
      'Temporariamente indisponível enquanto tabelas por produto, ingestão e critérios clínicos passam por revisão independente.',
    tags: ['Revisão clínica', 'Catálogo versionado', 'ECC e MCS', 'Segurança'],
    iconBg: 'bg-orange-50',
    iconColor: 'text-orange-500',
    access: 'Em revisão',
    cta: 'Ver status',
  },
]

export default function FerramentasPage() {
  return (
    <>
      <Header />
      <main id="main-content" className="min-h-screen pt-24 pb-20">
        {/* Hero */}
        <section className="mx-auto max-w-3xl px-4 sm:px-6 text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-400/10 border border-gold-400/20 text-xs font-semibold text-gold-700 dark:text-gold-400 mb-5">
            <Activity className="h-3.5 w-3.5" aria-hidden />
            Ferramentas clínicas
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white tracking-tight text-gradient-brand dark:text-gradient-gold mb-4">
            Ferramentas de Nefrologia
          </h1>
          <p className="text-lg text-slate-500 dark:text-science-200 leading-relaxed max-w-2xl mx-auto">
            Calculadoras e modelos clínicos com fontes identificadas, incluindo as diretrizes{' '}
            <strong className="text-slate-900 dark:text-white">IRIS 2026</strong>, para apoio ao
            estadiamento renal em cães e gatos. Algumas ferramentas são públicas;
            recursos ainda não homologados permanecem indisponíveis durante a revisão clínica.
          </p>
        </section>

        {/* Ferramentas ativas */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {activeTools.map((tool) => {
              const Icon = tool.icon
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group flex flex-col glass-card p-6 rounded-2xl hover:border-gold-400/30 transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="flex items-start justify-between mb-5">
                    <div className={`p-2.5 rounded-xl ${tool.iconBg} bg-opacity-10 border border-white/5`}>
                      <Icon className={`h-5 w-5 ${tool.iconColor}`} strokeWidth={1.75} aria-hidden />
                    </div>
                    {tool.access === 'Freemium' ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-gold-400/10 text-gold-700 dark:text-gold-400 border border-gold-400/20">
                        Freemium
                      </span>
                    ) : tool.access === 'Login vet' ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-400/10 border border-sky-400/20 text-sky-700 dark:text-sky-300">
                        Login vet
                      </span>
                    ) : tool.access === 'Em revisão' ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-800 dark:text-amber-300">
                        Em revisão
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-400/10 border border-emerald-400/20 text-emerald-800 dark:text-emerald-300">
                        Sem cadastro
                      </span>
                    )}
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight mb-1 group-hover:text-gold-700 dark:group-hover:text-gold-400 transition-colors">
                    {tool.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-science-500 font-semibold uppercase tracking-wider mb-3">
                    {tool.subtitle}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-science-200 leading-relaxed flex-1 mb-5">
                    {tool.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {tool.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] px-2 py-0.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-md text-slate-600 dark:text-science-200 font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 text-sm font-semibold text-gold-700 dark:text-gold-400 group-hover:gap-2 transition-all duration-200">
                    {tool.cta}
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </div>
                </Link>
              )
            })}
          </div>

          {/* Card em breve — sem interatividade, Server Component safe */}
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/20 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 shrink-0">
              <Lock className="h-5 w-5 text-slate-500 dark:text-science-500" strokeWidth={1.75} aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">Portal do Tutor</h2>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-science-200">
                  Em breve
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-science-200">
                Acompanhamento longitudinal de biomarcadores renais e comunicação com o veterinário.
                Disponível mediante convite do seu veterinário.
              </p>
            </div>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="mx-auto max-w-3xl px-4 sm:px-6 mt-16 text-center">
          <p className="text-science-500 text-sm leading-relaxed">
            Ferramentas baseadas nas diretrizes{' '}
            <a
              href="https://www.iris-kidney.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-700 dark:text-gold-400 font-semibold hover:underline"
            >
              IRIS 2026
            </a>
            . Caráter exclusivamente educacional e de suporte clínico.
            Não substituem a avaliação veterinária presencial.
          </p>
        </section>
      </main>
      <Footer />
    </>
  )
}
