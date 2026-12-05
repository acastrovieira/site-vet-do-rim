// LAB-FIX-002: a idade do cadastro de paciente era `input type="number"` lida com
// `raw ? Number(raw) : null`. No Chrome, "1,5" digitado em anos virava 15 (a vírgula some) e
// era gravado sem aviso. Os campos passam a ser de texto com `inputMode="numeric"`, lidos por
// `readIdadeAnos` / `readIdadeMeses`: só inteiro puro, anos 0–40, meses 0–11, branco permitido.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  IDADE_PACIENTE_MENSAGENS,
  PESO_PACIENTE_MENSAGENS,
  juntarDadosFisicosPaciente,
  readIdadeAnos,
  readIdadeMeses,
  readPesoPaciente,
} from '../../src/lib/forms/paciente-form.ts'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// 'fracao': recusado, e a entrada tem vírgula ou ponto (a mensagem de anos traz a dica do meio ano).
type Esperado = number | 'empty' | 'invalid' | 'fracao'
type Leitura = { kind: 'empty' } | { kind: 'invalid'; message: string } | { kind: 'value'; value: number }

// Casos dos AC2 a AC4, comuns aos dois campos (dentro de 0–11).
const COMUNS: Array<[string | null | undefined, Esperado]> = [
  ['0', 0],
  ['07', 7],
  [' 7 ', 7],
  ['', 'empty'],
  ['   ', 'empty'],
  [null, 'empty'],
  [undefined, 'empty'],
  ['1,5', 'fracao'],
  ['1.5', 'fracao'],
  ['2 anos', 'invalid'],
  ['-1', 'invalid'],
  ['+1', 'invalid'],
  ['1e1', 'invalid'],
  ['0x1', 'invalid'],
  ['１', 'invalid'], // dígito de largura total: só dígitos ASCII valem
]

const BATERIA_ANOS: Array<[string | null | undefined, Esperado]> = [
  ...COMUNS,
  ['40', 40],
  ['15', 15],
  ['41', 'invalid'],
  ['0041', 'invalid'],
]

const BATERIA_MESES: Array<[string | null | undefined, Esperado]> = [
  ...COMUNS,
  ['11', 11],
  ['12', 'invalid'],
  ['15', 'invalid'],
]

function confere(
  leitor: (raw: string | null | undefined) => Leitura,
  raw: string | null | undefined,
  esperado: Esperado,
  mensagens: { regra: string; fracao: string },
) {
  const lido = leitor(raw)
  if (esperado === 'empty') assert.deepEqual(lido, { kind: 'empty' }, `${JSON.stringify(raw)} deveria ser vazio`)
  else if (esperado === 'invalid') assert.deepEqual(lido, { kind: 'invalid', message: mensagens.regra }, `${JSON.stringify(raw)} deveria ser recusado só com a regra`)
  else if (esperado === 'fracao') assert.deepEqual(lido, { kind: 'invalid', message: mensagens.fracao }, `${JSON.stringify(raw)} deveria ser recusado com a mensagem de fração`)
  else assert.deepEqual(lido, { kind: 'value', value: esperado }, `${JSON.stringify(raw)} deveria ser ${esperado}`)
}

test('idade (anos): inteiro de 0 a 40, branco é vazio, o resto é recusado com mensagem (AC2, AC4)', () => {
  for (const [raw, esperado] of BATERIA_ANOS) confere(readIdadeAnos, raw, esperado, {
    regra: IDADE_PACIENTE_MENSAGENS.anos,
    fracao: IDADE_PACIENTE_MENSAGENS.anosFracao,
  })
})

test('idade (meses): inteiro de 0 a 11, branco é vazio, o resto é recusado com mensagem (AC3, AC4)', () => {
  for (const [raw, esperado] of BATERIA_MESES) confere(readIdadeMeses, raw, esperado, {
    regra: IDADE_PACIENTE_MENSAGENS.meses,
    fracao: IDADE_PACIENTE_MENSAGENS.meses,
  })
})

// REQ-LF2-04: a dica "1 ano e 6 meses" só faz sentido quando a entrada tem cara de fração
// (vírgula ou ponto). Para faixa ("41", "-1") ou texto ("2 anos"), a mensagem diz só a regra.
// A dica é só orientação: nada é convertido, "1,5" continua recusado.
test('idade (anos): a dica do meio ano só aparece com vírgula ou ponto (REQ-LF2-04)', () => {
  const DICA = /1 ano e 6 meses/
  assert.match(IDADE_PACIENTE_MENSAGENS.anosFracao, DICA)
  assert.ok(IDADE_PACIENTE_MENSAGENS.anosFracao.startsWith(IDADE_PACIENTE_MENSAGENS.anos), 'a mensagem de fração repete a regra antes da dica')
  assert.doesNotMatch(IDADE_PACIENTE_MENSAGENS.anos, DICA)
  assert.doesNotMatch(IDADE_PACIENTE_MENSAGENS.meses, DICA)
  for (const raw of ['1,5', '1.5', ' 2,0 ', '0.5', ',5', '1,']) {
    const lido = readIdadeAnos(raw)
    assert.equal(lido.kind, 'invalid', `${JSON.stringify(raw)} deveria ser recusado`)
    assert.match(lido.kind === 'invalid' ? lido.message : '', DICA, `${JSON.stringify(raw)} deveria trazer a dica`)
  }
  for (const raw of ['41', '-1', '+1', '2 anos', '1e1', '0x1', '0041', '１']) {
    const lido = readIdadeAnos(raw)
    assert.deepEqual(lido, { kind: 'invalid', message: IDADE_PACIENTE_MENSAGENS.anos }, `${JSON.stringify(raw)} deveria trazer só a regra`)
  }
})

