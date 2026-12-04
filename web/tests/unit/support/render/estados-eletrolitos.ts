// HOMOL-001 (C0/D-T5 do @qa, A11Y-ELE-01): imprime em JSON o HTML do servidor da interface nova
// da Reposição Eletrolítica nos estados que o axe confere (`tests/e2e/reposicao-eletrolitica-axe-html.spec.ts`):
// primeiro render da calculadora em cada aba (com o aviso fixo de responsabilidade, AC36, e os
// seletores vazios, resposta 11) e cartões com resultado e com bloqueio dos golden (todos com o aviso).
//
// Roda como processo à parte (`node tests/unit/support/render/estados-eletrolitos.ts`) porque o
// carregador do Playwright transforma JSX para teste de componente; aqui o React real renderiza
// pelo harness `render.ts`, o mesmo dos testes unitários. Não é teste (não termina em .test.ts).
// Sem PII: só valores clínicos fixos dos golden; o estado `pilot` é passado ao motor pelo script.
import {
  apresentarBicarbonato,
  apresentarCalcio,
  apresentarFosforo,
  apresentarPotassio,
  type Apresentacao,
} from '../../../../src/lib/clinical/eletrolitos-apresentacao.ts'
import { calcularBicarbonato, calcularCalcio, calcularFosforoIV, calcularPotassio } from '../../../../src/lib/reposicao-eletrolitica-calculator.ts'
import { GOLDEN_BICARBONATO, GOLDEN_CALCIO, GOLDEN_FOSFORO, GOLDEN_POTASSIO } from '../homologacao/eletrolitos.golden.ts'
import { carregarTsx, renderizar } from './render.ts'

export type EstadoHtml = { nome: string; tipo: 'inicial' | 'ok' | 'blocked'; html: string }

function entrada<E>(casos: readonly { id: string; entrada: E }[], id: string): E {
  const caso = casos.find((c) => c.id === id)
  if (!caso) throw new Error(`golden ausente: ${id}`)
  return caso.entrada
}

const componente = await carregarTsx('components/ferramentas/ReposicaoEletroliticaCalculator.tsx')
const cartao = (apresentacao: Apresentacao) => renderizar(componente.ResultadoEletrolitos, { apresentacao })

const ESTADOS: EstadoHtml[] = [
  { nome: 'inicial (aba potássio, seletores vazios, aviso de responsabilidade)', tipo: 'inicial', html: renderizar(componente.ReposicaoEletroliticaCalculator) },
  { nome: 'inicial (aba bicarbonato)', tipo: 'inicial', html: renderizar(componente.ReposicaoEletroliticaCalculator, { abaInicial: 'bicarbonato' }) },
  { nome: 'inicial (aba cálcio)', tipo: 'inicial', html: renderizar(componente.ReposicaoEletroliticaCalculator, { abaInicial: 'calcio' }) },
  { nome: 'inicial (aba fósforo)', tipo: 'inicial', html: renderizar(componente.ReposicaoEletroliticaCalculator, { abaInicial: 'fosforo' }) },
  { nome: 'K01 ok com aviso de 60 mEq/L', tipo: 'ok', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K01'), 'pilot'))) },
  { nome: 'K12 bloqueio P1', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K12'), 'pilot'))) },
  { nome: 'K14 bloqueio do teto', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K14'), 'pilot'))) },
  { nome: 'B01 ok (total identificado como total)', tipo: 'ok', html: cartao(apresentarBicarbonato(calcularBicarbonato(entrada(GOLDEN_BICARBONATO, 'ELE-G-B01'), 'pilot'))) },
  { nome: 'B07 bloqueio BE positivo', tipo: 'blocked', html: cartao(apresentarBicarbonato(calcularBicarbonato(entrada(GOLDEN_BICARBONATO, 'ELE-G-B07'), 'pilot'))) },
  { nome: 'C01 ok', tipo: 'ok', html: cartao(apresentarCalcio(calcularCalcio(entrada(GOLDEN_CALCIO, 'ELE-G-C01'), 'pilot'))) },
  { nome: 'C28 ok (ionizado em mmol/L)', tipo: 'ok', html: cartao(apresentarCalcio(calcularCalcio(entrada(GOLDEN_CALCIO, 'ELE-G-C28'), 'pilot'))) },
  { nome: 'C29 bloqueio apresentação sem escolha', tipo: 'blocked', html: cartao(apresentarCalcio(calcularCalcio(entrada(GOLDEN_CALCIO, 'ELE-G-C29'), 'pilot'))) },
  { nome: 'P01 ok', tipo: 'ok', html: cartao(apresentarFosforo(calcularFosforoIV(entrada(GOLDEN_FOSFORO, 'ELE-G-P01'), 'pilot'))) },
  { nome: 'P04 bloqueio (mensagem do dono)', tipo: 'blocked', html: cartao(apresentarFosforo(calcularFosforoIV(entrada(GOLDEN_FOSFORO, 'ELE-G-P04'), 'pilot'))) },
  // HOMOL-001.2 (AC17 f): estados novos, com entradas dos golden candidatos.
  { nome: 'KF02 ok com K⁺ do fosfato no teto', tipo: 'ok', html: cartao(apresentarPotassio(calcularPotassio({ ...entrada(GOLDEN_POTASSIO, 'ELE-G-K02'), fosfatoK: 'fosfato_potassio_vmg', fosfatoTaxaMmolH: 0.2 }, 'pilot'))) },
  { nome: 'KF05 ok com total de K⁺ incompleto', tipo: 'ok', html: cartao(apresentarPotassio(calcularPotassio({ ...entrada(GOLDEN_POTASSIO, 'ELE-G-K02'), fosfatoK: 'outro_produto' }, 'pilot'))) },
  { nome: 'BM02/HD01 ok com mL de 8,4% e doses diluídas', tipo: 'ok', html: cartao(apresentarBicarbonato(calcularBicarbonato({ ...entrada(GOLDEN_BICARBONATO, 'ELE-G-B01'), volumeFinalDose25Ml: 20, volumeFinalDose50Ml: 30 }, 'pilot'))) },
  { nome: 'CE05/TX01 ok com Ca elementar e texto de infusão', tipo: 'ok', html: cartao(apresentarCalcio(calcularCalcio(entrada(GOLDEN_CALCIO, 'ELE-G-C01'), 'pilot'))) },
  { nome: 'DL02 ok com fosfato VMG diluído', tipo: 'ok', html: cartao(apresentarFosforo(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 4.2, produto: 'fosfato_potassio_vmg', volumeFinalMl: 20 }, 'pilot'))) },
  { nome: 'DL03 bloqueio volume final menor', tipo: 'blocked', html: cartao(apresentarFosforo(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 4.2, produto: 'fosfato_potassio_vmg', volumeFinalMl: 0.4 }, 'pilot'))) },
  // Estado versionado (`blocked`): o motor devolve ELE_SUSPENSO.
  { nome: 'suspenso (estado versionado blocked)', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K01')))) },
]

process.stdout.write(JSON.stringify(ESTADOS))
