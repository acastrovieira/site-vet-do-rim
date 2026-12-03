/**
 * @file eletrolitos-apresentacao.ts
 * Apresentação da Reposição Eletrolítica (HOMOL-001, Ondas C e F; AC19, AC21, AC32 c), sem React
 * e sem DOM: transforma o resultado do motor (`ClinicalEngineResult`) no que a tela mostra.
 *
 * - Não recalcula nem corrige o motor: só formata os brutos com as regras de exibição propostas
 *   (`forms/eletrolitos-form.ts`, 01 §4). O volume do cálcio é dose × peso com 2 casas truncadas,
 *   em decimal exato (ELE-CA-06, resposta 3); `TXT-UI-36` ("PENDENTE") foi removido.
 * - Todo texto vem do inventário do artefato 1 (`docs/clinical/eletrolitos/01-especificacao-clinica.md`
 *   §6), com o mesmo ID; um teste confere texto a texto. Todos são `proposta — PENDENTE` (exceto a
 *   mensagem do dono para fósforo ≥ 3,0, que vem do motor) e só vão ao ar depois de aprovados
 *   (guardrail AC28).
 * - `blocked` não carrega número: mostra só a mensagem do motor.
 * - Qualquer mudança de campo, módulo, espécie ou apresentação limpa o resultado (`proximoResultado`).
 */
import { semNotacaoCientifica } from './decimal-exato.ts'
import type { ClinicalEngineResult } from './engine-result.ts'
import { exibirBicarbonato, exibirFosforo, exibirPotassio, exibirVolumeCalcio, formatArredondado } from '../forms/eletrolitos-form.ts'
import {
  CA_AVISOS,
  HC_AVISOS,
  K_AVISOS,
  P_AVISOS,
  type BicarbonatoResultado,
  type CalcioResultado,
  type FosforoIVResultado,
  type PotassioResultado,
} from '../reposicao-eletrolitica-calculator.ts'

/** Textos da interface, com o ID do inventário do 01 §6 (todos `proposta — PENDENTE`). */
export const TEXTOS_INTERFACE = {
  'TXT-K-08': 'Antes de administrar potássio, confira a diurese (ausência de oligúria/anúria) e a função renal do paciente.',
  'TXT-K-09': 'Fosfato de potássio e outras infusões simultâneas não estão somados ao K total.',
  'TXT-K-10': 'teto de 0,5 mEq/kg/h sobre o K total',
  'TXT-K-11': 'Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico.',
  'TXT-HC-04': 'de X a Y mEq',
  'TXT-HC-05': 'Um quarto a metade do resultado; administrar lentamente.',
  'TXT-HC-06': 'Repetir a gasometria em 30 minutos.',
  'TXT-HC-07': 'Total calculado pela fórmula (100%), não é dose: X mEq',
  'TXT-CA-05': 'Interprete o cálcio ionizado junto com os sinais clínicos.',
  'TXT-CA-06': 'Cálcio total baixo isolado deve levar à avaliação do cálcio ionizado, especialmente com alteração de proteínas plasmáticas.',
  'TXT-CA-07': 'Monitorização eletrocardiográfica na administração IV.',
  'TXT-CA-08': 'Os limites valem só para a administração inicial; a reposição subsequente não é calculada.',
  'TXT-P-04': 'Cálculo intravenoso só após confirmação da indicação clínica.',
  'TXT-P-05': 'Taxa inicial do projeto: 0,02 mmol/kg/h por 6 horas, escolha de protocolo dentro da faixa publicada de 0,01 a 0,03 mmol/kg/h por 6 h. A taxa individual é critério clínico.',
  'TXT-P-06': 'Após as 6 h: nova dosagem de fósforo, cálcio, potássio e sódio antes de decidir pela continuidade.',
  'TXT-P-07': 'Contraindicação de fosfato IV em paciente oligúrico ou hipercalcêmico.',
  'TXT-MG-02': 'Magnésio não está disponível nesta versão: permanece em revisão clínica.',
  'TXT-GER-07': 'Versão do motor: {engineVersion} · Conjunto de fontes: {sourceSetVersion}',
  'TXT-GER-08': 'As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta.',
  'TXT-UI-01': 'Módulo da calculadora',
  'TXT-UI-02': 'Potássio (K⁺)',
  'TXT-UI-03': 'Bicarbonato (HCO₃⁻)',
  'TXT-UI-04': 'Cálcio (Ca²⁺)',
  'TXT-UI-05': 'Fósforo IV',
  'TXT-UI-06': 'K⁺ sérico (mEq/L)',
  'TXT-UI-07': 'Peso (kg)',
  'TXT-UI-08': 'Vazão do fluido (mL/h)',
  'TXT-UI-09': 'Frasco (mL)',
  'TXT-UI-10': 'Concentração do KCl',
  'TXT-UI-11': 'K⁺ do fluido-base (mEq/L)',
  'TXT-UI-12': '0 é aceito.',
  'TXT-UI-13': 'Base excess (mEq/L)',
  'TXT-UI-14': 'Com sinal, como sai na gasometria (ex.: −10).',
  'TXT-UI-15': 'Espécie',
  'TXT-UI-16': 'Cão',
  'TXT-UI-17': 'Gato',
  'TXT-UI-18': 'Apresentação',
  'TXT-UI-19': 'Gluconato de cálcio 10%',
  'TXT-UI-20': 'Cloreto de cálcio 10%',
  'TXT-UI-21': 'Cálcio ionizado ({unidade})',
  'TXT-UI-22': 'Dose IV inicial (mL/kg)',
  'TXT-UI-23': 'Fósforo sérico (mg/dL)',
  'TXT-UI-24': 'Calcular',
  'TXT-UI-25': 'Resultado',
  'TXT-UI-26': 'Sem resultado',
  'TXT-UI-27': 'Avisos',
  'TXT-UI-28': 'Faixa de K⁺ sérico (tabela 5-2)',
  'TXT-UI-29': 'KCl a adicionar ao frasco',
  'TXT-UI-30': 'K total (fluido-base + KCl)',
  'TXT-UI-31': 'Dose de K',
  'TXT-UI-32': 'NaHCO₃',
  'TXT-UI-33': 'Espécie e apresentação',
  'TXT-UI-34': 'Cálcio ionizado',
  'TXT-UI-35': 'Volume (mL)',
  'TXT-UI-37': 'Taxa por kg',
  'TXT-UI-38': 'Taxa absoluta',
  'TXT-UI-39': 'Duração',
  'TXT-UI-40': 'Total',
  'TXT-UI-41': 'Escolha',
} as const

