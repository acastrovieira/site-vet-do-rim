// Golden cases da Reposição Eletrolítica (HOMOL-001, artefato 4; motor `eletrolitos-1.0.0`).
//
// Fonte dos valores: a tabela "Golden cases propostos" da story
// `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md`, derivada SÓ das fórmulas
// e da tabela já existentes em `src/lib/reposicao-eletrolitica-calculator.ts` mais as
// decisões do dono de 2026-12-03 (P1, P3, bicarbonato e cálcio "como estão", resposta A do
// fósforo). Nenhum valor foi estimado a olho (Artigo IV). Documento legível para assinatura:
// `docs/clinical/eletrolitos/04-golden-cases.md` (mesmos IDs; o teste de documentos confere).
//
// `assinado: false` em TODOS os casos: só o dono (médico veterinário responsável) troca para
// `true`, junto com a linha assinada no 04 (nome/CRMV/data). Nenhum caso é "homologado" sem
// `assinado: true`, e a Onda D não abre com caso pendente (AC4, AC28).
//
// `exibido` = texto que a apresentação mostra, com os arredondamentos ATUAIS (artefato 1,
// proposta a assinar) e vírgula decimal. `bruto` = valor numérico do motor, sem arredondar.
// Sem PII: só números (invariante 7).

export type EntradaPotassio = { k: number | null; w: number | null; fluidRate: number | null; bagSize: number | null; kclConc: number | null }
export type EntradaBicarbonato = { hco3m: number | null; w: number | null; target: number | null }
export type EntradaCalcio = { product: string | null; w: number | null; dose: number | null }
export type EntradaFosforo = { fosforoSericoMgDl: number | null; pesoKg: number | null }

export type EsperadoBloqueado = { status: 'blocked'; reasonCode: string }

export type EsperadoPotassio =
  | EsperadoBloqueado
  | {
      status: 'ok'
      faixa: string
      tetoMeqKgH: number
      excede: boolean
      bruto?: { kclMeqPerBag?: number; deliveryRatePerKg?: number }
      exibido: {
        kclMeqPerBag?: string
        kclMlToAdd?: string
        concNoFrascoMeqL?: string
        deliveryRateMeqH?: string
        deliveryRatePerKg: string
        opcaoAMlH?: string
        opcaoBMl?: string
      }
    }

export type EsperadoBicarbonato =
  | EsperadoBloqueado
  | { status: 'ok'; exibido: { deficitMeq: string; dose25Meq: string; dose50Meq: string; volumeNaHCO3Ml: string }; bruto?: { deficitMeq: number } }

export type EsperadoCalcio =
  | EsperadoBloqueado
  | { status: 'ok'; exibido: { volumeMl: string; calcioElementarMg: string; tempoInfusao: string }; bruto?: { calcioElementarMg: number } }

export type EsperadoFosforo =
  | EsperadoBloqueado
  | { status: 'ok'; taxaMmolKgH: number; duracaoH: number; bruto: { taxaMmolH: number; totalMmol: number }; exibido: { taxaMmolH: string; totalMmol: string } }

type Base = { id: string; regras: readonly string[]; assinado: boolean; nota?: string }
export type GoldenPotassio = Base & { modulo: 'potassio'; entrada: EntradaPotassio; esperado: EsperadoPotassio }
export type GoldenBicarbonato = Base & { modulo: 'bicarbonato'; entrada: EntradaBicarbonato; esperado: EsperadoBicarbonato }
export type GoldenCalcio = Base & { modulo: 'calcio'; entrada: EntradaCalcio; esperado: EsperadoCalcio }
export type GoldenFosforo = Base & { modulo: 'fosforo'; entrada: EntradaFosforo; esperado: EsperadoFosforo }

/** Convenção da story: peso 10 kg, fluido 50 mL/h, frasco 250 mL, KCl 19,1% (2,56 mEq/mL). */
const K = (k: number, extra: Partial<EntradaPotassio> = {}): EntradaPotassio => ({ k, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, ...extra })

