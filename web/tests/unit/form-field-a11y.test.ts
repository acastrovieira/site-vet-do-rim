import assert from 'node:assert/strict'
import test from 'node:test'

import {
  errorSummaryTitle,
  fieldControlProps,
  fieldIds,
  firstInvalid,
  joinIds,
  summaryItems,
} from '../../src/lib/form-field-a11y.ts'

/**
 * ITER-005, AC7 a AC9: lógica pura do componente `Field` (src/components/ui/Field.tsx)
 * e do foco no primeiro erro. A renderização real é conferida no navegador
 * (Playwright, /ferramentas/controle-de-peso); aqui fica o contrato de ids.
 */

test('AC7: ids derivados do id do controle (preserva ids usados em testes e o padrão <id>-erro)', () => {
  assert.deepEqual(fieldIds('nomePaciente'), {
    controlId: 'nomePaciente',
    labelId: 'nomePaciente-rotulo',
    hintId: 'nomePaciente-dica',
    errorId: 'nomePaciente-erro',
  })
})

test('AC7: joinIds descarta vazios e preserva a ordem', () => {
  assert.equal(joinIds('a', undefined, null, false, '', 'b'), 'a b')
  assert.equal(joinIds(undefined, false), undefined)
})

test('AC7: sem dica e sem erro o controle não recebe aria-describedby nem aria-invalid', () => {
  assert.deepEqual(fieldControlProps({ id: 'raca', hasHint: false, hasError: false }), { id: 'raca' })
})

test('AC7: a dica entra em aria-describedby mesmo sem erro', () => {
  assert.deepEqual(fieldControlProps({ id: 'creat', hasHint: true, hasError: false }), {
    id: 'creat',
    'aria-describedby': 'creat-dica',
  })
})

test('AC7/AC8: com erro, aria-invalid e aria-describedby = erro e depois dica', () => {
  assert.deepEqual(fieldControlProps({ id: 'nomePaciente', hasHint: true, hasError: true }), {
    id: 'nomePaciente',
    'aria-invalid': true,
    'aria-describedby': 'nomePaciente-erro nomePaciente-dica',
  })
})

test('AC8: erro que vive fora do campo (resumo ou alerta geral) também marca o controle', () => {
  assert.deepEqual(
    fieldControlProps({ id: 'nome', hasHint: false, hasError: false, externalErrorId: 'paciente-resumo' }),
    { id: 'nome', 'aria-invalid': true, 'aria-describedby': 'paciente-resumo' },
  )
  assert.deepEqual(
    fieldControlProps({ id: 'x', hasHint: true, hasError: true, externalErrorId: 'geral' }),
    { id: 'x', 'aria-invalid': true, 'aria-describedby': 'x-erro geral x-dica' },
  )
})

test('AC7: obrigatório vira aria-required (o atributo nativo required continua com o consumidor)', () => {
  const props = fieldControlProps({ id: 'data', hasHint: false, hasError: false, required: true })
  assert.deepEqual(props, { id: 'data', 'aria-required': true })
  assert.equal('required' in props, false)
})

test('AC9: firstInvalid devolve o primeiro elemento com aria-invalid="true", na ordem recebida (DOM)', () => {
  const el = (id: string, invalid: string | null) => ({ id, getAttribute: (name: string) => (name === 'aria-invalid' ? invalid : null) })
  const list = [el('a', null), el('b', 'false'), el('c', 'true'), el('d', 'true')]
  assert.equal(firstInvalid(list)?.id, 'c')
  assert.equal(firstInvalid([el('a', null)]), null)
  assert.equal(firstInvalid([]), null)
})

test('AC9: resumo de erros só aparece a partir do mínimo pedido e o título conta os campos', () => {
  const items = [{ fieldId: 'a', message: 'Erro A' }, { fieldId: 'b', message: 'Erro B' }]
  assert.deepEqual(summaryItems(items, 2), items)
  assert.deepEqual(summaryItems(items.slice(0, 1), 2), [])
  assert.deepEqual(summaryItems(items.slice(0, 1), 1), items.slice(0, 1))
  assert.deepEqual(summaryItems([{ message: '' }, { message: 'X' }], 1), [{ message: 'X' }])
  assert.equal(errorSummaryTitle(2), 'Corrija 2 campos:')
  assert.equal(errorSummaryTitle(1), null)
  assert.equal(errorSummaryTitle(0), null)
})
