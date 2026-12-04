/**
 * @file eletrolitos-versions.ts
 * Versões do motor da Reposição Eletrolítica (HOMOL-001, AC11; plano de revalidação §4 e §6).
 *
 * Histórico (01 §0):
 * - `eletrolitos-1.0.0`: rascunho, nunca assinado nem publicado.
 * - `eletrolitos-1.1.0` (decisão do @po, 2026-12-03): veredito do teto em decimal exato
 *   (CLIN-ELE-01), leitura sem perda (PARSE-ELE-01) e as respostas finais do dono (aviso > 60 mEq/L
 *   sobre o K total, BE com sinal e total do bicarbonato, cálcio em mmol/L com volume truncado,
 *   seletores obrigatórios, novo texto do teto, aviso de responsabilidade). **Nunca assinada.**
 * - `eletrolitos-1.2.0` (HOMOL-001.2, decisão do @po, 2026-12-04): complementos com o dado do dono
 *   (lista de soluções-base com K⁺, fosfato VMG em mL e mL/h com diluição informada pelo usuário,
 *   K⁺ do fosfato no teto do potássio, cálcio elementar do gluconato, NaHCO₃ 8,4% em mL, faixas de
 *   digitação com confirmação, BE com uma casa, `TXT-P-02` novo, tempo de infusão do cálcio e saída
 *   do `TXT-CA-07`). **Nunca assinada** (substituída pela 1.2.1 antes da assinatura).
 * - `eletrolitos-1.2.1` (HOMOL-001.2, `*apply-qa-fixes`, 2026-12-04; DIL-ELE-01 do QA gate): a
 *   diluição com o diluente no comando monta o volume final EXATO no motor (volume exato da dose +
 *   diluente), em vez de receber o volume final truncado em 2 casas; diluente 0 = sem diluição
 *   (resposta do dono "1 sim", 2026-12-04). Muda a entrada do motor e o veredito de um caso antes
 *   recusado (diluente 0 com dose sem decimal exato); nenhum valor esperado dos 88 + 63 golden muda.
 *   Aprovação dos textos e assinatura dos casos declaradas pelo dono em 2026-12-04 ("Aprovado o
 *   texto por mim e assinado os casos"; HOMOL-001.2, AC22); substituída pela 1.2.2 antes de ir ao ar.
 *   Sem marcação formal (sem `assinado: true` nem identificação).
 * - `eletrolitos-1.2.2` (HOMOL-001.2, decisão de desenho 15 do @po, 2026-12-04; revogação 3): o
 *   K⁺ do fluido-base deixa de ter faixa de conferência (decisão do dono de 2026-12-04: "Não precisa
 *   de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio
 *   nela"). Sai a regra do leitor (`ELE-GER-05` para esse campo), sai o texto que pedia a conferência e muda o
 *   esperado do golden candidato ELE-G-F08; nenhum valor do motor muda, nenhuma regra clínica nova.
 *   Versão a confirmar pelo dono (diferença em relação à 1.2.1) e a submeter ao gate final.
 *
 * Toda mudança de regra, veredito, fórmula, tabela, coeficiente, limite, faixa, fonte, aviso,
 * texto clínico ou arredondamento exige nova `engineVersion` antes da assinatura (um teste congela
 * estes valores). `sourceSetVersion` fica `PENDENTE` até o dono completar e marcar a conferência das
 * fontes (`docs/clinical/eletrolitos/02-registro-de-fontes.md`).
 */
export const ELETROLITOS_ENGINE_VERSION = 'eletrolitos-1.2.2'
export const ELETROLITOS_SOURCE_SET_VERSION = 'eletrolitos-fontes-PENDENTE'

/**
 * Versões anteriores, nenhuma com assinatura formal (01 §0). A `eletrolitos-1.2.1` tem aprovação dos
 * textos e assinatura dos casos declaradas pelo dono em 2026-12-04; substituída pela 1.2.2 antes de
 * ir ao ar.
 */
export const ELETROLITOS_VERSOES_ANTERIORES = ['eletrolitos-1.0.0', 'eletrolitos-1.1.0', 'eletrolitos-1.2.0', 'eletrolitos-1.2.1'] as const
