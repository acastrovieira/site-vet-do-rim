'use client'

// Reposição Eletrolítica, motor `eletrolitos-1.2.1` (HOMOL-001, Ondas C e F; AC18–AC23, AC32 c;
// complementos da HOMOL-001.2: AC1–AC5, AC7–AC12, AC17, AC23–AC25).
//
// CONTIDA: nenhuma página monta este componente enquanto `ELETROLITOS_ESTADO` não for liberado
// com o termo assinado (Onda D; guardrails em tests/unit/guardrails/). Mesmo montado, o motor
// devolve `ELE_SUSPENSO` fora de `pilot`/`released`: o componente NUNCA passa o estado ao motor
// (guardrail), só a entrada lida pelo parser.
//
// - Só potássio, bicarbonato, cálcio e fósforo IV. Magnésio: só a nota TXT-MG-02, sem aba,
//   campo nem número. Nada do fósforo antigo, das opções de reajuste do potássio, do cálcio
//   elementar do cloreto (oculto até a referência, pergunta 1 da HOMOL-001.2) nem do cloreto
//   felino (o motor bloqueia).
// - HOMOL-001.2: seletor "Solução-base" que só PREENCHE o K⁺ do fluido-base (ELE-K-09; editar o campo
//   à mão limpa a escolha); pergunta obrigatória do fosfato de potássio na aba de potássio, com a
//   taxa em mmol/h só para o VMG (ELE-K-10); produto de fosfato opcional e volume final opcional
//   na aba de fósforo (ELE-P-06 a 08); confirmação "Conferi o valor e a unidade" junto do campo fora
//   da faixa documentada, desfeita quando o valor muda (ELE-GER-05). Nenhuma instrução de diluição.
//   Nada disso é registrado nem enviado (AC20).
// - Campos de texto com vírgula decimal, lidos por `forms/eletrolitos-form.ts`; `Field`, resumo em
//   região viva e foco no primeiro inválido (`useFormErrorFeedback`).
// - O resultado fica numa região `aria-live` montada desde o primeiro render; qualquer mudança
//   de campo, espécie, apresentação ou módulo limpa o resultado anterior.
// - Não recalcula: formata o resultado do motor (`clinical/eletrolitos-apresentacao.ts`). Textos
//   do inventário do artefato 1 (todos `proposta — PENDENTE`, exceto a mensagem do dono).
// - Privacidade (AC22): sem rede, sem armazenamento, sem analytics; o botão de envio fica
//   desabilitado até a hidratação (sem JavaScript o formulário não envia nada pela URL).
// - Aviso fixo de responsabilidade (AC36, ELE-GER-04, TXT-GER-08): fora dos painéis das abas (vale
//   para as 4 abas e para todo estado do formulário) e dentro de todo cartão de resultado e de
//   bloqueio. Sem condição, sem botão de fechar, sem `hidden`/`aria-hidden`/`sr-only` (guardrail).
// CSP: só classes literais; nenhum atributo style nem elemento style/script.
import { useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react'

import { Field, FieldGroup, FormErrorSummary } from '@/components/ui/Field'
import { useFormErrorFeedback } from '@/hooks/useFormErrorFeedback'
import {
  OPCOES_PRODUTO_FOSFATO,
  OPCOES_SOLUCAO_BASE,
  TEXTOS_INTERFACE as T,
  apresentarBicarbonato,
  apresentarCalcio,
  apresentarFosforo,
  apresentarPotassio,
  proximoResultado,
  rotuloCalcioIonizado,
  type Apresentacao,
} from '@/lib/clinical/eletrolitos-apresentacao'
import { orderedErrorLabels, withoutFieldError } from '@/lib/forms/field-a11y'
import {
  parseBicarbonatoForm,
  parseCalcioForm,
  parseFosforoForm,
  parsePotassioForm,
  sincronizarDiluicao,
  volumeDoseBicarbonato,
  volumeDoseFosfato,
  type FieldErrors,
  type LadoDiluicao,
  type ParseResult,
  type VolumeExato,
} from '@/lib/forms/eletrolitos-form'
import {
  BAG_SIZES_ML,
  BICARBONATO_FRACOES,
  CALCIO_IONIZADO_UNIDADE,
  KCL_CONCENTRATIONS,
  calcularBicarbonato,
  calcularCalcio,
  calcularFosforoIV,
  calcularPotassio,
} from '@/lib/reposicao-eletrolitica-calculator'
import { ELETROLITOS_FORM_MESSAGES } from '@/lib/forms/eletrolitos-form'

// ─── Utilidades ──────────────────────────────────────────────────────────────

/** `false` no HTML do servidor e na hidratação; `true` depois, no cliente (sem efeito). */
const semAssinatura = () => () => {}
function useHidratado(): boolean {
  return useSyncExternalStore(semAssinatura, () => true, () => false)
}

function textoDoCampo(fd: FormData, nome: string): string | null {
  const valor = fd.get(nome)
  return typeof valor === 'string' ? valor : null
}

type Campo<K extends string> = { key: K; label: string }

/** Cálculo de um módulo: o cartão e, se o motor recusou um campo, o erro nele (AC25 c). */
type Calculo<K extends string> = { apresentacao: Apresentacao; erros?: FieldErrors<K> }

/** Valor do controle alterado (texto, lista, opção, confirmação). */
function valorDoAlvo(alvo: EventTarget): string {
  const valor = (alvo as { value?: unknown }).value
  return typeof valor === 'string' ? valor : ''
}

/**
 * Estado inicial FORÇADO de um formulário (A11Y-ELE-04 do QA): só para renderizar no servidor os
 * estados condicionais (campo da taxa do fosfato, campos de diluição, confirmação de faixa, erros
 * novos) que o axe confere (`tests/unit/support/render/estados-eletrolitos.ts`). A página nunca o
 * passa (como `abaInicial`); sem ele, o formulário nasce vazio.
 */
export type EstadoInicialFormulario = {
  readonly erros?: Readonly<Record<string, string>>
  readonly foraDaFaixa?: readonly string[]
  readonly observado?: Readonly<Record<string, string>>
}

/**
 * Estado e handlers de um módulo: leitura pelo parser, erros por campo, resumo em região viva,
 * foco no primeiro inválido e resultado limpo a cada mudança de entrada.
 *
 * HOMOL-001.2: `foraDaFaixa` guarda os campos que mostram a confirmação "Conferi o valor e a
 * unidade" (AC8); mudar o valor de um deles desmonta a confirmação, que volta desmarcada (AC8 d).
 * `observados` guarda o valor de seletores que mostram campos condicionais (resposta do fosfato,
 * produto); `aoMudar` deixa o formulário reagir a um campo (solução-base preenche o fluido-base).
 */
function useModulo<K extends string, V>(
  campos: readonly Campo<K>[],
  ler: (fd: FormData) => ParseResult<K, V>,
  calcular: (valores: V) => Calculo<K>,
  /** Reage a um campo e devolve os campos que escreveu por código (limpos como um valor novo). */
  aoMudar?: (nome: string, valor: string, form: HTMLFormElement) => readonly string[],
  inicial: EstadoInicialFormulario = {},
) {
  const formRef = useRef<HTMLFormElement>(null)
  const { summary, reportErrors } = useFormErrorFeedback(formRef)
  const [erros, setErros] = useState<FieldErrors<K>>((inicial.erros ?? {}) as FieldErrors<K>)
  const [resultado, setResultado] = useState<Apresentacao | null>(null)
  const [foraDaFaixa, setForaDaFaixa] = useState<readonly string[]>(inicial.foraDaFaixa ?? [])
  const [observado, setObservado] = useState<Readonly<Record<string, string>>>(inicial.observado ?? {})

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const { errors, values, foraDaFaixa: fora } = ler(new FormData(e.currentTarget))
    const calculo = values ? calcular(values) : null
    const todos = { ...errors, ...calculo?.erros }
    setErros(todos)
    setForaDaFaixa(fora ?? [])
    reportErrors(orderedErrorLabels(campos, todos))
    setResultado((atual) => proximoResultado(atual, calculo ? { tipo: 'calculado', apresentacao: calculo.apresentacao } : { tipo: 'entradaAlterada' }))
  }

  /** Mudança em qualquer campo (texto, lista, espécie, apresentação, confirmação): limpa o resultado. */
  function aoAlterar(e: FormEvent<HTMLFormElement>) {
    const nome = (e.target as { name?: unknown }).name
    if (typeof nome === 'string') {
      const valor = valorDoAlvo(e.target)
      setErros((atuais) => withoutFieldError(atuais, nome as K))
      // AC8 d: valor novo desfaz a confirmação (o checkbox desmonta e volta desmarcado).
      setForaDaFaixa((atuais) => atuais.filter((campo) => campo !== nome))
      setObservado((atuais) => ({ ...atuais, [nome]: valor }))
      for (const escrito of aoMudar?.(nome, valor, e.currentTarget) ?? []) campoPreenchido(escrito)
    }
    setResultado((atual) => proximoResultado(atual, { tipo: 'entradaAlterada' }))
  }

  /** O formulário mudou um campo por código (solução-base, diluição ligada): mesma limpeza de um valor novo. */
  function campoPreenchido(nome: string) {
    setErros((atuais) => withoutFieldError(atuais, nome as K))
    setForaDaFaixa((atuais) => atuais.filter((campo) => campo !== nome))
  }

  return { formRef, summary, erros, resultado, foraDaFaixa, observado, aoEnviar, aoAlterar }
}

