'use client'

// Reposição Eletrolítica, motor `eletrolitos-1.1.0` (HOMOL-001, Ondas C e F; AC18–AC23, AC32 c).
//
// CONTIDA: nenhuma página monta este componente enquanto `ELETROLITOS_ESTADO` não for liberado
// com o termo assinado (Onda D; guardrails em tests/unit/guardrails/). Mesmo montado, o motor
// devolve `ELE_SUSPENSO` fora de `pilot`/`released`: o componente NUNCA passa o estado ao motor
// (guardrail), só a entrada lida pelo parser.
//
// - Só potássio, bicarbonato, cálcio e fósforo IV. Magnésio: só a nota TXT-MG-02, sem aba,
//   campo nem número. Nada do fósforo antigo, das opções de reajuste do potássio, do cálcio
//   elementar nem do cloreto felino (o motor bloqueia).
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
  type FieldErrors,
  type ParseResult,
} from '@/lib/forms/eletrolitos-form'
import {
  BAG_SIZES_ML,
  CALCIO_IONIZADO_UNIDADE,
  KCL_CONCENTRATIONS,
  calcularBicarbonato,
  calcularCalcio,
  calcularFosforoIV,
  calcularPotassio,
} from '@/lib/reposicao-eletrolitica-calculator'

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

/**
 * Estado e handlers de um módulo: leitura pelo parser, erros por campo, resumo em região viva,
 * foco no primeiro inválido e resultado limpo a cada mudança de entrada.
 */
function useModulo<K extends string, V>(
  campos: readonly Campo<K>[],
  ler: (fd: FormData) => ParseResult<K, V>,
  calcular: (valores: V) => Apresentacao,
) {
  const formRef = useRef<HTMLFormElement>(null)
  const { summary, reportErrors } = useFormErrorFeedback(formRef)
  const [erros, setErros] = useState<FieldErrors<K>>({})
  const [resultado, setResultado] = useState<Apresentacao | null>(null)

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const { errors, values } = ler(new FormData(e.currentTarget))
    setErros(errors)
    reportErrors(orderedErrorLabels(campos, errors))
    setResultado((atual) => proximoResultado(atual, values ? { tipo: 'calculado', apresentacao: calcular(values) } : { tipo: 'entradaAlterada' }))
  }

  /** Mudança em qualquer campo (texto, lista, espécie, apresentação): limpa o resultado. */
  function aoAlterar(e: FormEvent<HTMLFormElement>) {
    const nome = (e.target as { name?: unknown }).name
    if (typeof nome === 'string') setErros((atuais) => withoutFieldError(atuais, nome as K))
    setResultado((atual) => proximoResultado(atual, { tipo: 'entradaAlterada' }))
  }

  return { formRef, summary, erros, resultado, aoEnviar, aoAlterar }
}

const GRADE = 'grid grid-cols-1 gap-5 sm:grid-cols-2'
const OPCAO = 'flex items-center gap-2 text-sm text-slate-700'
const RADIO = 'h-4 w-4 border-slate-500 text-brand-600 focus:ring-brand-500'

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
 * teclado `decimal` dos celulares não tem o sinal de menos.
 */
function CampoDecimal<K extends string>({ id, label, hint, erro, comSinal = false }: { id: K; label: string; hint?: string; erro?: string; comSinal?: boolean }) {
  return (
    <Field id={`ele-${id}`} name={id} label={label} requirement="required" hint={hint} error={erro} tone="light">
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
  { key: 'bagSize', label: T['TXT-UI-09'] },
  { key: 'kclConc', label: T['TXT-UI-10'] },
  { key: 'kFluidoBase', label: T['TXT-UI-11'] },
] as const

export function FormularioPotassio() {
  const { formRef, summary, erros, resultado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_K,
    (fd) =>
      parsePotassioForm({
        kSerum: textoDoCampo(fd, 'kSerum'),
        weight: textoDoCampo(fd, 'weight'),
        fluidRate: textoDoCampo(fd, 'fluidRate'),
        bagSize: textoDoCampo(fd, 'bagSize'),
        kclConc: textoDoCampo(fd, 'kclConc'),
        kFluidoBase: textoDoCampo(fd, 'kFluidoBase'),
      }),
    (valores) => apresentarPotassio(calcularPotassio(valores)),
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className={GRADE}>
          <CampoDecimal id="kSerum" label={T['TXT-UI-06']} erro={erros.kSerum} />
          <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
          <CampoDecimal id="fluidRate" label={T['TXT-UI-08']} erro={erros.fluidRate} />
          <CampoDecimal id="kFluidoBase" label={T['TXT-UI-11']} hint={T['TXT-UI-12']} erro={erros.kFluidoBase} />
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
] as const

export function FormularioBicarbonato() {
  const { formRef, summary, erros, resultado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_HC,
    (fd) => parseBicarbonatoForm({ baseExcess: textoDoCampo(fd, 'baseExcess'), weight: textoDoCampo(fd, 'weight') }),
    (valores) => apresentarBicarbonato(calcularBicarbonato(valores)),
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className={GRADE}>
          <CampoDecimal id="baseExcess" label={T['TXT-UI-13']} hint={T['TXT-UI-14']} erro={erros.baseExcess} comSinal />
          <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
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

export function FormularioCalcio() {
  const { formRef, summary, erros, resultado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_CA,
    (fd) =>
      parseCalcioForm({
        especie: textoDoCampo(fd, 'especie'),
        apresentacao: textoDoCampo(fd, 'apresentacao'),
        caIonizado: textoDoCampo(fd, 'caIonizado'),
        weight: textoDoCampo(fd, 'weight'),
        dose: textoDoCampo(fd, 'dose'),
      }),
    (valores) => apresentarCalcio(calcularCalcio(valores)),
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className="space-y-5">
          <GrupoDeOpcoes nome="especie" legenda={T['TXT-UI-15']} opcoes={OPCOES_ESPECIE} erro={erros.especie} />
          <GrupoDeOpcoes nome="apresentacao" legenda={T['TXT-UI-18']} opcoes={OPCOES_APRESENTACAO} erro={erros.apresentacao} />
          <div className={GRADE}>
            <CampoDecimal id="caIonizado" label={ROTULO_IONIZADO} erro={erros.caIonizado} />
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
] as const

export function FormularioFosforo() {
  const { formRef, summary, erros, resultado, aoEnviar, aoAlterar } = useModulo(
    CAMPOS_P,
    (fd) => parseFosforoForm({ fosforoSerico: textoDoCampo(fd, 'fosforoSerico'), weight: textoDoCampo(fd, 'weight') }),
    (valores) => apresentarFosforo(calcularFosforoIV(valores)),
  )
  return (
    <div>
      <form ref={formRef} onSubmit={aoEnviar} onChange={aoAlterar} noValidate>
        <FormErrorSummary text={summary} tone="light" />
        <div className={GRADE}>
          <CampoDecimal id="fosforoSerico" label={T['TXT-UI-23']} erro={erros.fosforoSerico} />
          <CampoDecimal id="weight" label={T['TXT-UI-07']} erro={erros.weight} />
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
