/**
 * @file eletrolitos-produtos.ts
 * Catálogo versionado de produtos, soluções e faixas de digitação da Reposição Eletrolítica
 * (HOMOL-001.2, motor `eletrolitos-1.2.0`). Só dados e conversões puras: sem React, sem DOM, sem
 * rede, sem armazenamento.
 *
 * Cada valor TRANSCREVE o material do dono de 2026-12-03
 * (`docs/clinical/eletrolitos/material-do-dono-2026-12-03-complementos-e-fontes.md`, itens 1 a 5,
 * adotados na resposta 1 aos pontos em aberto) e as respostas posteriores do dono. Fonte e
 * conferência de cada valor: `02-registro-de-fontes.md` e `06-matriz-rastreabilidade.md` ("DECLARADA
 * pelo dono (respostas de 2026-12-03); marcação formal PENDENTE"). Nenhum valor foi criado por
 * agente (Artigo IV).
 *
 * FICAM DE FORA, por referência incompleta (pergunta 1 da HOMOL-001.2; "não coloque se não tiver
 * claro"): o fator de cálcio elementar do cloreto de cálcio 10% e a solução Plasma-Lyte 148 por
 * marca. Um teste de ausência impede que entrem sem a referência.
 */
import { decimalDoNumero, dividirTruncado, multiplicar, type DecimalExato } from './decimal-exato.ts'

/** Data do material do dono que deu origem a estes valores. */
export const ELETROLITOS_PRODUTOS_DATA = '2026-12-03'

// ─── ELE-K-09: soluções-base com o K⁺ da bolsa original (material §1; resposta 3) ─────────────

export type SolucaoBase = {
  readonly id: string
  /** Nome e apresentação, na redação do material. */
  readonly rotulo: string
  /** K⁺ da bolsa ORIGINAL, antes de qualquer adição (mEq/L). */
  readonly kMeqL: number
  /** Texto que a escolha escreve no campo de K⁺ do fluido-base (vírgula decimal). */
  readonly textoDoCampo: string
  /** Fonte declarada pelo dono (material §1), literal. */
  readonly fonte: string
}

/**
 * ELE-K-09. Escolher uma solução só PREENCHE o campo de K⁺ do fluido-base; o motor recebe só o
 * número (AC2 c). Digitar um fluido fora da lista continua possível (decisão do dono, AC2 d).
 */
export const SOLUCOES_BASE: readonly SolucaoBase[] = [
  { id: 'cloreto_sodio_0_9', rotulo: 'Cloreto de sódio 0,9% (Fresenius Kabi Brasil)', kMeqL: 0, textoDoCampo: '0', fonte: 'Bula brasileira. A composição contém NaCl e água para injetáveis.' },
  { id: 'glicose_5', rotulo: 'Glicose 5% em água (Fresenius Kabi Brasil)', kMeqL: 0, textoDoCampo: '0', fonte: 'Bula profissional brasileira.' },
  { id: 'glicofisiologica', rotulo: 'Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil)', kMeqL: 0, textoDoCampo: '0', fonte: 'Bula brasileira dessa combinação específica.' },
  { id: 'ringer_simples', rotulo: 'Ringer simples (Fresenius Kabi Brasil)', kMeqL: 4.0, textoDoCampo: '4,0', fonte: 'Bula profissional brasileira, composição eletrolítica.' },
  { id: 'ringer_lactato', rotulo: 'Ringer com lactato (Fresenius Kabi Brasil)', kMeqL: 4.0, textoDoCampo: '4,0', fonte: 'Bula brasileira, composição eletrolítica.' },
]

/** Solução da lista pelo id; `null` se não existe (opção vazia "Escolha" ou valor fora da lista). */
export function solucaoBasePorId(id: string | null | undefined): SolucaoBase | null {
  return SOLUCOES_BASE.find((s) => s.id === id) ?? null
}

// ─── ELE-P-06/07: fosfato de potássio VMG (material §2; resposta 4: "não conheço outro produto") ──

/**
 * Duas constantes NOMEADAS COM A UNIDADE, de propósito separadas (armadilha do material §2: "A
 * inscrição '2 mEq/mL' da ampola não deve alimentar o campo de mmol/mL").
 */
export const FOSFATO_PRODUTOS = {
  fosfato_potassio_vmg: {
    rotulo: 'Fosfato de potássio VMG (sais monobásico e dibásico)',
    /** mmol de FOSFATO por mL (1,1 mmol de fósforo/mL; um átomo de fósforo por unidade de fosfato). */
    fosfatoMmolPorMl: 1.1,
    /** mEq de POTÁSSIO por mL (inscrição "2 mEq/mL" da ampola). Nunca entra no cálculo do volume. */
    potassioMeqPorMl: 2,
    fonte: 'Bula profissional do fosfato de potássio VMG, composto pelos sais monobásico e dibásico: por mL, 1,1 mmol de fósforo e 2 mEq de K⁺.',
  },
} as const