const FAIXA = {
  menor20: '< 2,0',
  de20a25: '2,0 – 2,5',
  de25a30: '2,5 – 3,0',
  de30a35: '3,0 – 3,5',
  manutencao: '3,5 – 5,0 (manutenção)',
} as const

const R_K_OK = ['ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-05', 'ELE-GER-02'] as const
const R_K_EXCEDE = [...R_K_OK, 'ELE-K-06'] as const
const R_K_BLOQ = ['ELE-K-04'] as const

export const GOLDEN_POTASSIO: readonly GoldenPotassio[] = [
  // Fronteiras de faixa (10 kg, 50 mL/h, 250 mL, KCl 19,1%).
  { id: 'ELE-G-K01', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(1.9),
    esperado: { status: 'ok', faixa: FAIXA.menor20, tetoMeqKgH: 0.5, excede: false, bruto: { kclMeqPerBag: 20 },
      exibido: { kclMlToAdd: '7,81', concNoFrascoMeqL: '80,00', deliveryRateMeqH: '4,000', deliveryRatePerKg: '0,400' } } },
  { id: 'ELE-G-K02', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(2.0),
    esperado: { status: 'ok', faixa: FAIXA.de20a25, tetoMeqKgH: 0.25, excede: true, bruto: { kclMeqPerBag: 15 },
      exibido: { kclMlToAdd: '5,86', concNoFrascoMeqL: '60,00', deliveryRateMeqH: '3,000', deliveryRatePerKg: '0,300', opcaoAMlH: '41', opcaoBMl: '4,88' } } },
  { id: 'ELE-G-K03', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(2.5),
    esperado: { status: 'ok', faixa: FAIXA.de25a30, tetoMeqKgH: 0.15, excede: true, bruto: { kclMeqPerBag: 10 },
      exibido: { kclMlToAdd: '3,91', concNoFrascoMeqL: '40,00', deliveryRateMeqH: '2,000', deliveryRatePerKg: '0,200', opcaoAMlH: '37', opcaoBMl: '2,93' } } },
  { id: 'ELE-G-K04', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(3.0),
    esperado: { status: 'ok', faixa: FAIXA.de30a35, tetoMeqKgH: 0.1, excede: true, bruto: { kclMeqPerBag: 7 },
      exibido: { kclMlToAdd: '2,73', concNoFrascoMeqL: '28,00', deliveryRateMeqH: '1,400', deliveryRatePerKg: '0,140', opcaoAMlH: '35', opcaoBMl: '1,95' } } },
  { id: 'ELE-G-K05', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(3.5),
    esperado: { status: 'ok', faixa: FAIXA.manutencao, tetoMeqKgH: 0.05, excede: true, bruto: { kclMeqPerBag: 5 },
      exibido: { kclMlToAdd: '1,95', concNoFrascoMeqL: '20,00', deliveryRateMeqH: '1,000', deliveryRatePerKg: '0,100', opcaoAMlH: '25', opcaoBMl: '0,98' } } },
  { id: 'ELE-G-K06', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(4.9),
    esperado: { status: 'ok', faixa: FAIXA.manutencao, tetoMeqKgH: 0.05, excede: true, bruto: { kclMeqPerBag: 5 },
      exibido: { kclMlToAdd: '1,95', concNoFrascoMeqL: '20,00', deliveryRateMeqH: '1,000', deliveryRatePerKg: '0,100', opcaoAMlH: '25', opcaoBMl: '0,98' } } },
  { id: 'ELE-G-K07', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(4.99),
    esperado: { status: 'ok', faixa: FAIXA.manutencao, tetoMeqKgH: 0.05, excede: true, bruto: { kclMeqPerBag: 5 },
      exibido: { kclMlToAdd: '1,95', concNoFrascoMeqL: '20,00', deliveryRateMeqH: '1,000', deliveryRatePerKg: '0,100', opcaoAMlH: '25', opcaoBMl: '0,98' } } },
  { id: 'ELE-G-K08', modulo: 'potassio', regras: R_K_BLOQ, assinado: false, entrada: K(5.0),
    esperado: { status: 'blocked', reasonCode: 'ELE_K_HIPERCALEMIA' } },
  { id: 'ELE-G-K09', modulo: 'potassio', regras: R_K_BLOQ, assinado: false, entrada: K(8.0),
    esperado: { status: 'blocked', reasonCode: 'ELE_K_HIPERCALEMIA' } },

  // Teto graduado em cada faixa (10 kg; fluido 10 mL/h, abaixo do teto).
  { id: 'ELE-G-K10', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(1.9, { fluidRate: 10 }),
    esperado: { status: 'ok', faixa: FAIXA.menor20, tetoMeqKgH: 0.5, excede: false, exibido: { deliveryRatePerKg: '0,080' } } },
  { id: 'ELE-G-K11', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.0, { fluidRate: 10 }),
    esperado: { status: 'ok', faixa: FAIXA.de20a25, tetoMeqKgH: 0.25, excede: false, exibido: { deliveryRatePerKg: '0,060' } } },
  { id: 'ELE-G-K12', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.5, { fluidRate: 10 }),
    esperado: { status: 'ok', faixa: FAIXA.de25a30, tetoMeqKgH: 0.15, excede: false, exibido: { deliveryRatePerKg: '0,040' } } },
  { id: 'ELE-G-K13', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.0, { fluidRate: 10 }),
    esperado: { status: 'ok', faixa: FAIXA.de30a35, tetoMeqKgH: 0.1, excede: false, exibido: { deliveryRatePerKg: '0,028' } } },
  { id: 'ELE-G-K14', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.5, { fluidRate: 10 }),
    esperado: { status: 'ok', faixa: FAIXA.manutencao, tetoMeqKgH: 0.05, excede: false, exibido: { deliveryRatePerKg: '0,020' } } },

  // Igual ao teto não excede; logo acima excede (comparação estrita `>` sobre o bruto, D-T2).
  { id: 'ELE-G-K15', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(1.9, { fluidRate: 62.5 }),
    esperado: { status: 'ok', faixa: FAIXA.menor20, tetoMeqKgH: 0.5, excede: false, bruto: { deliveryRatePerKg: 0.5 }, exibido: { deliveryRatePerKg: '0,500' } } },
  { id: 'ELE-G-K16', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(1.9, { fluidRate: 63 }),
    esperado: { status: 'ok', faixa: FAIXA.menor20, tetoMeqKgH: 0.5, excede: true, exibido: { deliveryRatePerKg: '0,504', opcaoAMlH: '62', opcaoBMl: '7,75' } } },
  { id: 'ELE-G-K17', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.0, { w: 12, fluidRate: 50 }),
    esperado: { status: 'ok', faixa: FAIXA.de20a25, tetoMeqKgH: 0.25, excede: false, bruto: { deliveryRatePerKg: 0.25 }, exibido: { deliveryRatePerKg: '0,250' } } },
  { id: 'ELE-G-K18', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(2.0, { w: 12, fluidRate: 51 }),
    esperado: { status: 'ok', faixa: FAIXA.de20a25, tetoMeqKgH: 0.25, excede: true, exibido: { deliveryRatePerKg: '0,255', opcaoAMlH: '50', opcaoBMl: '5,74' } } },
  { id: 'ELE-G-K19', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.5, { w: 10, fluidRate: 37.5 }),
    esperado: { status: 'ok', faixa: FAIXA.de25a30, tetoMeqKgH: 0.15, excede: false, bruto: { deliveryRatePerKg: 0.15 }, exibido: { deliveryRatePerKg: '0,150' } } },
  { id: 'ELE-G-K20', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.0, { w: 14, fluidRate: 50 }),
    esperado: { status: 'ok', faixa: FAIXA.de30a35, tetoMeqKgH: 0.1, excede: false, bruto: { deliveryRatePerKg: 0.1 }, exibido: { deliveryRatePerKg: '0,100' } } },
  { id: 'ELE-G-K21', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(3.5, { w: 20, fluidRate: 50 }),
    esperado: { status: 'ok', faixa: FAIXA.manutencao, tetoMeqKgH: 0.05, excede: false, bruto: { deliveryRatePerKg: 0.05 }, exibido: { deliveryRatePerKg: '0,050' } } },

  // Outros frascos e concentrações (KCl 10% = 1,34 mEq/mL).
  { id: 'ELE-G-K22', modulo: 'potassio', regras: R_K_EXCEDE, assinado: false, entrada: K(2.5, { w: 5, fluidRate: 100, bagSize: 500, kclConc: 1.34 }),
    esperado: { status: 'ok', faixa: FAIXA.de25a30, tetoMeqKgH: 0.15, excede: true, bruto: { kclMeqPerBag: 20 },
      exibido: { kclMlToAdd: '14,93', deliveryRatePerKg: '0,800', opcaoAMlH: '18', opcaoBMl: '2,80' } } },
  { id: 'ELE-G-K23', modulo: 'potassio', regras: R_K_OK, assinado: false, entrada: K(2.0, { w: 5, fluidRate: 20, bagSize: 1000, kclConc: 1.34 }),
    esperado: { status: 'ok', faixa: FAIXA.de20a25, tetoMeqKgH: 0.25, excede: false, bruto: { kclMeqPerBag: 60 },
      exibido: { kclMlToAdd: '44,78', deliveryRatePerKg: '0,240' } } },
]

