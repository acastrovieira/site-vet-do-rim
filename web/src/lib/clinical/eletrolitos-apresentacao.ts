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
 * - HOMOL-001.2 (`eletrolitos-1.2.0`): linhas novas (fosfato em mL e mL/h, K⁺ do fosfato, diluição,
 *   cálcio elementar do gluconato, NaHCO₃ 8,4% em mL), cada uma só depois da escolha que a libera
 *   (produto, apresentação, resultado `ok`); todas truncadas em decimal exato (resposta 6).
 *   `TXT-CA-07` saiu (revogação 2); `TXT-CA-12` é texto do dono (aprovado).
 */
import { semNotacaoCientifica } from './decimal-exato.ts'
import type { ClinicalEngineResult } from './engine-result.ts'
import { FOSFATO_PRODUTOS, SOLUCOES_BASE } from './eletrolitos-produtos.ts'
import {
  exibirBicarbonato,
  exibirCalcioElementar,
  exibirDiluicaoBicarbonato,
  exibirFosfatoProduto,
  exibirFosforo,
  exibirPotassio,
  exibirPotassioComFosfato,
  exibirVolumeCalcio,
  exibirVolumesBicarbonato,
  formatArredondado,
} from '../forms/eletrolitos-form.ts'
import {
  BICARBONATO_FRACOES,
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
  'TXT-K-09': 'Outras infusões simultâneas não estão somadas ao K total.',
  'TXT-K-10': 'teto de 0,5 mEq/kg/h sobre o K total',
  'TXT-K-11': 'Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico.',
  'TXT-K-12': 'Total de K⁺ incompleto até identificar a concentração do fosfato.',
  'TXT-HC-04': 'de X a Y mEq',
  'TXT-HC-05': 'Um quarto a metade do resultado; administrar lentamente.',
  'TXT-HC-06': 'Repetir a gasometria em 30 minutos.',
  'TXT-HC-07': 'Total calculado pela fórmula (100%), não é dose: X mEq',
  'TXT-HC-09': 'de X a Y mL (faixa de 25% a 50%)',
  'TXT-CA-05': 'Interprete o cálcio ionizado junto com os sinais clínicos.',
  'TXT-CA-06': 'Cálcio total baixo isolado deve levar à avaliação do cálcio ionizado, especialmente com alteração de proteínas plasmáticas.',
  'TXT-CA-08': 'Os limites valem só para a administração inicial; a reposição subsequente não é calculada.',
  'TXT-CA-12': 'Administrar lentamente, ao longo de 10–20 minutos, conforme a resposta. Monitorar o ECG, se possível. Se ocorrer bradicardia ou encurtamento do intervalo QT, reduzir a velocidade ou interromper temporariamente.',
  'TXT-P-04': 'Cálculo intravenoso só após confirmação da indicação clínica.',
  'TXT-P-05': 'Taxa inicial do projeto: 0,02 mmol/kg/h por 6 horas, escolha de protocolo dentro da faixa publicada de 0,01 a 0,03 mmol/kg/h por 6 h. A taxa individual é critério clínico.',
  'TXT-P-06': 'Após as 6 h: nova dosagem de fósforo, cálcio, potássio e sódio antes de decidir pela continuidade.',
  'TXT-P-07': 'Contraindicação de fosfato IV em paciente oligúrico ou hipercalcêmico.',
  'TXT-P-08': 'Para o teto de 0,5 mEq/kg/h, informe a taxa do fosfato (mmol/h) na aba de potássio.',
  'TXT-MG-02': 'Magnésio não está disponível nesta versão: permanece em revisão clínica.',
  'TXT-GER-07': 'Versão do motor: {engineVersion} · Conjunto de fontes: {sourceSetVersion}',
  'TXT-GER-09': 'Conferi o valor e a unidade',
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
  'TXT-UI-11': 'K⁺ do fluido-base antes de adicionar medicamentos (mEq/L)',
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
  'TXT-UI-42': 'Solução-base',
  'TXT-UI-43': 'Escolher uma solução preenche o K⁺ do fluido-base; o valor pode ser digitado se o fluido não estiver na lista.',
  'TXT-UI-44': 'O paciente recebe fosfato de potássio?',
  'TXT-UI-45': 'Não',
  'TXT-UI-46': 'Sim, fosfato de potássio VMG',
  'TXT-UI-47': 'Sim, outro produto ou concentração não identificada',
  'TXT-UI-48': 'Taxa do fosfato de potássio (mmol/h)',
  'TXT-UI-49': 'Mesma unidade da taxa absoluta (mmol/h) do cartão do fósforo.',
  'TXT-UI-50': 'K⁺ do fosfato',
  'TXT-UI-51': 'K⁺ total com o fosfato',
  'TXT-UI-52': 'Volume a aspirar da solução a 8,4%',
  'TXT-UI-53': 'Total da fórmula (100%) em volume, não é dose',
  'TXT-UI-54': 'O aparelho também pode fornecer mg/dL, com valores numéricos diferentes.',
  'TXT-UI-55': 'Cálcio elementar',
  'TXT-UI-56': 'Produto de fosfato',
  'TXT-UI-57': 'Sem produto escolhido, o resultado mostra só os mmol.',
  'TXT-UI-58': 'Volume final total após diluição (mL)',
  'TXT-UI-59': 'Opcional. Volume final = volume da dose + diluente; preencher um calcula o outro. Vazio: sem diluição.',
  'TXT-UI-60': 'Volume total do produto',
  'TXT-UI-61': 'Taxa do produto',
  'TXT-UI-62': 'K⁺ fornecido pelo fosfato',
  'TXT-UI-63': 'Concentração após a diluição',
  'TXT-UI-64': 'Taxa após a diluição',
  // HOMOL-001.2, AC25 e AC26 (decisões do dono de 2026-12-04): diluição em dois campos ligados,
  // no fosfato e em cada dose indicada do bicarbonato; o rótulo do diluente não cita produto.
  'TXT-UI-65': 'Volume de diluente adicionado (mL)',
  'TXT-UI-66': 'Dose de 25%: volume final total após diluição (mL)',
  'TXT-UI-67': 'Dose de 25%: volume de diluente adicionado (mL)',
  'TXT-UI-68': 'Dose de 50%: volume final total após diluição (mL)',
  'TXT-UI-69': 'Dose de 50%: volume de diluente adicionado (mL)',
  'TXT-UI-70': 'Dose de 25% diluída: volume a administrar',
  'TXT-UI-71': 'Dose de 50% diluída: volume a administrar',
} as const

