/**
 * Persistencia local da planilha gratuita.
 *
 * O formato v2 consolida pacientes e exames em um unico documento atomico.
 * Todas as mutacoes cooperativas passam por Web Locks e exigem a revisao que
 * estava visivel ao usuario. As duas chaves v1 permanecem intactas como backup.
 */

import {
  FREE_LAB_LIMITS,
  type FreePatient,
  type FreeLabExam,
  type LabParameter,
} from './types.ts'

export const PATIENTS_KEY = 'vetdorim_free_patients'
export const EXAMS_KEY = 'vetdorim_free_exams'
export const FREE_LAB_STATE_KEY = 'vetdorim_free_state_v2'
export const FREE_LAB_LOCK_NAME = 'vetdorim:free-lab:state'
const FREE_LAB_COMMIT_MARKER_PREFIX = `${FREE_LAB_LOCK_NAME}:commit:`

const FREE_LAB_STATE_KIND = 'vetdorim-free-lab'
const FREE_LAB_SCHEMA_VERSION = 2
const LOCK_TIMEOUT_MS = 3_000
const SHA256_HEX_LENGTH = 64

export type FreeLabStorageErrorCode =
  | 'CORRUPT'
  | 'UNAVAILABLE'
  | 'WRITE_FAILED'
  | 'PARTIAL_WRITE'
  | 'CONFLICT'
  | 'BUSY'
  | 'LOCK_UNAVAILABLE'
  | 'OUTCOME_UNKNOWN'
  | 'LEGACY_CONFLICT'
  | 'UNSUPPORTED_VERSION'
  | 'PARENT_NOT_FOUND'

export class FreeLabStorageError extends Error {
  readonly code: FreeLabStorageErrorCode

  constructor(code: FreeLabStorageErrorCode) {
    super('Free laboratory storage operation failed')
    this.name = 'FreeLabStorageError'
    this.code = code
  }
}

const BLOCKING_ERROR_CODES = new Set<FreeLabStorageErrorCode>([
  'CORRUPT',
  'UNAVAILABLE',
  'PARTIAL_WRITE',
  'LOCK_UNAVAILABLE',
  'OUTCOME_UNKNOWN',
  'LEGACY_CONFLICT',
  'UNSUPPORTED_VERSION',
])

export function isBlockingFreeLabStorageError(error: unknown) {
  return error instanceof FreeLabStorageError && BLOCKING_ERROR_CODES.has(error.code)
}

export function getFreeLabMutationErrorCopy(error: unknown) {
  if (!(error instanceof FreeLabStorageError)) {
    return 'Não foi possível concluir a alteração neste navegador. Nenhum dado deve ser reenviado sem revisar a planilha.'
  }
  if (error.code === 'CONFLICT') {
    return 'Os dados foram alterados em outra aba. Seu rascunho foi preservado; revise os dados atualizados e confirme novamente.'
  }
  if (error.code === 'BUSY') {
    return 'Outra aba ainda está concluindo uma alteração. Aguarde alguns segundos e tente novamente.'
  }
  if (error.code === 'PARENT_NOT_FOUND') {
    return 'Este paciente foi excluído em outra aba. O exame não foi salvo; copie o rascunho antes de fechar.'
  }
  if (error.code === 'WRITE_FAILED') {
    return 'Não foi possível gravar no armazenamento local. O estado anterior foi preservado; verifique o espaço disponível e tente novamente.'
  }
  return 'Não foi possível concluir a alteração com segurança. Revise a planilha antes de tentar novamente.'
}

export interface FreeLabSnapshot {
  patients: FreePatient[]
  exams: FreeLabExam[]
  revision: number
  storageToken: string
}

interface LegacyFingerprint {
  patients: string
  exams: string
}

interface StoredFreeLabState {
  kind: typeof FREE_LAB_STATE_KIND
  schemaVersion: typeof FREE_LAB_SCHEMA_VERSION
  documentId: string
  revision: number
  updatedAt: string
  lastMutationId: string
  legacyFingerprint: LegacyFingerprint
  patients: FreePatient[]
  exams: FreeLabExam[]
}