export type FosfatoProduto = keyof typeof FOSFATO_PRODUTOS

export function isFosfatoProduto(value: unknown): value is FosfatoProduto {
  return typeof value === 'string' && Object.hasOwn(FOSFATO_PRODUTOS, value)
}

// ─── ELE-CA-07: cálcio elementar (material §3; resposta 6: volume exato) ─────────────────────

/**
 * mg de Ca elementar por mL. Só o gluconato de cálcio 10% (rótulo: 9,3 mg, equivalentes a
 * 0,465 mEq/mL; o mEq/mL não é saída). O cloreto fica OCULTO até a referência completa (AC6).
 */
export const CALCIO_ELEMENTAR_MG_POR_ML: { readonly gluconato_10: number } = { gluconato_10: 9.3 }

// ─── ELE-HC-06: NaHCO₃ 8,4% (material §4; resposta 7: "bicarbonato sempre 8,4%") ────────────

/** mEq de HCO₃⁻ por mL da solução a 8,4% (bula: 1.000 mEq/L ÷ 1.000 mL/L; manual da SES-DF). */
export const NAHCO3_8_4_MEQ_POR_ML = 1

// ─── ELE-GER-05: faixas de digitação com confirmação (material §5; respostas 1 a 3) ──────────

export type FaixaDeDigitacao = {
  readonly min: number
  readonly max: number
  /** Faixa e aparelho na redação do material (exibidos no pedido de conferência). */
  readonly descricao: string
}

/**
 * Mínimo e máximo DOCUMENTADOS (limites incluídos, `[DECISÃO DE DESENHO @po]` 11). Fora deles a
 * tela pede conferência e só calcula com a confirmação marcada; o valor confirmado não muda o
 * resultado do motor. Não são limites clínicos: o motor não conhece estas faixas. O K⁺ do
 * fluido-base NÃO tem faixa desde a `eletrolitos-1.2.2` (decisão do dono de 2026-12-04, revogação 3).
 */
export const FAIXAS_DE_DIGITACAO = {
  baseExcess: { min: -30, max: 30, descricao: '−30 a +30 mEq/L, no Abbott i-STAT CG8+' },
  caIonizado: { min: 0.25, max: 2.5, descricao: '0,25 a 2,50 mmol/L, no i-STAT CG8+' },
  fosforoSerico: { min: 0.2, max: 16.1, descricao: '0,2 a 16,1 mg/dL, no IDEXX Catalyst Dx' },
} as const satisfies Record<string, FaixaDeDigitacao>

export type CampoComFaixa = keyof typeof FAIXAS_DE_DIGITACAO

// ─── Conversões exatas (truncadas; resposta 6 do dono) ──────────────────────────────────────

const d = decimalDoNumero

/** mL de produto = mmol de fosfato ÷ mmol/mL (AC3), truncado em `casas`. */
export function fosfatoMl(mmol: DecimalExato, produto: FosfatoProduto, casas: number): DecimalExato {
  return dividirTruncado(mmol, d(FOSFATO_PRODUTOS[produto].fosfatoMmolPorMl), casas)
}

/** mEq de K⁺ = (mmol ÷ mmol/mL) × mEq/mL (AC4), sobre o volume exato, truncado em `casas`. */
export function fosfatoPotassioMeq(mmol: DecimalExato, produto: FosfatoProduto, casas: number): DecimalExato {
  const p = FOSFATO_PRODUTOS[produto]
  return dividirTruncado(multiplicar(mmol, d(p.potassioMeqPorMl)), d(p.fosfatoMmolPorMl), casas)
}

/** mL de NaHCO₃ 8,4% = mEq ÷ 1 mEq/mL (AC7), truncado em `casas`. */
export function nahco3Ml(meq: DecimalExato, casas: number): DecimalExato {
  return dividirTruncado(meq, d(NAHCO3_8_4_MEQ_POR_ML), casas)
}

/** mg de Ca elementar = volume EXATO (mL) × mg/mL (AC5), truncado em `casas`. */
export function calcioElementarMg(volumeExatoMl: DecimalExato, casas: number): DecimalExato {
  return dividirTruncado(multiplicar(volumeExatoMl, d(CALCIO_ELEMENTAR_MG_POR_ML.gluconato_10)), d(1), casas)
}
