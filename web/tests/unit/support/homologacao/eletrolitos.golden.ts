// Golden cases da Reposição Eletrolítica (HOMOL-001, artefato 4; motor `eletrolitos-1.2.2`).
//
// HOMOL-001.2 (AC15 d, AC16): os 88 casos da mãe continuam com os MESMOS valores esperados; todos
// passam à versão nova; os 34 de potássio informam a resposta nova obrigatória "Não" (ELE-K-10); os
// 6 `ok` do bicarbonato ganham o mL da faixa e do total (ELE-HC-06); os 18 `ok` do cálcio trocam o
// aviso de ECG revogado pelo texto de infusão (ELE-CA-08) e os 9 com gluconato ganham o mg de Ca
// elementar (ELE-CA-07). No fim, os golden CANDIDATOS da 1.2.0 (`GOLDEN_CANDIDATOS_1_2`).
//
// Fonte dos valores: a tabela "Golden cases propostos" da story
// `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md`, recalculada pelo @po com as
// regras da "Revisão clínica do dono após conferência das obras (2026-12-03)" e regenerada pelo
// @dev (A-R2) por um script fora do repositório que aplica SÓ essas regras. Nenhum valor foi
// estimado a olho (Artigo IV). O motor novo confere cada caso com igualdade exata
// (`web/tests/unit/homologacao-eletrolitos.test.ts`). Documento legível para assinatura:
// `docs/clinical/eletrolitos/04-golden-cases.md` (mesmos IDs; o teste dos documentos confere).
//
// `assinado: false` em TODOS os casos: só o dono (médico veterinário responsável) troca para
// `true`, junto com a linha assinada no 04 (nome / CRMV / data). Nenhum caso é "homologado" sem
// `assinado: true`, e a Onda D não abre com caso pendente (AC4, AC28).
//
// `bruto` = número devolvido pelo motor, sem arredondar (ponto flutuante na ordem do AC1).
// `exibido` = texto da apresentação com os arredondamentos PROPOSTOS no artefato 1 (a assinar)
// e vírgula decimal. `referencia` = número que o motor NÃO devolve (bloqueio sem dose), só para
// mostrar ao dono por que bloqueou. Sem PII: só números (invariante 7).

export type EntradaPotassio = {
  k: number | null
  w: number | null
  fluidRate: number | null
  bagSize: number | null
  kclConc: number | null
  kFluidoBaseMeqL: number | null
  /** ELE-K-10 (HOMOL-001.2): resposta obrigatória; os 34 da mãe informam "nao". */
  fosfatoK: string | null
  fosfatoTaxaMmolH: number | null
}
export type EntradaBicarbonato = { baseExcessMeqL: number | null; pesoKg: number | null }
export type EntradaCalcio = {
  especie: string | null
  apresentacao: string | null
  caIonizado: number | null
  pesoKg: number | null
  doseMlKg: number | null
}
export type EntradaFosforo = { fosforoSericoMgDl: number | null; pesoKg: number | null }

export type EsperadoBloqueado = { status: 'blocked'; reasonCode: string; referencia?: { doseMeqH: number; doseMeqKgH: number } }

export type EsperadoPotassio =
  | EsperadoBloqueado
  | {
      status: 'ok'
      faixa: string
      bruto: { kclMeqL: number; kclMeqNoFrasco: number; kclMlAdicionar: number; concTotalMeqL: number; doseMeqH: number; doseMeqKgH: number }
      exibido: { kclMeqNoFrasco: string; kclMlAdicionar: string; concTotalMeqL: string; doseMeqH: string; doseMeqKgH: string }
      avisos: readonly string[]
    }

export type EsperadoBicarbonato =
  | EsperadoBloqueado
  | {
      status: 'ok'
      bruto: { resultadoFormulaMeq: number; dose25Meq: number; dose50Meq: number }
      exibido: { totalMeq: string; dose25Meq: string; dose50Meq: string }
      /** ELE-HC-06 (HOMOL-001.2): NaHCO₃ 8,4% em mL, 2 casas truncadas. */
      exibidoMl: { totalMl: string; dose25Ml: string; dose50Ml: string }
    }

export type EsperadoCalcio =
  | EsperadoBloqueado
  | {
      status: 'ok'
      faixaMlKg: readonly [number, number]
      bruto: { volumeMl: number }
      /** `caElementarMg` (ELE-CA-07, HOMOL-001.2) só com gluconato de cálcio 10%. */
      exibido: { volumeMl: string; caElementarMg?: string }
    }

export type EsperadoFosforo =
  | EsperadoBloqueado
  | { status: 'ok'; taxaMmolKgH: number; duracaoH: number; bruto: { taxaMmolH: number; totalMmol: number }; exibido: { taxaMmolH: string; totalMmol: string } }

type Base = { id: string; regras: readonly string[]; assinado: boolean; nota?: string }
export type GoldenPotassio = Base & { modulo: 'potassio'; entrada: EntradaPotassio; esperado: EsperadoPotassio }
export type GoldenBicarbonato = Base & { modulo: 'bicarbonato'; entrada: EntradaBicarbonato; esperado: EsperadoBicarbonato }
export type GoldenCalcio = Base & { modulo: 'calcio'; entrada: EntradaCalcio; esperado: EsperadoCalcio }
export type GoldenFosforo = Base & { modulo: 'fosforo'; entrada: EntradaFosforo; esperado: EsperadoFosforo }

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────
// Tabela 5-2 (p. 107) declarada pelo dono; teto único 0,5 mEq/kg/h sobre o K total
// (fluido-base + KCl), veredito em decimal exato `concTotal × vazão > 0,5 × peso × 1000`, estrito;
// excedeu → bloqueio sem números (resposta 4 do dono). Convenção: peso 10 kg, fluido 50 mL/h,
// frasco 250 mL, KCl 19,1% (2,56 mEq/mL), K⁺ do fluido-base 0, salvo indicação.
// HOMOL-001.2: todos com a resposta "Não" ao fosfato de potássio (ELE-K-10), que dá exatamente o
// resultado da 1.1.0; o aviso ELE_K_AVISO_INFUSOES_NAO_SOMADAS continua, com o TXT-K-09 novo.
// Aviso de concentração (ELE-K-08, resposta 10 do dono, "Sempre que passar de 60"): sempre que o
// K total na bolsa (KCl da faixa + K⁺ do fluido-base) passa de 60 mEq/L, estrito, em qualquer
// faixa; não bloqueia e não muda o cálculo nem o teto. Coluna "Aviso 60" da story = `aviso60`.

const K = (k: number, extra: Partial<EntradaPotassio> = {}): EntradaPotassio => ({
  k, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null, ...extra,
})

/** Rótulos das faixas como impressas na tabela 5-2 (fronteira ↓: 2,0 cai na faixa "2,1–2,5"). */
const FAIXA = { f1: '< 2,0', f2: '2,1–2,5', f3: '2,6–3,0', f4: '3,1–3,5', f5: '3,6–5,0' } as const

const R_K_OK = ['ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-05', 'ELE-K-06', 'ELE-GER-02'] as const
const R_K_OK_60 = [...R_K_OK, 'ELE-K-08'] as const
const R_K_TETO = ['ELE-K-01', 'ELE-K-03', 'ELE-K-06', 'ELE-K-07'] as const
const R_K_P1 = ['ELE-K-04'] as const
const R_K_BASE_INVALIDA = ['ELE-K-06', 'ELE-GER-01'] as const

/** Avisos fixos de toda dose de potássio (P2; item 1 da revisão). */
const AVISOS_K = ['ELE_K_AVISO_DIURESE_FUNCAO_RENAL', 'ELE_K_AVISO_INFUSOES_NAO_SOMADAS'] as const
const AVISO_60 = 'ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L'

type BrutoK = { kclMeqL: number; kclMeqNoFrasco: number; kclMlAdicionar: number; concTotalMeqL: number; doseMeqH: number; doseMeqKgH: number }
type ExibidoK = { kclMeqNoFrasco: string; kclMlAdicionar: string; concTotalMeqL: string; doseMeqH: string; doseMeqKgH: string }

const kOk = (faixa: string, aviso60: boolean, bruto: BrutoK, exibido: ExibidoK): EsperadoPotassio => ({
  status: 'ok', faixa, bruto, exibido, avisos: aviso60 ? [...AVISOS_K, AVISO_60] : AVISOS_K,
})