interface RawLegacyState {
  patients: string | null
  exams: string | null
}

interface InternalFreeLabState extends FreeLabSnapshot {
  documentId: string | null
  stateRaw: string | null
  legacyRaw: RawLegacyState
  legacyFingerprint: LegacyFingerprint
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isBoundedString(value: unknown, maxLength: number, required = false): value is string {
  return typeof value === 'string'
    && value.length <= maxLength
    && (!required || value.trim().length > 0)
}

function isOptionalBoundedString(value: unknown, maxLength: number) {
  return value === undefined || isBoundedString(value, maxLength)
}

function isCalendarDate(value: unknown, allowEmpty = false) {
  if (allowEmpty && value === '') return true
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function isTimestamp(value: unknown) {
  return isBoundedString(value, FREE_LAB_LIMITS.timestamp, true)
    && Number.isFinite(Date.parse(value))
}

function isLabParameter(value: unknown): value is LabParameter {
  return isRecord(value)
    && isBoundedString(value.name, FREE_LAB_LIMITS.parameterName, true)
    && isBoundedString(value.value, FREE_LAB_LIMITS.parameterValue, true)
    && isBoundedString(value.unit, FREE_LAB_LIMITS.unit)
    && isOptionalBoundedString(value.refMin, FREE_LAB_LIMITS.reference)
    && isOptionalBoundedString(value.refMax, FREE_LAB_LIMITS.reference)
}

function isFreePatient(value: unknown): value is FreePatient {
  return isRecord(value)
    && isBoundedString(value.id, FREE_LAB_LIMITS.id, true)
    && isBoundedString(value.petName, FREE_LAB_LIMITS.patientName, true)
    && isBoundedString(value.species, FREE_LAB_LIMITS.species, true)
    && isBoundedString(value.breed, FREE_LAB_LIMITS.breed)
    && (value.sex === 'Macho' || value.sex === 'Fêmea')
    && isCalendarDate(value.birthDate, true)
    && isBoundedString(value.tutorName, FREE_LAB_LIMITS.tutorName, true)
    && isTimestamp(value.createdAt)
}

function isFreeLabExam(value: unknown): value is FreeLabExam {
  return isRecord(value)
    && isBoundedString(value.id, FREE_LAB_LIMITS.id, true)
    && isBoundedString(value.patientId, FREE_LAB_LIMITS.id, true)
    && isCalendarDate(value.examDate)
    && isBoundedString(value.labName, FREE_LAB_LIMITS.labName)
    && Array.isArray(value.parameters)
    && value.parameters.length > 0
    && value.parameters.length <= FREE_LAB_LIMITS.parametersPerExam
    && value.parameters.every(isLabParameter)
    && isTimestamp(value.createdAt)
}

type StoredArrayResult<T> =
  | { ok: true; data: T[] }
  | { ok: false }

function parseStoredArrayResult<T>(
  raw: string | null,
  isItem: (value: unknown) => value is T,
  maxItems: number,
): StoredArrayResult<T> {
  if (raw === null) return { ok: true, data: [] }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length > maxItems || !parsed.every(isItem)) {
      return { ok: false }
    }
    return { ok: true, data: parsed }
  } catch {
    return { ok: false }
  }
}

function parseStoredArray<T>(
  raw: string | null,
  isItem: (value: unknown) => value is T,
  label: string,
  maxItems: number,
): T[] {
  const result = parseStoredArrayResult(raw, isItem, maxItems)
  if (!result.ok) {
    console.warn(`[VetDoRim Free] ${label} invalidos no storage; valor original preservado.`)
    return []
  }
  return result.data
}

export function parsePatientsStorage(raw: string | null): FreePatient[] {
  return parseStoredArray(raw, isFreePatient, 'Pacientes', FREE_LAB_LIMITS.patients)
}

