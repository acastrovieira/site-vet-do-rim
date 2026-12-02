/**
 * ITER-002 — fluxo de laudo por IA na camada web: cron de recuperação (AC3),
 * revisão humana com unidade por analito (AC10/AC11) e gravação idempotente
 * com chave do cliente (AC12). Dados 100% sintéticos, sem PII.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  authorizeCronRequest,
  CRON_SECRET_MIN_LENGTH,
  LAUDO_CLAIM_RECOVERY_BATCH,
  parseLaudoClaimRecoveryRows,
} from '../../src/lib/cron-auth.ts'
import {
  AI_REVIEW_ANALYTES,
  applyAiReview,
  buildAiReviewItems,
  buildAiReviewMetadata,
  buildAiReviewRequestBody,
  checkAiReviewDraft,
  mapConfirmReviewError,
  mapRejectReviewError,
  parseAiReviewPayload,
} from '../../src/lib/lab/ai-review.ts'
import {
  createIdempotentSubmitter,
  mapLabSubmissionError,
  takeIdempotencyKey,
} from '../../src/lib/lab/lab-submission.ts'
import {
  EVOLUTION_LAUDO_STATUS,
  isLaudoInEvolution,
  transformLaudosToEvolution,
  type LaudoRow,
  type ResultadoIA,
} from '../../src/lib/lab/transform-laudo-data.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const SECRET = 'c'.repeat(CRON_SECRET_MIN_LENGTH)

// ── AC3: cron de recuperação ────────────────────────────────────────────

test('AC3: cron exige CRON_SECRET configurado (ausente ou curto => 503, nada executa)', () => {
  assert.deepEqual(authorizeCronRequest(`Bearer ${SECRET}`, undefined), { ok: false, reason: 'misconfigured', status: 503 })
  assert.deepEqual(authorizeCronRequest(`Bearer ${SECRET}`, ''), { ok: false, reason: 'misconfigured', status: 503 })
  const short = 's'.repeat(CRON_SECRET_MIN_LENGTH - 1)
  assert.deepEqual(authorizeCronRequest(`Bearer ${short}`, short), { ok: false, reason: 'misconfigured', status: 503 })
})

test('AC3: cron recusa segredo ausente ou errado (401) e aceita o correto', () => {
  assert.deepEqual(authorizeCronRequest(null, SECRET), { ok: false, reason: 'unauthorized', status: 401 })
  assert.deepEqual(authorizeCronRequest('', SECRET), { ok: false, reason: 'unauthorized', status: 401 })
  assert.deepEqual(authorizeCronRequest(SECRET, SECRET), { ok: false, reason: 'unauthorized', status: 401 })
  assert.deepEqual(authorizeCronRequest(`Bearer ${'x'.repeat(32)}`, SECRET), { ok: false, reason: 'unauthorized', status: 401 })
  assert.deepEqual(authorizeCronRequest(`Bearer ${SECRET} `, SECRET), { ok: false, reason: 'unauthorized', status: 401 })
  assert.deepEqual(authorizeCronRequest(`Bearer ${SECRET}`, SECRET), { ok: true })
})

test('AC3: resposta do reaper vira só contagens; formas inesperadas são recusadas', () => {
  assert.deepEqual(
    parseLaudoClaimRecoveryRows([{ recovered: 2, failed: 1, orphans_released: 1 }]),
    { recovered: 2, failed: 1, orphansReleased: 1 },
  )
  assert.deepEqual(
    parseLaudoClaimRecoveryRows({ recovered: 0, failed: 0, orphans_released: 0, extra: 'ignorado' }),
    { recovered: 0, failed: 0, orphansReleased: 0 },
  )
  assert.equal(parseLaudoClaimRecoveryRows(3), null) // retorno antigo: () -> integer
  assert.equal(parseLaudoClaimRecoveryRows([]), null)
  assert.equal(parseLaudoClaimRecoveryRows([{ recovered: -1, failed: 0, orphans_released: 0 }]), null)
  assert.equal(parseLaudoClaimRecoveryRows([{ recovered: '1', failed: 0, orphans_released: 0 }]), null)
  assert.ok(LAUDO_CLAIM_RECOVERY_BATCH >= 1 && LAUDO_CLAIM_RECOVERY_BATCH <= 500)
})

test('AC3: rota de cron valida o segredo antes do service role e está agendada', () => {
  const route = read('src/app/api/cron/recover-laudo-claims/route.ts')
  const rateIndex = route.indexOf('checkIpRateLimit(request')
  const authIndex = route.indexOf('authorizeCronRequest(')
  const eventIndex = route.indexOf("event: 'cron_auth_failed'")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(rateIndex > 0 && authIndex > rateIndex && eventIndex > authIndex && serviceIndex > eventIndex)
  assert.match(route, /process\.env\.CRON_SECRET/)
  assert.match(route, /\.rpc\('recover_expired_laudo_claims', \{\s*p_limit: LAUDO_CLAIM_RECOVERY_BATCH,?\s*\}\)/)
  assert.match(route, /OPERATIONAL_NO_STORE_HEADERS/)
  // Sem PII: a resposta só tem contagens e carimbo de tempo.
  assert.doesNotMatch(route, /laudo_id|storage_path|clinic_id|nome/)

  const vercel = JSON.parse(read('vercel.json')) as { crons?: Array<{ path?: string; schedule?: string }> }
  const cron = vercel.crons?.find((entry) => entry.path === '/api/cron/recover-laudo-claims')
  assert.ok(cron, 'rota agendada no vercel.json')
  // Diário: aceito em qualquer plano da Vercel (Hobby só aceita 1x/dia).
  assert.match(cron.schedule ?? '', /^\d{1,2} \d{1,2} \* \* \*$/)
})

// ── AC10: fora da evolução, gráficos e export ──────────────────────────

function aiResult(overrides: Partial<ResultadoIA> = {}): ResultadoIA {
  return {
    paciente: { nome: 'Paciente Sintético', especie: 'canino', raca: '', idade: '', peso_kg: null, tutor: '' },
    serie_vermelha: { hemacias: 6.5, hemoglobina: 15, hematocrito: 45, vcm: null, hcm: null, chcm: null, rdw: null },
    serie_branca: {
      leucocitos_totais: 9000, neutrofilos_segmentados: null, neutrofilos_bastoes: null,
      linfocitos: null, monocitos: null, eosinofilos: null, basofilos: null,
    },
    plaquetas: { contagem: 300000, vpm: null },
    bioquimica: {
      ureia: 40, creatinina: 1.2, alt_tgp: null, ast_tgo: null, fosforo: null,
      potassio: null, sodio: null, albumina: null, proteina_total: null,
    },
    interpretacao_ia: { resumo: '', achados_relevantes: [], alertas: [], estadiamento_iris_sugerido: null },
    laboratorio: 'Laboratório Sintético',
    data_coleta: '2026-11-20',
    data_resultado: '2026-11-21',
    ...overrides,
  }
}

function laudo(id: string, status: string, result: ResultadoIA | null = aiResult()): LaudoRow {
  return { id, status, resultado_ia: result, created_at: '2026-11-21T12:00:00Z', nome_arquivo: 'laudo.pdf' }
}

test('AC10: aguardando_revisao não entra na evolução nem nos gráficos', () => {
  assert.equal(EVOLUTION_LAUDO_STATUS, 'concluido')
  assert.equal(isLaudoInEvolution(laudo('a', 'aguardando_revisao')), false)
  assert.equal(isLaudoInEvolution(laudo('b', 'processando')), false)
  assert.equal(isLaudoInEvolution(laudo('c', 'concluido', null)), false)
  assert.equal(isLaudoInEvolution(laudo('d', 'concluido')), true)

  assert.deepEqual(transformLaudosToEvolution([laudo('a', 'aguardando_revisao')], 'canino'), [])

  const groups = transformLaudosToEvolution([
    laudo('pending-review', 'aguardando_revisao', aiResult({ bioquimica: { ...aiResult().bioquimica, creatinina: 9.9 } })),
    laudo('done', 'concluido'),
  ], 'canino')
  const laudoIds = new Set(groups.flatMap((group) => group.rows.flatMap((row) => row.values.map((value) => value.laudoId))))
  assert.deepEqual([...laudoIds], ['done'])
  const creatinina = groups.flatMap((group) => group.rows).find((row) => row.key === 'creatinina')
  assert.deepEqual(creatinina?.values.map((value) => value.value), [1.2])
})

test('AC11: unidade revisada aparece na evolução do laudo confirmado', () => {
  const reviewed = aiResult({ unidades: { creatinina: 'mg/dL' } })
  const groups = transformLaudosToEvolution([laudo('done', 'concluido', reviewed)], 'canino')
  const creatinina = groups.flatMap((group) => group.rows).find((row) => row.key === 'creatinina')
  assert.equal(creatinina?.values[0].unit, 'mg/dL')
})

test('AC10: todos os consumidores de status leem só concluido (evolução, página, export)', () => {
  const evolutionTable = read('src/components/lab/LabEvolutionTable.tsx')
  const patientPage = read('src/app/lab/pacientes/[petId]/page.tsx')
  const exportRoute = read('src/app/api/lab/export/route.ts')
  const transform = read('src/lib/lab/transform-laudo-data.ts')

  assert.match(evolutionTable, /laudos\.filter\(isLaudoInEvolution\)/)
  assert.match(patientPage, /laudos\.some\(isLaudoInEvolution\)/)
  assert.match(exportRoute, /\.eq\('status', EVOLUTION_LAUDO_STATUS\)/)
  assert.match(transform, /laudos\.filter\(isLaudoInEvolution\)/)
  for (const source of [evolutionTable, patientPage, exportRoute, transform]) {
    assert.doesNotMatch(source, /status === 'concluido'|\.eq\('status', 'concluido'\)|aguardando_revisao'\s*\|\|/)
  }

  // Lista de laudos mostra o estado com rótulo claro e ação "Revisar".
  for (const path of ['src/app/lab/pacientes/[petId]/page.tsx', 'src/app/lab/pacientes/[petId]/laudos/page.tsx']) {
    const source = read(path)
    assert.match(source, /aguardando_revisao: \{ label: 'Aguardando revisão'/)
    assert.match(source, /laudos\/\$\{laudo\.id\}\/revisao/)
    assert.match(source, />\s*Revisar\s*</)
  }
})

// ── AC11: revisão humana com unidade por analito ────────────────────────

test('AC11: catálogo de analitos segue o contrato da RPC (25 chaves, plaquetas prefixadas)', () => {
  assert.equal(AI_REVIEW_ANALYTES.length, 25)
  assert.equal(new Set(AI_REVIEW_ANALYTES.map((analyte) => analyte.key)).size, 25)
  const platelets = AI_REVIEW_ANALYTES.filter((analyte) => analyte.section === 'plaquetas').map((analyte) => analyte.key)
  assert.deepEqual(platelets, ['plaquetas_contagem', 'plaquetas_vpm'])
})

test('AC11: a revisão abre só analitos lidos, selecionados e sem unidade', () => {
  const items = buildAiReviewItems(aiResult())
  assert.deepEqual(items.map((item) => item.key), [
    'hemacias', 'hemoglobina', 'hematocrito', 'leucocitos_totais', 'plaquetas_contagem', 'ureia', 'creatinina',
  ])
  assert.ok(items.every((item) => item.selected && item.unit === null && item.flags.includes('ai')))
  assert.equal(items.find((item) => item.key === 'creatinina')?.valueText, '1,2')
  assert.deepEqual(buildAiReviewMetadata(aiResult()), {
    laboratory: 'Laboratório Sintético', collectionDate: '2026-11-20', resultDate: '2026-11-21',
  })
  assert.deepEqual(buildAiReviewItems(null), [])

  const check = checkAiReviewDraft(items)
  assert.equal(check.ok, false)
  assert.equal(check.missingUnits.length, items.length)
})

test('AC11: confirmação válida monta o resultado a partir do gravado', () => {
  const items = buildAiReviewItems(aiResult()).map((item) => ({ ...item, unit: 'u' }))
  // Veterinário corrige um valor e desmarca outro.
  const edited = items.map((item) => {
    if (item.key === 'creatinina') return { ...item, value: 1.4, valueText: '1,4', unit: ' mg/dL ' }
    if (item.key === 'ureia') return { ...item, selected: false }
    return item
  })
  assert.equal(checkAiReviewDraft(edited).ok, true)

  const body = buildAiReviewRequestBody(edited, buildAiReviewMetadata(aiResult()))
  assert.equal(body.values.creatinina, 1.4)
  assert.equal(body.units.creatinina, 'mg/dL')
  assert.equal(body.values.ureia, undefined)

  const payload = parseAiReviewPayload(JSON.parse(JSON.stringify(body)))
  const stored = { ...aiResult(), unidades: { creatinina: 'antiga' }, campo_extra: 'fora do contrato' }
  const reviewed = applyAiReview(stored, payload)
  assert.equal((reviewed.bioquimica as Record<string, unknown>).creatinina, 1.4)
  assert.equal((reviewed.bioquimica as Record<string, unknown>).ureia, null, 'desmarcado não entra')
  assert.equal((reviewed.serie_branca as Record<string, unknown>).linfocitos, null)
  assert.equal(reviewed.unidades, undefined, 'a RPC grava o mapa de unidades')
  assert.equal(reviewed.campo_extra, undefined, 'só chaves do contrato da RPC (M1)')
  assert.deepEqual(Object.keys(reviewed).sort(), [
    'bioquimica', 'data_coleta', 'data_resultado', 'interpretacao_ia', 'laboratorio',
    'paciente', 'plaquetas', 'serie_branca', 'serie_vermelha',
  ])
  // Repetir a mesma revisão sobre o resultado já confirmado gera o mesmo
  // objeto (a RPC compara e responde already_confirmed).
  const confirmedStored = { ...reviewed, unidades: payload.units }
  assert.deepEqual(applyAiReview(confirmedStored, payload), reviewed)
  assert.equal(reviewed.data_coleta, '2026-11-20')
  // O objeto gravado não é mutado.
  assert.equal(stored.bioquimica.creatinina, 1.2)
})

test('AC11: analito sem unidade é recusado com mensagem', () => {
  assert.throws(
    () => parseAiReviewPayload({ values: { creatinina: 1.2 }, units: {} }),
    /Informe a unidade de Creatinina/,
  )
  assert.throws(
    () => parseAiReviewPayload({ values: { creatinina: 1.2 }, units: { creatinina: '   ' } }),
    /Informe a unidade de Creatinina/,
  )
  assert.throws(() => parseAiReviewPayload({ values: {}, units: {} }), /ao menos um analito/)
  assert.throws(() => parseAiReviewPayload({ values: { creatinina: 1 }, units: { creatinina: 'x'.repeat(33) } }), /invalida/)
  assert.throws(() => parseAiReviewPayload({ values: { creatinina: 1 }, units: { creatinina: 'mg\u0000dL' } }), /invalida/)
  assert.throws(() => parseAiReviewPayload({ values: { desconhecido: 1 }, units: {} }), /desconhecido/)
  assert.throws(() => parseAiReviewPayload({ values: { creatinina: -1 }, units: { creatinina: 'mg/dL' } }), /invalido/)
  assert.throws(() => parseAiReviewPayload({ values: { creatinina: 1 }, units: { creatinina: 'mg/dL' }, status: 'concluido' }), /nao permitidos/)

  const mapped = mapConfirmReviewError('missing_unit', 'plaquetas_contagem')
  assert.equal(mapped.status, 400)
  assert.match(mapped.error, /unidade de Plaquetas/)
})

test('AC11: usuário de outra clínica e confirmação repetida', () => {
  // Outra clínica / vet que não é autor: a RPC responde laudo_not_found (D5).
  assert.deepEqual(mapConfirmReviewError('laudo_not_found'), { status: 404, code: 'NOT_FOUND', error: 'Laudo não encontrado.' })
  assert.equal(mapConfirmReviewError('invalid_laudo_state').status, 409)
  assert.equal(mapConfirmReviewError('review_conflict').status, 409)
  assert.equal(mapConfirmReviewError('algo_inesperado').status, 503)

  const route = read('src/app/api/laudos/[id]/review/route.ts')
  // Autoriza por clínica no servidor, com CSRF e limite, antes do service role.
  // ITER-003 (AC11): helper único de clínica ativa (membership vet/clinic_admin).
  const authIndex = route.indexOf("authorizeClinicalRoute(supabase, { mutation: true })")
  const csrfIndex = route.indexOf('assertSameOriginMutation(request)')
  const clinicFilterIndex = route.indexOf(".eq('clinic_id', authorization.clinicId)")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(authIndex > 0 && csrfIndex > authIndex && clinicFilterIndex > csrfIndex && serviceIndex > clinicFilterIndex)
  assert.match(route, /consumeClinicalRateLimit/)
  assert.match(route, /p_clinic_id: authorization\.clinicId/)
  assert.match(route, /p_actor_user_id: authorization\.userId/)
  // Nunca usa o resultado inteiro vindo do cliente.
  assert.match(route, /applyAiReview\(laudo\.resultado_ia, payload\)/)
  // Repetição: `concluido` segue para a RPC, que responde already_confirmed.
  assert.match(route, /laudo\.status !== 'aguardando_revisao' && laudo\.status !== 'concluido'/)
  assert.match(route, /disposition: outcome\.disposition/)
})

// ── AC12: chave de idempotência do cliente e duplo envio ────────────────

test('AC12: duplo clique envia uma vez; reenvio após falha reusa a chave; sucesso troca a chave', async () => {
  let counter = 0
  const submitter = createIdempotentSubmitter(() => `key-${++counter}`)
  const sentKeys: string[] = []
  let release: (value: { ok: boolean }) => void = () => undefined

  const send = (key: string) => {
    sentKeys.push(key)
    return new Promise<{ ok: boolean }>((resolveSend) => { release = resolveSend })
  }
  const first = submitter.submit(send, (result) => result.ok)
  const second = submitter.submit(send, (result) => result.ok)
  assert.equal(first, second, 'duplo clique devolve o mesmo envio')
  assert.equal(submitter.inFlight, true)
  await Promise.resolve()
  release({ ok: false })
  assert.deepEqual(await first, { ok: false })
  assert.deepEqual(sentKeys, ['key-1'])

  // Falha: a chave fica. reset() (formulário reaberto, sem envio em curso)
  // troca a chave; durante um envio é ignorado.
  assert.equal(submitter.key, 'key-1')
  submitter.reset()
  assert.equal(submitter.key, 'key-2')
  const retry = submitter.submit(async (key) => { sentKeys.push(key); throw new Error('rede') }, () => true)
  await assert.rejects(() => retry, /rede/)
  assert.equal(submitter.key, 'key-2')
  const again = await submitter.submit(async (key) => { sentKeys.push(key); return { ok: true } }, (result) => result.ok)
  assert.deepEqual(again, { ok: true })
  assert.deepEqual(sentKeys, ['key-1', 'key-2', 'key-2'])
  assert.equal(submitter.key, 'key-3', 'próximo lançamento é outro exame')

  // `send` que lança de forma síncrona não trava o formulário.
  await assert.rejects(() => submitter.submit(() => { throw new Error('sync') }, () => true), /sync/)
  assert.equal(submitter.inFlight, false)
})

test('AC12: rotas exigem a chave do cliente e mapeiam conflito para 409', () => {
  const key = '11111111-1111-4111-8111-111111111111'
  assert.deepEqual(takeIdempotencyKey({ idempotencyKey: key, items: [] }), { idempotencyKey: key, rest: { items: [] } })
  assert.throws(() => takeIdempotencyKey({ items: [] }), /Chave de envio invalida/)
  assert.throws(() => takeIdempotencyKey({ idempotencyKey: 'nao-uuid', items: [] }), /Chave de envio invalida/)

  assert.equal(mapLabSubmissionError('idempotency_conflict').status, 409)
  assert.equal(mapLabSubmissionError('idempotency_conflict').code, 'IDEMPOTENCY_CONFLICT')
  assert.equal(mapLabSubmissionError('invalid_laudo_state').status, 409)
  assert.equal(mapLabSubmissionError('pet_not_found').status, 404)
  assert.equal(mapLabSubmissionError(undefined).status, 503)
})

test('AC12/D4: results-local e exames-manuais gravam só pela RPC transacional', () => {
  const localRoute = read('src/app/api/laudos/[id]/results-local/route.ts')
  const manualRoute = read('src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts')

  assert.match(localRoute, /takeIdempotencyKey\(body\)/)
  assert.match(localRoute, /\.rpc\('save_local_laudo_result'/)
  assert.match(localRoute, /p_idempotency_key: idempotencyKey/)
  assert.match(manualRoute, /takeIdempotencyKey\(body\)/)
  assert.match(manualRoute, /\.rpc\('create_manual_lab_exam'/)
  assert.match(manualRoute, /p_idempotency_key: idempotencyKey/)
  // Reenvio com a mesma chave após sucesso precisa chegar à RPC.
  assert.match(localRoute, /laudo\.status !== 'pendente' && laudo\.status !== 'concluido'/)

  for (const source of [localRoute, manualRoute]) {
    assert.doesNotMatch(source, /populate_exam_result_items/)
    assert.doesNotMatch(source, /\.from\('laudos_pdf'\)\s*\.(?:update|insert)\(/)
    assert.doesNotMatch(source, /crypto\.randomUUID\(\)/)
  }

  // Os formulários geram a chave uma vez e bloqueiam duplo envio.
  for (const path of ['src/components/lab/LocalExtractionReview.tsx', 'src/components/lab/ManualExamForm.tsx']) {
    const source = read(path)
    assert.match(source, /useState\(\(\) => createIdempotentSubmitter\(\)\)/)
    assert.match(source, /submitter\.inFlight/)
    assert.match(source, /idempotencyKey/)
  }
})

// ── A1 (revisão db-sage): rejeitar a leitura da IA ─────────────────────

test('A1: rejeição autoriza por clínica antes do service role e é idempotente', () => {
  const route = read('src/app/api/laudos/[id]/review/reject/route.ts')
  const authIndex = route.indexOf("authorizeClinicalRoute(supabase, { mutation: true })")
  const csrfIndex = route.indexOf('assertSameOriginMutation(request)')
  const clinicFilterIndex = route.indexOf(".eq('clinic_id', authorization.clinicId)")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(authIndex > 0 && csrfIndex > authIndex && clinicFilterIndex > csrfIndex && serviceIndex > clinicFilterIndex)
  assert.match(route, /consumeClinicalRateLimit/)
  assert.match(route, /\.rpc\('reject_laudo_ia_review', \{\s*p_clinic_id: authorization\.clinicId,\s*p_actor_user_id: authorization\.userId,\s*p_laudo_id: id,?\s*\}\)/)
  assert.doesNotMatch(route, /readJsonObject|request\.json\(/, 'sem corpo: só o id da URL')

  assert.equal(mapRejectReviewError('laudo_not_found').status, 404)
  assert.equal(mapRejectReviewError('invalid_laudo_state').status, 409)
  assert.equal(mapRejectReviewError('service_role_required').status, 503)
})

test('A1: tela avisa o custo da rejeição e a lista rotula review_rejected', () => {
  const review = read('src/components/lab/AiResultReview.tsx')
  assert.match(review, /review\/reject/)
  assert.match(review, /já consumiu 1 análise/)
  assert.match(review, /consome outra análise/)
  assert.match(review, /window\.confirm\(/)

  for (const path of ['src/app/lab/pacientes/[petId]/page.tsx', 'src/app/lab/pacientes/[petId]/laudos/page.tsx']) {
    const source = read(path)
    assert.match(source, /(?:erro_ia|erroIa) === 'review_rejected'/)
    assert.match(source, /Leitura da IA rejeitada/)
    assert.match(source, /status, erro_ia, (?:vet_id, created_by, )?created_at/)
  }
})

test('B3: parse-laudo trata idempotency_conflict do claim sem refund', async () => {
  // ITER-002.1: a tradução saiu do index.ts para mapClaimRpcError (pura).
  const { mapClaimRpcError } = await import('../../../supabase/functions/parse-laudo/contracts.ts')
  const events: string[] = []
  const response = mapClaimRpcError('idempotency_conflict', (event) => events.push(event))
  assert.equal(response.status, 200)
  assert.equal(response.body.code, 'processing')
  assert.equal(response.body.retryable, true)
  assert.deepEqual(events, ['claim_idempotency_conflict'])
  // Erro do claim nunca gera refund: não há reserva (a função nem recebe RPC).
  assert.equal(mapClaimRpcError.length, 2)
})
