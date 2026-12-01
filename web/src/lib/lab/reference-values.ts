/**
 * Metadados dos parâmetros laboratoriais (chave, rótulo e categoria).
 *
 * Este arquivo NÃO contém faixas de referência. O catálogo legado
 * (`CANINE_REF`/`FELINE_REF`), sem proveniência, foi removido na story
 * ITER-001 por decisão clínica D1 (2026-12-01): nenhuma faixa fixa aprovada;
 * vale somente a faixa impressa no próprio laudo. Faixas com fonte ficam na
 * biblioteca versionada em `clinical-references/`, ainda em rascunho e sem
 * consumidor. Não reintroduzir números aqui sem nova decisão registrada.
 */

export interface LabParameterMetadata {
  label: string
  /** Categoria clínica para agrupamento na tabela */
  category: LabCategory
}

export type LabCategory =
  | 'Série Vermelha'
  | 'Série Branca'
  | 'Plaquetas'
  | 'Bioquímica Renal'
  | 'Bioquímica Hepática'

export type SupportedReferenceSpecies = 'canino' | 'felino'

/** Chaves do schema resultado_ia que contêm valores numéricos */
export type HemogramaKey =
  // série vermelha
  | 'hemacias' | 'hemoglobina' | 'hematocrito' | 'vcm' | 'hcm' | 'chcm' | 'rdw'
  // série branca
  | 'leucocitos_totais' | 'neutrofilos_segmentados' | 'neutrofilos_bastoes'
  | 'linfocitos' | 'monocitos' | 'eosinofilos' | 'basofilos'
  // plaquetas
  | 'plaquetas_contagem' | 'plaquetas_vpm'
  // bioquímica
  | 'ureia' | 'creatinina' | 'alt_tgp' | 'ast_tgo'
  | 'fosforo' | 'potassio' | 'sodio' | 'albumina' | 'proteina_total'

/**
 * Rótulo e categoria de cada parâmetro. Não há faixa de normalidade aqui:
 * a classificação usa somente a faixa impressa no próprio laudo
 * (`canonical-observation.ts`).
 */
export const LAB_PARAMETER_METADATA: Record<HemogramaKey, LabParameterMetadata> = {
  // Série Vermelha
  hemacias: { label: 'Hemácias', category: 'Série Vermelha' },
  hemoglobina: { label: 'Hemoglobina', category: 'Série Vermelha' },
  hematocrito: { label: 'Hematócrito', category: 'Série Vermelha' },
  vcm: { label: 'VCM', category: 'Série Vermelha' },
  hcm: { label: 'HCM', category: 'Série Vermelha' },
  chcm: { label: 'CHCM', category: 'Série Vermelha' },
  rdw: { label: 'RDW', category: 'Série Vermelha' },
  // Série Branca
  leucocitos_totais: { label: 'Leucócitos totais', category: 'Série Branca' },
  neutrofilos_segmentados: { label: 'Neutrófilos segm.', category: 'Série Branca' },
  neutrofilos_bastoes: { label: 'Bastonetes', category: 'Série Branca' },
  linfocitos: { label: 'Linfócitos', category: 'Série Branca' },
  monocitos: { label: 'Monócitos', category: 'Série Branca' },
  eosinofilos: { label: 'Eosinófilos', category: 'Série Branca' },
  basofilos: { label: 'Basófilos', category: 'Série Branca' },
  // Plaquetas
  plaquetas_contagem: { label: 'Plaquetas', category: 'Plaquetas' },
  plaquetas_vpm: { label: 'VPM', category: 'Plaquetas' },
  // Bioquímica Renal
  ureia: { label: 'Ureia', category: 'Bioquímica Renal' },
  creatinina: { label: 'Creatinina', category: 'Bioquímica Renal' },
  fosforo: { label: 'Fósforo', category: 'Bioquímica Renal' },
  potassio: { label: 'Potássio', category: 'Bioquímica Renal' },
  sodio: { label: 'Sódio', category: 'Bioquímica Renal' },
  albumina: { label: 'Albumina', category: 'Bioquímica Renal' },
  proteina_total: { label: 'Proteínas totais', category: 'Bioquímica Renal' },
  // Bioquímica Hepática
  alt_tgp: { label: 'ALT (TGP)', category: 'Bioquímica Hepática' },
  ast_tgo: { label: 'AST (TGO)', category: 'Bioquímica Hepática' },
}

/** Resolve somente as espécies atendidas (cão e gato); nunca assume uma por padrão. */
export function resolveReferenceSpecies(
  especie: string,
): SupportedReferenceSpecies | null {
  const lower = especie.toLowerCase().trim()
  if (lower.includes('felino') || lower.includes('gato') || lower.includes('felin') || lower.includes('cat')) {
    return 'felino'
  }
  if (lower.includes('canino') || lower.includes('cão') || lower.includes('cao') || lower.includes('dog')) {
    return 'canino'
  }
  return null
}

/** Metadado de agrupamento, sem selecionar intervalo clínico por espécie. */
export function getCategoryForLabKey(key: HemogramaKey): LabCategory {
  return LAB_PARAMETER_METADATA[key].category
}

/** Ordem das categorias na tabela evolutiva */
export const CATEGORY_ORDER: LabCategory[] = [
  'Bioquímica Renal',
  'Série Vermelha',
  'Série Branca',
  'Plaquetas',
  'Bioquímica Hepática',
]
