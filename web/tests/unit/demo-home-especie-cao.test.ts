// REL-FIX-064 (B-115): na demonstração da página inicial, o cartão "Estadiamento IRIS" mostra
// "Cão" no campo "Espécie" (canino = Cão). Lê o texto do componente: SceneIRIS não é exportada e
// só aparece por temporizador. Acento só por escape.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const arquivo = readFileSync(
  resolve(import.meta.dirname, '../../src/components/marketing/ProductDemo.tsx'),
  'utf8',
)
const inicio = arquivo.indexOf('function SceneIRIS(')
const fim = arquivo.indexOf('function SceneLaudo(')
const recorte = inicio >= 0 && fim > inicio ? arquivo.slice(inicio, fim) : ''
const ocorrencias = (texto: string, trecho: string) => texto.split(trecho).length - 1

test('REL-FIX-064: recorte de SceneIRIS encontrado', () => {
  assert.notEqual(recorte, '')
  assert.ok(recorte.includes('Estadiamento IRIS'))
})

test('REL-FIX-064 AC1: o campo Espécie do cartão IRIS mostra Cão', () => {
  assert.equal(ocorrencias(recorte, "label: 'Espécie', value: 'Cão'"), 1)
})

test('REL-FIX-064 AC2: Canino não aparece no cartão nem no arquivo', () => {
  assert.ok(!recorte.includes('Canino'))
  assert.ok(!arquivo.includes('Canino'))
})
