// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: Onda 3 da ITER-005 (lab): tabela evolutiva, gráficos, toasts, `error.tsx`,
// temporizadores e diálogo de confirmação no lugar de `window.confirm` (AC15 a AC20).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(name)) out.push(full)
  }
  return out
}

/** Remove comentários de bloco e de linha (aproximação suficiente para busca textual). */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
}

/** Aberturas de `<th ...>` (não casa `<thead>`). */
function thOpenings(source: string): string[] {
  return source.match(/<th(?=[\s>])[^>]*>/g) ?? []
}

// ── AC20: sem diálogos nativos ─────────────────────────────────────────────

/**
 * Lista de exceção VERSIONADA E FECHADA (AC20): arquivos de `src/` que podem
 * chamar `confirm`/`alert`/`prompt` nativos. Vazia. Mudar exige o @po.
 */
const NATIVE_DIALOG_EXCEPTIONS: ReadonlySet<string> = new Set<string>([])

const NATIVE_DIALOG_PATTERNS = [
  /\b(?:window|globalThis|self)\s*\.\s*(?:confirm|alert|prompt)\b/,
  /(?<![\w$.])(?:confirm|alert|prompt)\s*\(/,
]

test('AC20: nenhum window.confirm/alert/prompt em src/ (lista de exceção fechada e vazia)', () => {
  const offenders: string[] = []
  for (const file of sourceFiles(resolve(webRoot, 'src'))) {
    const rel = relative(webRoot, file).split('\\').join('/')
    if (NATIVE_DIALOG_EXCEPTIONS.has(rel)) continue
    const code = stripComments(readFileSync(file, 'utf8'))
    for (const pattern of NATIVE_DIALOG_PATTERNS) {
      const match = code.match(pattern)
      if (match) offenders.push(`${rel}: ${match[0]}`)
    }
  }
  assert.deepEqual(offenders, [])
  assert.equal(NATIVE_DIALOG_EXCEPTIONS.size, 0)
})

test('AC20: o detector pega as formas proibidas (autoteste)', () => {
  const hits = (code: string) => NATIVE_DIALOG_PATTERNS.some((pattern) => pattern.test(stripComments(code)))
  assert.equal(hits("const ok = window.confirm('x')"), true)
  assert.equal(hits("if (confirm('x')) go()"), true)
  assert.equal(hits("alert('x')"), true)
  assert.equal(hits('globalThis.prompt("x")'), true)
  assert.equal(hits('const ok = await askConfirmation({})'), false)
  assert.equal(hits('builder.confirm(x)'), false)
  assert.equal(hits('// window.confirm(x) antigo'), false)
})

test('AC20/D7: ConfirmDialog único sobre useAccessibleDialog, alertdialog, foco inicial em Cancelar', () => {
  const dialog = read('src/components/ui/ConfirmDialog.tsx')
  assert.match(dialog, /^'use client'/)
  assert.match(dialog, /useAccessibleDialog\(/)
  assert.match(dialog, /role="alertdialog"/)
  assert.match(dialog, /aria-modal="true"/)
  assert.match(dialog, /aria-labelledby=\{titleId\}/)
  assert.match(dialog, /aria-describedby=\{descriptionId\}/)
  assert.match(dialog, /initialFocusRef: cancelRef/)
  assert.match(dialog, /onClose: onCancel/)
  assert.match(dialog, /export function useConfirm\(/)
  // Ordem visual [Cancelar] [Confirmar]
  assert.ok(dialog.indexOf('ref={cancelRef}') < dialog.indexOf('onClick={onConfirm}'))
})

test('AC20: os dois usos trocaram window.confirm pelo diálogo, com o texto preservado', () => {
  const review = read('src/components/lab/AiResultReview.tsx')
  assert.match(review, /useConfirm\(\)/)
  assert.match(review, /await askConfirmation\(\{/)
  assert.match(review, /\{confirmDialog\}/)
  assert.match(review, /title: 'Rejeitar a leitura da IA\?'/)
  assert.match(review, /Nada será incluído na evolução\. Esta leitura já consumiu 1 análise da sua cota '\s*\+ 'e ela não é devolvida\. Reenviar o laudo para a IA consome outra análise\./)
  assert.match(review, /confirmLabel: 'Rejeitar leitura da IA'/)

  const uploader = read('src/components/lab/LaudoUploader.tsx')
  assert.match(uploader, /useConfirm\(\)/)
  assert.match(uploader, /await askConfirmation\(\{/)
  assert.match(uploader, /\{confirmDialog\}/)
  assert.match(uploader, /title: 'Trocar o arquivo enviado\?'/)
  assert.match(uploader, /'Esta foto já foi enviada\. Ao trocar o arquivo, a reserva pendente será descartada e a foto removida\. Deseja continuar\?'/)
  assert.match(uploader, /'Este PDF já foi enviado\. Ao trocar o arquivo, a reserva pendente será descartada e o PDF removido\. Deseja continuar\?'/)
  assert.match(uploader, /confirmLabel: 'Trocar arquivo'/)
})

// ── AC15: tabela evolutiva do /lab (e guarda da planilha pública) ──────────

test('AC15: LabEvolutionTable com scope em todo <th>, cabeçalho de linha e região rolável focável', () => {
  const table = read('src/components/lab/LabEvolutionTable.tsx')
  const ths = thOpenings(table)
  assert.ok(ths.length >= 7, `esperava ao menos 7 <th>, achou ${ths.length}`)
  for (const th of ths) assert.match(th, /scope=/, `<th> sem scope: ${th}`)
  assert.ok(ths.filter((th) => /scope="col"/.test(th)).length >= 5)
  assert.ok(ths.some((th) => /scope="row"/.test(th)), 'nome do parâmetro como <th scope="row">')
  assert.ok(ths.some((th) => /scope="rowgroup"/.test(th)), 'categoria como <th scope="rowgroup">')
  assert.match(table, /role="region"/)
  assert.match(table, /tabIndex=\{0\}/)
  assert.match(table, /aria-label="Tabela evolutiva; deslize horizontalmente para consultar todas as datas"/)
  assert.match(table, /focus-visible:ring-2 focus-visible:ring-brand-400/)
  assert.match(table, /<caption className="sr-only">/)
  assert.match(table, /aria-expanded=\{!isCollapsed\}/)
  assert.match(table, /<abbr title="Referência">Ref\.<\/abbr>/)
  assert.match(table, /<span className="sr-only">Tendência<\/span>/)
  // a regra da ITER-002 (só laudos concluídos na evolução) continua no mesmo lugar
  assert.match(table, /laudos\.filter\(isLaudoInEvolution\)/)
})

test('AC15: FreeEvolutionTable (planilha pública) não regride', () => {
  const table = read('src/components/ferramentas/lab-free/FreeEvolutionTable.tsx')
  for (const th of thOpenings(table)) assert.match(th, /scope=/, `<th> sem scope: ${th}`)
  assert.ok(thOpenings(table).some((th) => /scope="row"/.test(th)))
  assert.ok(thOpenings(table).some((th) => /scope="rowgroup"/.test(th)))
  assert.match(table, /tabIndex=\{0\}/)
  // ITER-005 Onda 4: sem papel, o aria-label do div não é exposto (aria-prohibited-attr).
  assert.match(table, /role="region"\s+aria-label="Planilha evolutiva; deslize horizontalmente para consultar todas as datas"/)
  assert.match(table, /focus-visible:ring-2/)
  assert.match(table, /<caption/)
})

// ── AC16: gráficos com alternativa textual ─────────────────────────────────

test('AC16: FreeChartsView com figure nomeada/descrita e tabela de dados em <details>', () => {
  const charts = read('src/components/ferramentas/lab-free/FreeChartsView.tsx')
  assert.match(charts, /from '@\/lib\/lab-free\/chart-text-alternative'/)
  assert.ok((charts.match(/<figure/g) ?? []).length >= 2, 'figure no gráfico individual e no comparativo')
  assert.match(charts, /aria-labelledby=\{titleId\}/)
  assert.match(charts, /aria-describedby=\{summaryId\}/)
  assert.match(charts, /<details/)
  assert.match(charts, /Ver dados do gráfico/)
  assert.match(charts, /title=\{chartTitle\}/)
  assert.match(charts, /desc=\{summary\}/)
  for (const th of thOpenings(charts)) assert.match(th, /scope=/, `<th> sem scope: ${th}`)
  // seletor de parâmetros (T17): grupo nomeado, aria-pressed, sem texto branco sobre a cor da série
  assert.match(charts, /role="group"/)
  assert.match(charts, /aria-pressed=\{isSelected\}/)
  assert.doesNotMatch(charts, /border-transparent text-white/)
  // rótulos Mín/Máx (T18): sem as cores reprovadas
  assert.doesNotMatch(charts, /#f59e0b|#ef4444/i)
})

// ── AC17: toasts ───────────────────────────────────────────────────────────

test('AC17: Toast usa a política pura, regiões vivas fixas e cartões sem role próprio', () => {
  const toast = read('src/components/ui/Toast.tsx')
  assert.match(toast, /from '@\/lib\/toast-policy'/)
  assert.match(toast, /<section[^>]*aria-label="Notificações"/)
  assert.match(toast, /role="status"/)
  assert.match(toast, /role="alert"/)
  assert.match(toast, /aria-label="Fechar notificação"/)
  assert.doesNotMatch(toast, /slice\(-4\)/)
  assert.doesNotMatch(toast, /\b6000\b|duration: 6\b/)
  // as regiões vivas não dependem de haver toast (montadas desde o início)
  const statusIndex = toast.indexOf('role="status"')
  const mapIndex = toast.indexOf('shown.map(')
  assert.ok(statusIndex >= 0 && mapIndex >= 0 && statusIndex < mapIndex)
  // o cartão não tem role/aria-live (anúncio só pelas regiões fixas)
  const card = toast.slice(toast.indexOf('function ToastCard'), toast.indexOf('export function ToastProvider'))
  assert.doesNotMatch(card, /role=|aria-live=/)
  // pausa por ponteiro e foco
  assert.match(toast, /onPointerEnter=/)
  assert.match(toast, /onFocus=/)
  // API compatível
  assert.match(toast, /toast: \(opts: NewToast\) => void/)
})

// ── AC18: app/lab/error.tsx ────────────────────────────────────────────────

test('AC18: app/lab/error.tsx existe, é cliente, usa retry e não mostra conteúdo do erro', () => {
  const path = 'src/app/lab/error.tsx'
  assert.ok(existsSync(resolve(webRoot, path)))
  const page = read(path)
  assert.match(page, /^'use client'/)
  assert.doesNotMatch(page, /error\.message|error\.stack|\.message\b|\.stack\b|String\(error\)|JSON\.stringify\(error/)
  assert.doesNotMatch(page, /dangerouslySetInnerHTML|<script|<style/)
  assert.match(page, /errorBoundaryLogContext\(error\)/)
  assert.match(page, /errorDigest\(error\)/)
  assert.match(page, /onClick=\{\(\) => retry\(\)\}/)
  assert.match(page, /href="\/lab"/)
  assert.match(page, /Não foi possível carregar esta página/)
  assert.match(page, /Ocorreu um erro inesperado\. Tente novamente ou volte ao início\./)
  assert.match(page, /<h1[^>]*tabIndex=\{-1\}/)
  assert.match(page, /headingRef\.current\?\.focus\(\)/)
})

test('AC18/D9: app/error.tsx segue o mesmo padrão (retry e log sem conteúdo)', () => {
  const page = read('src/app/error.tsx')
  assert.match(page, /^'use client'/)
  assert.match(page, /onClick=\{\(\) => retry\(\)\}/)
  assert.match(page, /errorBoundaryLogContext\(error\)/)
  assert.doesNotMatch(page, /error\.message|error\.stack/)
})

// ── AC19: temporizadores ───────────────────────────────────────────────────

test('AC19: ProfileForm não apaga mensagem por tempo; ResetForm anuncia o redirecionamento', () => {
  const profile = read('src/app/lab/perfil/ProfileForm.tsx')
  assert.doesNotMatch(profile, /setTimeout\(/)
  assert.match(profile, /role="status"/)
  const feedback = profile.slice(profile.indexOf('function StatusFeedback'))
  // a região de status fica montada mesmo sem mensagem
  assert.ok(feedback.indexOf('role="status"') < feedback.indexOf("status === 'error'"))

  const reset = read('src/app/auth/redefinir-senha/ResetForm.tsx')
  const done = reset.slice(reset.indexOf("if (status === 'done')"))
  assert.match(done.slice(0, 400), /role="status"/)
})

// ── AC9 (Onda 4): data da coleta validada pelo próprio formulário ──────────

test('AC9: a data da coleta vazia chega à validação do formulário (sem required nativo), com a mesma regra', () => {
  const form = stripComments(read('src/components/lab/ManualExamForm.tsx'))
  const at = form.indexOf('value={collectionDate}')
  assert.ok(at > 0, 'input da data da coleta não encontrado')
  const input = form.slice(form.lastIndexOf('<input', at), form.indexOf('/>', at))
  // O `required` nativo barrava o envio antes do onSubmit: sem mensagem própria nem aria-invalid.
  assert.doesNotMatch(input, /\brequired\b/)
  // A data futura continua recusada como antes (max nativo e a regra do formulário).
  assert.match(input, /max=\{todayInSaoPaulo\(\)\}/)
  // Obrigatório continua anunciado pelo Field (texto "(obrigatório)" e aria-required).
  assert.match(form, /id="manual-exam-collection-date"\s+label="Data da coleta"\s+required/)
  // Mesma regra única de datas, e o erro aponta para o campo da coleta.
  assert.match(form, /validateManualDates\(collectionDate, resultDate, today\)/)
  assert.match(form, /externalErrorId=\{invalidTarget\?\.kind === 'collection' \? ERROR_ID : null\}/)
})