const R_HC_OK = ['ELE-HC-01', 'ELE-HC-03', 'ELE-GER-02'] as const

export const GOLDEN_BICARBONATO: readonly GoldenBicarbonato[] = [
  { id: 'ELE-G-B01', modulo: 'bicarbonato', regras: [...R_HC_OK, 'ELE-HC-02'], assinado: false, entrada: { hco3m: 8, w: 10, target: null },
    esperado: { status: 'ok', exibido: { deficitMeq: '18', dose25Meq: '4,5', dose50Meq: '9', volumeNaHCO3Ml: '18' } } },
  { id: 'ELE-G-B02', modulo: 'bicarbonato', regras: [...R_HC_OK, 'ELE-HC-02'], assinado: false, entrada: { hco3m: 13.9, w: 10, target: null },
    nota: 'mostra o efeito do arredondamento a 1 casa',
    esperado: { status: 'ok', exibido: { deficitMeq: '0,3', dose25Meq: '0,1', dose50Meq: '0,1', volumeNaHCO3Ml: '0,3' } } },
  { id: 'ELE-G-B03', modulo: 'bicarbonato', regras: R_HC_OK, assinado: false, entrada: { hco3m: 8, w: 4, target: 20 },
    esperado: { status: 'ok', exibido: { deficitMeq: '14,4', dose25Meq: '3,6', dose50Meq: '7,2', volumeNaHCO3Ml: '14,4' } } },
  { id: 'ELE-G-B04', modulo: 'bicarbonato', regras: [...R_HC_OK, 'ELE-HC-02'], assinado: false, entrada: { hco3m: 6.5, w: 3.3, target: null },
    nota: 'déficit bruto 7,425',
    esperado: { status: 'ok', exibido: { deficitMeq: '7,4', dose25Meq: '1,9', dose50Meq: '3,7', volumeNaHCO3Ml: '7,4' }, bruto: { deficitMeq: 7.425 } } },
  { id: 'ELE-G-B05', modulo: 'bicarbonato', regras: ['ELE-HC-02', 'ELE-HC-04'], assinado: false, entrada: { hco3m: 14, w: 10, target: null },
    nota: 'alvo = medido', esperado: { status: 'blocked', reasonCode: 'ELE_HC_SEM_DEFICIT' } },
  { id: 'ELE-G-B06', modulo: 'bicarbonato', regras: ['ELE-HC-02', 'ELE-HC-04'], assinado: false, entrada: { hco3m: 15, w: 10, target: null },
    nota: 'medido > alvo', esperado: { status: 'blocked', reasonCode: 'ELE_HC_SEM_DEFICIT' } },
  { id: 'ELE-G-B07', modulo: 'bicarbonato', regras: ['ELE-HC-04'], assinado: false, entrada: { hco3m: 12, w: 10, target: 12 },
    nota: 'alvo digitado = medido', esperado: { status: 'blocked', reasonCode: 'ELE_HC_SEM_DEFICIT' } },
]