export function parseExamsStorage(raw: string | null): FreeLabExam[] {
  return parseStoredArray(raw, isFreeLabExam, 'Exames', FREE_LAB_LIMITS.exams)
}

function validateCollections(patients: readonly FreePatient[], exams: readonly FreeLabExam[]) {
  if (
    patients.length > FREE_LAB_LIMITS.patients
    || exams.length > FREE_LAB_LIMITS.exams
    || !patients.every(isFreePatient)
    || !exams.every(isFreeLabExam)
  ) {
    throw new FreeLabStorageError('CORRUPT')
  }

  const patientIds = new Set(patients.map((patient) => patient.id))
  const examIds = new Set(exams.map((exam) => exam.id))
  if (
    patientIds.size !== patients.length
    || examIds.size !== exams.length
    || exams.some((exam) => !patientIds.has(exam.patientId))
  ) {
    throw new FreeLabStorageError('CORRUPT')
  }
}

function readStorageItem(key: string) {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(key)
  } catch {
    throw new FreeLabStorageError('UNAVAILABLE')
  }
}

function readLegacyRaw(): RawLegacyState {
  return {
    patients: readStorageItem(PATIENTS_KEY),
    exams: readStorageItem(EXAMS_KEY),
  }
}

function parseLegacyState(raw: RawLegacyState) {
  const patientsResult = parseStoredArrayResult(
    raw.patients,
    isFreePatient,
    FREE_LAB_LIMITS.patients,
  )
  const examsResult = parseStoredArrayResult(
    raw.exams,
    isFreeLabExam,
    FREE_LAB_LIMITS.exams,
  )
  if (!patientsResult.ok || !examsResult.ok) {
    console.warn('[VetDoRim Free] Dados legados invalidos; mutacoes bloqueadas.')
    throw new FreeLabStorageError('CORRUPT')
  }
  validateCollections(patientsResult.data, examsResult.data)
  return { patients: patientsResult.data, exams: examsResult.data }
}

function parseStoredState(raw: string): StoredFreeLabState {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new FreeLabStorageError('CORRUPT')
  }

  if (
    isRecord(parsed)
    && parsed.kind === FREE_LAB_STATE_KIND
    && parsed.schemaVersion !== FREE_LAB_SCHEMA_VERSION
  ) {
    throw new FreeLabStorageError('UNSUPPORTED_VERSION')
  }

  if (!isStoredFreeLabState(parsed)) {
    throw new FreeLabStorageError('CORRUPT')
  }

  validateCollections(parsed.patients, parsed.exams)
  return parsed
}

/**
 * ITER-004 (AC11): guarda do documento v2 lido do `localStorage` (dado
 * externo, editável pelo usuário). Mesmas condições que já eram exigidas antes
 * do cast, mais cada paciente e exame validado item a item (o que antes só
 * acontecia em `validateCollections`, logo depois, com o mesmo erro `CORRUPT`).
 */
function isStoredFreeLabState(value: unknown): value is StoredFreeLabState {
  return isRecord(value)
    && value.kind === FREE_LAB_STATE_KIND
    && value.schemaVersion === FREE_LAB_SCHEMA_VERSION
    && isBoundedString(value.documentId, FREE_LAB_LIMITS.id, true)
    && Number.isSafeInteger(value.revision)
    && Number(value.revision) >= 1
    && isTimestamp(value.updatedAt)
    && isBoundedString(value.lastMutationId, FREE_LAB_LIMITS.id, true)
    && isRecord(value.legacyFingerprint)
    && typeof value.legacyFingerprint.patients === 'string'
    && value.legacyFingerprint.patients.length === SHA256_HEX_LENGTH
    && typeof value.legacyFingerprint.exams === 'string'
    && value.legacyFingerprint.exams.length === SHA256_HEX_LENGTH
    && Array.isArray(value.patients)
    && value.patients.every(isFreePatient)
    && Array.isArray(value.exams)
    && value.exams.every(isFreeLabExam)
}