const F80 = { kclMeqL: 80, kclMeqNoFrasco: 20, kclMlAdicionar: 7.8125 }
const F60 = { kclMeqL: 60, kclMeqNoFrasco: 15, kclMlAdicionar: 5.859375 }
const F40 = { kclMeqL: 40, kclMeqNoFrasco: 10, kclMlAdicionar: 3.90625 }
const F28 = { kclMeqL: 28, kclMeqNoFrasco: 7, kclMlAdicionar: 2.734375 }
const F20 = { kclMeqL: 20, kclMeqNoFrasco: 5, kclMlAdicionar: 1.953125 }
const E80 = { kclMeqNoFrasco: '20,0', kclMlAdicionar: '7,81' }
const E60 = { kclMeqNoFrasco: '15,0', kclMlAdicionar: '5,86' }
const E40 = { kclMeqNoFrasco: '10,0', kclMlAdicionar: '3,91' }
const E28 = { kclMeqNoFrasco: '7,0', kclMlAdicionar: '2,73' }
const E20 = { kclMeqNoFrasco: '5,0', kclMlAdicionar: '1,95' }

const okK80 = kOk(FAIXA.f1, true, { ...F80, concTotalMeqL: 80, doseMeqH: 4, doseMeqKgH: 0.4 }, { ...E80, concTotalMeqL: '80,00', doseMeqH: '4,000', doseMeqKgH: '0,400' })
const okK60 = (faixa: string) => kOk(faixa, false, { ...F60, concTotalMeqL: 60, doseMeqH: 3, doseMeqKgH: 0.3 }, { ...E60, concTotalMeqL: '60,00', doseMeqH: '3,000', doseMeqKgH: '0,300' })
const okK40 = (faixa: string) => kOk(faixa, false, { ...F40, concTotalMeqL: 40, doseMeqH: 2, doseMeqKgH: 0.2 }, { ...E40, concTotalMeqL: '40,00', doseMeqH: '2,000', doseMeqKgH: '0,200' })
const okK28 = (faixa: string) => kOk(faixa, false, { ...F28, concTotalMeqL: 28, doseMeqH: 1.4, doseMeqKgH: 0.14 }, { ...E28, concTotalMeqL: '28,00', doseMeqH: '1,400', doseMeqKgH: '0,140' })
const okK20 = (faixa: string) => kOk(faixa, false, { ...F20, concTotalMeqL: 20, doseMeqH: 1, doseMeqKgH: 0.1 }, { ...E20, concTotalMeqL: '20,00', doseMeqH: '1,000', doseMeqKgH: '0,100' })
const teto = (doseMeqH: number, doseMeqKgH: number): EsperadoBloqueado => ({ status: 'blocked', reasonCode: 'ELE_K_ACIMA_TETO', referencia: { doseMeqH, doseMeqKgH } })

export const GOLDEN_POTASSIO: readonly GoldenPotassio[] = [
  // Uma linha por faixa (exemplos do dono: 10 kg a 5 mL/kg/h).
  { id: 'ELE-G-K01', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(1.9), nota: 'exemplo do dono', esperado: okK80 },
  { id: 'ELE-G-K02', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.3), nota: 'exemplo do dono; 60 não é > 60', esperado: okK60(FAIXA.f2) },
  { id: 'ELE-G-K03', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.8), nota: 'exemplo do dono', esperado: okK40(FAIXA.f3) },
  { id: 'ELE-G-K04', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.2), nota: 'exemplo do dono', esperado: okK28(FAIXA.f4) },
  { id: 'ELE-G-K05', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(4.0), nota: 'exemplo do dono', esperado: okK20(FAIXA.f5) },
  // Fronteiras: o valor de fronteira vai para a faixa de menor suplementação (decisão do dono).
  { id: 'ELE-G-K06', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.0), nota: 'fronteira ↓', esperado: okK60(FAIXA.f2) },
  { id: 'ELE-G-K07', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.5), nota: 'fronteira ↓', esperado: okK40(FAIXA.f3) },
  { id: 'ELE-G-K08', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.0), nota: 'fronteira ↓', esperado: okK28(FAIXA.f4) },
  { id: 'ELE-G-K09', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.5), nota: 'fronteira ↓', esperado: okK20(FAIXA.f5) },
  { id: 'ELE-G-K10', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(4.9), esperado: okK20(FAIXA.f5) },
  { id: 'ELE-G-K11', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(4.99), esperado: okK20(FAIXA.f5) },
  // P1: K⁺ ≥ 5,0 bloqueia sem dose.
  { id: 'ELE-G-K12', modulo: 'potassio', regras: R_K_P1, assinado: false, entrada: K(5.0), nota: 'P1', esperado: { status: 'blocked', reasonCode: 'ELE_K_HIPERCALEMIA' } },
  { id: 'ELE-G-K13', modulo: 'potassio', regras: R_K_P1, assinado: false, entrada: K(8.0), nota: 'P1', esperado: { status: 'blocked', reasonCode: 'ELE_K_HIPERCALEMIA' } },
  // Teto único 0,5 mEq/kg/h: igual não excede; acima bloqueia sem números (resposta 4 do dono).
  { id: 'ELE-G-K14', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(3.0, { fluidRate: 180 }), nota: 'exemplo do dono: 28 × 18 ÷ 1000', esperado: teto(5.04, 0.504) },
  { id: 'ELE-G-K15', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(4.0, { fluidRate: 250 }), nota: 'igual ao teto não excede',
    esperado: kOk(FAIXA.f5, false, { ...F20, concTotalMeqL: 20, doseMeqH: 5, doseMeqKgH: 0.5 }, { ...E20, concTotalMeqL: '20,00', doseMeqH: '5,000', doseMeqKgH: '0,500' }) },
  { id: 'ELE-G-K16', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(4.0, { fluidRate: 251 }), esperado: teto(5.02, 0.502) },
  { id: 'ELE-G-K17', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(1.9, { fluidRate: 62.5 }), nota: 'igual ao teto não excede',
    esperado: kOk(FAIXA.f1, true, { ...F80, concTotalMeqL: 80, doseMeqH: 5, doseMeqKgH: 0.5 }, { ...E80, concTotalMeqL: '80,00', doseMeqH: '5,000', doseMeqKgH: '0,500' }) },
  { id: 'ELE-G-K18', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(1.9, { fluidRate: 63 }), esperado: teto(5.04, 0.504) },
  // K⁺ do fluido-base somado ao KCl antes de comparar com o teto.
  { id: 'ELE-G-K19', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.5, { fluidRate: 200, kFluidoBaseMeqL: 4 }), nota: 'soma do fluido-base',
    esperado: kOk(FAIXA.f5, false, { ...F20, concTotalMeqL: 24, doseMeqH: 4.8, doseMeqKgH: 0.48 }, { ...E20, concTotalMeqL: '24,00', doseMeqH: '4,800', doseMeqKgH: '0,480' }) },
  { id: 'ELE-G-K20', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(3.5, { fluidRate: 210, kFluidoBaseMeqL: 4 }), nota: 'só o KCl daria 0,42', esperado: teto(5.04, 0.504) },
  { id: 'ELE-G-K21', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(4.0, { fluidRate: 250, kFluidoBaseMeqL: 4 }), nota: 'compare K15', esperado: teto(6, 0.6) },
  { id: 'ELE-G-K22', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(1.9, { kFluidoBaseMeqL: 5 }),
    esperado: kOk(FAIXA.f1, true, { ...F80, concTotalMeqL: 85, doseMeqH: 4.25, doseMeqKgH: 0.425 }, { ...E80, concTotalMeqL: '85,00', doseMeqH: '4,250', doseMeqKgH: '0,425' }) },
  { id: 'ELE-G-K23', modulo: 'potassio', regras: R_K_BASE_INVALIDA, assinado: false, entrada: K(2.3, { kFluidoBaseMeqL: null }), nota: 'campo obrigatório, 0 aceito; resposta 5, até a lista de fluidos',
    esperado: { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' } },
  { id: 'ELE-G-K24', modulo: 'potassio', regras: R_K_BASE_INVALIDA, assinado: false, entrada: K(2.3, { kFluidoBaseMeqL: -1 }), esperado: { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' } },
  // Outros frascos e concentrações de KCl.
  { id: 'ELE-G-K25', modulo: 'potassio', regras: R_K_TETO, assinado: false, entrada: K(2.5, { w: 5, fluidRate: 100, bagSize: 500, kclConc: 1.34 }), esperado: teto(4, 0.8) },
  { id: 'ELE-G-K26', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.0, { w: 5, fluidRate: 20, bagSize: 1000, kclConc: 1.34 }),
    esperado: kOk(FAIXA.f2, false, { kclMeqL: 60, kclMeqNoFrasco: 60, kclMlAdicionar: 44.776119402985074, concTotalMeqL: 60, doseMeqH: 1.2, doseMeqKgH: 0.24 },
      { kclMeqNoFrasco: '60,0', kclMlAdicionar: '44,78', concTotalMeqL: '60,00', doseMeqH: '1,200', doseMeqKgH: '0,240' }) },
  { id: 'ELE-G-K27', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.0, { bagSize: 100 }),
    esperado: kOk(FAIXA.f4, false, { kclMeqL: 28, kclMeqNoFrasco: 2.8, kclMlAdicionar: 1.09375, concTotalMeqL: 28, doseMeqH: 1.4, doseMeqKgH: 0.14 },
      { kclMeqNoFrasco: '2,8', kclMlAdicionar: '1,09', concTotalMeqL: '28,00', doseMeqH: '1,400', doseMeqKgH: '0,140' }) },
  { id: 'ELE-G-K28', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(1.99), nota: 'logo abaixo de 2,0', esperado: okK80 },
  { id: 'ELE-G-K29', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(1.9, { w: 5, fluidRate: 20, bagSize: 1000, kclConc: 1.34 }),
    esperado: kOk(FAIXA.f1, true, { kclMeqL: 80, kclMeqNoFrasco: 80, kclMlAdicionar: 59.70149253731343, concTotalMeqL: 80, doseMeqH: 1.6, doseMeqKgH: 0.32 },
      { kclMeqNoFrasco: '80,0', kclMlAdicionar: '59,70', concTotalMeqL: '80,00', doseMeqH: '1,600', doseMeqKgH: '0,320' }) },
  // Aviso de 60 mEq/L sobre o K total em qualquer faixa (resposta 10 do dono).
  { id: 'ELE-G-K30', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(2.3, { kFluidoBaseMeqL: 4 }), nota: 'MUDOU: K total 64 mEq/L passa a avisar (resposta 10)',
    esperado: kOk(FAIXA.f2, true, { ...F60, concTotalMeqL: 64, doseMeqH: 3.2, doseMeqKgH: 0.32 }, { ...E60, concTotalMeqL: '64,00', doseMeqH: '3,200', doseMeqKgH: '0,320' }) },
  { id: 'ELE-G-K31', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.8, { kFluidoBaseMeqL: 20 }), nota: 'fronteira estrita: 60 exato não avisa',
    esperado: kOk(FAIXA.f3, false, { ...F40, concTotalMeqL: 60, doseMeqH: 3, doseMeqKgH: 0.3 }, { ...E40, concTotalMeqL: '60,00', doseMeqH: '3,000', doseMeqKgH: '0,300' }) },
  { id: 'ELE-G-K32', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(2.8, { kFluidoBaseMeqL: 20.02 }), nota: 'logo acima de 60 avisa (fora da faixa < 2,0)',
    esperado: kOk(FAIXA.f3, true, { ...F40, concTotalMeqL: 60.019999999999996, doseMeqH: 3.001, doseMeqKgH: 0.3001 }, { ...E40, concTotalMeqL: '60,02', doseMeqH: '3,001', doseMeqKgH: '0,300' }) },
  { id: 'ELE-G-K33', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(2.3, { kFluidoBaseMeqL: 0.2 }), nota: 'K⁺ sérico 2,1–2,5 com fluido-base',
    esperado: kOk(FAIXA.f2, true, { ...F60, concTotalMeqL: 60.2, doseMeqH: 3.01, doseMeqKgH: 0.301 }, { ...E60, concTotalMeqL: '60,20', doseMeqH: '3,010', doseMeqKgH: '0,301' }) },
  { id: 'ELE-G-K34', modulo: 'potassio', regras: R_K_OK_60, assinado: false, entrada: K(4.0, { kFluidoBaseMeqL: 45 }), nota: 'última faixa com aviso pelo fluido-base',
    esperado: kOk(FAIXA.f5, true, { ...F20, concTotalMeqL: 65, doseMeqH: 3.25, doseMeqKgH: 0.325 }, { ...E20, concTotalMeqL: '65,00', doseMeqH: '3,250', doseMeqKgH: '0,325' }) },
]