const TEMPO_GLUCONATO = '10–20 min (hipocalcemia) / 5–15 min (hipercalemia)'
const TEMPO_CLORETO = '10–20 min (apenas IV central)'
const R_CA_OK = ['ELE-CA-01', 'ELE-CA-02', 'ELE-GER-02'] as const

export const GOLDEN_CALCIO: readonly GoldenCalcio[] = [
  { id: 'ELE-G-C01', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'gluconato', w: 10, dose: 1.0 },
    esperado: { status: 'ok', exibido: { volumeMl: '10', calcioElementarMg: '93', tempoInfusao: TEMPO_GLUCONATO } } },
  { id: 'ELE-G-C02', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'cloreto', w: 10, dose: 0.1 },
    nota: '27,2 bruto', esperado: { status: 'ok', exibido: { volumeMl: '1', calcioElementarMg: '27', tempoInfusao: TEMPO_CLORETO } } },
  { id: 'ELE-G-C03', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'gluconato', w: 4.2, dose: 0.5 },
    nota: '19,53 bruto', esperado: { status: 'ok', exibido: { volumeMl: '2,1', calcioElementarMg: '20', tempoInfusao: TEMPO_GLUCONATO } } },
  { id: 'ELE-G-C04', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'cloreto', w: 10, dose: 0.2 },
    nota: '54,4 bruto', esperado: { status: 'ok', exibido: { volumeMl: '2', calcioElementarMg: '54', tempoInfusao: TEMPO_CLORETO } } },
  { id: 'ELE-G-C05', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'gluconato', w: 10, dose: 1.5 },
    nota: '139,5 bruto; arredonda para cima',
    esperado: { status: 'ok', exibido: { volumeMl: '15', calcioElementarMg: '140', tempoInfusao: TEMPO_GLUCONATO }, bruto: { calcioElementarMg: 139.5 } } },
  { id: 'ELE-G-C06', modulo: 'calcio', regras: ['ELE-CA-03'], assinado: false, entrada: { product: null, w: 10, dose: 1.0 },
    nota: 'produto ausente ou não reconhecido; hoje usaria o fator do cloreto',
    esperado: { status: 'blocked', reasonCode: 'ELE_CA_PRODUTO_DESCONHECIDO' } },
  { id: 'ELE-G-C07', modulo: 'calcio', regras: R_CA_OK, assinado: false, entrada: { product: 'cloreto', w: 3, dose: 3.0 },
    nota: '244,8 bruto; ok com o padrão (limite 0,1–3 para os dois produtos); muda se o dono limitar por produto (pergunta 3)',
    esperado: { status: 'ok', exibido: { volumeMl: '9', calcioElementarMg: '245', tempoInfusao: TEMPO_CLORETO } } },
]