export type TextoId = keyof typeof TEXTOS_INTERFACE

/** Texto de cada código de aviso do motor (inventário do 01 §6). */
export const TEXTO_DO_AVISO: Readonly<Record<string, string>> = {
  [K_AVISOS.diureseFuncaoRenal]: TEXTOS_INTERFACE['TXT-K-08'],
  [K_AVISOS.infusoesNaoSomadas]: TEXTOS_INTERFACE['TXT-K-09'],
  [K_AVISOS.concentracaoAcima60]: TEXTOS_INTERFACE['TXT-K-11'],
  [K_AVISOS.totalIncompletoFosfato]: TEXTOS_INTERFACE['TXT-K-12'],
  [HC_AVISOS.fracaoLentamente]: TEXTOS_INTERFACE['TXT-HC-05'],
  [HC_AVISOS.gasometria30Min]: TEXTOS_INTERFACE['TXT-HC-06'],
  [CA_AVISOS.interpretarIonizado]: TEXTOS_INTERFACE['TXT-CA-05'],
  [CA_AVISOS.calcioTotal]: TEXTOS_INTERFACE['TXT-CA-06'],
  [CA_AVISOS.tempoInfusao]: TEXTOS_INTERFACE['TXT-CA-12'],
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

/**
 * Opções do seletor "Solução-base" (ELE-K-09, AC2 a): nome e apresentação do material e o K⁺ da
 * bolsa original. Rótulos de opção `TXT-OPC-04` (catálogo `eletrolitos-produtos.ts`).
 */
export const OPCOES_SOLUCAO_BASE: readonly { value: string; label: string; textoDoCampo: string }[] = SOLUCOES_BASE.map((s) => ({
  value: s.id,
  label: `${s.rotulo}: ${s.textoDoCampo} mEq/L`,
  textoDoCampo: s.textoDoCampo,
}))

/** Opções do seletor "Produto de fosfato" (ELE-P-06, AC3; uma só: resposta 4). Rótulo `TXT-OPC-05`. */
export const OPCOES_PRODUTO_FOSFATO: readonly { value: string; label: string }[] = Object.entries(FOSFATO_PRODUTOS).map(([value, p]) => ({ value, label: p.rotulo }))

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
      const linhas: LinhaResultado[] = [
        { rotulo: TEXTOS_INTERFACE['TXT-UI-28'], valor: `${valor.faixa} mEq/L` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-29'], valor: `${exibido.kclMeqNoFrasco} mEq (${exibido.kclMlAdicionar} mL)` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-30'], valor: `${exibido.concTotalMeqL} mEq/L` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-31'], valor: `${exibido.doseMeqH} mEq/h · ${exibido.doseMeqKgH} mEq/kg/h` },
      ]
      // ELE-K-10 (AC24 d): as linhas da bolsa ficam; com o fosfato VMG, duas linhas novas.
      if (valor.fosfato) {
        const comFosfato = exibirPotassioComFosfato({ kclMeqL: valor.kclMeqL, kFluidoBaseMeqL: valor.kFluidoBaseMeqL, fosfato: valor.fosfato })
        linhas.push(
          { rotulo: TEXTOS_INTERFACE['TXT-UI-50'], valor: `${comFosfato.kMeqH} mEq/h` },
          { rotulo: TEXTOS_INTERFACE['TXT-UI-51'], valor: `${comFosfato.kTotalMeqKgH} mEq/kg/h` },
        )
      }
      return linhas
    },
    TEXTOS_INTERFACE['TXT-K-10'],
  )
}

