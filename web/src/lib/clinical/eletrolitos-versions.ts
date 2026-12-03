/**
 * @file eletrolitos-versions.ts
 * Versões do motor da Reposição Eletrolítica (HOMOL-001, AC11; plano de revalidação §4 e §6).
 *
 * `eletrolitos-1.0.0` é a primeira versão homologável (nenhuma anterior foi homologada). Mudar
 * fórmula, tabela, coeficiente, limite, faixa, fonte, aviso ou arredondamento exige nova
 * `engineVersion` (um teste congela estes valores). `sourceSetVersion` fica `PENDENTE` até o
 * dono completar e marcar a conferência das fontes (`docs/clinical/eletrolitos/02-registro-de-fontes.md`).
 */
export const ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.0.0'
export const ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'