// ─── BICARBONATO ─────────────────────────────────────────────────────────────
// Resposta 6 do dono: o campo recebe o BASE EXCESS COM SINAL, como sai na gasometria; BE < 0 →
// déficit = |BE|; zero (inclusive "−0") ou positivo → `ELE_HC_BE_NAO_NEGATIVO`. NaHCO₃ (mEq) =
// 0,3 × peso × |BE| (ordem do código). Exibidos com 1 casa: os extremos 25% e 50% e o TOTAL da
// fórmula (100%), identificado como total e não como dose (resposta 7, TXT-HC-07). HOMOL-001.2
// (ELE-HC-06, AC7): os mesmos três valores em mL de NaHCO₃ 8,4% (1 mEq/mL), 2 casas truncadas.

const R_HC_OK = ['ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04', 'ELE-HC-05', 'ELE-HC-06', 'ELE-GER-02'] as const
const R_HC_NAO_NEGATIVO = ['ELE-HC-04'] as const
const R_HC_INV = ['ELE-HC-04', 'ELE-GER-01'] as const
const hcOk = (resultadoFormulaMeq: number, dose25Meq: number, dose50Meq: number, eTotal: string, e25: string, e50: string, ml: readonly [string, string, string]): EsperadoBicarbonato => ({
  status: 'ok', bruto: { resultadoFormulaMeq, dose25Meq, dose50Meq }, exibido: { totalMeq: eTotal, dose25Meq: e25, dose50Meq: e50 },
  exibidoMl: { totalMl: ml[0], dose25Ml: ml[1], dose50Ml: ml[2] },
})
const BE_NAO_NEGATIVO: EsperadoBloqueado = { status: 'blocked', reasonCode: 'ELE_HC_BE_NAO_NEGATIVO' }