/**
 * Bicarbonato: a linha "NaHCO₃" mostra só os extremos 25% e 50% ("de X a Y mEq"); o total da
 * fórmula (100%) vai na nota, separado dos extremos e identificado como total, não como dose
 * (`TXT-HC-07`, ELE-HC-05, resposta 7). ELE-HC-06 (HOMOL-001.2, AC7): a faixa em mL da solução a
 * 8,4% numa linha própria, identificada como faixa ("Volume a aspirar da solução a 8,4%"), e o total
 * em mL em OUTRA linha, identificada como total e não como dose (decisão do dono de 2026-12-04).
 */
function diluida(valor: BicarbonatoResultado, chave: 'diluicao25' | 'diluicao50', fracao: number, rotulo: string): LinhaResultado[] {
  const diluicao = valor[chave]
  if (!diluicao) return []
  const d = exibirDiluicaoBicarbonato({ deficitBaseMeqL: valor.deficitBaseMeqL, pesoKg: valor.pesoKg, fracao, volumeFinalMl: diluicao.volumeFinalMl, ...(diluicao.diluenteMl === undefined ? {} : { diluenteMl: diluicao.diluenteMl }) })
  return [{ rotulo, valor: `${d.volumeMl} mL a ${d.concentracaoMeqMl} mEq/mL` }]
}

export function apresentarBicarbonato(resultado: ClinicalEngineResult<BicarbonatoResultado>): Apresentacao {
  const nota = resultado.status === 'ok' ? TEXTOS_INTERFACE['TXT-HC-07'].replace('X', exibirBicarbonato(resultado.value).totalMeq) : null
  return apresentar(
    resultado,
    (valor) => {
      const exibido = exibirBicarbonato(valor)
      const ml = exibirVolumesBicarbonato(valor)
      return [
        { rotulo: TEXTOS_INTERFACE['TXT-UI-32'], valor: TEXTOS_INTERFACE['TXT-HC-04'].replace('X', exibido.dose25Meq).replace('Y', exibido.dose50Meq) },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-52'], valor: TEXTOS_INTERFACE['TXT-HC-09'].replace('X', ml.dose25Ml).replace('Y', ml.dose50Ml) },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-53'], valor: `${ml.totalMl} mL` },
        // ELE-HC-07 (AC26): só a dose com volume final informado; o total (100%) não é diluído.
        ...diluida(valor, 'diluicao25', BICARBONATO_FRACOES[0], TEXTOS_INTERFACE['TXT-UI-70']),
        ...diluida(valor, 'diluicao50', BICARBONATO_FRACOES[1], TEXTOS_INTERFACE['TXT-UI-71']),
      ]
    },
    nota,
  )
}

