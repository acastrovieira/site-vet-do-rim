// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: ITER-005 Ondas 2b e 3 — um único `Field` (AC9, AC10) nos formulários públicos e
// alternativa textual dos gráficos da planilha gratuita (AC13).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

function tsxFiles(dirRel: string): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.tsx')) out.push(relative(webRoot, full).split('\\').join('/'))
    }
  }
  walk(resolve(webRoot, dirRel))
  return out.sort()
}

/** O componente único (AC7). */
const SHARED_FIELD = 'src/components/ui/Field.tsx'

/**
 * Exceção NOMINAL do AC9 (D3 = excluir, @po 2026-12-02): calculadoras contidas, sem página,
 * caracterizadas pelo harness da ITER-004; a Sprint 6 as põe atrás de flag. Não ampliar.
 */
const CONTAINED_WITH_LOCAL_FIELD = [
  'src/components/ferramentas/DietaRenalCalculator.tsx',
  'src/components/ferramentas/FluidoterapiaCalculator.tsx',
  // HOMOL-001 AC17 e: o componente antigo da Reposição virou linha de base legada (harness).
  'src/components/ferramentas/ReposicaoEletroliticaLegado.tsx',
]

/** Definição local de componente de campo: `function Field(`, `const InputField =`, etc. */
const LOCAL_FIELD_DEFINITION = /\b(?:function\s+(?:Input)?Field\s*[(<]|(?:const|let)\s+(?:Input)?Field\s*(?::[^=]+)?=)/

test('ITER-005 AC9: nenhum Field/InputField local em src/components fora do ui/Field e das 3 contidas', () => {
  const offenders = tsxFiles('src/components')
    .filter((file) => file !== SHARED_FIELD && !CONTAINED_WITH_LOCAL_FIELD.includes(file))
    .filter((file) => LOCAL_FIELD_DEFINITION.test(read(file)))
  assert.deepEqual(offenders, [], 'use o Field de @/components/ui/Field')
})

test('ITER-005 AC9: o detector reconhece as formas de definição local', () => {
  for (const sample of [
    'function Field({ id }: Props) {',
    'function InputField({',
    'const Field = ({ id }) =>',
    'const InputField: React.FC<Props> = (props) =>',
    'export function Field<T>(props: T) {',
  ]) {
    assert.match(sample, LOCAL_FIELD_DEFINITION, sample)
  }
  for (const sample of ['<Field id="x">', 'FieldGroup({', 'function FieldHint(', 'const fieldIds = ']) {
    assert.doesNotMatch(sample, LOCAL_FIELD_DEFINITION, sample)
  }
})

test('ITER-005 AC9/AC10: a exceção nominal só vale enquanto as contidas mantêm a definição local (sem Field importado)', () => {
  for (const file of CONTAINED_WITH_LOCAL_FIELD) {
    const source = read(file)
    assert.match(source, LOCAL_FIELD_DEFINITION, `${file}: sem definição local, retire-o da exceção`)
    // AC10: o Field compartilhado não entra no grafo que o harness de caracterização importa.
    assert.doesNotMatch(source, /@\/components\/ui\/Field|@\/hooks\/useFormErrorFeedback/, file)
  }
})

const MIGRATED_FORMS = [
  'src/components/ferramentas/ControlePesoTool.tsx',
  'src/components/ferramentas/IRACalculator.tsx',
  'src/components/ferramentas/lab-free/FreePatientForm.tsx',
  'src/components/ferramentas/lab-free/FreeExamForm.tsx',
  // HOMOL-001 AC20: interface nova da Reposição Eletrolítica (contida; nenhuma página a monta).
  'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
]

test('ITER-005 AC8/AC9: formulários públicos usam o Field, o resumo em região viva e o foco no primeiro inválido', () => {
  for (const file of MIGRATED_FORMS) {
    const source = read(file)
    assert.match(source, /import \{[^}]*\bField\b[^}]*\bFormErrorSummary\b[^}]*\} from '@\/components\/ui\/Field'/, file)
    assert.match(source, /useFormErrorFeedback\(formRef\)/, file)
    assert.match(source, /<FormErrorSummary text=\{summary\}/, file)
    assert.match(source, /reportErrors\(orderedErrorLabels\(/, file)
    assert.match(source, /<form\s[^>]*ref=\{formRef\}/, `${file}: envio por <form> (Enter envia)`)
    // Erros de campo não são região viva: o resumo (role="status") é o anúncio (especificação §6.6).
    assert.doesNotMatch(source, /aria-describedby=\{[^}]*errors?\.length/, file)
  }
})