export const GOLDEN_BICARBONATO: readonly GoldenBicarbonato[] = [
  { id: 'ELE-G-B01', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -10, pesoKg: 10 }, esperado: hcOk(30, 7.5, 15, '30', '7,5', '15', ['30,00', '7,50', '15,00']) },
  { id: 'ELE-G-B02', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -7, pesoKg: 4.2 }, esperado: hcOk(8.82, 2.205, 4.41, '8,8', '2,2', '4,4', ['8,82', '2,20', '4,41']) },
  { id: 'ELE-G-B03', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -18, pesoKg: 25 }, esperado: hcOk(135, 33.75, 67.5, '135', '33,8', '67,5', ['135,00', '33,75', '67,50']) },
  { id: 'ELE-G-B04', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -0.1, pesoKg: 10 }, nota: 'mostra o arredondamento a 1 casa',
    esperado: hcOk(0.30000000000000004, 0.07500000000000001, 0.15000000000000002, '0,3', '0,1', '0,2', ['0,30', '0,07', '0,15']) },
  { id: 'ELE-G-B05', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -7.5, pesoKg: 3.3 }, nota: 'resultado bruto 7,424999…; exato 7,425',
    esperado: hcOk(7.424999999999999, 1.8562499999999997, 3.7124999999999995, '7,4', '1,9', '3,7', ['7,42', '1,85', '3,71']) },
  { id: 'ELE-G-B06', modulo: 'bicarbonato', regras: R_HC_NAO_NEGATIVO, assinado: false, entrada: { baseExcessMeqL: 0, pesoKg: 10 }, nota: 'zero bloqueia (resposta 6)', esperado: BE_NAO_NEGATIVO },
  { id: 'ELE-G-B07', modulo: 'bicarbonato', regras: R_HC_NAO_NEGATIVO, assinado: false, entrada: { baseExcessMeqL: 10, pesoKg: 10 }, nota: 'MUDOU: BE positivo bloqueia (resposta 6)', esperado: BE_NAO_NEGATIVO },
  { id: 'ELE-G-B08', modulo: 'bicarbonato', regras: R_HC_INV, assinado: false, entrada: { baseExcessMeqL: null, pesoKg: 10 }, esperado: { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' } },
  { id: 'ELE-G-B09', modulo: 'bicarbonato', regras: R_HC_NAO_NEGATIVO, assinado: false, entrada: { baseExcessMeqL: -0, pesoKg: 10 }, nota: 'zero com sinal continua zero', esperado: BE_NAO_NEGATIVO },
  { id: 'ELE-G-B10', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { baseExcessMeqL: -12.5, pesoKg: 7.3 }, nota: 'BE e peso fracionados',
    esperado: hcOk(27.375, 6.84375, 13.6875, '27,4', '6,8', '13,7', ['27,37', '6,84', '13,68']) },
]

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────
// Dose IV inicial por espécie e apresentação (BSAVA p. 60, informada pelo dono); limite comparado
// na dose digitada (mL/kg), sem arredondar, em decimal exato; fora da faixa bloqueia nos dois
// sentidos (resposta 2). Cálcio ionizado obrigatório, em mmol/L (resposta 1), sem corte, exibido
// como digitado com a unidade; o valor nos casos é só "informado" (1), salvo C28. Volume bruto =
// dose × peso (ponto flutuante do motor); volume EXIBIDO = dose × peso exato, 2 casas fixas,
// TRUNCADO (resposta 3), calculado em decimal exato (C20, C23–C26: o ponto flutuante erraria).
// Apresentação ou espécie sem escolha → ELE_ENTRADA_INVALIDA (resposta 11; C16, C29).
// HOMOL-001.2: todo `ok` recebe o texto de infusão do BSAVA (ELE-CA-08) no lugar do aviso de ECG
// revogado; com gluconato, o mg de Ca elementar = volume EXATO × 9,3 mg/mL, 2 casas truncadas
// (ELE-CA-07, resposta 6). Cloreto: sem mg (fator oculto, pergunta 1).

const C = (especie: string | null, apresentacao: string | null, pesoKg: number, doseMlKg: number, caIonizado: number | null = 1): EntradaCalcio => ({
  especie, apresentacao, caIonizado, pesoKg, doseMlKg,
})
const R_CA_GLU = ['ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-05', 'ELE-CA-06', 'ELE-CA-07', 'ELE-CA-08', 'ELE-GER-02'] as const
const R_CA_CLO = ['ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-05', 'ELE-CA-06', 'ELE-CA-08', 'ELE-GER-02'] as const
const caOk = (faixaMlKg: readonly [number, number], volumeMl: number, exibido: string, caElementarMg?: string): EsperadoCalcio => ({
  status: 'ok', faixaMlKg, bruto: { volumeMl }, exibido: caElementarMg === undefined ? { volumeMl: exibido } : { volumeMl: exibido, caElementarMg },
})
const FORA: EsperadoBloqueado = { status: 'blocked', reasonCode: 'ELE_CA_DOSE_FORA_DA_FAIXA' }
const INVALIDA: EsperadoBloqueado = { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' }
const GLU_CAO = [0.5, 1.5] as const
const GLU_GATO = [1.0, 1.5] as const
const CLO_CAO = [0.05, 0.1] as const

export const GOLDEN_CALCIO: readonly GoldenCalcio[] = [
  { id: 'ELE-G-C01', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('cao', 'gluconato_10', 10, 0.5), nota: 'mínimo', esperado: caOk(GLU_CAO, 5, '5,00', '46,50') },
  { id: 'ELE-G-C02', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('cao', 'gluconato_10', 10, 1.5), nota: 'limite superior inicial', esperado: caOk(GLU_CAO, 15, '15,00', '139,50') },
  { id: 'ELE-G-C03', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('cao', 'gluconato_10', 10, 1.6), esperado: FORA },
  { id: 'ELE-G-C04', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('cao', 'gluconato_10', 10, 0.4), nota: 'abaixo do mínimo; resposta 2', esperado: FORA },
  { id: 'ELE-G-C05', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('gato', 'gluconato_10', 4, 1.0), nota: 'mínimo', esperado: caOk(GLU_GATO, 4, '4,00', '37,20') },
  { id: 'ELE-G-C06', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('gato', 'gluconato_10', 4, 1.5), nota: 'limite superior inicial', esperado: caOk(GLU_GATO, 6, '6,00', '55,80') },
  { id: 'ELE-G-C07', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('gato', 'gluconato_10', 4, 0.9), nota: 'abaixo do mínimo; resposta 2', esperado: FORA },
  { id: 'ELE-G-C08', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('gato', 'gluconato_10', 4, 1.6), esperado: FORA },
  { id: 'ELE-G-C09', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 10, 0.05), nota: 'mínimo', esperado: caOk(CLO_CAO, 0.5, '0,50') },
  { id: 'ELE-G-C10', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 10, 0.1), nota: 'limite superior inicial', esperado: caOk(CLO_CAO, 1, '1,00') },
  { id: 'ELE-G-C11', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('cao', 'cloreto_10', 10, 0.11), esperado: FORA },
  { id: 'ELE-G-C12', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: C('cao', 'cloreto_10', 10, 0.04), nota: 'abaixo do mínimo; resposta 2', esperado: FORA },
  { id: 'ELE-G-C13', modulo: 'calcio', regras: ['ELE-CA-04'], assinado: false, entrada: C('gato', 'cloreto_10', 4, 0.05), nota: 'não calcular', esperado: { status: 'blocked', reasonCode: 'ELE_CA_PRODUTO_PENDENTE' } },
  { id: 'ELE-G-C14', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 2.5, 0.1),
    nota: 'fecha a pergunta antiga 6: com 1 casa daria 0,3 mL = 0,12 mL/kg; truncado em 2 casas, 0,25', esperado: caOk(CLO_CAO, 0.25, '0,25') },
  { id: 'ELE-G-C15', modulo: 'calcio', regras: ['ELE-CA-01', 'ELE-GER-01'], assinado: false, entrada: C('cao', 'gluconato_10', 10, 1.0, null), nota: 'ionizado obrigatório', esperado: INVALIDA },
  { id: 'ELE-G-C16', modulo: 'calcio', regras: ['ELE-CA-02', 'ELE-GER-01'], assinado: false, entrada: C(null, 'gluconato_10', 10, 1.0), nota: 'espécie obrigatória (resposta 11)', esperado: INVALIDA },
  { id: 'ELE-G-C17', modulo: 'calcio', regras: ['ELE-CA-02'], assinado: false, entrada: C('cao', 'nao_reconhecida', 10, 1.0), nota: 'apresentação informada fora da lista',
    esperado: { status: 'blocked', reasonCode: 'ELE_CA_PRODUTO_DESCONHECIDO' } },
  { id: 'ELE-G-C18', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 4, 0.064), nota: 'exemplo do dono (0,256 → 0,25)', esperado: caOk(CLO_CAO, 0.256, '0,25') },
  { id: 'ELE-G-C19', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 3.5, 0.07), nota: 'truncar ≠ arredondar (0,245)', esperado: caOk(CLO_CAO, 0.24500000000000002, '0,24') },
  { id: 'ELE-G-C20', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('cao', 'gluconato_10', 3.3, 0.75), nota: 'truncar ≠ arredondar; float 2,4749999…', esperado: caOk(GLU_CAO, 2.4749999999999996, '2,47', '23,01') },
  { id: 'ELE-G-C21', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('gato', 'gluconato_10', 3.15, 1.3), nota: 'truncar ≠ arredondar (gato)', esperado: caOk(GLU_GATO, 4.095, '4,09', '38,08') },
  { id: 'ELE-G-C22', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 0.5, 0.05), nota: 'menor peso e menor dose aceitos; nunca 0,00', esperado: caOk(CLO_CAO, 0.025, '0,02') },
  { id: 'ELE-G-C23', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 0.7, 0.1), nota: 'float ingênuo daria 0,06', esperado: caOk(CLO_CAO, 0.06999999999999999, '0,07') },
  { id: 'ELE-G-C24', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 1.4, 0.05), nota: 'float ingênuo daria 0,06', esperado: caOk(CLO_CAO, 0.06999999999999999, '0,07') },
  { id: 'ELE-G-C25', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('cao', 'gluconato_10', 2, 1.15), nota: 'float ingênuo daria 2,29', esperado: caOk(GLU_CAO, 2.3, '2,30', '21,39') },
  { id: 'ELE-G-C26', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('gato', 'gluconato_10', 0.6, 1.5), nota: 'float ingênuo daria 0,89', esperado: caOk(GLU_GATO, 0.8999999999999999, '0,90', '8,37') },
  { id: 'ELE-G-C27', modulo: 'calcio', regras: R_CA_CLO, assinado: false, entrada: C('cao', 'cloreto_10', 0.7, 0.07), nota: 'truncar ≠ arredondar (0,049)', esperado: caOk(CLO_CAO, 0.049, '0,04') },
  { id: 'ELE-G-C28', modulo: 'calcio', regras: R_CA_GLU, assinado: false, entrada: C('cao', 'gluconato_10', 10, 1.0, 0.95), nota: 'ionizado exibido "0,95 mmol/L", sem julgamento', esperado: caOk(GLU_CAO, 10, '10,00', '93,00') },
  { id: 'ELE-G-C29', modulo: 'calcio', regras: ['ELE-CA-02', 'ELE-GER-01'], assinado: false, entrada: C('cao', null, 10, 1.0), nota: 'MUDOU o código: apresentação sem escolha (resposta 11)', esperado: INVALIDA },
]