const ESPECIE_ROTULO = { cao: TEXTOS_INTERFACE['TXT-UI-16'], gato: TEXTOS_INTERFACE['TXT-UI-17'] } as const

export function apresentarCalcio(resultado: ClinicalEngineResult<CalcioResultado>): Apresentacao {
  return apresentar(resultado, (valor) => {
    // ELE-CA-06 (resposta 3): volume truncado em 2 casas, em decimal exato a partir da dose e do
    // peso recebidos (nunca do `volumeMl` em ponto flutuante). Ionizado como digitado, em mmol/L.
    const linhas: LinhaResultado[] = [
      { rotulo: TEXTOS_INTERFACE['TXT-UI-33'], valor: `${ESPECIE_ROTULO[valor.especie]} · ${valor.sal} ${valor.concentracao}` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-34'], valor: `${semArredondar(valor.caIonizado)} ${valor.caIonizadoUnidade}` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-35'], valor: `${exibirVolumeCalcio(valor)} mL` },
    ]
    // ELE-CA-07 (AC5): só com gluconato 10% (o motor só devolve o mg nesse caso; cloreto oculto, AC6).
    if (valor.caElementarMg !== undefined) linhas.push({ rotulo: TEXTOS_INTERFACE['TXT-UI-55'], valor: `${exibirCalcioElementar(valor)} mg de Ca elementar` })
    return linhas
  })
}

/**
 * Fósforo IV. Sem produto: só os mmol (golden P01–P08). Com o produto VMG (ELE-P-06/07, AC3 e AC4):
 * volume total e taxa em mL e mL/h (2 casas), K⁺ fornecido em mEq e mEq/h (3 casas) e a nota de que
 * a taxa do fosfato vai na aba de potássio (`TXT-P-08`); com volume final (ELE-P-08, AC25): a
 * concentração após a diluição (3 casas) e a taxa ajustada (2 casas), mantendo o volume a aspirar.
 */
export function apresentarFosforo(resultado: ClinicalEngineResult<FosforoIVResultado>): Apresentacao {
  const nota = resultado.status === 'ok' && resultado.value.produto ? TEXTOS_INTERFACE['TXT-P-08'] : null
  return apresentar(resultado, (valor) => {
    const exibido = exibirFosforo(valor)
    const linhas: LinhaResultado[] = [
      { rotulo: TEXTOS_INTERFACE['TXT-UI-37'], valor: `${formatArredondado(valor.taxaMmolKgH, 2)} mmol/kg/h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-38'], valor: `${exibido.taxaMmolH} mmol/h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-39'], valor: `${valor.duracaoH} h` },
      { rotulo: TEXTOS_INTERFACE['TXT-UI-40'], valor: `${exibido.totalMmol} mmol` },
    ]
    if (valor.produto) {
      const p = exibirFosfatoProduto(valor.produto)
      linhas.push(
        { rotulo: TEXTOS_INTERFACE['TXT-UI-60'], valor: `${p.volumeMl} mL` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-61'], valor: `${p.taxaMlH} mL/h` },
        { rotulo: TEXTOS_INTERFACE['TXT-UI-62'], valor: `${p.kMeq} mEq · ${p.kMeqH} mEq/h` },
      )
      if (p.diluicao) {
        linhas.push(
          { rotulo: TEXTOS_INTERFACE['TXT-UI-63'], valor: `${p.diluicao.concentracaoMmolMl} mmol/mL` },
          { rotulo: TEXTOS_INTERFACE['TXT-UI-64'], valor: `${p.diluicao.taxaMlH} mL/h` },
        )
      }
    }
    return linhas
  }, nota)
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