const GRADE = 'grid grid-cols-1 gap-5 sm:grid-cols-2'
const OPCAO = 'flex items-center gap-2 text-sm text-slate-700'
const RADIO = 'h-4 w-4 border-slate-500 text-brand-600 focus:ring-brand-500'
const CHECK = 'h-4 w-4 rounded border-slate-500 text-brand-600 focus:ring-brand-500'

function BotaoCalcular() {
  const hidratado = useHidratado()
  return (
    <button
      type="submit"
      disabled={!hidratado}
      className="mt-6 w-full rounded-xl bg-brand-600 px-6 py-4 text-sm font-bold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-600"
    >
      {T['TXT-UI-24']}
    </button>
  )
}

/**
 * Campo numérico de texto. `comSinal` (só o base excess, resposta 6): teclado `text`, porque o
 * teclado `decimal` dos celulares não tem o sinal de menos. `opcional` (volume final, AC25).
 */
function CampoDecimal<K extends string>({ id, label, hint, erro, comSinal = false, opcional = false }: { id: K; label: string; hint?: string; erro?: string; comSinal?: boolean; opcional?: boolean }) {
  return (
    <Field id={`ele-${id}`} name={id} label={label} requirement={opcional ? 'optional' : 'required'} hint={hint} error={erro} tone="light">
      {(control) =>
        comSinal ? (
          <input {...control} type="text" inputMode="text" autoComplete="off" />
        ) : (
          <input {...control} type="text" inputMode="decimal" autoComplete="off" />
        )
      }
    </Field>
  )
}

