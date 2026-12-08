// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: rótulo único de espécie do paciente no `/lab` (REL-FIX-050, B-47). Casam por texto, sem
// número de linha. O enum, os trechos de JSX e os rótulos estão escritos à mão aqui (acento por
// escape); o teste do módulo (tests/unit/especie-paciente.test.ts) fixa os mesmos nove valores.
// REL-FIX-054 (B-110): "Cão" e "Gato" no lugar de "Canino" e "Felino"; nenhum emoji de espécie no
// `/lab` nem na planilha pública (D11); a lista da planilha pública fica com cor e patinha (D12).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const repoRoot = resolve(webRoot, '..')
const srcDir = resolve(webRoot, 'src')
const migrationsDir = resolve(repoRoot, 'supabase/migrations')

const MODULO = 'src/lib/lab/especie-paciente.ts'
const FORMULARIO = 'src/app/lab/pacientes/novo/PacienteForm.tsx'
const LISTA = 'src/app/lab/pacientes/page.tsx'
const FICHA_TUTOR = 'src/app/lab/tutores/[id]/page.tsx'
const FICHA_PACIENTE = 'src/app/lab/pacientes/[petId]/page.tsx'
const LAUDOS = 'src/app/lab/pacientes/[petId]/laudos/page.tsx'
const MANUAL = 'src/components/lab/ManualExamForm.tsx'
const ROTA_PETS = 'src/app/api/pets/route.ts'
const ROTA_PET = 'src/app/api/pets/[id]/route.ts'
const RESULTS_LOCAL = 'src/app/api/laudos/[id]/results-local/route.ts'
const EXAMES_MANUAIS = 'src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts'
const EXPORTACAO = 'src/app/api/lab/export/route.ts'

const ENUM = ['canino', 'felino', 'equino', 'bovino', 'suino', 'ave', 'roedor', 'reptil', 'outro']
const ATUALIZAR_JUNTOS =
  'mudou a lista de esp\u00e9cies: atualize juntos o ESPECIES de src/app/api/pets/route.ts e de ' +
  'src/app/api/pets/[id]/route.ts, a fun\u00e7\u00e3o SQL private.pet_payload_especie (migration nova), ' +
  'src/lib/lab/especie-paciente.ts, tests/unit/especie-paciente.test.ts e este guardrail (REL-FIX-050, AC3)'

const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')
const collapse = (text: string) => text.replace(/\s+/g, ' ')
const ocorrencias = (texto: string, trecho: string) => texto.split(trecho).length - 1

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.tsx?$/.test(name) ? [full] : []
  })
}

const srcFiles = walk(srcDir)
  .map((full) => relative(webRoot, full).split('\\').join('/'))
  .sort()
const labFiles = srcFiles.filter((rel) => rel.startsWith('src/app/lab/') || rel.startsWith('src/components/lab/'))

test('varredura: web/src e o /lab alcan\u00e7am o m\u00f3dulo, as telas e as rotas', () => {
  assert.ok(srcFiles.length > 100, 'varredura de web/src vazia ou quebrada')
  assert.ok(labFiles.length > 10, 'varredura do /lab vazia ou quebrada')
  for (const rel of [MODULO, FORMULARIO, LISTA, FICHA_TUTOR, FICHA_PACIENTE, LAUDOS, MANUAL, ROTA_PETS, ROTA_PET]) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
  }
})

// ---------------------------------------------------------------------------
// AC1: módulo puro, sem import e sem diretiva
// ---------------------------------------------------------------------------