async function sha256(raw: string | null) {
  if (!globalThis.crypto?.subtle) throw new FreeLabStorageError('UNAVAILABLE')
  const taggedValue = raw === null ? 'null:' : `value:${raw}`
  const bytes = new TextEncoder().encode(taggedValue)
  let digest: ArrayBuffer
  try {
    digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  } catch {
    throw new FreeLabStorageError('UNAVAILABLE')
  }
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function fingerprintLegacy(raw: RawLegacyState): Promise<LegacyFingerprint> {
  const [patients, exams] = await Promise.all([
    sha256(raw.patients),
    sha256(raw.exams),
  ])
  return { patients, exams }
}

function legacyFingerprintMatches(a: LegacyFingerprint, b: LegacyFingerprint) {
  return a.patients === b.patients && a.exams === b.exams
}

function rawLegacyMatches(a: RawLegacyState, b: RawLegacyState) {
  return a.patients === b.patients && a.exams === b.exams
}

async function readFreeLabState(): Promise<InternalFreeLabState> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const stateRaw = readStorageItem(FREE_LAB_STATE_KEY)
    const legacyRaw = readLegacyRaw()
    const legacyFingerprint = await fingerprintLegacy(legacyRaw)

    let state: InternalFreeLabState
    if (stateRaw === null) {
      const legacy = parseLegacyState(legacyRaw)
      state = {
        ...legacy,
        revision: 0,
        storageToken: `v1:${legacyFingerprint.patients}:${legacyFingerprint.exams}`,
        documentId: null,
        stateRaw,
        legacyRaw,
        legacyFingerprint,
      }
    } else {
      const stored = parseStoredState(stateRaw)
      if (!legacyFingerprintMatches(stored.legacyFingerprint, legacyFingerprint)) {
        throw new FreeLabStorageError('LEGACY_CONFLICT')
      }
      state = {
        patients: stored.patients,
        exams: stored.exams,
        revision: stored.revision,
        storageToken: `v2:${stored.documentId}:${stored.revision}`,
        documentId: stored.documentId,
        stateRaw,
        legacyRaw,
        legacyFingerprint,
      }
    }

    const stateRawAfterRead = readStorageItem(FREE_LAB_STATE_KEY)
    const legacyRawAfterRead = readLegacyRaw()
    if (stateRawAfterRead === stateRaw && rawLegacyMatches(legacyRawAfterRead, legacyRaw)) {
      return state
    }
  }
  throw new FreeLabStorageError('BUSY')
}

function snapshotFromState(state: InternalFreeLabState): FreeLabSnapshot {
  return {
    patients: state.patients,
    exams: state.exams,
    revision: state.revision,
    storageToken: state.storageToken,
  }
}

export async function getFreeLabSnapshot(): Promise<FreeLabSnapshot> {
  return snapshotFromState(await readFreeLabState())
}

function createOpaqueId() {
  if (!globalThis.crypto?.randomUUID) throw new FreeLabStorageError('UNAVAILABLE')
  return globalThis.crypto.randomUUID()
}

function assertExpectedRevision(expectedRevision: number, actualRevision: number) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new FreeLabStorageError('CORRUPT')
  }
  if (expectedRevision !== actualRevision) throw new FreeLabStorageError('CONFLICT')
}

/*
 * REL-FIX-047: tokens das gravações confirmadas por esta aba nesta carga da página (64, o mais
 * antigo sai). Registrados antes do primeiro `await` de `commitState`: uma releitura que lê um
 * token próprio não é mudança vinda de outra aba.
 */
const OWN_WRITE_TOKEN_LIMIT = 64
const ownWriteTokens = new Set<string>()

function registerOwnWriteToken(token: string) {
  ownWriteTokens.add(token)
  if (ownWriteTokens.size > OWN_WRITE_TOKEN_LIMIT) {
    const [oldest] = ownWriteTokens
    ownWriteTokens.delete(oldest)
  }
}