export type TextoId = keyof typeof TEXTOS_INTERFACE

/** Texto de cada código de aviso do motor (inventário do 01 §6). */
export const TEXTO_DO_AVISO: Readonly<Record<string, string>> = {
  [K_AVISOS.diureseFuncaoRenal]: TEXTOS_INTERFACE['TXT-K-08'],
  [K_AVISOS.infusoesNaoSomadas]: TEXTOS_INTERFACE['TXT-K-09'],
  [K_AVISOS.concentracaoAcima60]: TEXTOS_INTERFACE['TXT-K-11'],
  [HC_AVISOS.fracaoLentamente]: TEXTOS_INTERFACE['TXT-HC-05'],
  [HC_AVISOS.gasometria30Min]: TEXTOS_INTERFACE['TXT-HC-06'],
  [CA_AVISOS.interpretarIonizado]: TEXTOS_INTERFACE['TXT-CA-05'],
  [CA_AVISOS.calcioTotal]: TEXTOS_INTERFACE['TXT-CA-06'],
  [CA_AVISOS.ecg]: TEXTOS_INTERFACE['TXT-CA-07'],
  [CA_AVISOS.soAdministracaoInicial]: TEXTOS_INTERFACE['TXT-CA-08'],
  [P_AVISOS.indicacaoClinica]: TEXTOS_INTERFACE['TXT-P-04'],
  [P_AVISOS.faixaPublicada]: TEXTOS_INTERFACE['TXT-P-05'],
  [P_AVISOS.novaDosagem6h]: TEXTOS_INTERFACE['TXT-P-06'],
  [P_AVISOS.contraindicacao]: TEXTOS_INTERFACE['TXT-P-07'],
}

export type LinhaResultado = { rotulo: string; valor: string }

export type Apresentacao =
  | { status: 'ok'; titulo: string; linhas: LinhaResultado[]; nota: string | null; avisos: string[]; versoes: string }
  | { status: 'blocked'; titulo: string; mensagem: string }

/** Texto de um aviso do motor; código desconhecido é erro (nenhum aviso some em silêncio). */
export function textoDoAviso(codigo: string): string {
  const texto = TEXTO_DO_AVISO[codigo]
  if (texto === undefined) throw new Error(`aviso sem texto no inventário: ${codigo}`)
  return texto
}

/** Rótulo do campo do cálcio ionizado com a unidade (resposta 1: `mmol/L`). */
export function rotuloCalcioIonizado(unidade: string): string {
  return TEXTOS_INTERFACE['TXT-UI-21'].replace('{unidade}', unidade)
}

/**
 * Número como recebido, sem arredondar (cálcio ionizado não é julgado nem arredondado), sempre em
 * notação decimal comum (UX-ELE-02: `String(1e-7)` seria "1e-7").
 */
function semArredondar(valor: number): string {
  return semNotacaoCientifica(String(valor)).replace('.', ',')
}