const R_P_OK = ['ELE-P-01', 'ELE-P-02', 'ELE-P-05', 'ELE-GER-02'] as const

/**
 * Fósforo IV (resposta A do dono). O motor `calcularFosforoIV` é da Onda F: até lá estes
 * casos são só documento + fixture (os valores vieram do script de conferência A1 e da
 * story); o teste da homologação falha de propósito quando a função existir sem rodá-los.
 */
export const GOLDEN_FOSFORO: readonly GoldenFosforo[] = [
  { id: 'ELE-G-P01', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 1.4, pesoKg: 10 },
    nota: 'logo abaixo do corte',
    esperado: { status: 'ok', taxaMmolKgH: 0.02, duracaoH: 6, bruto: { taxaMmolH: 0.2, totalMmol: 1.2 }, exibido: { taxaMmolH: '0,2', totalMmol: '1,2' } } },
  { id: 'ELE-G-P02', modulo: 'fosforo', regras: ['ELE-P-01', 'ELE-P-03'], assinado: false, entrada: { fosforoSericoMgDl: 1.5, pesoKg: 10 },
    nota: 'corte é "< 1,5": 1,5 não calcula', esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV' } },
  { id: 'ELE-G-P03', modulo: 'fosforo', regras: ['ELE-P-01', 'ELE-P-03'], assinado: false, entrada: { fosforoSericoMgDl: 2.9, pesoKg: 10 },
    nota: 'dentro da faixa 1,5–3,0', esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_CALCULO_IV' } },
  { id: 'ELE-G-P04', modulo: 'fosforo', regras: ['ELE-P-01', 'ELE-P-04'], assinado: false, entrada: { fosforoSericoMgDl: 3.0, pesoKg: 10 },
    nota: 'padrão até a pergunta 4 do dono: sem cálculo, mensagem neutra', esperado: { status: 'blocked', reasonCode: 'ELE_P_SEM_REGRA' } },
  { id: 'ELE-G-P05', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 1.0, pesoKg: 4.2 },
    nota: 'total em 6 h com peso fracionado; mostra o arredondamento',
    esperado: { status: 'ok', taxaMmolKgH: 0.02, duracaoH: 6, bruto: { taxaMmolH: 0.084, totalMmol: 0.504 }, exibido: { taxaMmolH: '0,08', totalMmol: '0,5' } } },
  { id: 'ELE-G-P06', modulo: 'fosforo', regras: R_P_OK, assinado: false, entrada: { fosforoSericoMgDl: 0.8, pesoKg: 25 },
    nota: 'total em 6 h = 0,12 × 25',
    esperado: { status: 'ok', taxaMmolKgH: 0.02, duracaoH: 6, bruto: { taxaMmolH: 0.5, totalMmol: 3 }, exibido: { taxaMmolH: '0,5', totalMmol: '3' } } },
  { id: 'ELE-G-P07', modulo: 'fosforo', regras: ['ELE-P-01', 'ELE-GER-01'], assinado: false, entrada: { fosforoSericoMgDl: null, pesoKg: 10 },
    nota: 'fósforo sérico é obrigatório (resposta A)', esperado: { status: 'blocked', reasonCode: 'ELE_ENTRADA_INVALIDA' } },
]