/**
 * Confirmação "Conferi o valor e a unidade" (ELE-GER-05, AC8 c; resposta 1 do dono: "b"): só junto
 * de campo fora da faixa documentada; checkbox com rótulo visível, descrito pelo rótulo do campo.
 * Sem estado próprio: desmonta quando o valor do campo muda e volta desmarcado (AC8 d).
 */
function ConfirmacaoDeFaixa({ campo }: { campo: string }) {
  return (
    <label className={`mt-2 ${OPCAO}`}>
      <input type="checkbox" name={`${campo}Confirmado`} value="sim" className={CHECK} aria-describedby={`ele-${campo}-rotulo`} />
      {T['TXT-GER-09']}
    </label>
  )
}

/** Campo numérico com a confirmação de faixa logo abaixo, quando pedida (AC8 b, c). */
function CampoComFaixa<K extends string>(props: { id: K; label: string; hint?: string; erro?: string; comSinal?: boolean; foraDaFaixa: readonly string[] }) {
  const { foraDaFaixa, ...campo } = props
  return (
    <div>
      <CampoDecimal {...campo} />
      {foraDaFaixa.includes(props.id) ? <ConfirmacaoDeFaixa campo={props.id} /> : null}
    </div>
  )
}

// ─── Aviso de responsabilidade (AC36) ────────────────────────────────────────

/**
 * ELE-GER-04 (pedido do dono, 2026-12-03): aviso fixo de responsabilidade, texto `TXT-GER-08`
 * (proposta, aprovação do dono PENDENTE). `role="note"`: lido pelo leitor de tela como texto comum.
 * Cor de texto e fundo explícitos (legível nos dois temas, inclusive dentro dos cartões).
 */
function AvisoResponsabilidade() {
  return (
    <p role="note" className="rounded-xl border border-slate-400 bg-white p-4 text-sm font-semibold text-slate-900">
      {T['TXT-GER-08']}
    </p>
  )
}

// ─── Resultado ───────────────────────────────────────────────────────────────

/**
 * Cartão do resultado ou do bloqueio (o estado é dito em texto, não só por cor). Os títulos
 * (h2/h3) levam a cor de texto EXPLÍCITA do cartão: a regra global `h1–h4 { color:
 * var(--text-heading) }` daria #EEF3FA no tema escuro, sobre o cartão claro (A11Y-ELE-01).
 */