// ─── FÓSFORO IV ──────────────────────────────────────────────────────────────
// Resposta A + item 4 da revisão: < 1,5 mg/dL calcula 0,02 mmol/kg/h × peso por 6 h (2 casas,
// proposta); 1,5 ≤ P < 3,0 sem cálculo IV (via oral); P ≥ 3,0 mensagem exata do dono. O motor
// `calcularFosforoIV` é da Onda F: até lá estes casos são só documento + fixture (conferidos
// pelo script A-R2); a suíte da homologação passa a exigi-los quando a função existir.

const R_P_OK = ['ELE-P-01', 'ELE-P-02', 'ELE-P-05', 'ELE-GER-02'] as const
const pOk = (taxaMmolH: number, totalMmol: number, eH: string, eT: string): EsperadoFosforo => ({
  status: 'ok', taxaMmolKgH: 0.02, duracaoH: 6, bruto: { taxaMmolH, totalMmol }, exibido: { taxaMmolH: eH, totalMmol: eT },
})

export const GOLDEN_FOSFORO: readonly GoldenFosforo[] = [
  { id: 'ELE-G-P01', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 1.4, pesoKg: 10 }, nota: 'logo abaixo do corte', esperado: pOk(0.2, 1.2000000000000002, '0,2', '1,2') },
  { id: 'ELE-G-P02', modulo: 'fosforo', regras: ['ELE-P-03'], assinado: false, entrada: { fosforoSericoMgDl: 1.5, pesoKg: 10 }, esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV' } },
  { id: 'ELE-G-P03', modulo: 'fosforo', regras: ['ELE-P-03'], assinado: false, entrada: { fosforoSericoMgDl: 2.9, pesoKg: 10 }, esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV' } },
  { id: 'ELE-G-P04', modulo: 'fosforo', regras: ['ELE-P-04'], assinado: false, entrada: { fosforoSericoMgDl: 3.0, pesoKg: 10 }, nota: 'mensagem exata do dono',
    esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV_ACIMA' } },
  { id: 'ELE-G-P05', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 1.0, pesoKg: 4.2 }, nota: 'peso fracionado; arredondamento', esperado: pOk(0.084, 0.504, '0,08', '0,5') },
  { id: 'ELE-G-P06', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 0.8, pesoKg: 25 }, esperado: pOk(0.5, 3, '0,5', '3') },
  { id: 'ELE-G-P07', modulo: 'fosforo', regras: ['ELE-P-01', 'ELE-GER-01'], assinado: false, entrada: { fosforoSericoMgDl: null, pesoKg: 10 }, nota: 'fósforo sérico obrigatório',
    esperado: { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' } },
  { id: 'ELE-G-P08', modulo: 'fosforo', regras: ['ELE-P-04'], assinado: false, entrada: { fosforoSericoMgDl: 3.5, pesoKg: 10 }, nota: 'mesma mensagem exata',
    esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV_ACIMA' } },
]

/** Mensagem exata do dono para fósforo ≥ 3,0 mg/dL (item 4 da revisão). */
export const MENSAGEM_DONO_FOSFORO_ACIMA = 'Sem cálculo de reposição intravenosa para este valor.'

// ─── ENTRADAS INVÁLIDAS E LIMITES ───────────────────────────────────────────
// I01–I03 são do motor (D-T1a); I04, I05 e I07 são do leitor do formulário; I06 é do leitor, do
// motor e da interface (primeiro render)
// (`src/lib/forms/eletrolitos-form.ts`), que preserva os limites que o navegador já impõe.

export const GOLDEN_ENTRADAS_INVALIDAS = [
  { id: 'ELE-G-I01', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'campo obrigatório ausente, zero ou malformado (NaN) → blocked ELE_ENTRADA_INVALIDA com o campo em missingOrInvalidFields; no base excess só ausente ou malformado (zero bloqueia por ELE_HC_BE_NAO_NEGATIVO, resposta 6)',
    valoresInvalidos: [null, 0, Number.NaN] },
  { id: 'ELE-G-I02', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'negativo ou não finito em qualquer campo numérico, exceto o base excess (negativo é a entrada normal, resposta 6) → blocked ELE_ENTRADA_INVALIDA',
    valoresInvalidos: [-1, -0.5, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY] },
  { id: 'ELE-G-I03', regras: ['ELE-CA-02'], assinado: false,
    descricao: 'espécie ou apresentação de cálcio INFORMADAS fora da lista → ELE_ENTRADA_INVALIDA (espécie) ou ELE_CA_PRODUTO_DESCONHECIDO (apresentação); sem escolha é o I06',
    valoresInvalidos: ['Cao', 'cavalo', 'gluconato', 'carbonato', 'cloreto_10 '] },
  { id: 'ELE-G-I04', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'fora dos limites que o navegador já impõe hoje (K⁺ 0,5–8 mEq/L, peso 0,5–200 kg, fluido 1–500 mL/h) → o leitor recusa com erro no campo (preservação; pergunta 10)',
    valoresInvalidos: ['0,49', '8,01', '201', '0', '501'] },
  { id: 'ELE-G-I05', regras: ['ELE-K-06'], assinado: false,
    descricao: 'K⁺ do fluido-base digitado "0", "0,0", "4,5", "", "−1" ou "1e" → "0" e "0,0" aceitos como 0; "4,5" lido 4,5; "" recusado (obrigatório); "−1" e "1e" recusados (pergunta 2)',
    valoresInvalidos: ['', '−1', '-1', '1e'] },
  { id: 'ELE-G-I06', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'frasco, concentração do KCl, espécie ou apresentação sem escolha → primeiro render sem nenhuma opção marcada (nenhum selected/checked); envio sem escolha → o leitor recusa com "Escolha uma das opções da lista"; no motor, ausente → ELE_ENTRADA_INVALIDA com o campo (resposta 11)',
    valoresInvalidos: [null, ''] },
  { id: 'ELE-G-I07', regras: ['ELE-HC-04', 'ELE-GER-01'], assinado: false,
    descricao: 'base excess "−10" (U+2212) e "-10" (hífen) lidos como −10; "−7,5" lido −7,5; "10" lido +10 e bloqueado ELE_HC_BE_NAO_NEGATIVO; "0", "0,0" e "−0" bloqueados pelo mesmo código; "" obrigatório; "1e", "--5", "−" malformados (resposta 6)',
    lidos: [['−10', -10], ['-10', -10], ['−7,5', -7.5], ['10', 10], ['0', 0], ['0,0', 0], ['−0', -0]],
    valoresInvalidos: ['', '1e', '--5', '−'] },
] as const

export const GOLDEN_IDS: readonly string[] = [
  ...GOLDEN_POTASSIO.map((c) => c.id),
  ...GOLDEN_BICARBONATO.map((c) => c.id),
  ...GOLDEN_CALCIO.map((c) => c.id),
  ...GOLDEN_FOSFORO.map((c) => c.id),
  ...GOLDEN_ENTRADAS_INVALIDAS.map((c) => c.id),
]

/** Todos os casos (inclusive I01–I07), para conferir a flag de assinatura em um só lugar. */
export const GOLDEN_ASSINATURAS: readonly { id: string; assinado: boolean }[] = [
  ...GOLDEN_POTASSIO,
  ...GOLDEN_BICARBONATO,
  ...GOLDEN_CALCIO,
  ...GOLDEN_FOSFORO,
  ...GOLDEN_ENTRADAS_INVALIDAS,
]

// ─── HOMOL-001.2: golden CANDIDATOS da `eletrolitos-1.2.0`, mantidos na 1.2.1 e na 1.2.2 (AC16) ──────
// A 1.2.1 (`*apply-qa-fixes`, DIL-ELE-01) acrescenta DL06–DL09 e HD09–HD11: diluente no comando
// (volume final exato = dose exata + diluente), diluente 0 = sem diluição (resposta do dono "1 sim",
// 2026-12-04) e volume final igual à dose. Os 63 anteriores não mudam.
// A 1.2.2 (revogação 3: K⁺ do fluido-base sem faixa de conferência) reescreve F07 e F08 com os
// mesmos IDs; os outros 68 candidatos e os 88 da mãe não mudam. Total: 70.
//
// Declaração do dono de 2026-12-04, literal: "Aprovado o texto por mim e assinado os casos", dada
// sobre a `eletrolitos-1.2.1` (88 casos da 1.1.0 e 70 candidatos; HOMOL-001.2, AC22). Registrada
// aqui como declaração: NÃO é a marcação formal. Nenhum caso passa a `assinado: true` e nenhuma
// identificação é escrita antes de o dono confirmar a diferença 1.2.1 → 1.2.2 e se identificar no
// formato do `PARA-O-DONO.md` §5 (AC22, itens 1 e 2).
// Tabela "Golden candidatos (não assinados)" da story `HOMOL-001.2`, recalculada pelo @dev com um
// oráculo racional FORA do repositório (frações exatas) e conferida pela suíte
// `homologacao-eletrolitos-1-2.test.ts`, que gera cada `esperado` pelo motor, pelo leitor ou pela
// apresentação e compara com igualdade exata. O grupo HD (diluição do bicarbonato, AC26) vem da
// decisão e da correção do dono de 2026-12-04, posteriores à tabela da story. "M" = do material ou das respostas do dono; "S" =
// entrada ou fronteira derivada pelo @sm/@po (não vem do material). `bloqueadoPor`: o caso prova a
// AUSÊNCIA do que depende da pergunta ao dono (Plasma-Lyte; fator do cloreto). Todos
// `assinado: false`: só o dono troca, junto com a linha do 04. Sem PII: só números.

export type GrupoCandidato = 'F' | 'PM' | 'DL' | 'KF' | 'CE' | 'BM' | 'FX' | 'TX' | 'HD'

export type GoldenCandidato = {
  id: string
  grupo: GrupoCandidato
  regras: readonly string[]
  assinado: boolean
  origem: string
  bloqueadoPor?: 'pergunta 1'
  /** Entrada, em palavras (a suíte usa exatamente estes valores). */
  entrada: string
  /** O que a tela mostra ou o código devolvido, na ordem; a suíte confere item a item. */
  esperado: readonly string[]
}

const CALCULA = 'calcula sem confirmação'
const PEDE = 'pede confirmação'
const CONFIRMADO = 'calcula com confirmação'
const UMA_CASA = 'recusado: uma casa'
const COM_SINAL = 'recusado: com sinal'
const INFUSAO = 'texto de infusão do BSAVA'
const SEM_ECG = 'sem TXT-CA-07'
const SEM_INFUSAO = 'sem texto de infusão'

export const GOLDEN_CANDIDATOS_1_2: readonly GoldenCandidato[] = [
  // Solução-base (AC1, AC2, AC12)
  { id: 'ELE-G-F01', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', entrada: 'Cloreto de sódio 0,9% (Fresenius Kabi Brasil)', esperado: ['campo 0', 'igual a digitar 0'] },
  { id: 'ELE-G-F02', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', entrada: 'Glicose 5% em água (Fresenius Kabi Brasil)', esperado: ['campo 0', 'igual a digitar 0'] },
  { id: 'ELE-G-F03', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', entrada: 'Glicofisiológica (Fresenius Kabi Brasil)', esperado: ['campo 0', 'igual a digitar 0'] },
  { id: 'ELE-G-F04', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', entrada: 'Ringer simples (Fresenius Kabi Brasil)', esperado: ['campo 4,0', 'igual a digitar 4'] },
  { id: 'ELE-G-F05', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', entrada: 'Ringer com lactato (Fresenius Kabi Brasil)', esperado: ['campo 4,0', 'igual a digitar 4'] },
  { id: 'ELE-G-F06', grupo: 'F', regras: ['ELE-K-09'], assinado: false, origem: 'M', bloqueadoPor: 'pergunta 1', entrada: 'Plasma-Lyte 148 (Baxter)', esperado: ['sem entrada na lista'] },
  // F07 e F08 reescritos na 1.2.2 com os mesmos IDs (revogação 3; `[DECISÃO DE DESENHO @po]` 15).
  // Até a 1.2.1: F07 regra ELE-GER-05, origem "M (limite) + S"; F08 pedia conferência sem marcar
  // ("confira o rótulo e se a bolsa já foi suplementada") e calculava só com a marcação.
  { id: 'ELE-G-F07', grupo: 'F', regras: ['ELE-K-06'], assinado: false, origem: 'S (valor) + revogação 3', entrada: 'K⁺ do fluido-base digitado 5', esperado: [CALCULA] },
  { id: 'ELE-G-F08', grupo: 'F', regras: ['ELE-K-06'], assinado: false, origem: 'M (revogação 3, 2026-12-04) + S (valor)', entrada: 'K⁺ do fluido-base digitado 5,1, sem marcar e marcando', esperado: [CALCULA, CALCULA, 'marcado e desmarcado dão o mesmo resultado', 'sem pedido de conferência e sem "suplementada"'] },
  { id: 'ELE-G-F09', grupo: 'F', regras: ['ELE-K-06', 'ELE-GER-01'], assinado: false, origem: 'M (regra) + S (valor)', entrada: 'K⁺ do fluido-base −0,1', esperado: ['recusado no campo', '`ELE_ENTRADA_INVALIDA`'] },
  // Fosfato em mL, K⁺ e diluição (AC3, AC4, AC25)
  { id: 'ELE-G-PM01', grupo: 'PM', regras: ['ELE-P-06', 'ELE-P-07'], assinado: false, origem: 'M', entrada: 'conversão de 2,2 mmol, VMG', esperado: ['2,00 mL', '4,000 mEq'] },
  { id: 'ELE-G-PM02', grupo: 'PM', regras: ['ELE-P-06'], assinado: false, origem: 'M', entrada: 'P01 (P 1,4; 10 kg) sem produto', esperado: ['0,2 mmol/h', '1,2 mmol', 'sem mL', 'sem K⁺'] },
  { id: 'ELE-G-PM03', grupo: 'PM', regras: ['ELE-P-06', 'ELE-P-07'], assinado: false, origem: 'S (derivado do P01)', entrada: 'P01 com VMG (total 1,2 mmol; 0,2 mmol/h)', esperado: ['1,09 mL', '0,18 mL/h', '2,181 mEq', '0,363 mEq/h'] },
  { id: 'ELE-G-PM04', grupo: 'PM', regras: ['ELE-P-06', 'ELE-P-07'], assinado: false, origem: 'S (derivado do P05)', entrada: 'P05 (P 1,0; 4,2 kg; total 0,504 mmol; 0,084 mmol/h) com VMG', esperado: ['0,45 mL', '0,07 mL/h', '0,916 mEq', '0,152 mEq/h'] },
  { id: 'ELE-G-PM05', grupo: 'PM', regras: ['ELE-P-06', 'ELE-P-07'], assinado: false, origem: 'S (derivado do P06)', entrada: 'P06 (P 0,8; 25 kg; total 3 mmol; 0,5 mmol/h) com VMG', esperado: ['2,72 mL', '0,45 mL/h', '5,454 mEq', '0,909 mEq/h'] },
  { id: 'ELE-G-PM06', grupo: 'PM', regras: ['ELE-P-06', 'ELE-P-07'], assinado: false, origem: 'M (alerta do §2)', entrada: 'propriedade: as duas constantes do VMG', esperado: ['1,1 mmol de fosfato/mL', '2 mEq de K⁺/mL', '"2 mEq/mL" nunca usado como mmol/mL'] },
  { id: 'ELE-G-DL01', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'M (5 e 20 mL) + S (6 h e 5,5 mmol)', entrada: 'volume do produto 5 mL (5,5 mmol), volume final 20 mL, 6 h', esperado: ['0,275 mmol/mL', '3,33 mL/h'] },
  { id: 'ELE-G-DL02', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S', entrada: 'PM04 com volume final 20 mL', esperado: ['0,45 mL', '0,025 mmol/mL', '3,33 mL/h'] },
  { id: 'ELE-G-DL03', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S (regra: AC25 c)', entrada: 'PM04 com volume final 0,4 mL (menor que 0,4581… mL)', esperado: ['`ELE_ENTRADA_INVALIDA`', 'volumeFinalMl', 'sem número'] },
  { id: 'ELE-G-DL04', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S (borda logo acima do volume exato)', entrada: 'PM04 com volume final 0,46 mL', esperado: ['1,095 mmol/mL', '0,07 mL/h'] },
  { id: 'ELE-G-DL05', grupo: 'DL', regras: ['ELE-P-06', 'ELE-P-08'], assinado: false, origem: 'S', entrada: 'PM04 com volume final vazio', esperado: ['igual ao PM04', 'sem diluição'] },
  { id: 'ELE-G-DL06', grupo: 'DL', regras: ['ELE-P-06', 'ELE-P-08'], assinado: false, origem: 'M (diluente 0 = sem diluição, resposta do dono "1 sim") + S (derivado do P01)', entrada: 'P01 com VMG (volume exato 1,0909… mL), diluente 0 no comando (o volume final recalculado mostra 1,09)', esperado: ['igual ao PM03', 'sem diluição'] },
  { id: 'ELE-G-DL07', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S (derivado do P01)', entrada: 'P01 com VMG, diluente 10 mL no comando (volume final exato 11,0909… mL)', esperado: ['0,108 mmol/mL', '1,84 mL/h'] },
  { id: 'ELE-G-DL08', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S (derivado do PM04)', entrada: 'PM04 com diluente 10 mL no comando (volume final exato 10,4581… mL)', esperado: ['0,048 mmol/mL', '1,74 mL/h'] },
  { id: 'ELE-G-DL09', grupo: 'DL', regras: ['ELE-P-08'], assinado: false, origem: 'S (borda: igual é aceito)', entrada: 'P 1,0; 11 kg; VMG (total 1,32 mmol; volume 1,2 mL) com volume final 1,2 mL (igual ao volume do produto)', esperado: ['1,100 mmol/mL', '0,20 mL/h'] },
  // K⁺ do fosfato no teto (AC24; K⁺ sérico do caso, 10 kg, 50 mL/h, frasco 250 mL, KCl 2,56 mEq/mL, fluido-base 0)
  { id: 'ELE-G-KF01', grupo: 'KF', regras: ['ELE-K-06', 'ELE-K-10'], assinado: false, origem: 'S (derivado do K02)', entrada: 'K02 (K⁺ 2,3) + "Não"', esperado: ['igual ao K02', '0,300 mEq/kg/h', 'Outras infusões simultâneas não estão somadas ao K total.'] },
  { id: 'ELE-G-KF02', grupo: 'KF', regras: ['ELE-K-03', 'ELE-K-10'], assinado: false, origem: 'S', entrada: 'K02 + VMG 0,2 mmol/h', esperado: ['0,363 mEq/h', '0,336 mEq/kg/h'] },
  { id: 'ELE-G-KF03', grupo: 'KF', regras: ['ELE-K-03', 'ELE-K-10'], assinado: false, origem: 'S (borda)', entrada: 'K01 (K⁺ 1,9; bolsa 0,4 mEq/kg/h) + VMG 0,55 mmol/h', esperado: ['1,000 mEq/h', '0,500 mEq/kg/h'] },
  { id: 'ELE-G-KF04', grupo: 'KF', regras: ['ELE-K-03', 'ELE-K-07', 'ELE-K-10'], assinado: false, origem: 'S (borda)', entrada: 'K01 + VMG 0,56 mmol/h (total 0,5018… mEq/kg/h)', esperado: ['`ELE_K_ACIMA_TETO`', 'sem número'] },
  { id: 'ELE-G-KF05', grupo: 'KF', regras: ['ELE-K-10'], assinado: false, origem: 'M (material §2) + S (entradas)', entrada: 'K02 + "Sim, outro produto ou concentração não identificada"', esperado: ['0,300 mEq/kg/h', 'Total de K⁺ incompleto até identificar a concentração do fosfato.', 'sem K⁺ do fosfato'] },
  { id: 'ELE-G-KF06', grupo: 'KF', regras: ['ELE-K-10', 'ELE-GER-01'], assinado: false, origem: 'M (resposta 11 da rodada final)', entrada: 'K02 sem resposta', esperado: ['`ELE_ENTRADA_INVALIDA`', 'fosfatoK'] },
  { id: 'ELE-G-KF07', grupo: 'KF', regras: ['ELE-K-10', 'ELE-GER-01'], assinado: false, origem: 'S', entrada: 'K02 + VMG sem taxa e com taxa 0', esperado: ['`ELE_ENTRADA_INVALIDA`', 'fosfatoTaxaMmolH'] },
  // Cálcio elementar (AC5, AC6)
  { id: 'ELE-G-CE01', grupo: 'CE', regras: ['ELE-CA-07'], assinado: false, origem: 'M (volume e mg) + S (entradas)', entrada: 'gluconato 10%, cão, 2 kg × 1,0 mL/kg = 2 mL', esperado: ['2,00 mL', '18,60 mg de Ca elementar'] },
  { id: 'ELE-G-CE02', grupo: 'CE', regras: ['ELE-CA-07'], assinado: false, origem: 'M (valor) + S (entradas)', bloqueadoPor: 'pergunta 1', entrada: 'cloreto 10%, cão, 20 kg × 0,10 mL/kg = 2 mL', esperado: ['2,00 mL', 'sem mg'] },
  { id: 'ELE-G-CE03', grupo: 'CE', regras: ['ELE-CA-04'], assinado: false, origem: 'HOMOL-001', entrada: 'cloreto 10%, gato, 4 kg × 0,05 mL/kg', esperado: ['`ELE_CA_PRODUTO_PENDENTE`', 'sem mg'] },
  { id: 'ELE-G-CE04', grupo: 'CE', regras: ['ELE-CA-07'], assinado: false, origem: 'S (resposta 6)', entrada: 'gluconato 10%, cão, 2,3 kg × 1,15 mL/kg = 2,645 mL', esperado: ['2,64 mL', '24,59 mg de Ca elementar'] },
  { id: 'ELE-G-CE05', grupo: 'CE', regras: ['ELE-CA-07'], assinado: false, origem: 'S (derivado do C01)', entrada: 'C01 (gluconato, cão, 10 kg, 0,5 mL/kg = 5 mL)', esperado: ['5,00 mL', '46,50 mg de Ca elementar'] },
  // NaHCO₃ em mL (AC7)
  { id: 'ELE-G-BM01', grupo: 'BM', regras: ['ELE-HC-06'], assinado: false, origem: 'M', entrada: 'conversão de 5 mEq', esperado: ['5,00 mL', 'Volume a aspirar da solução a 8,4%'] },
  { id: 'ELE-G-BM02', grupo: 'BM', regras: ['ELE-HC-06'], assinado: false, origem: 'M (regra de 2026-12-04) + S (derivado do B01)', entrada: 'B01 (BE −10; 10 kg)', esperado: ['de 7,50 a 15,00 mL (faixa de 25% a 50%)', '30,00 mL', 'Total da fórmula (100%) em volume, não é dose'] },
  { id: 'ELE-G-BM03', grupo: 'BM', regras: ['ELE-HC-06'], assinado: false, origem: 'S (derivado do B04)', entrada: 'B04 (BE −0,1; 10 kg)', esperado: ['de 0,07 a 0,15 mL (faixa de 25% a 50%)', '0,30 mL', 'de 0,1 a 0,2 mEq'] },
  { id: 'ELE-G-BM04', grupo: 'BM', regras: ['ELE-HC-04'], assinado: false, origem: 'HOMOL-001', entrada: 'B07 (BE +10) e B06 (BE 0)', esperado: ['`ELE_HC_BE_NAO_NEGATIVO`', 'sem mL'] },
  // Faixas, BE e fósforo (AC8 a AC12)
  { id: 'ELE-G-FX01', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (limite)', entrada: 'BE −30', esperado: [CALCULA] },
  { id: 'ELE-G-FX02', grupo: 'FX', regras: ['ELE-GER-05', 'ELE-HC-04'], assinado: false, origem: 'M', entrada: 'BE +30', esperado: [CALCULA, '`ELE_HC_BE_NAO_NEGATIVO`'] },
  { id: 'ELE-G-FX03', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (regra) + S (valor)', entrada: 'BE −31 (10 kg), sem marcar e marcando', esperado: [PEDE, 'confira o método e a unidade', CONFIRMADO, '93 mEq'] },
  { id: 'ELE-G-FX04', grupo: 'FX', regras: ['ELE-HC-04'], assinado: false, origem: 'M (resposta 4 aos pontos)', entrada: 'BE −0,1 (caso B04)', esperado: [CALCULA] },
  { id: 'ELE-G-FX05', grupo: 'FX', regras: ['ELE-HC-04'], assinado: false, origem: 'M (resposta 2) + S (valor)', entrada: 'BE −0,05', esperado: [UMA_CASA] },
  { id: 'ELE-G-FX06', grupo: 'FX', regras: ['ELE-HC-04'], assinado: false, origem: 'QA + resposta 2', entrada: 'BE −0,0000001 (UX-ELE-03)', esperado: [UMA_CASA] },
  { id: 'ELE-G-FX07', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (limites)', entrada: 'iCa 0,25 e 2,50', esperado: [CALCULA] },
  { id: 'ELE-G-FX08', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (regra) + S (valores)', entrada: 'iCa 0,24 e 2,51', esperado: [PEDE, 'O aparelho também pode fornecer mg/dL, com valores numéricos diferentes.'] },
  { id: 'ELE-G-FX09', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (limites)', entrada: 'P 0,2 e 16,1', esperado: [CALCULA] },
  { id: 'ELE-G-FX10', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'M (regra) + S (valor)', entrada: 'P 16,2', esperado: [PEDE] },
  { id: 'ELE-G-FX11', grupo: 'FX', regras: ['ELE-P-01'], assinado: false, origem: 'M (resposta 3)', entrada: 'P ">16,1"', esperado: [COM_SINAL, '16,1 nunca usado'] },
  { id: 'ELE-G-FX12', grupo: 'FX', regras: ['ELE-P-01'], assinado: false, origem: 'M (resposta 3)', entrada: 'P "<0,2"', esperado: [COM_SINAL] },
  { id: 'ELE-G-FX13', grupo: 'FX', regras: ['ELE-GER-05'], assinado: false, origem: 'S (AC8 d)', entrada: 'BE −31 marcado, depois mudado para −32', esperado: ['marcação desfeita', PEDE] },
  // Tempo de infusão (AC23)
  { id: 'ELE-G-TX01', grupo: 'TX', regras: ['ELE-CA-08'], assinado: false, origem: 'M', entrada: 'cão, gluconato 10%, 10 kg × 1,0 mL/kg', esperado: [INFUSAO, SEM_ECG] },
  { id: 'ELE-G-TX02', grupo: 'TX', regras: ['ELE-CA-08'], assinado: false, origem: 'M', entrada: 'gato, gluconato 10%, 4 kg × 1,0 mL/kg', esperado: [INFUSAO, SEM_ECG] },
  { id: 'ELE-G-TX03', grupo: 'TX', regras: ['ELE-CA-08'], assinado: false, origem: 'M (resposta 10; decisão de 2026-12-04)', entrada: 'cão, cloreto 10%, 10 kg × 0,10 mL/kg', esperado: [INFUSAO, SEM_ECG] },
  { id: 'ELE-G-TX04', grupo: 'TX', regras: ['ELE-CA-04'], assinado: false, origem: 'HOMOL-001', entrada: 'gato, cloreto 10%', esperado: ['`ELE_CA_PRODUTO_PENDENTE`', SEM_INFUSAO] },
  { id: 'ELE-G-TX05', grupo: 'TX', regras: ['ELE-CA-03'], assinado: false, origem: 'HOMOL-001', entrada: 'cão, gluconato 10%, 10 kg × 1,6 mL/kg (fora da faixa)', esperado: ['`ELE_CA_DOSE_FORA_DA_FAIXA`', SEM_INFUSAO] },
  { id: 'ELE-G-TX06', grupo: 'TX', regras: ['ELE-CA-05', 'ELE-CA-08'], assinado: false, origem: 'M (decisão de 2026-12-04)', entrada: 'propriedade: todos os golden do cálcio', esperado: [SEM_ECG, 'ELE_CA_AVISO_ECG nunca devolvido'] },
  // Diluição das doses do bicarbonato (AC26; "Diluição do bicarbonato — correção do dono", 2026-12-04).
  // Volume final TOTAL por dose; concentração = mEq da dose ÷ volume final, 3 casas truncadas;
  // volume a administrar = volume final informado, 2 casas. O total (100%) não tem diluição.
  { id: 'ELE-G-HD01', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'M (correção do dono) + S (derivado do B01)', entrada: 'B01 (BE −10; 10 kg), dose de 25% (7,5 mEq; 7,50 mL) com volume final 20 mL', esperado: ['Dose de 25% diluída: volume a administrar', '20,00 mL a 0,375 mEq/mL'] },
  { id: 'ELE-G-HD02', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (derivado do B01)', entrada: 'B01, dose de 50% (15 mEq; 15,00 mL) com volume final 30 mL', esperado: ['Dose de 50% diluída: volume a administrar', '30,00 mL a 0,500 mEq/mL'] },
  { id: 'ELE-G-HD03', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (borda: igual é aceito)', entrada: 'B01, dose de 25% com volume final 7,5 mL (igual ao volume da dose)', esperado: ['7,50 mL a 1,000 mEq/mL'] },
  { id: 'ELE-G-HD04', grupo: 'HD', regras: ['ELE-HC-07', 'ELE-GER-01'], assinado: false, origem: 'M (correção do dono: menor é inválido) + S (valor)', entrada: 'B01, dose de 25% com volume final 7,4 mL (menor que 7,50 mL)', esperado: ['`ELE_ENTRADA_INVALIDA`', 'volumeFinalDose25Ml', 'sem número'] },
  { id: 'ELE-G-HD05', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (derivado do B04; paciente pequeno)', entrada: 'B04 (BE −0,1; 10 kg), dose de 25% (0,075 mEq) com volume final 1 mL', esperado: ['1,00 mL a 0,075 mEq/mL'] },
  { id: 'ELE-G-HD06', grupo: 'HD', regras: ['ELE-HC-07', 'ELE-GER-01'], assinado: false, origem: 'S (derivado do B04)', entrada: 'B04, dose de 50% (0,15 mEq) com volume final 0,14 mL', esperado: ['`ELE_ENTRADA_INVALIDA`', 'volumeFinalDose50Ml', 'sem número'] },
  { id: 'ELE-G-HD07', grupo: 'HD', regras: ['ELE-HC-06'], assinado: false, origem: 'M (vazio = sem diluição)', entrada: 'B01 com os dois volumes finais vazios', esperado: ['igual ao B01', 'sem linha de diluição'] },
  { id: 'ELE-G-HD08', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (derivado do B05: trunca a concentração)', entrada: 'B05 (BE −7,5; 3,3 kg), dose de 25% (1,85625 mEq) com volume final 3 mL', esperado: ['3,00 mL a 0,618 mEq/mL'] },
  { id: 'ELE-G-HD09', grupo: 'HD', regras: ['ELE-HC-06'], assinado: false, origem: 'M (diluente 0 = sem diluição, resposta do dono "1 sim") + S (derivado do B05)', entrada: 'B05, dose de 25% (1,85625 mL), diluente 0 no comando (o volume final recalculado mostra 1,85)', esperado: ['igual ao B05', 'sem linha de diluição'] },
  { id: 'ELE-G-HD10', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (derivado do B05: volume final exato, e não o texto truncado)', entrada: 'B05, dose de 25% com diluente 0,1 mL no comando (volume final exato 1,95625 mL)', esperado: ['1,95 mL a 0,948 mEq/mL'] },
  { id: 'ELE-G-HD11', grupo: 'HD', regras: ['ELE-HC-07'], assinado: false, origem: 'S (borda: igual é aceito)', entrada: 'B05, dose de 25% com volume final 1,85625 mL (igual ao volume da dose)', esperado: ['1,85 mL a 1,000 mEq/mL'] },
]
