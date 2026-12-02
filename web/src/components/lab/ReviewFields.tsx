'use client'

import type { LocalExtractedItem, LocalExtractionMetadata } from '@/lib/lab/local-extraction/types'
import { optionalEditableNumber, parseEditableNumber } from '@/lib/lab/local-extraction/editable-number'
import { Field } from '@/components/ui/Field'

const ITEM_LABEL = 'block text-[11px] font-semibold text-slate-600 dark:text-science-300'
const META_LABEL = 'block text-xs font-semibold text-slate-600 dark:text-science-200'
const ITEM_INPUT =
  'mt-1 min-h-11 w-full rounded-lg border border-slate-500 px-2 text-sm text-slate-900 aria-[invalid=true]:border-red-600 dark:border-white/40 dark:bg-white/5 dark:text-white dark:aria-[invalid=true]:border-red-400'
const META_INPUT =
  'mt-1 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 text-sm text-slate-900 dark:border-white/40 dark:bg-[#0F2244] dark:text-white'

/**
 * Peças de formulário compartilhadas pelas duas telas de revisão humana:
 * extração local gratuita (`LocalExtractionReview`) e revisão do resultado
 * lido pela IA (`AiResultReview`, ITER-002/AC11). Mesmos campos, mesmas
 * travas de número; a revisão da IA só esconde as faixas de referência (que
 * esta etapa não define) e exige unidade.
 */

function confidenceLabel(item: LocalExtractedItem) {
  if (item.flags.includes('ai')) return 'Lido pela IA'
  if (item.confidence === 'high') return 'Boa leitura'
  if (item.confidence === 'medium') return 'Conferir'
  return 'Revisão necessária'
}

type ItemUpdater = (updater: (item: LocalExtractedItem) => LocalExtractedItem) => void

export function ReviewItemCard({
  item,
  onChange,
  showReferences = true,
  unitRequired = false,
  disabled = false,
}: {
  item: LocalExtractedItem
  onChange: ItemUpdater
  showReferences?: boolean
  unitRequired?: boolean
  disabled?: boolean
}) {
  const unitMissing = unitRequired && item.selected && !(item.unit ?? '').trim()
  const unitInputId = `review-unit-${item.id}`
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#0F2244]">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          aria-label={`Incluir ${item.label}`}
          checked={item.selected}
          disabled={disabled || item.value === null}
          onChange={(event) => onChange((current) => ({ ...current, selected: event.target.checked }))}
          className="mt-1 h-5 w-5 shrink-0 accent-emerald-700"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{item.label}</p>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              item.flags.includes('ai')
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                : item.confidence === 'high'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : item.confidence === 'medium'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300'
            }`}>{confidenceLabel(item)}</span>
          </div>
          <p className="mt-1 truncate text-[11px] text-muted" title={item.rawLine}>{item.rawLine}</p>
          <div className={`mt-3 grid grid-cols-2 gap-2 ${showReferences ? 'sm:grid-cols-4' : ''}`}>
            <Field id={`review-value-${item.id}`} label="Valor" labelClassName={ITEM_LABEL}>
              {(control) => (
              <input
                {...control}
                value={item.valueText}
                inputMode="decimal"
                disabled={disabled}
                onChange={(event) => {
                  const valueText = event.target.value.slice(0, 24)
                  const value = parseEditableNumber(valueText)
                  onChange((current) => ({
                    ...current,
                    valueText,
                    value,
                    selected: value !== null ? current.selected : false,
                    flags: current.flags.filter((flag) => flag !== 'ambiguous_number' && flag !== 'qualified_value'),
                  }))
                }}
                className={ITEM_INPUT}
              />
              )}
            </Field>
            <Field
              id={unitInputId}
              label="Unidade"
              required={unitRequired}
              labelClassName={ITEM_LABEL}
              error={unitMissing ? 'Informe a unidade deste analito.' : null}
            >
              {(control) => (
              <input
                {...control}
                value={item.unit ?? ''}
                disabled={disabled}
                required={unitRequired && item.selected}
                placeholder={unitRequired ? 'Como está no laudo' : undefined}
                onChange={(event) => onChange((current) => ({ ...current, unit: event.target.value.slice(0, 32) || null }))}
                maxLength={32}
                className={ITEM_INPUT}
              />
              )}
            </Field>
            {showReferences && (
              <>
                <Field id={`review-ref-min-${item.id}`} label="Ref. mínima" labelClassName={ITEM_LABEL}>
                  {(control) => (
                  <input
                    {...control}
                    value={item.referenceMinText}
                    inputMode="decimal"
                    disabled={disabled}
                    onChange={(event) => {
                      const referenceMinText = event.target.value.slice(0, 24)
                      onChange((current) => ({
                        ...current,
                        referenceMinText,
                        referenceMin: optionalEditableNumber(referenceMinText),
                        referenceText: referenceMinText.trim() && current.referenceMaxText.trim()
                          ? `${referenceMinText.trim()} - ${current.referenceMaxText.trim()}`
                          : null,
                      }))
                    }}
                    className={ITEM_INPUT}
                  />
                  )}
                </Field>
                <Field id={`review-ref-max-${item.id}`} label="Ref. máxima" labelClassName={ITEM_LABEL}>
                  {(control) => (
                  <input
                    {...control}
                    value={item.referenceMaxText}
                    inputMode="decimal"
                    disabled={disabled}
                    onChange={(event) => {
                      const referenceMaxText = event.target.value.slice(0, 24)
                      onChange((current) => ({
                        ...current,
                        referenceMaxText,
                        referenceMax: optionalEditableNumber(referenceMaxText),
                        referenceText: current.referenceMinText.trim() && referenceMaxText.trim()
                          ? `${current.referenceMinText.trim()} - ${referenceMaxText.trim()}`
                          : null,
                      }))
                    }}
                    className={ITEM_INPUT}
                  />
                  )}
                </Field>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export function ReviewMetadataFields({
  metadata,
  onChange,
  disabled = false,
}: {
  metadata: LocalExtractionMetadata
  onChange: (metadata: LocalExtractionMetadata) => void
  disabled?: boolean
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Laboratório" labelClassName={META_LABEL} className="sm:col-span-1">
        {(control) => (
        <input
          {...control}
          value={metadata.laboratory ?? ''}
          disabled={disabled}
          onChange={(event) => onChange({ ...metadata, laboratory: event.target.value.slice(0, 120) || null })}
          maxLength={120}
          className={META_INPUT}
        />
        )}
      </Field>
      <Field label="Data da coleta" labelClassName={META_LABEL}>
        {(control) => (
        <input
          {...control}
          type="date"
          value={metadata.collectionDate ?? ''}
          disabled={disabled}
          onChange={(event) => onChange({ ...metadata, collectionDate: event.target.value || null })}
          className={META_INPUT}
        />
        )}
      </Field>
      <Field label="Data do resultado" labelClassName={META_LABEL}>
        {(control) => (
        <input
          {...control}
          type="date"
          value={metadata.resultDate ?? ''}
          disabled={disabled}
          onChange={(event) => onChange({ ...metadata, resultDate: event.target.value || null })}
          className={META_INPUT}
        />
        )}
      </Field>
    </div>
  )
}