/** Verdadeiro quando o token é de uma gravação confirmada por esta aba. */
export function isOwnFreeLabWriteToken(token: string): boolean {
  return ownWriteTokens.has(token)
}

async function commitState(
  base: InternalFreeLabState,
  patients: FreePatient[],
  exams: FreeLabExam[],
): Promise<FreeLabSnapshot> {
  validateCollections(patients, exams)

  const currentStateRaw = readStorageItem(FREE_LAB_STATE_KEY)
  const currentLegacyRaw = readLegacyRaw()
  if (currentStateRaw !== base.stateRaw || !rawLegacyMatches(currentLegacyRaw, base.legacyRaw)) {
    throw new FreeLabStorageError('CONFLICT')
  }

  const next: StoredFreeLabState = {
    kind: FREE_LAB_STATE_KIND,
    schemaVersion: FREE_LAB_SCHEMA_VERSION,
    documentId: base.documentId ?? createOpaqueId(),
    revision: base.revision + 1,
    updatedAt: new Date().toISOString(),
    lastMutationId: createOpaqueId(),
    legacyFingerprint: base.legacyFingerprint,
    patients,
    exams,
  }
  const serialized = JSON.stringify(next)
  try {
    localStorage.setItem(FREE_LAB_STATE_KEY, serialized)
  } catch {
    throw new FreeLabStorageError('WRITE_FAILED')
  }

  let verified: string | null
  try {
    verified = localStorage.getItem(FREE_LAB_STATE_KEY)
  } catch {
    throw new FreeLabStorageError('OUTCOME_UNKNOWN')
  }
  if (verified !== serialized) throw new FreeLabStorageError('OUTCOME_UNKNOWN')

  const storageToken = `v2:${next.documentId}:${next.revision}`
  registerOwnWriteToken(storageToken)

  await publishCommitMarker(next.documentId, next.revision)

  return {
    patients: next.patients,
    exams: next.exams,
    revision: next.revision,
    storageToken,
  }
}

/*
 * REL-FIX-001: o lock serializa as mutações, mas não garante que a aba que o
 * recebe já veja no seu `localStorage` a gravação da aba anterior (no Chromium
 * cada aba lê uma cópia local, atualizada por mensagem assíncrona sem ordem
 * em relação à concessão do lock). Sem isso, uma aba com cópia antiga passa na
 * conferência de revisão e grava por cima da outra.
 *
 * Quem grava publica, antes de liberar o lock, um marcador no próprio Web
 * Locks (coerente entre abas: é o mesmo gerenciador que concede o lock) com o
 * documento e a revisão gravados. Quem recebe o lock compara o que leu com os
 * marcadores das outras abas e, se a cópia local estiver atrás, espera o
 * evento `storage` que a atualiza antes de decidir (teto: BUSY, sem gravar).
 * Nada muda no formato do armazenamento.
 *
 * A aba mantém o marcador até a próxima gravação dela, até os dados serem
 * apagados ou trocados por fora (evento `storage` de limpeza, ou leitura que
 * fica atrás do próprio marcador, já que a aba sempre vê a própria gravação)
 * ou até fechar. Sem `navigator.locks.query` volta o comportamento anterior.
 *
 * REL-FIX-008: documento lido sem marcador quando há marcador de outro
 * documento também conta como atrás (cópia anterior a uma limpeza não grava por
 * cima do documento novo). Para isso não virar espera sem fim, a aba solta o
 * próprio marcador quando outra aba grava um documento diferente na chave v2.
 */
interface PublishedCommit {
  name: string
  documentId: string
  revision: number
  release: () => void
}

let ownCommit: PublishedCommit | null = null
const releasedCommitNames = new Set<string>()
let clearListenerInstalled = false

function supportsCommitMarkers() {
  return typeof navigator !== 'undefined'
    && typeof navigator.locks?.request === 'function'
    && typeof navigator.locks.query === 'function'
}

function releaseOwnCommit() {
  if (!ownCommit) return
  releasedCommitNames.add(ownCommit.name)
  ownCommit.release()
  ownCommit = null
}

