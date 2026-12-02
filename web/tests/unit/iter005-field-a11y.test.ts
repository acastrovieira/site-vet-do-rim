// ITER-005 AC7 e AC8: funções puras do componente `Field` (src/lib/forms/field-a11y.ts).
// O componente (src/components/ui/Field.tsx) e o hook de foco/resumo só montam o que
// estas funções decidem: ids, `aria-describedby` na ordem dica -> erro, `aria-invalid`
// só com erro, exigência em texto, texto do resumo e escolha do primeiro inválido.
// Especificação: docs/ux/especificacao-contraste-e-field.md §6.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  INVALID_FIELD_SELECTOR,
  classesForTone,
  describedBy,
  errorSummaryText,
  fieldControlProps,
  fieldIds,
  hasFieldError,
  orderedErrorLabels,
  pickFirstInvalid,
  requirementText,
  withoutFieldError,
} from '../../src/lib/forms/field-a11y.ts'

test('AC7: fieldIds deriva rótulo, dica e erro do id do campo (estáveis)', () => {
  assert.deepEqual(fieldIds('creatinina'), {
    labelId: 'creatinina-rotulo',
    hintId: 'creatinina-dica',
    errorId: 'creatinina-erro',
  })
  assert.deepEqual(fieldIds('creatinina'), fieldIds('creatinina'))
  assert.throws(() => fieldIds('  '), /id do campo vazio/)
})

test('AC7: describedBy na ordem dica -> erro, só com o que existe', () => {
  assert.equal(describedBy('x-dica', 'x-erro'), 'x-dica x-erro')
  assert.equal(describedBy('x-dica', null), 'x-dica')
  assert.equal(describedBy(undefined, 'x-erro'), 'x-erro')
  assert.equal(describedBy(null, undefined), undefined)
  assert.equal(describedBy('', ''), undefined)
})

test('AC7: hasFieldError só considera mensagem não vazia', () => {
  assert.equal(hasFieldError('Selecione a espécie'), true)
  assert.equal(hasFieldError(''), false)
  assert.equal(hasFieldError('   '), false)
  assert.equal(hasFieldError(null), false)
  assert.equal(hasFieldError(undefined), false)
})

test('AC7: exigência em texto, não só asterisco', () => {
  assert.equal(requirementText('required'), '(obrigatório)')
  assert.equal(requirementText('optional'), '(opcional)')
  assert.equal(requirementText(undefined), null)
})

test('AC7: fieldControlProps sem erro — sem aria-invalid (nem "false"), descrito só pela dica', () => {
  const props = fieldControlProps({ id: 'sdma', name: 'sdma', hasHint: true, className: 'c' })
  assert.deepEqual(props, { id: 'sdma', name: 'sdma', 'aria-describedby': 'sdma-dica', className: 'c' })
  assert.equal('aria-invalid' in props, false)
  assert.equal('required' in props, false)
  assert.equal('disabled' in props, false)
})

test('AC7: fieldControlProps com erro — aria-invalid=true e aria-describedby "dica erro"', () => {
  const props = fieldControlProps({
    id: 'creatinina',
    name: 'creatinina',
    hasHint: true,
    error: 'Creatinina inválida (0–30 mg/dL)',
    requirement: 'required',
    disabled: true,
    className: 'c',
  })
  assert.deepEqual(props, {
    id: 'creatinina',
    name: 'creatinina',
    'aria-describedby': 'creatinina-dica creatinina-erro',
    'aria-invalid': true,
    required: true,
    disabled: true,
    className: 'c',
  })
})

test('AC7: fieldControlProps com erro e sem dica aponta só para o erro; opcional não vira required', () => {
  const props = fieldControlProps({ id: 'peso', hasHint: false, error: 'Peso inválido (0,1–200 kg)', requirement: 'optional', className: '' })
  assert.equal(props['aria-describedby'], 'peso-erro')
  assert.equal(props['aria-invalid'], true)
  assert.equal('required' in props, false)
  assert.equal('name' in props, false)
  const semNada = fieldControlProps({ id: 'obs', hasHint: false, error: '  ', className: '' })
  assert.equal('aria-describedby' in semNada, false)
  assert.equal('aria-invalid' in semNada, false)
})