function apresentar<T extends { avisos: string[] }>(
  resultado: ClinicalEngineResult<T>,
  linhas: (valor: T) => LinhaResultado[],
  nota: string | null = null,
): Apresentacao {
  if (resultado.status === 'blocked') {
    return { status: 'blocked', titulo: TEXTOS_INTERFACE['TXT-UI-26'], mensagem: resultado.userMessage }
  }
  return {
    status: 'ok',
    titulo: TEXTOS_INTERFACE['TXT-UI-25'],
    linhas: linhas(resultado.value),
    nota,
    avisos: resultado.value.avisos.map(textoDoAviso),
    versoes: TEXTOS_INTERFACE['TXT-GER-07']
      .replace('{engineVersion}', resultado.engineVersion)
      .replace('{sourceSetVersion}', resultado.sourceSetVersion),
  }
}

export function apresentarPotassio(resultado: ClinicalEngineResult<PotassioResultado>): Apresentacao {
  return apresentar(
    resultado,
    (valor) => {
      const exibido = exibirPotassio(valor)
      return [
        { rotulo: TEXTOS_INTERFACE['TXT-UI-28'], valor: `${valor.faixa} mEq/L` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-29'], valor: `${exibido.kclMeqNoFrasco} mEq (${exibido.kclMlAdicionar} mL)` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-30'], valor: `${exibido.concTotalMeqL} mEq/L` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-31'], valor: `${exibido.doseMeqH} mEq/h · ${exibido.doseMeqKgH} mEq/kg/h` },
      ]
    },
    TEXTOS_INTERFACE['TXT-K-10'],
  )
}

/**
 * Bicarbonato: a linha "NaHCO₃" mostra só os extremos 25% e 50% ("de X a Y mEq"); o total da
 * fórmula (100%) vai na nota, separado dos extremos e identificado como total, não como dose
 * (`TXT-HC-07`, ELE-HC-05, resposta 7). Nenhum mL (o fator de NaHCO₃ é `HOMOL-001.2`).
 */
export function apresentarBicarbonato(resultado: ClinicalEngineResult<BicarbonatoResultado>): Apresentacao {
  const nota = resultado.status === 'ok' ? TEXTOS_INTERFACE['TXT-HC-07'].replace('X', exibirBicarbonato(resultado.value).totalMeq) : null
  return apresentar(
    resultado,
    (valor) => {
      const exibido = exibirBicarbonato(valor)
      return [{ rotulo: TEXTOS_INTERFACE['TXT-UI-32'], valor: TEXTOS_INTERFACE['TXT-HC-04'].replace('X', exibido.dose25Meq).replace('Y', exibido.dose50Meq) }]
    },
    nota,
  )
}

const ESPECIE_ROTULO = { cao: TEXTOS_INTERFACE['TXT-UI-16'], gato: TEXTOS_INTERFACE['TXT-UI-17'] } as const

export function apresentarCalcio(resultado: ClinicalEngineResult<CalcioResultado>): Apresentacao {
  return apresentar(resultado, (valor) => {
    // ELE-CA-06 (resposta 3): volume truncado em 2 casas, em decimal exato a partir da dose e do
    // peso recebidos (nunca do `volumeMl` em ponto flutuante). Ionizado como digitado, em mmol/L.
    return [
      { rotulo: TEXTOS_INTERFACE['TXT-UI-33'], valor: `${ESPECIE_ROTULO[valor.especie]} · ${valor.sal} ${valor.concentracao}` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-34'], valor: `${semArredondar(valor.caIonizado)} ${valor.caIonizadoUnidade}` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-35'], valor: `${exibirVolumeCalcio(valor)} mL` },
    ]
  })
}

export function apresentarFosforo(resultado: ClinicalEngineResult<FosforoIVResultado>): Apresentacao {
  return apresentar(resultado, (valor) => {
    const exibido = exibirFosforo(valor)
    return [
      { rotulo: TEXTOS_INTERFACE['TXT-UI-37'], valor: `${formatArredondado(valor.taxaMmolKgH, 2)} mmol/kg/h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-38'], valor: `${exibido.taxaMmolH} mmol/h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-39'], valor: `${valor.duracaoH} h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-40'], valor: `${exibido.totalMmol} mmol` },
    ]
  })
}

/** Eventos da tela que mexem no resultado exibido (plano §10 `:316`). */
export type EventoResultado = { tipo: 'calculado'; apresentacao: Apresentacao } | { tipo: 'entradaAlterada' } | { tipo: 'moduloAlterado' }

/**
 * Próximo resultado exibido: só um cálculo novo mostra resultado; qualquer mudança de campo,
 * espécie, apresentação ou módulo limpa o anterior (nenhum valor velho fica na tela).
 */
export function proximoResultado(_atual: Apresentacao | null, evento: EventoResultado): Apresentacao | null {
  return evento.tipo === 'calculado' ? evento.apresentacao : null
}
