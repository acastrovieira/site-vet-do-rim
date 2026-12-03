// HOMOL-001 (C0/D-T5 do @qa, A11Y-ELE-01): imprime em JSON o HTML do servidor da interface nova
// da Reposição Eletrolítica nos estados que o axe confere (`tests/e2e/reposicao-eletrolitica-axe-html.spec.ts`):
// primeiro render de cada módulo e cartões com resultado e com bloqueio dos golden.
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
  { nome: 'inicial (aba potássio)', tipo: 'inicial', html: renderizar(componente.ReposicaoEletroliticaCalculator) },
  { nome: 'formulário bicarbonato', tipo: 'inicial', html: renderizar(componente.FormularioBicarbonato) },
  { nome: 'formulário cálcio', tipo: 'inicial', html: renderizar(componente.FormularioCalcio) },
  { nome: 'formulário fósforo', tipo: 'inicial', html: renderizar(componente.FormularioFosforo) },
  { nome: 'K01 ok com aviso de 60 mEq/L', tipo: 'ok', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K01'), 'pilot'))) },
  { nome: 'K12 bloqueio P1', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K12'), 'pilot'))) },
  { nome: 'K14 bloqueio do teto', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K14'), 'pilot'))) },
  { nome: 'B01 ok', tipo: 'ok', html: cartao(apresentarBicarbonato(calcularBicarbonato(entrada(GOLDEN_BICARBONATO, 'ELE-G-B01'), 'pilot'))) },
  { nome: 'C01 ok', tipo: 'ok', html: cartao(apresentarCalcio(calcularCalcio(entrada(GOLDEN_CALCIO, 'ELE-G-C01'), 'pilot'))) },
  { nome: 'P01 ok', tipo: 'ok', html: cartao(apresentarFosforo(calcularFosforoIV(entrada(GOLDEN_FOSFORO, 'ELE-G-P01'), 'pilot'))) },
  { nome: 'P04 bloqueio (mensagem do dono)', tipo: 'blocked', html: cartao(apresentarFosforo(calcularFosforoIV(entrada(GOLDEN_FOSFORO, 'ELE-G-P04'), 'pilot'))) },
  // Estado versionado (`blocked`): o motor devolve ELE_SUSPENSO.
  { nome: 'suspenso (estado versionado blocked)', tipo: 'blocked', html: cartao(apresentarPotassio(calcularPotassio(entrada(GOLDEN_POTASSIO, 'ELE-G-K01')))) },
]

process.stdout.write(JSON.stringify(ESTADOS))
