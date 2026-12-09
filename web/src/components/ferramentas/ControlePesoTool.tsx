'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import {
  salvarPeso,
  listarPesos,
  deletarPesoComAviso,
  downloadCSV,
  limparHistoricoComAviso,
  obterErroStorage,
  RegistroPesoError,
  type RegistroPeso,
} from '@/lib/peso-controller'
import type { Especie, ECC } from '@/lib/dieta-renal-calculator'
import { ECC_DESCRICOES } from '@/lib/dieta-renal-calculator'
import {
  Scale,
  Plus,
  Trash2,
  Download,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  X,
  PawPrint,
} from 'lucide-react'
import { Field, FormErrorSummary } from '@/components/ui/Field'
import { useFormErrorFeedback } from '@/hooks/useFormErrorFeedback'
import { orderedErrorLabels, withoutFieldError } from '@/lib/forms/field-a11y'
import { readPositiveDecimal } from '@/lib/forms/decimal-input'

// ─── Mini gráfico SVG de linha ─────────────────────────────────────────────

function MiniLineChart({ dados }: { dados: { data: string; peso: number }[] }) {
  if (dados.length < 2) return null

  const ordered = [...dados].sort((a, b) => a.data.localeCompare(b.data))
  const pesos = ordered.map((d) => d.peso)
  const minP = Math.min(...pesos)
  const maxP = Math.max(...pesos)
  const range = maxP - minP || 1

  const W = 320
  const H = 90
  const PAD = 16

  const points = ordered.map((d, i) => {
    const x = PAD + (i / (ordered.length - 1)) * (W - PAD * 2)
    const y = PAD + ((maxP - d.peso) / range) * (H - PAD * 2)
    return { x, y, ...d }
  })

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')

  const fillD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${H} L ${points[0].x.toFixed(1)} ${H} Z`

  const strokeColor = '#0f766e'
  const fillColor = '#0f766e22'

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24" aria-hidden>
        <path d={fillD} fill={fillColor} />
        <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="4" fill={strokeColor} stroke="white" strokeWidth="2" />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-slate-400 mt-1 px-1">
        <span>{ordered[0].data.slice(5).replace('-', '/')}</span>
        <span className="font-semibold text-slate-600">
          {ordered[ordered.length - 1].peso.toFixed(1)} kg
        </span>
        <span>{ordered[ordered.length - 1].data.slice(5).replace('-', '/')}</span>
      </div>
    </div>
  )
}

// ─── Badge de Tendência ────────────────────────────────────────────────────

function TendenciaBadge({ atual, anterior }: { atual: number; anterior: number }) {
  const diff = atual - anterior
  const pct = Math.abs((diff / anterior) * 100).toFixed(1)

  if (Math.abs(diff) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
        <Minus className="h-3 w-3" aria-hidden /> Estável
      </span>
    )
  }

  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
        <TrendingDown className="h-3 w-3" aria-hidden /> -{pct}%
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
      <TrendingUp className="h-3 w-3" aria-hidden /> +{pct}%
    </span>
  )
}

// ─── Formulário de Registro ────────────────────────────────────────────────

interface FormState {
  nomePaciente: string
  especie: Especie | ''
  pesoKg: string
  ecc: ECC | ''
  data: string
  observacoes: string
}

function dataAtualISO(): string {
  const agora = new Date()
  const ano = agora.getFullYear()
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const dia = String(agora.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

function criarFormInicial(): FormState {
  return {
    nomePaciente: '',
    especie: '',
    pesoKg: '',
    ecc: '',
    data: dataAtualISO(),
    observacoes: '',
  }
}

function mesmoPaciente(a: RegistroPeso, b: RegistroPeso): boolean {
  const nomeA = a.nomePaciente?.trim().toLocaleLowerCase('pt-BR')
  const nomeB = b.nomePaciente?.trim().toLocaleLowerCase('pt-BR')
  return Boolean(nomeA && nomeB && a.especie === b.especie && nomeA === nomeB)
}

function registroAnterior(
  atual: RegistroPeso,
  registros: RegistroPeso[],
): RegistroPeso | undefined {
  return registros
    .filter(
      (registro) =>
        mesmoPaciente(atual, registro) &&
        (registro.data < atual.data ||
          (registro.data === atual.data && registro.criadoEm < atual.criadoEm)),
    )
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm,
    )[0]
}

/** Campos do formulário em ordem de DOM (rótulos do resumo de erros, ITER-005 AC8). */
const CAMPOS_FORM: { key: keyof FormState; label: string }[] = [
  { key: 'nomePaciente', label: 'Nome do paciente' },
  { key: 'data', label: 'Data' },
  { key: 'especie', label: 'Espécie' },
  { key: 'pesoKg', label: 'Peso atual (kg)' },
  { key: 'ecc', label: 'Escore de Condição Corporal (ECC)' },
  { key: 'observacoes', label: 'Observações' },
]

/**
 * Cor de TEXTO do rótulo de cada ECC nesta tela (ITER-005 AC22: ≥ 4,5:1 nos dois temas).
 * Substitui só a apresentação do campo `cor` de `ECC_DESCRICOES` (tons -500/-600 reprovavam);
 * rótulo, descrição e escala não mudam. Pares medidos em tests/unit/iter005-contraste-selos.test.ts.
 */
const ECC_COR_TEXTO: Record<ECC, string> = {
  1: 'text-red-700 dark:text-red-300',
  2: 'text-red-700 dark:text-red-300',
  3: 'text-orange-700 dark:text-orange-300',
  4: 'text-amber-700 dark:text-amber-300',
  5: 'text-emerald-700 dark:text-emerald-300',
  6: 'text-yellow-800 dark:text-yellow-300',
  7: 'text-orange-700 dark:text-orange-300',
  8: 'text-red-700 dark:text-red-300',
  9: 'text-red-800 dark:text-red-300',
}

// ─── Componente Principal ──────────────────────────────────────────────────

export function ControlePesoTool() {
  const [registros, setRegistros] = useState<RegistroPeso[]>([])
  const [form, setForm] = useState<FormState>(criarFormInicial)
  const [erros, setErros] = useState<Partial<Record<keyof FormState, string>>>({})
  const [erroStorage, setErroStorage] = useState<string | null>(null)
  const [falhasDoHistorico, setFalhasDoHistorico] = useState(0)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [confirmLimpar, setConfirmLimpar] = useState(false)
  const [confirmDeletar, setConfirmDeletar] = useState<string | null>(null)
  const [eccAberto, setEccAberto] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const { summary, reportErrors, clearSummary } = useFormErrorFeedback(formRef)

  const carregarRegistros = useCallback(() => {
    setRegistros(listarPesos())
    setErroStorage(obterErroStorage())
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(carregarRegistros, 0)
    return () => window.clearTimeout(timer)
  }, [carregarRegistros])

  function validar(): typeof erros {
    const e: typeof erros = {}
    const nome = form.nomePaciente.trim()
    if (!nome) e.nomePaciente = 'Informe o nome do paciente'
    else if (nome.length > 120) e.nomePaciente = 'Use no máximo 120 caracteres'
    if (!form.especie) e.especie = 'Selecione a espécie'
    if (readPositiveDecimal(form.pesoKg, 200) === null) e.pesoKg = 'Peso inválido (0,1–200 kg)'
    if (!form.ecc) e.ecc = 'Selecione o ECC'
    if (!form.data) e.data = 'Informe a data'
    else if (form.data > dataAtualISO()) e.data = 'A data não pode estar no futuro'
    return e
  }

  function alterar<K extends keyof FormState>(campo: K, valor: FormState[K]) {
    setForm((atual) => ({ ...atual, [campo]: valor }))
    setErros((atuais) => withoutFieldError(atuais, campo))
  }

  function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    const errosValidacao = validar()
    setErros(errosValidacao)
    reportErrors(orderedErrorLabels(CAMPOS_FORM, errosValidacao))
    const pesoKg = readPositiveDecimal(form.pesoKg, 200)
    if (Object.keys(errosValidacao).length > 0 || pesoKg === null) return
    try {
      salvarPeso({
        nomePaciente: form.nomePaciente.trim(),
        especie: form.especie as Especie,
        pesoKg,
        ecc: Number(form.ecc) as ECC,
        data: form.data,
        observacoes: form.observacoes.trim() || undefined,
      })
      setForm(criarFormInicial())
      setErros({})
      clearSummary()
      setMostrarForm(false)
      carregarRegistros()
    } catch (error) {
      setErroStorage(
        error instanceof RegistroPesoError
          ? error.message
          : 'Não foi possível salvar o histórico neste navegador.',
      )
      setFalhasDoHistorico((n) => n + 1)
    }
  }

  function handleDeletar(id: string) {
    const resultado = deletarPesoComAviso(id)
    if (resultado.aviso) {
      setErroStorage(resultado.aviso)
      setFalhasDoHistorico((n) => n + 1)
      return
    }
    setConfirmDeletar(null)
    carregarRegistros()
  }

  function handleLimpar() {
    const resultado = limparHistoricoComAviso()
    if (resultado.aviso) {
      setErroStorage(resultado.aviso)
      setFalhasDoHistorico((n) => n + 1)
      return
    }
    setConfirmLimpar(false)
    carregarRegistros()
  }

  const pacienteGrafico = registros.find(
    (registro) =>
      Boolean(registro.nomePaciente?.trim()) &&
      registros.filter((item) => mesmoPaciente(registro, item)).length >= 2,
  )
  const registrosGrafico = pacienteGrafico
    ? registros.filter((registro) => mesmoPaciente(pacienteGrafico, registro)).slice(0, 20)
    : []
  const chartDados = registrosGrafico.map((registro) => ({
    data: registro.data,
    peso: registro.pesoKg,
  }))

  const especiesLabel: Record<Especie, string> = { cao: 'Cão', gato: 'Gato' }

  return (
    <div className="space-y-6">
      {/* Header da ferramenta */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Scale className="h-5 w-5 text-teal-600 dark:text-gold-400" aria-hidden />
            <h2 className="font-display font-bold text-slate-900 dark:text-white">Histórico de Peso</h2>
            {registros.length > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-white/10 text-teal-700 dark:text-gold-400">
                {registros.length} registro{registros.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 dark:text-science-200">
            Acompanhe a evolução do peso e do ECC ao longo do tempo
          </p>
        </div>
        <div className="flex gap-2">
          {registros.length > 0 && (
            <button
              onClick={() => downloadCSV(registros)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-medium text-slate-600 dark:text-science-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              title="Exportar CSV"
            >
              <Download className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>
          )}
          <button
            onClick={() => setMostrarForm(!mostrarForm)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 transition-colors shadow-sm shadow-teal-700/20"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Registrar Peso
          </button>
        </div>
      </div>

      {/* Formulário de registro */}
      {mostrarForm && (
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-display font-semibold text-slate-900 dark:text-white">Novo Registro</h3>
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              aria-label="Fechar formulário de peso"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 dark:text-science-300 transition-colors hover:bg-slate-50 dark:hover:bg-white/5 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <form ref={formRef} onSubmit={handleSalvar} noValidate>
            <FormErrorSummary text={summary} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                id="nomePaciente"
                label="Nome do paciente"
                requirement="required"
                hint="Usado com a espécie para separar o histórico de cada paciente"
                error={erros.nomePaciente}
              >
                {(control) => (
                  <input
                    {...control}
                    value={form.nomePaciente}
                    onChange={(e) => alterar('nomePaciente', e.target.value)}
                    placeholder="Ex: Thor, Mia…"
                    maxLength={120}
                  />
                )}
              </Field>

              <Field id="data" label="Data" requirement="required" error={erros.data}>
                {(control) => (
                  <input
                    {...control}
                    type="date"
                    value={form.data}
                    onChange={(e) => alterar('data', e.target.value)}
                    max={dataAtualISO()}
                  />
                )}
              </Field>

              <Field id="especie" label="Espécie" requirement="required" error={erros.especie}>
                {(control) => (
                  <select
                    {...control}
                    value={form.especie}
                    onChange={(e) => alterar('especie', e.target.value as Especie)}
                  >
                    <option value="">Selecione…</option>
                    <option value="cao">Cão</option>
                    <option value="gato">Gato</option>
                  </select>
                )}
              </Field>

              <Field id="pesoKg" label="Peso atual (kg)" requirement="required" error={erros.pesoKg}>
                {(control) => (
                  <input
                    {...control}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={form.pesoKg}
                    onChange={(e) => alterar('pesoKg', e.target.value)}
                    placeholder="Ex: 8,5"
                  />
                )}
              </Field>

              {/* ECC com menu visual: botão nomeado por rótulo + valor (aria-labelledby), sem
                  aria-invalid (não admitido em button); o foco no primeiro inválido o alcança
                  por [data-field-invalid] (ITER-005 AC8, especificação §6.7). */}
              <Field
                id="ecc"
                label="Escore de Condição Corporal (ECC)"
                requirement="required"
                error={erros.ecc}
                className="sm:col-span-2"
              >
                {(control, meta) => (
                  <div className="relative" data-field-invalid={meta.invalid ? '' : undefined}>
                    <button
                      id={control.id}
                      type="button"
                      onClick={() => setEccAberto(!eccAberto)}
                      aria-labelledby={`${meta.labelId} ${control.id}`}
                      aria-describedby={control['aria-describedby']}
                      aria-expanded={eccAberto}
                      data-invalid={meta.invalid ? '' : undefined}
                      className={`${control.className} flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-white/10 data-invalid:border-red-600 dark:data-invalid:border-red-400`}
                    >
                      {form.ecc
                        ? <span className={`${ECC_COR_TEXTO[form.ecc as ECC]} font-medium`}>{ECC_DESCRICOES[form.ecc as ECC].label}</span>
                        : <span className="text-slate-400 dark:text-science-400">Selecione o ECC (1–9)…</span>
                      }
                      <ChevronDown className={`h-4 w-4 text-slate-400 dark:text-science-400 transition-transform ${eccAberto ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {eccAberto && (
                      <div className="absolute top-full mt-1 left-0 right-0 bg-white dark:bg-[#0F2244] border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-20 overflow-hidden">
                        {(Object.entries(ECC_DESCRICOES) as [string, { label: string; descricao: string; cor: string }][]).map(([ecc, info]) => (
                          <button
                            key={ecc}
                            type="button"
                            onClick={() => {
                              alterar('ecc', Number(ecc) as ECC)
                              setEccAberto(false)
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors border-b border-slate-50 dark:border-white/10 last:border-0 ${form.ecc === Number(ecc) ? 'bg-teal-50 dark:bg-white/10' : ''}`}
                          >
                            <p className={`text-sm font-semibold ${ECC_COR_TEXTO[Number(ecc) as ECC]}`}>{info.label}</p>
                            <p className="text-xs text-slate-500 dark:text-science-300 mt-0.5">{info.descricao}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Field>

              <Field
                id="observacoes"
                label="Observações"
                hint="Opcional — condição clínica, eventos relevantes…"
                className="sm:col-span-2"
              >
                {(control) => (
                  <textarea
                    {...control}
                    rows={2}
                    value={form.observacoes}
                    onChange={(e) => alterar('observacoes', e.target.value)}
                    placeholder="Ex: Consulta de retorno, paciente hidratado…"
                    className={`${control.className} resize-none`}
                  />
                )}
              </Field>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-700 text-white font-bold text-sm hover:bg-teal-800 transition-colors"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                Salvar Registro
              </button>
              <button
                type="button"
                onClick={() => { setMostrarForm(false); setForm(criarFormInicial()); setErros({}); clearSummary() }}
                className="px-4 py-3 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-medium text-slate-600 dark:text-science-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {erroStorage && (
        <div key={falhasDoHistorico} role="alert" className="flex gap-3 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">O histórico local precisa de atenção</p>
            <p className="mt-1 leading-relaxed">{erroStorage}</p>
          </div>
        </div>
      )}

      {/* Gráfico de evolução */}
      {registrosGrafico.length >= 2 && pacienteGrafico && (
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="h-4 w-4 text-teal-600 dark:text-gold-400" aria-hidden />
            <h3 className="font-display font-semibold text-slate-900 dark:text-white text-sm">Evolução do Peso</h3>
          </div>
          <p className="text-xs text-slate-400 dark:text-science-300 mb-2">
            {pacienteGrafico.nomePaciente} · {especiesLabel[pacienteGrafico.especie]} · últimos {registrosGrafico.length} registros
          </p>
          <MiniLineChart dados={chartDados} />
        </div>
      )}

      {/* Estado vazio */}
      {registros.length === 0 && !mostrarForm && (
        <div className="text-center py-16 px-6 bg-white dark:bg-[#0F2244] rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 dark:bg-white/10 mx-auto mb-4">
            <PawPrint className="h-7 w-7 text-teal-500 dark:text-gold-400" aria-hidden />
          </div>
          <h3 className="font-display font-semibold text-slate-700 dark:text-white mb-2">Nenhum registro ainda</h3>
          <p className="text-sm text-slate-400 dark:text-science-200 max-w-sm mx-auto mb-5">
            Registre o primeiro peso para começar o acompanhamento evolutivo do seu paciente.
          </p>
          <button
            onClick={() => setMostrarForm(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Registrar primeiro peso
          </button>
        </div>
      )}

      {/* Tabela de registros */}
      {registros.length > 0 && (
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
            <h3 className="font-display font-semibold text-slate-900 dark:text-white text-sm">Registros</h3>
            <button
              onClick={() => setConfirmLimpar(true)}
              className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-science-300 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Limpar tudo
            </button>
          </div>

          {/* Confirmação de limpar */}
          {confirmLimpar && (
            <div className="mx-4 my-3 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" aria-hidden />
              <p className="text-sm text-red-700 dark:text-red-200 flex-1">
                Apagar todos os {registros.length} registros? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-2">
                <button onClick={handleLimpar} className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800 transition-colors">
                  Apagar tudo
                </button>
                <button onClick={() => setConfirmLimpar(false)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-science-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-50 dark:divide-white/10">
            {registros.map((r) => {
              const anterior = registroAnterior(r, registros)
              return (
                <div key={r.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors">
                  {/* Data */}
                  <div className="w-24 shrink-0">
                    <p className="text-xs font-semibold text-slate-700 dark:text-science-200">
                      {new Date(r.data + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-science-400">
                      {new Date(r.data + 'T12:00:00').getFullYear()}
                    </p>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {r.nomePaciente && (
                        <span className="text-sm font-semibold text-slate-800 dark:text-white">{r.nomePaciente}</span>
                      )}
                      <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-science-200 rounded font-medium">
                        {especiesLabel[r.especie]}
                      </span>
                      <span className={`text-[10px] font-semibold ${ECC_COR_TEXTO[r.ecc]}`}>
                        ECC {r.ecc}
                      </span>
                    </div>
                    {r.observacoes && (
                      <p className="text-xs text-slate-400 dark:text-science-300 mt-0.5 truncate">{r.observacoes}</p>
                    )}
                  </div>

                  {/* Peso + tendência */}
                  <div className="shrink-0 text-right">
                    <p className="font-bold text-slate-900 dark:text-white">{r.pesoKg.toFixed(2)} <span className="text-xs font-normal text-slate-400 dark:text-science-400">kg</span></p>
                    {anterior && <TendenciaBadge atual={r.pesoKg} anterior={anterior.pesoKg} />}
                  </div>

                  {/* Deletar */}
                  {confirmDeletar === r.id ? (
                    <div className="shrink-0 flex flex-col gap-1" role="group" aria-label="Confirmar remoção">
                      <button
                        onClick={() => handleDeletar(r.id)}
                        className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setConfirmDeletar(null)}
                        className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-science-300 hover:bg-slate-100 dark:hover:bg-white/10"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeletar(r.id)}
                      className="shrink-0 p-1.5 rounded-lg text-slate-500 dark:text-science-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Remover registro"
                      aria-label={`Solicitar remoção do registro de ${r.nomePaciente ?? 'paciente'}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Aviso de privacidade */}
      <p className="text-center text-xs text-slate-400 dark:text-science-400 leading-relaxed">
        🔒 Os nomes, pesos e observações ficam sem criptografia no armazenamento deste navegador e não são enviados ao servidor. Evite dados identificáveis em computadores ou perfis compartilhados.
      </p>
    </div>
  )
}