test('AC8: errorSummaryText — contagem e nomes, sem as mensagens', () => {
  assert.equal(errorSummaryText([]), '')
  assert.equal(errorSummaryText(['Creatinina sérica (mg/dL)']), '1 campo com erro: Creatinina sérica (mg/dL).')
  assert.equal(
    errorSummaryText(['Espécie', 'Creatinina sérica (mg/dL)']),
    '2 campos com erro: Espécie, Creatinina sérica (mg/dL).',
  )
  // Rótulos vazios não contam; o "(obrigatório)" nunca faz parte do rótulo passado.
  assert.equal(errorSummaryText(['', '  ', 'Data']), '1 campo com erro: Data.')
})

test('AC8: orderedErrorLabels segue a ordem dos campos (ordem do DOM), não a do objeto de erros', () => {
  const fields = [
    { key: 'species', label: 'Espécie' },
    { key: 'creatinina', label: 'Creatinina sérica (mg/dL)' },
    { key: 'sdma', label: 'SDMA (µg/dL)' },
  ] as const
  const errors = { creatinina: 'Creatinina inválida (0–30 mg/dL)', sdma: null, species: 'Selecione a espécie' }
  assert.deepEqual(orderedErrorLabels(fields, errors), ['Espécie', 'Creatinina sérica (mg/dL)'])
  assert.deepEqual(orderedErrorLabels(fields, {}), [])
})

test('AC8: withoutFieldError remove o erro só do campo alterado (sem revalidar os outros)', () => {
  const errors = { nome: 'Informe o nome do paciente', data: 'Informe a data' }
  const next = withoutFieldError(errors, 'nome')
  assert.deepEqual(next, { data: 'Informe a data' })
  assert.deepEqual(errors, { nome: 'Informe o nome do paciente', data: 'Informe a data' }, 'não muta o original')
  assert.equal(withoutFieldError(next, 'nome'), next, 'sem erro no campo: mesma referência (sem render extra)')
})

test('AC8: pickFirstInvalid escolhe o primeiro em ordem de DOM, pulando hidden e desabilitado', () => {
  const nodes = [
    { name: 'species-hidden', type: 'hidden' },
    { name: 'cao', type: 'button', disabled: true },
    { name: 'gato', type: 'button' },
    { name: 'creatinina', type: 'number' },
  ]
  assert.equal(pickFirstInvalid(nodes)?.name, 'gato')
  assert.equal(pickFirstInvalid([{ name: 'escondido', hidden: true }, { name: 'ok' }])?.name, 'ok')
  assert.equal(pickFirstInvalid([]), null)
  assert.equal(pickFirstInvalid([{ type: 'hidden' }]), null)
})

test('AC8: seletor de inválidos cobre controles com aria-invalid e controles de FieldGroup inválido', () => {
  assert.match(INVALID_FIELD_SELECTOR, /\[aria-invalid="true"\]/)
  assert.match(INVALID_FIELD_SELECTOR, /\[data-field-invalid\] :is\(button, input, select, textarea\)/)
})

test('AC7: tom "light" tira as variantes dark: (ilha clara no tema escuro); "adaptive" não muda nada', () => {
  const classes = 'border border-slate-500 dark:border-white/40 bg-white dark:bg-white/5 dark:focus-visible:ring-gold-400 aria-invalid:border-red-600 dark:aria-invalid:border-red-400'
  assert.equal(classesForTone(classes, 'light'), 'border border-slate-500 bg-white aria-invalid:border-red-600')
  assert.equal(classesForTone(classes, 'adaptive'), classes)
  assert.equal(classesForTone(classes, undefined), classes)
  assert.equal(classesForTone('  a   dark:b  c ', 'light'), 'a c')
  assert.equal(classesForTone('', 'light'), '')
})