/** Dados apagados por fora (limpeza geral ou remoção da chave v2): o próprio marcador perde o sentido. */
function installExternalClearListener() {
  if (
    clearListenerInstalled
    || typeof window === 'undefined'
    || typeof window.addEventListener !== 'function'
  ) {
    return
  }
  clearListenerInstalled = true
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === null || (event.key === FREE_LAB_STATE_KEY && event.newValue === null)) {
      releaseOwnCommit()
      return
    }
    if (event.key !== FREE_LAB_STATE_KEY || event.newValue === null || !ownCommit) return
    let documentId: unknown
    try {
      documentId = (JSON.parse(event.newValue) as { documentId?: unknown } | null)?.documentId
    } catch {
      return
    }
    if (typeof documentId === 'string' && documentId !== ownCommit.documentId) releaseOwnCommit()
  })
}

async function publishCommitMarker(documentId: string, revision: number) {
  if (!supportsCommitMarkers()) return
  const name = `${FREE_LAB_COMMIT_MARKER_PREFIX}${documentId}:${revision}`
  let release!: () => void
  const held = new Promise<void>((resolve) => { release = resolve })
  const granted = await new Promise<boolean>((resolve) => {
    navigator.locks.request(name, { mode: 'shared' }, () => {
      resolve(true)
      return held
    }).catch(() => resolve(false))
  })
  if (!granted) return
  releaseOwnCommit()
  ownCommit = { name, documentId, revision, release }
  installExternalClearListener()
}

/** Maior revisão publicada por documento (marcadores já soltos por esta aba não contam). */
async function latestPublishedRevisions() {
  const latest = new Map<string, number>()
  const snapshot = await navigator.locks.query()
  const heldNames = new Set<string>()
  for (const lock of snapshot.held ?? []) {
    if (!lock.name?.startsWith(FREE_LAB_COMMIT_MARKER_PREFIX)) continue
    heldNames.add(lock.name)
    if (releasedCommitNames.has(lock.name)) continue
    const marker = lock.name.slice(FREE_LAB_COMMIT_MARKER_PREFIX.length)
    const separator = marker.lastIndexOf(':')
    const revision = Number(marker.slice(separator + 1))
    if (separator <= 0 || !Number.isSafeInteger(revision)) continue
    const documentId = marker.slice(0, separator)
    latest.set(documentId, Math.max(latest.get(documentId) ?? 0, revision))
  }
  for (const name of releasedCommitNames) {
    if (!heldNames.has(name)) releasedCommitNames.delete(name)
  }
  return latest
}

function isBehindPublishedCommit(state: InternalFreeLabState, latest: Map<string, number>) {
  const published = state.documentId === null ? undefined : latest.get(state.documentId)
  if (published === undefined) return latest.size > 0
  return published > state.revision
}

function releaseOwnCommitIfStale(state: InternalFreeLabState) {
  if (!ownCommit) return
  if (state.documentId !== ownCommit.documentId || state.revision < ownCommit.revision) {
    releaseOwnCommit()
  }
}

/** Lê o estado dentro do lock, só depois de a cópia local alcançar a última gravação publicada. */
async function readStateForMutation(): Promise<InternalFreeLabState> {
  if (
    !supportsCommitMarkers()
    || typeof window === 'undefined'
    || typeof window.addEventListener !== 'function'
  ) {
    return readFreeLabState()
  }

  let notifyStorageChange = () => {}
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === FREE_LAB_STATE_KEY) notifyStorageChange()
  }
  let timeout: ReturnType<typeof setTimeout> | undefined
  const expired = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new FreeLabStorageError('BUSY')), LOCK_TIMEOUT_MS)
  })
  expired.catch(() => {})
  window.addEventListener('storage', handleStorage)
  try {
    for (;;) {
      const storageChanged = new Promise<void>((resolve) => { notifyStorageChange = resolve })
      const state = await readFreeLabState()
      releaseOwnCommitIfStale(state)
      if (!isBehindPublishedCommit(state, await latestPublishedRevisions())) return state
      await Promise.race([storageChanged, expired])
    }
  } finally {
    clearTimeout(timeout)
    window.removeEventListener('storage', handleStorage)
  }
}

