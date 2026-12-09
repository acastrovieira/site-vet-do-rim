import { getCategoryForLabKey, type HemogramaKey } from './reference-values.ts'

/**
 * Formato comum do export de resultados laboratoriais (CSV e XLSX).
 *
 * Módulo puro: tipos e rótulos movidos sem edição de `api/lab/export/route.ts`
 * (ITER-006, AC9). Acesso a dados, autorização e cota ficam na rota.
 */

// ──────────────────────────────────────────────────────────────
// Tipos
// ──────────────────────────────────────────────────────────────

export type ExamItem = {
  parametro: string
  categoria: string
  valor: number | null
  unidade: string | null
  ref_min: number | null
  ref_max: number | null
  status_ref: string | null
  data_coleta: string | null
  /** Rótulo de exibição do `/lab`, já mapeado na rota; não é o valor gravado (REL-FIX-062). */
  especie: string
  extracted_at: string
  laudos_pdf: {
    nome_arquivo: string
    laboratorio: string | null
    tipo_exame: string
  } | null
}

export function categoryKey(key: HemogramaKey) {
  const category = getCategoryForLabKey(key)
  if (category === 'Série Vermelha') return 'serie_vermelha'
  if (category === 'Série Branca') return 'serie_branca'
  if (category === 'Plaquetas') return 'plaquetas'
  if (category === 'Bioquímica Hepática') return 'bioquimica_hepatica'
  return 'bioquimica_renal'
}

// ──────────────────────────────────────────────────────────────
// Labels de parâmetros em português
// ──────────────────────────────────────────────────────────────
export const PARAM_LABELS: Record<string, string> = {
  hemacias: 'Hemácias',
  hemoglobina: 'Hemoglobina',
  hematocrito: 'Hematócrito',
  vcm: 'VCM',
  hcm: 'HCM',
  chcm: 'CHCM',
  rdw: 'RDW',
  leucocitos_totais: 'Leucócitos Totais',
  neutrofilos_segmentados: 'Neutrófilos Segmentados',
  neutrofilos_bastoes: 'Bastonetes',
  linfocitos: 'Linfócitos',
  monocitos: 'Monócitos',
  eosinofilos: 'Eosinófilos',
  basofilos: 'Basófilos',
  plaquetas_contagem: 'Plaquetas',
  plaquetas_vpm: 'VPM (Plaquetas)',
  ureia: 'Uréia',
  creatinina: 'Creatinina',
  alt_tgp: 'ALT (TGP)',
  ast_tgo: 'AST (TGO)',
  fosforo: 'Fósforo',
  potassio: 'Potássio',
  sodio: 'Sódio',
  albumina: 'Albumina',
  proteina_total: 'Proteína Total',
}

export const CATEGORIA_LABELS: Record<string, string> = {
  serie_vermelha: 'Série Vermelha',
  serie_branca: 'Série Branca',
  plaquetas: 'Plaquetas',
  bioquimica_renal: 'Bioquímica Renal',
  bioquimica_hepatica: 'Bioquímica Hepática',
}

export const STATUS_LABELS: Record<string, string> = {
  normal: 'Normal',
  alto: 'Elevado',
  baixo: 'Reduzido',
  indisponivel: '—',
}