test('AC1: o m\u00f3dulo n\u00e3o importa nada e n\u00e3o tem diretiva', () => {
  const modulo = read(MODULO)
  assert.doesNotMatch(modulo, /^\s*import\b/m, 'import no m\u00f3dulo')
  assert.doesNotMatch(modulo, /\bimport\s*\(/, 'import() no m\u00f3dulo')
  assert.doesNotMatch(modulo, /\brequire\s*\(/, 'require no m\u00f3dulo')
  assert.doesNotMatch(modulo, /^\s*export\s[^\n]*\bfrom\s*['"]/m, 'reexporta\u00e7\u00e3o no m\u00f3dulo')
  assert.doesNotMatch(modulo, /['"]use (?:client|server)['"]/, 'diretiva no m\u00f3dulo')
  assert.doesNotMatch(modulo, /server-only/, 'server-only no m\u00f3dulo')
  assert.doesNotMatch(modulo, /^\s*(?:export\s+)?(?:declare\s+)?(?:const\s+)?(?:enum|namespace)\s/m, 'sintaxe TS n\u00e3o apag\u00e1vel')
  assert.match(modulo, /^export type EspeciePaciente = /m)
  assert.match(modulo, /^export const ESPECIE_PACIENTE_ROTULOS: Readonly<Record<EspeciePaciente, \{ curto: string; completo: string \}>> = \{$/m)
  assert.match(modulo, /^export const ESPECIES_PACIENTE: ReadonlyArray<\{ value: EspeciePaciente; label: string \}> = /m)
  assert.match(modulo, /^export function especieLabel\(valor: string \| null \| undefined\): string \{$/m)
  assert.match(modulo, /Object\.hasOwn\(ESPECIE_PACIENTE_ROTULOS, valor\)/, 'consulta ao mapa sem prote\u00e7\u00e3o de prot\u00f3tipo')
  assert.doesNotMatch(modulo, /\bin ESPECIE_PACIENTE_ROTULOS\b/, 'consulta por `in` acha membro herdado')
})

// ---------------------------------------------------------------------------
// AC3: uma lista só, igual à API e ao SQL
// ---------------------------------------------------------------------------

function chavesDoMapa(): string[] {
  const corpo = read(MODULO).match(/export const ESPECIE_PACIENTE_ROTULOS\b[^=]*= \{\n([\s\S]*?)\n\}/)
  assert.ok(corpo, 'ESPECIE_PACIENTE_ROTULOS n\u00e3o encontrado no m\u00f3dulo')
  return corpo[1].split('\n').filter((linha) => linha.trim() !== '').map((linha) => {
    const m = linha.match(/^ {2}([a-z]+): \{ curto: '[^']+', completo: '[^']+' \},$/)
    assert.ok(m, `entrada fora do formato { curto, completo }: ${linha}`)
    return m[1]
  })
}

test('AC3: as chaves do mapa, na ordem, s\u00e3o o enum', () => {
  assert.deepEqual(chavesDoMapa(), ENUM, ATUALIZAR_JUNTOS)
})

for (const rota of [ROTA_PETS, ROTA_PET]) {
  test(`AC3: o ESPECIES de ${rota} \u00e9 o mesmo enum, na mesma ordem`, () => {
    const declaracoes = [...read(rota).matchAll(/const ESPECIES = new Set\(\[([^\]]*)\]\)/g)]
    assert.equal(declaracoes.length, 1, `${rota}: ESPECIES n\u00e3o encontrado (ou duplicado)`)
    const valores = declaracoes[0][1].split(',').map((item) => item.trim())
    assert.deepEqual(valores, ENUM.map((valor) => `'${valor}'`), ATUALIZAR_JUNTOS)
    assert.deepEqual(chavesDoMapa(), ENUM, ATUALIZAR_JUNTOS)
  })
}

const stripSqlComments = (sql: string) => sql.replace(/--[^\n]*/g, '')
const DEFINE_FUNCAO = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+private\.pet_payload_especie\s*\(/gi

test('AC3: private.pet_payload_especie tem uma \u00fanica defini\u00e7\u00e3o, e a lista NOT IN dela \u00e9 o enum', () => {
  const migrations = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, sql: stripSqlComments(readFileSync(resolve(migrationsDir, name), 'utf8')) }))
  assert.ok(migrations.length > 20, 'varredura de supabase/migrations vazia ou quebrada')
  const definicoes = migrations.flatMap(({ name, sql }) =>
    [...sql.matchAll(DEFINE_FUNCAO)].map((m) => ({ name, inicio: m.index ?? 0, sql })),
  )
  assert.equal(definicoes.length, 1, ATUALIZAR_JUNTOS)
  const [{ name, inicio, sql }] = definicoes
  assert.equal(name, '20261202120300_iter003_tutores_pets_write_rpc.sql', ATUALIZAR_JUNTOS)
  const resto = sql.slice(inicio)
  const fim = resto.indexOf('$function$;')
  assert.ok(fim > 0, 'fim do corpo da fun\u00e7\u00e3o ($function$;) n\u00e3o encontrado')
  const corpo = resto.slice(0, fim)
  const listas = [...corpo.matchAll(/v_especie\s+NOT\s+IN\s*\(([^)]*)\)/gi)]
  assert.equal(listas.length, 1, 'a fun\u00e7\u00e3o tem de ter uma \u00fanica lista NOT IN')
  const valores = listas[0][1].split(',').map((item) => item.trim())
  assert.deepEqual(valores, ENUM.map((valor) => `'${valor}'`), ATUALIZAR_JUNTOS)
})

// ---------------------------------------------------------------------------
// AC4: o formulário lê a mesma lista
// ---------------------------------------------------------------------------

test('AC4: o formul\u00e1rio importa ESPECIES_PACIENTE e monta as <option> dele, com value do enum', () => {
  const form = read(FORMULARIO)
  assert.match(form, /^import \{ ESPECIES_PACIENTE \} from '@\/lib\/lab\/especie-paciente'$/m)
  assert.doesNotMatch(form, /\b(?:const|let|var)\s+especies\b/, 'lista pr\u00f3pria de esp\u00e9cies no formul\u00e1rio')
  assert.doesNotMatch(form, /['"`](?:canino|felino|equino|bovino|suino|ave|roedor|reptil|outro)['"`]/, 'valor do enum escrito no formul\u00e1rio')
  const plano = collapse(form)
  assert.equal(
    ocorrencias(plano, '{ESPECIES_PACIENTE.map(e => ( <option key={e.value} value={e.value}>{e.label}</option> ))}'),
    1,
  )
  assert.equal(ocorrencias(form, 'ESPECIES_PACIENTE'), 2, 'import e um uso')
  assert.ok(plano.includes('<select id="especie" name="especie" required'), 'campo especie do formul\u00e1rio mudou')
  assert.ok(plano.includes('<option value="">Selecione\u2026</option> {ESPECIES_PACIENTE.map('))
  assert.doesNotMatch(form, /\b(?:ESPECIE_PACIENTE_ROTULOS|especieLabel)\b|\.(?:completo|curto)\b/)
})

// ---------------------------------------------------------------------------
// AC5: as telas de leitura desenham especieLabel(pet.especie)
// ---------------------------------------------------------------------------

const PONTOS: ReadonlyArray<readonly [string, string]> = [
  [LISTA, '<td className="px-5 py-4 text-slate-600 dark:text-science-200 hidden sm:table-cell">{especieLabel(pet.especie)}</td>'],
  [
    FICHA_TUTOR,
    '<p className="text-xs text-slate-400 dark:text-science-400"> {especieLabel(pet.especie)} ' +
      '{formatResumoPetDetalhes({ raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })} </p>',
  ],
  [
    FICHA_PACIENTE,
    '<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5"> ' +
      "{especieLabel(pet.especie)}{pet.raca ? ` \u00b7 ${pet.raca}` : ''} " +
      "{idadeStr ? ` \u00b7 ${idadeStr}` : ''} " +
      "{pet.peso_atual ? ` \u00b7 ${formatPesoKg(pet.peso_atual)} kg` : ''} </p>",
  ],
  [
    FICHA_PACIENTE,
    '<dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Esp\u00e9cie</dt> ' +
      '<dd className="text-sm font-semibold text-slate-800 dark:text-white">{especieLabel(pet.especie)}</dd>',
  ],
  [
    LAUDOS,
    '<p className="text-sm text-slate-500 dark:text-science-200 mt-1"> ' +
      "{especieLabel(pet.especie)}{pet.raca ? ` \u00b7 ${pet.raca}` : ''} \u00b7 An\u00e1lise de hemograma e bioqu\u00edmica por IA </p>",
  ],
]

for (const [rel, trecho] of PONTOS) {
  test(`AC5: ${rel} desenha a esp\u00e9cie por especieLabel(pet.especie): ${trecho.slice(0, 60)}`, () => {
    assert.equal(ocorrencias(collapse(read(rel)), trecho), 1, `trecho n\u00e3o encontrado: ${trecho}`)
  })
}

// Contagem exata de especieLabel( por arquivo; o import é a única outra menção do módulo.
const USOS: Readonly<Record<string, number>> = {
  [LISTA]: 1,
  [FICHA_TUTOR]: 1,
  [FICHA_PACIENTE]: 2,
  [LAUDOS]: 1,
  [MANUAL]: 1,
}

test('AC5: contagem de especieLabel( por arquivo e import de @/lib/lab/especie-paciente', () => {
  for (const [rel, esperadas] of Object.entries(USOS)) {
    const fonte = read(rel)
    assert.match(fonte, /^import \{ especieLabel \} from '@\/lib\/lab\/especie-paciente'$/m, rel)
    assert.equal(ocorrencias(fonte, 'especieLabel('), esperadas, rel)
    assert.equal(ocorrencias(fonte, 'especieLabel(pet.especie)'), rel === MANUAL ? 0 : esperadas, rel)
  }
})

test('AC5/AC10: s\u00f3 o formul\u00e1rio e as cinco telas importam o m\u00f3dulo de esp\u00e9cie', () => {
  const importa = /\bfrom\s*['"][^'"]*\/especie-paciente(?:\.ts)?['"]|\bimport\s*\(\s*['"][^'"]*\/especie-paciente/
  const importam = srcFiles.filter((rel) => rel !== MODULO && importa.test(read(rel)))
  assert.deepEqual(importam, [FICHA_PACIENTE, LAUDOS, FORMULARIO, LISTA, FICHA_TUTOR, MANUAL].sort())
  const usamFuncao = srcFiles.filter((rel) => rel !== MODULO && /\bespecieLabel\s*\(/.test(read(rel)))
  assert.deepEqual(usamFuncao, Object.keys(USOS).sort())
})

// Usos permitidos de pet.especie no /lab: argumento de especieLabel e prop repassada (o mapa de
// emoji saiu, REL-FIX-054 D11). Fora deles (consulta e tipo não escrevem `pet.especie`), nenhum: valor cru como texto
// reprova, inclusive dentro de modelo de string.
const PET_ESPECIE_PERMITIDO = [
  'especieLabel(pet.especie)',
  'petSpecies={pet.especie}',
  'especie={pet.especie}',
]

test('AC5: no /lab, pet.especie s\u00f3 aparece como argumento de especieLabel ou prop', () => {
  const sobras = labFiles.flatMap((rel) => {
    let fonte = read(rel)
    for (const permitido of PET_ESPECIE_PERMITIDO) fonte = fonte.split(permitido).join('')
    return /\b(?:pet|p)\s*\.\s*especie\b|\bpet\s*\[\s*['"`]especie['"`]\s*\]/.test(fonte) ? [rel] : []
  })
  assert.deepEqual(sobras, [], 'pet.especie cru fora dos usos permitidos')
  for (const rel of labFiles) {
    assert.doesNotMatch(read(rel), /(?<!=)\{\s*pet\.especie\s*\}/, `${rel}: {pet.especie} como texto`)
  }
})

test('AC5: fora do m\u00f3dulo e do formul\u00e1rio, nenhuma tela usa o mapa, a lista, .completo ou .curto', () => {
  const atalhos = labFiles
    .filter((rel) => rel !== FORMULARIO)
    .filter((rel) => /\b(?:ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE)\b|\.(?:completo|curto)\b/.test(read(rel)))
  assert.deepEqual(atalhos, [])
})

// ---------------------------------------------------------------------------
// AC6: ManualExamForm aplica o rótulo dentro do componente; as duas chamadas ficam iguais
// ---------------------------------------------------------------------------

test('AC6: o aviso do ManualExamForm usa especieLabel(petSpecies)', () => {
  const fonte = read(MANUAL)
  assert.equal(ocorrencias(fonte, "{petSpecies ? ` (${especieLabel(petSpecies)})` : ''}"), 1)
  assert.equal(
    ocorrencias(
      collapse(fonte),
      "Digite valores diretamente na planilha evolutiva{petSpecies ? ` (${especieLabel(petSpecies)})` : ''}, " +
        'sem upload de arquivo e sem consumo de cota de IA.',
    ),
    1,
  )
  assert.doesNotMatch(fonte, /\$\{\s*petSpecies\s*\}/, 'valor cru no aviso')
  assert.equal(ocorrencias(fonte, 'petSpecies'), 4, 'prop, desestrutura\u00e7\u00e3o e as duas leituras do aviso')
})

test('AC6: as duas chamadas petSpecies={pet.especie} ficam byte a byte (ficha e laudos)', () => {
  const CHAMADA = '<ManualExamForm petId={petId} petSpecies={pet.especie} />'
  for (const rel of [FICHA_PACIENTE, LAUDOS]) {
    const fonte = read(rel)
    assert.equal(ocorrencias(fonte, CHAMADA), 1, rel)
    assert.equal(ocorrencias(fonte, '<ManualExamForm'), 1, rel)
    assert.equal(ocorrencias(fonte, 'petSpecies='), 1, rel)
  }
  const chamadores = srcFiles.filter((rel) => read(rel).includes('petSpecies='))
  assert.deepEqual(chamadores, [FICHA_PACIENTE, LAUDOS].sort())
})

// ---------------------------------------------------------------------------
// AC7: nenhum capitalize no /lab (TEST-LF14-01)
// ---------------------------------------------------------------------------

test('AC7: nenhum arquivo de src/app/lab nem de src/components/lab tem capitalize, em qualquer forma', () => {
  const comCapitalize = labFiles.filter((rel) => /capitalize/i.test(read(rel)))
  assert.deepEqual(comCapitalize, [])
})

test('AC7: nenhum text-transform por style no /lab', () => {
  const comTransform = labFiles.filter((rel) => /textTransform|text-transform/.test(read(rel)))
  assert.deepEqual(comTransform, [])
})

// ---------------------------------------------------------------------------
// AC8: rótulos de espécie como texto só no módulo (TEST-LF14-02)
// ---------------------------------------------------------------------------

const ENTIDADES: Readonly<Record<string, string>> = {
  iacute: '\u00ed',
  eacute: '\u00e9',
  atilde: '\u00e3',
  Iacute: '\u00cd',
  Eacute: '\u00c9',
  Atilde: '\u00c3',
}

function decodificar(texto: string): string {
  return texto
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (entidade, nome: string) => ENTIDADES[nome] ?? entidade)
    .normalize('NFC')
}

// REL-FIX-054 (AC6 a): "Canino (Cão)" e "Felino (Gato)" saíram do módulo. "Cão" e "Gato" não entram
// na varredura "só no módulo" (existem em arquivos legítimos, como as calculadoras): ficam fixados no
// módulo por ROTULOS_DO_MODULO e, fora dele, pelo teste do texto antigo no /lab (AC3).
const ROTULOS = [
  'Equino (Cavalo)',
  'Bovino (Boi/Vaca)',
  'Su\u00edno (Porco)',
  'Su\u00edno',
  'R\u00e9ptil',
]
const ROTULOS_DO_MODULO = [...ROTULOS, 'C\u00e3o', 'Gato']
// REL-FIX-054 (AC6 b): sem os mapas de emoji do Lab Free, "Réptil" só sobra no cadastro, como valor salvo.
const EXCECAO_LAB_FREE = ['src/components/ferramentas/lab-free/FreePatientForm.tsx']

test('AC8: a decodifica\u00e7\u00e3o acha r\u00f3tulo escrito em escape, entidade HTML ou forma decomposta', () => {
  assert.equal(decodificar('Su\\u00edno'), 'Su\u00edno')
  assert.equal(decodificar('Su\\u{ED}no'), 'Su\u00edno')
  assert.equal(decodificar('Su\\xedno'), 'Su\u00edno')
  assert.equal(decodificar('Su&iacute;no'), 'Su\u00edno')
  assert.equal(decodificar('Su&#237;no'), 'Su\u00edno')
  assert.equal(decodificar('Su&#xED;no'), 'Su\u00edno')
  assert.equal(decodificar('Sui\\u0301no'), 'Su\u00edno')
  assert.equal(decodificar('R&eacute;ptil'), 'R\u00e9ptil')
  assert.equal(decodificar('C&atilde;o'), 'C\u00e3o')
  assert.equal(decodificar('Su\u0069\u0301no'), 'Su\u00edno')
})

test('AC8: o m\u00f3dulo tem os r\u00f3tulos; a exce\u00e7\u00e3o nomeada do Lab Free ainda existe', () => {
  const modulo = decodificar(read(MODULO))
  for (const rotulo of ROTULOS_DO_MODULO) assert.ok(modulo.includes(rotulo), `${rotulo} fora do m\u00f3dulo`)
  for (const rel of EXCECAO_LAB_FREE) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
    assert.ok(
      decodificar(read(rel)).includes('R\u00e9ptil'),
      `a exce\u00e7\u00e3o nomeada deixou de existir em ${rel}: revise o guardrail`,
    )
  }
})

test('AC8: os r\u00f3tulos de esp\u00e9cie s\u00f3 existem como texto no m\u00f3dulo (exce\u00e7\u00e3o: "R\u00e9ptil" no Lab Free)', () => {
  const fora = srcFiles
    .filter((rel) => rel !== MODULO)
    .flatMap((rel) => {
      const texto = decodificar(read(rel))
      return ROTULOS.filter((rotulo) => texto.includes(rotulo))
        .filter((rotulo) => !(EXCECAO_LAB_FREE.includes(rel) && rotulo === 'R\u00e9ptil'))
        .map((rotulo) => `${rel}: ${rotulo}`)
    })
  assert.deepEqual(fora, [], 'r\u00f3tulo de esp\u00e9cie fora de src/lib/lab/especie-paciente.ts')
})

test('REL-FIX-054 AC3: "Canino" e "Felino" n\u00e3o existem como texto no /lab nem no m\u00f3dulo', () => {
  assert.equal(decodificar('C&#97;nino F\\u0065lino'), 'Canino Felino', 'autoteste: escape e entidade')
  const comTextoAntigo = [...labFiles, MODULO].filter((rel) => /Canino|Felino/.test(decodificar(read(rel))))
  assert.deepEqual(comTextoAntigo, [], '"Canino"/"Felino" de volta como texto (o valor gravado \u00e9 em min\u00fascula)')
})

test('AC8: ESPECIE_PACIENTE_ROTULOS e ESPECIES_PACIENTE s\u00f3 s\u00e3o declarados no m\u00f3dulo', () => {
  const declara = /\b(?:const|let|var|function)\s+(?:ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE|especieLabel)\b/
  assert.match(read(MODULO), declara)
  assert.deepEqual(srcFiles.filter((rel) => rel !== MODULO && declara.test(read(rel))), [])
})

// ---------------------------------------------------------------------------
// AC9 da REL-FIX-050 (o que sobra) e AC4 da REL-FIX-054: as fichas não têm avatar de espécie
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC4: no cart\u00e3o do pet da ficha do tutor o nome vem primeiro, sem avatar de esp\u00e9cie', () => {
  const fonte = read(FICHA_TUTOR)
  assert.equal(ocorrencias(collapse(fonte), '<div className="flex items-start gap-3 mb-4"> <div className="flex-1 min-w-0"> <Link'), 1)
  assert.doesNotMatch(fonte, /className="text-2xl"/)
  assert.doesNotMatch(fonte, /role="img"/)
  assert.equal(ocorrencias(fonte, 'ESPECIE_EMOJI'), 0)
})

test('REL-FIX-054 AC4: no cabe\u00e7alho da ficha do paciente o nome vem primeiro, sem avatar (nem s\u00f3 a cor)', () => {
  const fonte = read(FICHA_PACIENTE)
  assert.equal(
    ocorrencias(
      collapse(fonte),
      '<div className="flex items-start gap-4"> <div className="flex-1 min-w-0"> <div className="flex items-center gap-3 flex-wrap"> <h1',
    ),
    1,
  )
  assert.doesNotMatch(fonte, /h-14 w-14/)
  assert.doesNotMatch(fonte, /role="img"/)
  assert.equal(ocorrencias(fonte, 'ESPECIE_EMOJI'), 0)
})

test('AC9: nenhum aria-label com a esp\u00e9cie em web/src', () => {
  const comRotulo = srcFiles.filter((rel) => /aria-label=\{\s*(?:especieLabel\()?\s*pet\.especie\b/.test(read(rel)))
  assert.deepEqual(comRotulo, [])
})

// ---------------------------------------------------------------------------
// AC10: o que fica de fora não muda (valor cru gravado e exportado)
// ---------------------------------------------------------------------------

test('AC10: results-local e exames-manuais gravam o valor cru; a exporta\u00e7\u00e3o escreve o valor cru', () => {
  assert.equal(ocorrencias(read(RESULTS_LOCAL), 'species: pet.especie,'), 1)
  assert.equal(ocorrencias(read(EXAMES_MANUAIS), 'species: pet.especie,'), 1)
  assert.equal(ocorrencias(read(EXPORTACAO), 'especie: pet.especie,'), 1)
})

test('AC10: rotas, exporta\u00e7\u00e3o, refer\u00eancia e leitura local n\u00e3o usam o r\u00f3tulo', () => {
  const foraDeEscopo = srcFiles.filter(
    (rel) =>
      rel.startsWith('src/app/api/') ||
      rel.startsWith('src/lib/lab/export-') ||
      rel.startsWith('src/lib/lab/local-extraction/') ||
      rel === 'src/lib/lab/reference-values.ts' ||
      rel.startsWith('src/components/ferramentas/'),
  )
  assert.ok(foraDeEscopo.length > 20, 'varredura fora de escopo vazia ou quebrada')
  const usam = foraDeEscopo.filter((rel) => /especie-paciente|especieLabel|ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE/.test(read(rel)))
  assert.deepEqual(usam, [])
})

// ---------------------------------------------------------------------------
// REL-FIX-054 (B-110), AC5: nenhum emoji de espécie no /lab nem na planilha pública (D11, D12)
// ---------------------------------------------------------------------------

// Animais: bloco U+1F400 a U+1F43F (tem U+1F408, U+1F415, U+1F429, U+1F431, U+1F436 e U+1F43E),
// U+1F98E (lagarto) e U+1F9AE (cão-guia). Escrito por escape; a sequência U+1F408 U+200D U+2B1B cai
// por conter U+1F408. Lido depois de decodificar (literal, \u{...}, surrogates, entidades).
const EMOJI_DE_ESPECIE = /[\u{1F400}-\u{1F43F}\u{1F98E}\u{1F9AE}]/u
const DASHBOARD_LAB_FREE = 'src/components/ferramentas/lab-free/FreeDashboard.tsx'
const LISTA_LAB_FREE = 'src/components/ferramentas/lab-free/FreePatientList.tsx'
const PDF_LAB_FREE = 'src/lib/lab-free/pdf-export.ts'
const ROTULO_LAB_FREE = 'src/lib/lab-free/species-label.ts'
const ESCOPO_SEM_EMOJI = srcFiles.filter(
  (rel) =>
    rel.startsWith('src/app/lab/') ||
    rel.startsWith('src/components/lab/') ||
    rel.startsWith('src/components/ferramentas/lab-free/') ||
    rel.startsWith('src/lib/lab-free/') ||
    rel === MODULO,
)

test('REL-FIX-054 AC5: autoteste do detector (acha emoji de esp\u00e9cie em qualquer escrita; n\u00e3o acha o resto)', () => {
  const acha = [
    String.fromCodePoint(0x1f415),
    String.fromCodePoint(0x1f408),
    String.fromCodePoint(0x1f436),
    String.fromCodePoint(0x1f431),
    String.fromCodePoint(0x1f408, 0x200d, 0x2b1b),
    String.fromCodePoint(0x1f415, 0x200d, 0x1f9ba),
    String.fromCodePoint(0x1f43e),
    String.fromCodePoint(0x1f98e),
    String.fromCodePoint(0x1f9ae),
    "'\\u{1F415}'",
    "'\\u{1f408}\\u200D\\u2B1B'",
    "'\\uD83D\\uDC36'",
    '&#x1F431;',
    '&#128021;',
  ]
  for (const amostra of acha) assert.match(decodificar(amostra), EMOJI_DE_ESPECIE, JSON.stringify(amostra))
  const naoAcha = [
    'C\u00e3o',
    'Gato',
    String.fromCodePoint(0x1f44b),
    String.fromCodePoint(0x1f9ea),
    String.fromCodePoint(0x26a0, 0xfe0f),
  ]
  for (const amostra of naoAcha) assert.doesNotMatch(decodificar(amostra), EMOJI_DE_ESPECIE, JSON.stringify(amostra))
})

test('REL-FIX-054 AC5: nenhum emoji de esp\u00e9cie no /lab, no Lab Free nem no m\u00f3dulo', () => {
  assert.ok(ESCOPO_SEM_EMOJI.length > 30, 'varredura do escopo vazia ou quebrada')
  for (const rel of [LISTA, FICHA_TUTOR, FICHA_PACIENTE, LAUDOS, MODULO, ...EXCECAO_LAB_FREE, DASHBOARD_LAB_FREE, LISTA_LAB_FREE, PDF_LAB_FREE]) {
    assert.ok(ESCOPO_SEM_EMOJI.includes(rel), `${rel} fora da varredura`)
  }
  const comEmoji = ESCOPO_SEM_EMOJI.filter((rel) => EMOJI_DE_ESPECIE.test(decodificar(read(rel))))
  assert.deepEqual(comEmoji, [], 'emoji de esp\u00e9cie de volta (D11)')
})

test('REL-FIX-054 AC5: nenhum arquivo de web/src declara ou usa mapa ou fun\u00e7\u00e3o de emoji de esp\u00e9cie', () => {
  const comMapa = srcFiles.filter((rel) => /\b(?:ESPECIE_EMOJI|SPECIES_EMOJI|ESPECIE_PACIENTE_EMOJI|especieEmoji)\b/.test(read(rel)))
  assert.deepEqual(comMapa, [])
})

// ---------------------------------------------------------------------------
// REL-FIX-054 (B-110), AC9: sem caractere astral nem marca invisível literal nos arquivos do tema
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC9: m\u00f3dulo, r\u00f3tulo do Lab Free e telas do Lab Free sem marca invis\u00edvel literal', () => {
  const ASTRAL_OU_INVISIVEL = /[\u{10000}-\u{10FFFF}\u200B-\u200F\u2060\u2B1B\uFE00-\uFE0F\uFEFF]/u
  const INVISIVEL = /[\u200B-\u200F\u2060\uFE00-\uFE0F\uFEFF]/u
  assert.match(String.fromCodePoint(0x1f415), ASTRAL_OU_INVISIVEL, 'autoteste')
  assert.match('\u200D', INVISIVEL, 'autoteste')
  for (const rel of [MODULO, ROTULO_LAB_FREE]) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
    assert.doesNotMatch(read(rel), ASTRAL_OU_INVISIVEL, rel)
  }
  for (const rel of [DASHBOARD_LAB_FREE, ...EXCECAO_LAB_FREE, LISTA_LAB_FREE]) {
    assert.doesNotMatch(read(rel), INVISIVEL, rel)
  }
})