async function withMutationLock<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || typeof navigator.locks?.request !== 'function') {
    throw new FreeLabStorageError('LOCK_UNAVAILABLE')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), LOCK_TIMEOUT_MS)
  try {
    return await navigator.locks.request(
      FREE_LAB_LOCK_NAME,
      { mode: 'exclusive', signal: controller.signal },
      operation,
    )
  } catch (error) {
    if (error instanceof FreeLabStorageError) throw error
    if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new FreeLabStorageError('BUSY')
    }
    throw new FreeLabStorageError('UNAVAILABLE')
  } finally {
    clearTimeout(timeout)
  }
}

export async function getPatients(): Promise<FreePatient[]> {
  return (await getFreeLabSnapshot()).patients
}

export async function savePatient(
  patient: FreePatient,
  expectedRevision: number,
): Promise<FreeLabSnapshot> {
  if (!isFreePatient(patient)) throw new FreeLabStorageError('CORRUPT')
  return withMutationLock(async () => {
    const state = await readStateForMutation()
    assertExpectedRevision(expectedRevision, state.revision)
    const patients = [...state.patients]
    const index = patients.findIndex((item) => item.id === patient.id)
    if (index >= 0) patients[index] = patient
    else {
      if (patients.length >= FREE_LAB_LIMITS.patients) {
        throw new FreeLabStorageError('WRITE_FAILED')
      }
      patients.push(patient)
    }
    return commitState(state, patients, [...state.exams])
  })
}

export async function deletePatient(
  id: string,
  expectedRevision: number,
): Promise<FreeLabSnapshot> {
  return withMutationLock(async () => {
    const state = await readStateForMutation()
    if (!state.patients.some((patient) => patient.id === id)) return snapshotFromState(state)
    assertExpectedRevision(expectedRevision, state.revision)
    return commitState(
      state,
      state.patients.filter((patient) => patient.id !== id),
      state.exams.filter((exam) => exam.patientId !== id),
    )
  })
}

export async function getExams(): Promise<FreeLabExam[]> {
  return (await getFreeLabSnapshot()).exams
}

export async function getExamsForPatient(patientId: string): Promise<FreeLabExam[]> {
  return (await getFreeLabSnapshot()).exams
    .filter((exam) => exam.patientId === patientId)
    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime())
}

export async function saveExam(
  exam: FreeLabExam,
  expectedRevision: number,
): Promise<FreeLabSnapshot> {
  if (!isFreeLabExam(exam)) throw new FreeLabStorageError('CORRUPT')
  return withMutationLock(async () => {
    const state = await readStateForMutation()
    if (!state.patients.some((patient) => patient.id === exam.patientId)) {
      throw new FreeLabStorageError('PARENT_NOT_FOUND')
    }
    assertExpectedRevision(expectedRevision, state.revision)
    const exams = [...state.exams]
    const index = exams.findIndex((item) => item.id === exam.id)
    if (index >= 0) exams[index] = exam
    else {
      if (exams.length >= FREE_LAB_LIMITS.exams) {
        throw new FreeLabStorageError('WRITE_FAILED')
      }
      exams.push(exam)
    }
    return commitState(state, [...state.patients], exams)
  })
}

export async function deleteExam(
  id: string,
  expectedRevision: number,
): Promise<FreeLabSnapshot> {
  return withMutationLock(async () => {
    const state = await readStateForMutation()
    if (!state.exams.some((exam) => exam.id === id)) return snapshotFromState(state)
    assertExpectedRevision(expectedRevision, state.revision)
    return commitState(
      state,
      [...state.patients],
      state.exams.filter((exam) => exam.id !== id),
    )
  })
}
