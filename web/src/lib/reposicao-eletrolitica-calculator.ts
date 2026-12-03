/**
 * @file reposicao-eletrolitica-calculator.ts
 * Motor novo da Reposição Eletrolítica (`eletrolitos-1.0.0`, HOMOL-001), escrito no caminho
 * antigo (AC17 c). O código antigo inteiro foi movido por `git mv` para
 * `reposicao-eletrolitica-legado.ts` (linha de base congelada, inalcançável por página).
 *
 * B0 (só a movimentação): por enquanto este arquivo exporta apenas as listas do formulário,
 * com os mesmos valores do código antigo (`legado.ts`, `KCL_CONCENTRATIONS` e `BAG_SIZES_ML`),
 * porque o leitor do formulário as importa daqui e nunca do legado (AC16 d). As regras entram
 * no passo B2, conforme `docs/clinical/eletrolitos/01-especificacao-clinica.md`.
 */

// Concentrações de KCl e frascos oferecidos (mesmos valores e rótulos do código antigo, `:28-33`).
export const KCL_CONCENTRATIONS = [
  { label: 'KCl 10% (1,34 mEq/mL)',   value: 1.34 },
  { label: 'KCl 19,1% (2,56 mEq/mL)', value: 2.56 },
] as const

export const BAG_SIZES_ML = [100, 250, 500, 1000] as const