// AC5, evidência "antes": a mesma bateria contra a leitura antiga do formulário
// (`raw ? Number(raw) : null`, seguida do `JSON.stringify` do envio). O que ela mandaria à API
// é comparado com o que deveria acontecer: valor, `null` (vazio) ou nada (envio bloqueado).
// Fica registrado aqui para que a regressão seja reconhecível.
function leituraAntigaEnviaria(raw: string | null | undefined): unknown {
  const lido = raw ? Number(raw) : null
  return JSON.parse(JSON.stringify({ v: lido })).v
}

function errosDaLeituraAntiga(bateria: Array<[string | null | undefined, Esperado]>) {
  const erros: string[] = []
  for (const [raw, esperado] of bateria) {
    const enviado = leituraAntigaEnviaria(raw)
    const correto = esperado === 'invalid' || esperado === 'fracao'
      ? false // a leitura antiga nunca bloqueia o envio
      : enviado === (esperado === 'empty' ? null : esperado)
    if (!correto) erros.push(`${JSON.stringify(raw)} -> ${JSON.stringify(enviado)}`)
  }
  return erros
}

test('antes (AC5): a leitura antiga erra a bateria de anos e de meses', () => {
  assert.deepEqual(errosDaLeituraAntiga(BATERIA_ANOS), [
    '"   " -> 0',
    '"1,5" -> null',
    '"1.5" -> 1.5',
    '"2 anos" -> null',
    '"-1" -> -1',
    '"+1" -> 1',
    '"1e1" -> 10',
    '"0x1" -> 1',
    '"１" -> null',
    '"41" -> 41',
    '"0041" -> 41',
  ])
  assert.deepEqual(errosDaLeituraAntiga(BATERIA_MESES), [
    '"   " -> 0',
    '"1,5" -> null',
    '"1.5" -> 1.5',
    '"2 anos" -> null',
    '"-1" -> -1',
    '"+1" -> 1',
    '"1e1" -> 10',
    '"0x1" -> 1',
    '"１" -> null',
    '"12" -> 12',
    '"15" -> 15',
  ])
})

// Mesma composição do `handleSubmit` do PacienteForm (o guardrail abaixo confere a ligação).
function readDadosFisicosPaciente(raw: { idade_anos: string | null; idade_meses: string | null; peso_atual: string | null }) {
  return juntarDadosFisicosPaciente({
    idade_anos: readIdadeAnos(raw.idade_anos),
    idade_meses: readIdadeMeses(raw.idade_meses),
    peso_atual: readPesoPaciente(raw.peso_atual),
  })
}

test('envio: idade e peso válidos viram o payload; em branco vira null; filhote (0 anos e 4 meses) vale', () => {
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '7', idade_meses: '', peso_atual: '12.4' }), {
    ok: true,
    valores: { idade_anos: 7, idade_meses: null, peso_atual: 12.4 },
  })
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '0', idade_meses: '4', peso_atual: null }), {
    ok: true,
    valores: { idade_anos: 0, idade_meses: 4, peso_atual: null },
  })
})

test('envio: "1,5" nunca vira null nem número; bloqueia, aponta o campo e mostra todos os erros na ordem da tela', () => {
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '1,5', idade_meses: '', peso_atual: '' }), {
    ok: false,
    erros: { idade_anos: IDADE_PACIENTE_MENSAGENS.anosFracao },
    primeiroInvalido: 'idade_anos',
  })
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '2', idade_meses: '1,5', peso_atual: '4,5' }), {
    ok: false,
    erros: { idade_meses: IDADE_PACIENTE_MENSAGENS.meses },
    primeiroInvalido: 'idade_meses',
  })
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '41', idade_meses: '12', peso_atual: 'abc' }), {
    ok: false,
    erros: {
      idade_anos: IDADE_PACIENTE_MENSAGENS.anos,
      idade_meses: IDADE_PACIENTE_MENSAGENS.meses,
      peso_atual: PESO_PACIENTE_MENSAGENS.formato,
    },
    primeiroInvalido: 'idade_anos',
  })
  assert.deepEqual(readDadosFisicosPaciente({ idade_anos: '', idade_meses: '', peso_atual: '0' }), {
    ok: false,
    erros: { peso_atual: PESO_PACIENTE_MENSAGENS.faixa },
    primeiroInvalido: 'peso_atual',
  })
})

// AC7: guardrail de fonte e de ligação no formulário.
const formSource = readFileSync(resolve(webRoot, 'src/app/lab/pacientes/novo/PacienteForm.tsx'), 'utf8')