export function ResultadoEletrolitos({ apresentacao }: { apresentacao: Apresentacao }) {
  if (apresentacao.status === 'blocked') {
    return (
      <div className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-800">
        <h2 className="font-display text-base font-bold text-red-800">{apresentacao.titulo}</h2>
        <p className="mt-2 text-sm">{apresentacao.mensagem}</p>
        <div className="mt-4">
          <AvisoResponsabilidade />
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-4 rounded-2xl border border-slate-300 bg-slate-50 p-5 text-slate-900">
      <h2 className="font-display text-base font-bold text-slate-900">{apresentacao.titulo}</h2>
      <dl className="space-y-2 text-sm">
        {apresentacao.linhas.map((linha) => (
          <div key={linha.rotulo} className="flex flex-wrap justify-between gap-2">
            <dt className="text-slate-700">{linha.rotulo}</dt>
            <dd className="font-semibold">{linha.valor}</dd>
          </div>
        ))}
      </dl>
      {apresentacao.nota ? <p className="text-sm text-slate-700">{apresentacao.nota}</p> : null}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
        <h3 className="text-sm font-bold text-amber-900">{T['TXT-UI-27']}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {apresentacao.avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-slate-700">{apresentacao.versoes}</p>
      <AvisoResponsabilidade />
    </div>
  )
}

/** Região viva do resultado: existe (vazia) desde o primeiro render, antes de qualquer cálculo. */
function RegiaoResultado({ resultado }: { resultado: Apresentacao | null }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="mt-6">
      {resultado ? <ResultadoEletrolitos apresentacao={resultado} /> : null}
    </div>
  )
}

// ─── Potássio ────────────────────────────────────────────────────────────────

const CAMPOS_K = [
  { key: 'kSerum', label: T['TXT-UI-06'] },
  { key: 'weight', label: T['TXT-UI-07'] },
  { key: 'fluidRate', label: T['TXT-UI-08'] },
  { key: 'kFluidoBase', label: T['TXT-UI-11'] },
  { key: 'bagSize', label: T['TXT-UI-09'] },
  { key: 'kclConc', label: T['TXT-UI-10'] },
  { key: 'fosfatoK', label: T['TXT-UI-44'] },
  { key: 'fosfatoTaxa', label: T['TXT-UI-48'] },
] as const

/** ELE-K-10 (AC24 a): opções da pergunta, nenhuma pré-marcada (resposta 11). */
const OPCOES_FOSFATO_K = [
  { value: 'nao', label: T['TXT-UI-45'] },
  { value: 'fosfato_potassio_vmg', label: T['TXT-UI-46'] },
  { value: 'outro_produto', label: T['TXT-UI-47'] },
] as const

/**
 * ELE-K-09 (AC2 c, d): escolher uma solução só ESCREVE o K⁺ dela no campo do fluido-base (o motor
 * recebe só o número); digitar no campo depois limpa a escolha (`[AUTO-DECISION]` 4 do @sm).
 */
function sincronizarSolucaoBase(nome: string, valor: string, form: HTMLFormElement): boolean {
  const campo = form.elements.namedItem('kFluidoBase')
  const seletor = form.elements.namedItem('solucaoBase')
  if (nome === 'solucaoBase' && campo instanceof HTMLInputElement) {
    const solucao = OPCOES_SOLUCAO_BASE.find((opcao) => opcao.value === valor)
    if (solucao) campo.value = solucao.textoDoCampo
    return solucao !== undefined
  }
  if (nome === 'kFluidoBase' && seletor instanceof HTMLSelectElement) seletor.value = ''
  return false
}

/**
 * Diluição em dois campos ligados (AC25, AC26; decisão do dono de 2026-12-04): volume final = volume
 * exato da dose + diluente. Editar um recalcula o outro na hora; o último editado manda e, quando
 * mudam o peso, o BE ou o produto, o outro é recalculado a partir dele. A decisão é da função pura
 * `sincronizarDiluicao` (TEST-ELE-03, testada em node:test); aqui só se lê e se escreve o texto dos
 * campos. Devolve os campos escritos. O lado que manda vai junto no envio (DIL-ELE-01).
 */
type GrupoDiluicao = { volumeFinal: string; diluente: string; dose: (form: HTMLFormElement) => VolumeExato | null }

function valorDoCampo(form: HTMLFormElement, nome: string): string {
  const campo = form.elements.namedItem(nome)
  return campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement ? campo.value : ''
}

function aplicarDiluicao(grupos: readonly GrupoDiluicao[], manda: Record<number, LadoDiluicao | null>, nome: string, form: HTMLFormElement): string[] {
  const escritos: string[] = []
  grupos.forEach((grupo, i) => {
    const valores = { [grupo.volumeFinal]: valorDoCampo(form, grupo.volumeFinal), [grupo.diluente]: valorDoCampo(form, grupo.diluente) }
    const r = sincronizarDiluicao(grupo, valores, manda[i] ?? null, nome, grupo.dose(form))
    manda[i] = r.manda
    if (!r.escrever) return
    const campo = form.elements.namedItem(r.escrever.nome)
    if (!(campo instanceof HTMLInputElement)) return
    campo.value = r.escrever.texto
    escritos.push(r.escrever.nome)
  })
  return escritos
}

export function FormularioPotassio({ inicial }: { inicial?: EstadoInicialFormulario } = {}) {
  const { formRef, summary, erros, resultado, foraDaFaixa, observado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_K,
    (fd) =>
      parsePotassioForm({
        kSerum: textoDoCampo(fd, 'kSerum'),
        weight: textoDoCampo(fd, 'weight'),
        fluidRate: textoDoCampo(fd, 'fluidRate'),
        bagSize: textoDoCampo(fd, 'bagSize'),
        kclConc: textoDoCampo(fd, 'kclConc'),
        kFluidoBase: textoDoCampo(fd, 'kFluidoBase'),
        kFluidoBaseConfirmado: textoDoCampo(fd, 'kFluidoBaseConfirmado'),
        fosfatoK: textoDoCampo(fd, 'fosfatoK'),
        fosfatoTaxa: textoDoCampo(fd, 'fosfatoTaxa'),
      }),
    (valores) => ({ apresentacao: apresentarPotassio(calcularPotassio(valores)) }),
    (nome, valor, form) => (sincronizarSolucaoBase(nome, valor, form) ? ['kFluidoBase'] : []),
    inicial,
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className="space-y-5">
          <div className={GRADE}>
            <CampoDecimal id="kSerum" label={T['TXT-UI-06']} erro={erros.kSerum} />
            <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
            <CampoDecimal id="fluidRate" label={T['TXT-UI-08']} erro={erros.fluidRate} />
            <Field id="ele-solucaoBase" name="solucaoBase" label={T['TXT-UI-42']} requirement="optional" hint={T['TXT-UI-43']} tone="light">
              {(control) => (
                <select {...control}>
                  <option value="">{T['TXT-UI-41']}</option>
                  {OPCOES_SOLUCAO_BASE.map((opcao) => (
                    <option key={opcao.value} value={opcao.value}>{opcao.label}</option>
                  ))}
                </select>
              )}
            </Field>
            <CampoComFaixa id="kFluidoBase" label={T['TXT-UI-11']} hint={T['TXT-UI-12']} erro={erros.kFluidoBase} foraDaFaixa={foraDaFaixa} />
            <Field id="ele-bagSize" name="bagSize" label={T['TXT-UI-09']} requirement="required" error={erros.bagSize} tone="light">
              {(control) => (
                <select {...control}>
                  <option value="">{T['TXT-UI-41']}</option>
                  {BAG_SIZES_ML.map((ml) => (
                    <option key={ml} value={ml}>{`${ml} mL`}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field id="ele-kclConc" name="kclConc" label={T['TXT-UI-10']} requirement="required" error={erros.kclConc} tone="light">
              {(control) => (
                <select {...control}>
                  <option value="">{T['TXT-UI-41']}</option>
                  {KCL_CONCENTRATIONS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <GrupoDeOpcoes nome="fosfatoK" legenda={T['TXT-UI-44']} opcoes={OPCOES_FOSFATO_K} erro={erros.fosfatoK} />
          {observado.fosfatoK === 'fosfato_potassio_vmg' ? (
            <div className={GRADE}>
              <CampoDecimal id="fosfatoTaxa" label={T['TXT-UI-48']} hint={T['TXT-UI-49']} erro={erros.fosfatoTaxa} />
            </div>
          ) : null}
        </div>
        <BotaoCalcular />
      </form>
      <RegiaoResultado resultado={resultado} />
    </div>
  )
}

// ─── Bicarbonato ─────────────────────────────────────────────────────────────

const CAMPOS_HC = [
  { key: 'baseExcess', label: T['TXT-UI-13'] },
  { key: 'weight', label: T['TXT-UI-07'] },
  { key: 'volumeFinal25', label: T['TXT-UI-66'] },
  { key: 'diluente25', label: T['TXT-UI-67'] },
  { key: 'volumeFinal50', label: T['TXT-UI-68'] },
  { key: 'diluente50', label: T['TXT-UI-69'] },
] as const

const doseBicarbonato = (fracao: number) => (form: HTMLFormElement) =>
  volumeDoseBicarbonato({ baseExcess: valorDoCampo(form, 'baseExcess'), weight: valorDoCampo(form, 'weight'), baseExcessConfirmado: valorDoCampo(form, 'baseExcessConfirmado') }, fracao)

const DILUICAO_HC: readonly GrupoDiluicao[] = [
  { volumeFinal: 'volumeFinal25', diluente: 'diluente25', dose: doseBicarbonato(BICARBONATO_FRACOES[0]) },
  { volumeFinal: 'volumeFinal50', diluente: 'diluente50', dose: doseBicarbonato(BICARBONATO_FRACOES[1]) },
]

export function FormularioBicarbonato({ inicial }: { inicial?: EstadoInicialFormulario } = {}) {
  const manda = useRef<Record<number, LadoDiluicao | null>>({})
  const { formRef, summary, erros, resultado, foraDaFaixa, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_HC,
    (fd) =>
      parseBicarbonatoForm({
        baseExcess: textoDoCampo(fd, 'baseExcess'),
        weight: textoDoCampo(fd, 'weight'),
        baseExcessConfirmado: textoDoCampo(fd, 'baseExcessConfirmado'),
        volumeFinal25: textoDoCampo(fd, 'volumeFinal25'),
        diluente25: textoDoCampo(fd, 'diluente25'),
        volumeFinal50: textoDoCampo(fd, 'volumeFinal50'),
        diluente50: textoDoCampo(fd, 'diluente50'),
        diluicaoManda25: manda.current[0] ?? null,
        diluicaoManda50: manda.current[1] ?? null,
      }),
    (valores) => {
      const r = calcularBicarbonato(valores)
      // AC26: volume final menor que o volume da dose: o motor recusa o campo, sem número.
      const recusados = r.status === 'blocked' ? r.missingOrInvalidFields : []
      // (Com o diluente no comando, diluente ≥ 0 nunca dá volume final menor que a dose: DIL-ELE-01.)
      const erros = {
        ...(recusados.includes('volumeFinalDose25Ml') ? { volumeFinal25: ELETROLITOS_FORM_MESSAGES.volumeFinalMenorDose } : {}),
        ...(recusados.includes('volumeFinalDose50Ml') ? { volumeFinal50: ELETROLITOS_FORM_MESSAGES.volumeFinalMenorDose } : {}),
      }
      return { apresentacao: apresentarBicarbonato(r), ...(Object.keys(erros).length > 0 ? { erros } : {}) }
    },
    (nome, _valor, form) => aplicarDiluicao(DILUICAO_HC, manda.current, nome, form),
    inicial,
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className={GRADE}>
          <CampoComFaixa id="baseExcess" label={T['TXT-UI-13']} hint={T['TXT-UI-14']} erro={erros.baseExcess} comSinal foraDaFaixa={foraDaFaixa} />
          <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
          <CampoDecimal id="volumeFinal25" label={T['TXT-UI-66']} hint={T['TXT-UI-59']} erro={erros.volumeFinal25} opcional />
          <CampoDecimal id="diluente25" label={T['TXT-UI-67']} erro={erros.diluente25} opcional />
          <CampoDecimal id="volumeFinal50" label={T['TXT-UI-68']} hint={T['TXT-UI-59']} erro={erros.volumeFinal50} opcional />
          <CampoDecimal id="diluente50" label={T['TXT-UI-69']} erro={erros.diluente50} opcional />
        </div>
        <BotaoCalcular />
      </form>
      <RegiaoResultado resultado={resultado} />
    </div>
  )
}

// ─── Cálcio ──────────────────────────────────────────────────────────────────

const ROTULO_IONIZADO = rotuloCalcioIonizado(CALCIO_IONIZADO_UNIDADE)

const CAMPOS_CA = [
  { key: 'especie', label: T['TXT-UI-15'] },
  { key: 'apresentacao', label: T['TXT-UI-18'] },
  { key: 'caIonizado', label: ROTULO_IONIZADO },
  { key: 'weight', label: T['TXT-UI-07'] },
  { key: 'dose', label: T['TXT-UI-22'] },
] as const

const OPCOES_ESPECIE = [
  { value: 'cao', label: T['TXT-UI-16'] },
  { value: 'gato', label: T['TXT-UI-17'] },
] as const

const OPCOES_APRESENTACAO = [
  { value: 'gluconato_10', label: T['TXT-UI-19'] },
  { value: 'cloreto_10', label: T['TXT-UI-20'] },
] as const

function GrupoDeOpcoes({ nome, legenda, opcoes, erro }: { nome: string; legenda: string; opcoes: readonly { value: string; label: string }[]; erro?: string }) {
  return (
    <FieldGroup id={`ele-${nome}`} legend={legenda} requirement="required" error={erro} tone="light">
      <div className="flex flex-wrap gap-4">
        {opcoes.map((opcao) => (
          <label key={opcao.value} className={OPCAO}>
            <input type="radio" name={nome} value={opcao.value} className={RADIO} />
            {opcao.label}
          </label>
        ))}
      </div>
    </FieldGroup>
  )
}

export function FormularioCalcio({ inicial }: { inicial?: EstadoInicialFormulario } = {}) {
  const { formRef, summary, erros, resultado, foraDaFaixa, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_CA,
    (fd) =>
      parseCalcioForm({
        especie: textoDoCampo(fd, 'especie'),
        apresentacao: textoDoCampo(fd, 'apresentacao'),
        caIonizado: textoDoCampo(fd, 'caIonizado'),
        weight: textoDoCampo(fd, 'weight'),
        dose: textoDoCampo(fd, 'dose'),
        caIonizadoConfirmado: textoDoCampo(fd, 'caIonizadoConfirmado'),
      }),
    (valores) => ({ apresentacao: apresentarCalcio(calcularCalcio(valores)) }),
    undefined,
    inicial,
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className="space-y-5">
          <GrupoDeOpcoes nome="especie" legenda={T['TXT-UI-15']} opcoes={OPCOES_ESPECIE} erro={erros.especie} />
          <GrupoDeOpcoes nome="apresentacao" legenda={T['TXT-UI-18']} opcoes={OPCOES_APRESENTACAO} erro={erros.apresentacao} />
          <div className={GRADE}>
            <CampoComFaixa id="caIonizado" label={ROTULO_IONIZADO} hint={T['TXT-UI-54']} erro={erros.caIonizado} foraDaFaixa={foraDaFaixa} />
            <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
            <CampoDecimal id="dose" label={T['TXT-UI-22']} erro={erros.dose} />
          </div>
        </div>
        <BotaoCalcular />
      </form>
      <RegiaoResultado resultado={resultado} />
    </div>
  )
}

// ─── Fósforo IV ──────────────────────────────────────────────────────────────

const CAMPOS_P = [
  { key: 'fosforoSerico', label: T['TXT-UI-23'] },
  { key: 'weight', label: T['TXT-UI-07'] },
  { key: 'produto', label: T['TXT-UI-56'] },
  { key: 'volumeFinal', label: T['TXT-UI-58'] },
  { key: 'diluente', label: T['TXT-UI-65'] },
] as const

const DILUICAO_P: readonly GrupoDiluicao[] = [
  { volumeFinal: 'volumeFinal', diluente: 'diluente', dose: (form) => volumeDoseFosfato({ weight: valorDoCampo(form, 'weight'), produto: valorDoCampo(form, 'produto') }) },
]

export function FormularioFosforo({ inicial }: { inicial?: EstadoInicialFormulario } = {}) {
  const manda = useRef<Record<number, LadoDiluicao | null>>({})
  const { formRef, summary, erros, resultado, foraDaFaixa, observado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_P,
    (fd) =>
      parseFosforoForm({
        fosforoSerico: textoDoCampo(fd, 'fosforoSerico'),
        weight: textoDoCampo(fd, 'weight'),
        fosforoSericoConfirmado: textoDoCampo(fd, 'fosforoSericoConfirmado'),
        produto: textoDoCampo(fd, 'produto'),
        volumeFinal: textoDoCampo(fd, 'volumeFinal'),
        diluente: textoDoCampo(fd, 'diluente'),
        diluicaoManda: manda.current[0] ?? null,
      }),
    (valores) => {
      const r = calcularFosforoIV(valores)
      // AC25 c: volume final menor que o volume do produto: o motor recusa o campo, sem número.
      const volumeFinalRecusado = r.status === 'blocked' && r.missingOrInvalidFields.includes('volumeFinalMl')
      return { apresentacao: apresentarFosforo(r), ...(volumeFinalRecusado ? { erros: { volumeFinal: ELETROLITOS_FORM_MESSAGES.volumeFinalMenor } } : {}) }
    },
    (nome, _valor, form) => aplicarDiluicao(DILUICAO_P, manda.current, nome, form),
    inicial,
  )
  const comProduto = (observado.produto ?? '') !== ''
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className={GRADE}>
          <CampoComFaixa id="fosforoSerico" label={T['TXT-UI-23']} erro={erros.fosforoSerico} foraDaFaixa={foraDaFaixa} />
          <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
          <Field id="ele-produto" name="produto" label={T['TXT-UI-56']} requirement="optional" hint={T['TXT-UI-57']} error={erros.produto} tone="light">
            {(control) => (
              <select {...control}>
                <option value="">{T['TXT-UI-41']}</option>
                {OPCOES_PRODUTO_FOSFATO.map((opcao) => (
                  <option key={opcao.value} value={opcao.value}>{opcao.label}</option>
                ))}
              </select>
            )}
          </Field>
          {comProduto ? (
            <>
              <CampoDecimal id="volumeFinal" label={T['TXT-UI-58']} hint={T['TXT-UI-59']} erro={erros.volumeFinal} opcional />
              <CampoDecimal id="diluente" label={T['TXT-UI-65']} erro={erros.diluente} opcional />
            </>
          ) : null}
        </div>
        <BotaoCalcular />
      </form>
      <RegiaoResultado resultado={resultado} />
    </div>
  )
}

// ─── Abas ────────────────────────────────────────────────────────────────────

export const MODULOS = [
  { id: 'potassio', rotulo: T['TXT-UI-02'], Formulario: FormularioPotassio },
  { id: 'bicarbonato', rotulo: T['TXT-UI-03'], Formulario: FormularioBicarbonato },
  { id: 'calcio', rotulo: T['TXT-UI-04'], Formulario: FormularioCalcio },
  { id: 'fosforo', rotulo: T['TXT-UI-05'], Formulario: FormularioFosforo },
] as const

type ModuloId = (typeof MODULOS)[number]['id']

const ABA_BASE = 'rounded-xl border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2'
const ABA_ATIVA = `${ABA_BASE} border-brand-600 bg-brand-600 font-bold text-white underline underline-offset-4`
const ABA_INATIVA = `${ABA_BASE} border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50`

/** `abaInicial`: só para renderizar cada aba nos testes de HTML (AC36 e); a página não o passa. */
export function ReposicaoEletroliticaCalculator({ abaInicial = 'potassio' }: { abaInicial?: ModuloId } = {}) {
  const [ativo, setAtivo] = useState<ModuloId>(abaInicial)
  const abas = useRef<Record<string, HTMLButtonElement | null>>({})
  const indiceAtivo = MODULOS.findIndex((m) => m.id === ativo)
  const Formulario = MODULOS[indiceAtivo].Formulario

  /** Setas, Home e End movem entre as abas (padrão de abas com ativação automática). */
  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    const passos: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }
    let proximo: number | null = null
    if (e.key in passos) proximo = (indiceAtivo + passos[e.key] + MODULOS.length) % MODULOS.length
    else if (e.key === 'Home') proximo = 0
    else if (e.key === 'End') proximo = MODULOS.length - 1
    if (proximo === null) return
    e.preventDefault()
    const destino = MODULOS[proximo].id
    setAtivo(destino)
    abas.current[destino]?.focus()
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xl shadow-slate-200/40">
      <div className="p-6 sm:p-8">
        <div role="tablist" aria-label={T['TXT-UI-01']} className="flex flex-wrap gap-2" onKeyDown={aoTeclar}>
          {MODULOS.map((modulo) => {
            const selecionado = modulo.id === ativo
            return (
              <button
                key={modulo.id}
                ref={(el) => {
                  abas.current[modulo.id] = el
                }}
                type="button"
                role="tab"
                id={`ele-aba-${modulo.id}`}
                aria-selected={selecionado}
                aria-controls={`ele-painel-${modulo.id}`}
                tabIndex={selecionado ? 0 : -1}
                onClick={() => setAtivo(modulo.id)}
                className={selecionado ? ABA_ATIVA : ABA_INATIVA}
              >
                {modulo.rotulo}
              </button>
            )
          })}
        </div>
        <p className="mt-4 text-sm text-slate-700">{T['TXT-MG-02']}</p>
        {/* AC36: fora do painel, sem condição: o mesmo aviso em todas as abas e em todo estado. */}
        <div className="mt-4">
          <AvisoResponsabilidade />
        </div>
        {/* `key`: trocar de módulo desmonta o painel e limpa resultado, erros e campos. */}
        <div key={ativo} role="tabpanel" id={`ele-painel-${ativo}`} aria-labelledby={`ele-aba-${ativo}`} className="mt-6">
          <Formulario />
        </div>
      </div>
    </div>
  )
}