/**
 * Entradas inválidas (D-T1a). I01–I03 são do motor; I04 é do leitor do formulário
 * (`src/lib/forms/eletrolitos-form.ts`), que preserva os limites que o navegador já impõe.
 */
export const GOLDEN_ENTRADAS_INVALIDAS = [
  { id: 'ELE-G-I01', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'campo obrigatório ausente, zero ou malformado (NaN) → blocked ELE_ENTRADA_INVALIDA com o campo em missingOrInvalidFields',
    valoresInvalidos: [null, 0, Number.NaN] },
  { id: 'ELE-G-I02', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'valor negativo ou não finito no motor → blocked ELE_ENTRADA_INVALIDA',
    valoresInvalidos: [-1, -0.5, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY] },
  { id: 'ELE-G-I03', regras: ['ELE-CA-03'], assinado: false,
    descricao: 'produto de cálcio diferente de gluconato e cloreto → blocked ELE_CA_PRODUTO_DESCONHECIDO',
    valoresInvalidos: ['', 'Gluconato', 'carbonato', 'cloreto ', null] },
  { id: 'ELE-G-I04', regras: ['ELE-GER-01'], assinado: false,
    descricao: 'fora dos limites que o navegador já impõe hoje → o leitor do formulário recusa com erro no campo (preservação)',
    valoresInvalidos: [] },
] as const

export const GOLDEN_IDS: readonly string[] = [
  ...GOLDEN_POTASSIO.map((c) => c.id),
  ...GOLDEN_BICARBONATO.map((c) => c.id),
  ...GOLDEN_CALCIO.map((c) => c.id),
  ...GOLDEN_FOSFORO.map((c) => c.id),
  ...GOLDEN_ENTRADAS_INVALIDAS.map((c) => c.id),
]

/** Todos os casos (inclusive I01–I04), para conferir a flag de assinatura em um só lugar. */
export const GOLDEN_ASSINATURAS: readonly { id: string; assinado: boolean }[] = [
  ...GOLDEN_POTASSIO,
  ...GOLDEN_BICARBONATO,
  ...GOLDEN_CALCIO,
  ...GOLDEN_FOSFORO,
  ...GOLDEN_ENTRADAS_INVALIDAS,
]