function inputDe(id: string) {
  const inicio = formSource.indexOf(`id="${id}"`)
  assert.ok(inicio >= 0, `campo ${id} não encontrado`)
  const campo = formSource.slice(inicio)
  return campo.slice(0, campo.indexOf('/>'))
}

test('PacienteForm: idade em anos e em meses são campos de texto numérico, sem min/max/step', () => {
  for (const id of ['idade_anos', 'idade_meses']) {
    const input = inputDe(id)
    assert.match(input, /type="text"/, id)
    assert.doesNotMatch(input, /type=["']number["']/, id)
    assert.match(input, /inputMode="numeric"/, id)
    assert.doesNotMatch(input, /\b(?:min|max|step)=/, id)
    // Sem maxLength: cortar "0041" em "004" leria 4, ou seja, leria a entrada pela metade.
    assert.doesNotMatch(input, /maxLength=/, id)
    assert.match(input, new RegExp(`aria-invalid=\\{erros\\.${id} \\? true : undefined\\}`), id)
    assert.match(input, new RegExp(`aria-describedby=\\{erros\\.${id} \\? '${id}-erro' : undefined\\}`), id)
    assert.match(formSource, new RegExp(`<p id="${id}-erro" role="alert"`), id)
  }
  assert.doesNotMatch(formSource, /type=["']number["']/)
  assert.doesNotMatch(formSource, /\bNumber\(/, 'número digitado é lido por paciente-form.ts, não por Number(...)')
})

test('PacienteForm: o envio passa pelo leitor antes da trava e o payload sai do resultado dele', () => {
  const inicio = formSource.indexOf('async function handleSubmit')
  const fim = formSource.indexOf('startTransition(', inicio)
  assert.ok(inicio >= 0 && fim > inicio, 'handleSubmit não encontrado')
  const submit = formSource.slice(inicio, fim)

  const leitura = submit.search(
    /const fisicos = juntarDadosFisicosPaciente\(\{\s*idade_anos: readIdadeAnos\(fd\.get\('idade_anos'\) as string\),\s*idade_meses: readIdadeMeses\(fd\.get\('idade_meses'\) as string\),\s*peso_atual: readPesoPaciente\(fd\.get\('peso_atual'\) as string\),?\s*\}\)/,
  )
  const bloqueio = submit.search(/if \(!fisicos\.ok\) \{[\s\S]*?setErros\(fisicos\.erros\)[\s\S]*?#\$\{fisicos\.primeiroInvalido\}[\s\S]*?\.focus\(\)[\s\S]*?return\s*\}/)
  const trava = submit.indexOf('submitInFlightRef.current = true')
  assert.ok(leitura >= 0, 'handleSubmit não passa idade e peso pelos leitores (readIdadeAnos, readIdadeMeses, readPesoPaciente)')
  assert.ok(bloqueio > leitura, 'idade inválida não bloqueia o envio nem leva o foco ao campo')
  assert.ok(trava > bloqueio, 'o bloqueio precisa vir antes de travar o envio')
  assert.match(submit, /\.\.\.fisicos\.valores/, 'payload não é montado pelo resultado do leitor')
  assert.doesNotMatch(submit, /idade_(?:anos|meses): idade/, 'payload não deve ler a idade crua')

  // TEST-LF2-02: idade e peso só entram no payload pelo spread de `fisicos.valores`. Uma chave
  // escrita à mão (antes ou depois do spread, com `+valor`, `parseInt(...)` ou abreviada)
  // trocaria o valor lido pelo leitor pelo texto cru.
  const payloadInicio = submit.indexOf('const payload = {')
  assert.ok(payloadInicio >= 0, 'objeto do payload não encontrado')
  const payloadFim = submit.indexOf('\n    }\n', payloadInicio)
  assert.ok(payloadFim > payloadInicio, 'fim do objeto do payload não encontrado')
  const payload = submit.slice(payloadInicio, payloadFim)
  assert.match(payload, /\.\.\.fisicos\.valores,/, 'payload sem o spread de fisicos.valores')
  assert.doesNotMatch(
    payload,
    /\b(?:idade_anos|idade_meses|peso_atual)\b/,
    'idade e peso não podem ser escritos à mão no payload, só pelo spread de fisicos.valores',
  )
  assert.doesNotMatch(formSource, /\bparse(?:Int|Float)\(/, 'número digitado é lido por paciente-form.ts, não por parseInt/parseFloat')
})

test('PacienteForm: editar idade ou peso limpa só o erro daquele campo (TEST-LF2-03)', () => {
  for (const id of ['idade_anos', 'idade_meses', 'peso_atual']) {
    assert.match(inputDe(id), new RegExp(`onChange=\\{\\(\\) => limparErro\\('${id}'\\)\\}`), `${id} não limpa o próprio erro ao editar`)
  }
  assert.match(
    formSource,
    /function limparErro\(campo: CampoDadoFisico\) \{\s*if \(erros\[campo\]\) setErros\(atual => \(\{ \.\.\.atual, \[campo\]: undefined \}\)\)\s*\}/,
    'limparErro precisa apagar só o erro do campo editado, preservando os outros',
  )
})
