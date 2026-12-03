/**
 * @file eletrolitos-versions.ts
 * Versões do motor da Reposição Eletrolítica (HOMOL-001, AC11; plano de revalidação §4 e §6).
 *
 * Histórico (01 §0): `eletrolitos-1.0.0` foi rascunho, nunca assinado nem publicado.
 * `eletrolitos-1.1.0` (decisão do @po, 2026-12-03) = veredito do teto em decimal exato
 * (CLIN-ELE-01), leitura sem perda (PARSE-ELE-01) e as respostas finais do dono (aviso > 60 mEq/L
 * sobre o K total, BE com sinal e total do bicarbonato, cálcio em mmol/L com volume truncado,
 * seletores obrigatórios, novo texto do teto, aviso de responsabilidade).
 *
 * Toda mudança de regra, veredito, fórmula, tabela, coeficiente, limite, faixa, fonte, aviso,
 * texto clínico ou arredondamento exige nova `engineVersion` antes da assinatura (um teste congela
 * estes valores). `sourceSetVersion` fica `PENDENTE` até o dono completar e marcar a conferência das
 * fontes (`docs/clinical/eletrolitos/02-registro-de-fontes.md`).
 */
export const ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.1.0'
export const ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'