test('ITER-005 AC7: IRA, numa ilha clara no tema escuro, usa o tom "light" do Field em todos os campos', () => {
  const source = read('src/components/ferramentas/IRACalculator.tsx')
  const fields = source.match(/<Field\s[^>]*>/g) ?? []
  assert.ok(fields.length >= 5, `campos: ${fields.length}`)
  for (const tag of fields) assert.match(tag, /tone="light"/, tag)
  assert.match(source, /<FormErrorSummary text=\{summary\} tone="light" \/>/)
  // Única mensagem nova admitida pela especificação (§6.5). Desde a CLIN-009 ela mora no
  // leitor do formulário, que o componente é obrigado a usar.
  assert.match(read('src/lib/forms/ira-form.ts'), /creat: 'Informe a creatinina sérica atual'/)
  assert.match(source, /parseIraForm\(/)
})

test('ITER-005 AC8: ECC do controle de peso é botão nomeado por rótulo + valor, alcançável pelo foco no primeiro inválido', () => {
  const source = read('src/components/ferramentas/ControlePesoTool.tsx')
  assert.match(source, /aria-labelledby=\{`\$\{meta\.labelId\} \$\{control\.id\}`\}/)
  assert.match(source, /data-field-invalid=\{meta\.invalid \? '' : undefined\}/)
  assert.match(source, /aria-expanded=\{eccAberto\}/)
})

test('ITER-005 AC13: gráficos da planilha com nome, alternativa em tabela e seletor aria-pressed', () => {
  const source = read('src/components/ferramentas/lab-free/FreeChartsView.tsx')
  // Seletor: grupo nomeado, aria-pressed, estado também por ícone (não só cor), sem style inline.
  assert.match(source, /role="group" aria-labelledby="free-charts-params-label"/)
  assert.match(source, /id="free-charts-params-label"/)
  assert.match(source, /aria-pressed=\{isSelected\}/)
  assert.match(source, /\{isSelected && <Check [^>]*aria-hidden \/>\}/)
  assert.doesNotMatch(source, /\bstyle=\{/)
  // Cada gráfico: figure + figcaption; SVG fora da árvore e sem camada focável do recharts.
  const figures = source.match(/<figure\b/g) ?? []
  const captions = source.match(/<figcaption>/g) ?? []
  assert.equal(figures.length, 2, 'um figure no modo por parâmetro e um no comparativo')
  assert.equal(captions.length, 2)
  const charts = source.match(/<LineChart\b[^>]*>/g) ?? []
  assert.equal(charts.length, 2)
  for (const chart of charts) assert.match(chart, /accessibilityLayer=\{false\}/, chart)
  assert.equal((source.match(/<div aria-hidden="true">\s*<ResponsiveContainer/g) ?? []).length, 2)
  // Alternativa equivalente: details/summary alcançável por teclado, tabela com cabeçalhos.
  assert.equal((source.match(/<details\b/g) ?? []).length, 2)
  assert.equal((source.match(/<summary className=\{SUMMARY_CLASS\}>\{DATA_TOGGLE_TEXT\}<\/summary>/g) ?? []).length, 2)
  assert.match(source, /const DATA_TOGGLE_TEXT = 'Ver dados do gráfico em tabela'/)
  assert.ok((source.match(/scope="col"/g) ?? []).length >= 5)
  // A tabela deriva da MESMA seleção do gráfico (acompanha a seleção).
  assert.match(source, /parameterRows\(exams, param\)/)
  assert.match(source, /comparativeRows\(exams, selected\)/)
  // Séries do comparativo distinguíveis além da cor.
  assert.match(source, /strokeDasharray=\{SERIES_DASHES\[i % SERIES_DASHES\.length\] \|\| undefined\}/)
})

// CLIN-009: campo clínico público não usa `type="number"` (o navegador pode descartar a
// vírgula decimal). As 3 calculadoras contidas ficam fora (intocáveis; não estão publicadas).
test('CLIN-009: IRIS, controle de peso, IRA e a Reposição nova não usam input type="number"', () => {
  for (const file of [
    'src/components/ferramentas/IRISStagingModel.tsx',
    'src/components/ferramentas/ControlePesoTool.tsx',
    'src/components/ferramentas/IRACalculator.tsx',
    // HOMOL-001 AC20 (CLIN-009 absorvido para a Reposição).
    'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
  ]) {
    const source = read(file)
    assert.doesNotMatch(source, /type=["']number["']/, file)
    assert.doesNotMatch(source, /parseFloat\(|parseInt\(/, `${file}: número digitado é lido por readDecimalInput`)
  }
})
