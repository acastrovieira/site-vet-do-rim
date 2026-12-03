import { FlaskConical, Microscope, HeartPulse, BookOpen, BarChart3, Shield, Award, Phone } from 'lucide-react'

/**
 * Dados da home (ITER-006, AC10): JSON-LD da organização e listas das seções.
 * Movidos sem edição de `src/app/page.tsx`; o elemento <script> do JSON-LD
 * continua em `page.tsx`. Os pares `accentColor`/`accentBg` mantêm o formato
 * lido por iter005-contraste-dourado.test.ts.
 */
export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'VeterinaryCare',
  name: 'Vet do Rim',
  url: 'https://vetdorim.com.br',
  description: 'Especialistas em nefrologia e urologia veterinária avançada.',
  medicalSpecialty: 'Nephrology',
  sameAs: ['https://instagram.com/vetdorim'],
}

export const especialidades = [
  {
    icon: FlaskConical,
    title: 'Nefrologia Veterinária',
    description:
      'Diagnóstico e manejo clínico de doenças renais agudas e crônicas em cães e gatos, com estadiamento IRIS e protocolos baseados em evidências.',
    color: '#1A3A6B',
    bg: '#EEF3FA',
  },
  {
    icon: Microscope,
    title: 'Urologia Veterinária',
    description:
      'Avaliação e tratamento de urolitíase, cistite, obstrução uretral e anomalias do trato urinário com abordagem minimamente invasiva.',
    color: '#0068BF',
    bg: '#EDF6FF',
  },
  {
    icon: HeartPulse,
    title: 'Cuidados Paliativos Renais',
    description:
      'Suporte de qualidade de vida, nutrição renal especializada e fluidoterapia adaptada para pacientes em estadio avançado.',
    color: '#7C3D4E',
    bg: '#FBF0F3',
  },
  {
    icon: BarChart3,
    title: 'Lab Evolution (IA)',
    description:
      'Plataforma digital com dashboards clínicos, acompanhamento longitudinal de biomarcadores renais e assistência por inteligência artificial.',
    color: '#2B4A7A',
    bg: '#EBF1FC',
  },
]

export const diferenciais = [
  { text: 'Laudos com interpretação clínica detalhada', icon: Shield },
  { text: 'Condutas apoiadas por diretrizes e literatura veterinária', icon: Award },
  { text: 'Comunicação humanizada com tutores', icon: HeartPulse },
  { text: 'Dashboard digital de acompanhamento', icon: BarChart3 },
  { text: 'Educação continuada para vets parceiros', icon: BookOpen },
  { text: 'Telemedicina veterinária especializada', icon: Phone },
]

export const artigosFeatured = [
  {
    slug: 'estadiamento-iris-doenca-renal-cronica',
    title: 'Estadiamento IRIS na DRC: guia prático para a clínica veterinária',
    excerpt:
      'O sistema IRIS é a referência mundial para estadiar a Doença Renal Crônica em cães e gatos. Entenda como aplicar na prática clínica.',
    categoria: 'Nefrologia',
    leitura: '8 min',
    icon: FlaskConical,
    accentColor: '#1A3A6B',
    accentBg: '#EEF3FA',
  },
  {
    slug: 'taxa-filtracao-glomerular-veterinaria',
    title: 'TFG, creatinina e SDMA: o que cada marcador realmente informa',
    excerpt:
      'Creatinina e SDMA ajudam na avaliação renal, mas não calculam diretamente a TFG. Entenda os limites.',
    categoria: 'Diagnóstico',
    leitura: '6 min',
    icon: Microscope,
    accentColor: '#0068BF',
    accentBg: '#EDF6FF',
  },
  {
    slug: 'manejo-nutricional-doenca-renal',
    title: 'Nutrição na Doença Renal Crônica: o que a evidência diz em 2025',
    excerpt:
      'Restrição de fósforo, proteína adequada e hidratação. Um guia completo sobre manejo nutricional renal baseado em evidências.',
    categoria: 'Nutrição',
    leitura: '12 min',
    icon: BookOpen,
    accentColor: '#6B5318',
    accentBg: '#FAF7F2',
  },
]
