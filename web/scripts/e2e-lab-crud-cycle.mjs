import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { loadLocalEnv, requiredEnv } from './lib/env-file.mjs'
import {
  assertRows,
  deleteRowsByIds,
  removeStoragePaths,
  runCleanupSteps,
  verifyStoragePathsAbsent,
  verifyTableRowsAbsent,
} from './lib/e2e-cleanup-match.mjs'
import { assertLocalSupabaseTarget, explicitSupabaseTarget } from './lib/supabase-target.mjs'

const localEnv = loadLocalEnv()
const localTargetMode = process.argv.includes('--local')
const { supabaseUrl } = localTargetMode
  ? assertLocalSupabaseTarget(requiredEnv(localEnv, 'LOCAL_SUPABASE_URL'))
  : explicitSupabaseTarget(localEnv, { mutation: true })
const serviceRoleKey = requiredEnv(localEnv, 'SUPABASE_SERVICE_ROLE_KEY')
const anonKey = requiredEnv(localEnv, 'NEXT_PUBLIC_SUPABASE_ANON_KEY')

process.env.NEXT_PUBLIC_SUPABASE_URL = supabaseUrl
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = anonKey
process.env.SUPABASE_SERVICE_ROLE_KEY = serviceRoleKey

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

const runId = `labcrud-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}`
const clinicAName = `Clinica E2E Lab CRUD A ${runId}`
const clinicBName = `Clinica E2E Lab CRUD B ${runId}`
const nextBuildPath = join(process.cwd(), '.next')
let createdUser
let createdAdminUser
const createdClinicIds = []
const createdMemberships = []

function password() {
  return `VetRim-${randomBytes(9).toString('base64url')}!9`
}

async function createVetUser() {
  const email = `e2e-vet-${runId}@example.test`
  const userPassword = password()

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: userPassword,
    email_confirm: true,
    user_metadata: {
      full_name: `E2E Lab CRUD ${runId}`,
    },
  })

  if (error || !data.user) {
    throw new Error(`Failed to create vet user: ${error?.message || 'no user returned'}`)
  }

  createdUser = { id: data.user.id, email }

  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({
      id: data.user.id,
      role: 'vet',
      full_name: `E2E Lab CRUD ${runId}`,
      ai_quota_limit: 5,
      ai_quota_used: 0,
    }, { onConflict: 'id' })

  if (profileError) {
    throw new Error(`Failed to set vet profile: ${profileError.message}`)
  }

  // ITER-003 (M2, 20261202120100): clínica 'active' exige um clinic_admin ativo
  // no COMMIT, e cada chamada do PostgREST é uma transação. Por isso cada clínica
  // nasce 'suspended', recebe um admin sintético e só então vira 'active'
  // (mesma regra que o produto exige; nenhuma trava contornada). Mesma correção
  // de scripts/e2e-upload-ia-cycle.mjs. ITER-005, Onda 4 (AC27).
  const adminEmail = `e2e-clinic-admin-${runId}@example.test`
  const { data: adminData, error: adminError } = await supabase.auth.admin.createUser({
    email: adminEmail,
    password: password(),
    email_confirm: true,
    user_metadata: { full_name: `E2E Clinic Admin ${runId}` },
  })
  if (adminError || !adminData.user) {
    throw new Error(`Failed to create E2E clinic admin: ${adminError?.message || 'no user returned'}`)
  }
  createdAdminUser = { id: adminData.user.id, email: adminEmail }

  const clinicNames = [clinicAName, clinicBName]
  const baseMembershipMs = Date.now()
  for (let index = 0; index < clinicNames.length; index += 1) {
    const clinicName = clinicNames[index]
    const { data: clinic, error: clinicError } = await supabase
      .from('clinics')
      .insert({
        nome: clinicName,
        status: 'suspended',
        created_by: data.user.id,
      })
      .select('id')
      .single()

    if (clinicError || !clinic) {
      throw new Error(`Failed to create E2E clinic (${clinicName}): ${clinicError?.message || 'no clinic returned'}`)
    }
    createdClinicIds.push(clinic.id)

    const { error: adminMembershipError } = await supabase
      .from('clinic_memberships')
      .insert({
        clinic_id: clinic.id,
        user_id: createdAdminUser.id,
        role: 'clinic_admin',
        status: 'active',
        created_by: data.user.id,
      })
    if (adminMembershipError) {
      throw new Error(`Failed to create E2E clinic admin membership: ${adminMembershipError.message}`)
    }

    const { error: activateError } = await supabase
      .from('clinics')
      .update({ status: 'active' })
      .eq('id', clinic.id)
    if (activateError) {
      throw new Error(`Failed to activate E2E clinic (${clinicName}): ${activateError.message}`)
    }

    const membershipTimestamp = new Date(baseMembershipMs + index * 1000).toISOString()
    const { data: membership, error: membershipError } = await supabase
      .from('clinic_memberships')
      .insert({
        clinic_id: clinic.id,
        user_id: data.user.id,
        role: 'vet',
        status: 'active',
        created_by: data.user.id,
        criado_em: membershipTimestamp,
      })
      .select('clinic_id, user_id')
      .single()

    if (membershipError || !membership) {
      throw new Error(`Failed to create E2E clinic membership: ${membershipError?.message || 'no membership returned'}`)
    }
    createdMemberships.push({ clinicId: membership.clinic_id, userId: membership.user_id })
  }

  return { email, password: userPassword }
}

async function cleanupData() {
  const scope = { tutorIds: [], petIds: [], laudoIds: [], storagePaths: [] }
  let cleanupError

  try {
    const { data: tutorRows, error: tutorsQueryError } = await supabase
      .from('tutores')
      .select('id')
      .eq('email', `tutor-${runId}@example.test`)
    if (tutorsQueryError) throw new Error(`Cleanup tutor query failed: ${tutorsQueryError.message}`)
    const tutors = assertRows('Cleanup tutor', tutorRows)
    scope.tutorIds = tutors.map((tutor) => tutor.id)

    const { data: petRows, error: petsQueryError } = scope.tutorIds.length > 0
      ? await supabase.from('pets').select('id').in('tutor_id', scope.tutorIds)
      : { data: [], error: null }
    if (petsQueryError) throw new Error(`Cleanup pet query failed: ${petsQueryError.message}`)
    const pets = assertRows('Cleanup pet', petRows)
    scope.petIds = pets.map((pet) => pet.id)

    if (scope.petIds.length > 0) {
      const { data: laudoRows, error: laudosQueryError } = await supabase
        .from('laudos_pdf')
        .select('id, storage_path')
        .in('pet_id', scope.petIds)
      if (laudosQueryError) throw new Error(`Cleanup laudo query failed: ${laudosQueryError.message}`)
      const laudos = assertRows('Cleanup laudo', laudoRows)

      scope.laudoIds = laudos.map((laudo) => laudo.id)
      scope.storagePaths = [...new Set(laudos.map((laudo) => laudo.storage_path).filter(Boolean))]
      await removeStoragePaths(supabase, 'laudos', scope.storagePaths)
      await deleteRowsByIds(supabase, 'laudos_pdf', scope.laudoIds, 'Laudos')
      await deleteRowsByIds(supabase, 'pets', scope.petIds, 'Pets')
    }

    await deleteRowsByIds(supabase, 'tutores', scope.tutorIds, 'Tutores')
    for (const clinicId of createdClinicIds) {
      // Suspende antes de remover o admin (a trava do M2 vale também na limpeza).
      const { error: suspendError } = await supabase
        .from('clinics')
        .update({ status: 'suspended' })
        .eq('id', clinicId)
      if (suspendError) throw new Error(`Cleanup clinic suspension failed: ${suspendError.message}`)
    }
    if (createdAdminUser && createdClinicIds.length > 0) {
      const { error: adminMembershipCleanupError } = await supabase
        .from('clinic_memberships')
        .delete()
        .eq('user_id', createdAdminUser.id)
        .in('clinic_id', createdClinicIds)
      if (adminMembershipCleanupError) {
        throw new Error(`Cleanup clinic admin membership failed: ${adminMembershipCleanupError.message}`)
      }
    }
    for (const membership of createdMemberships) {
      const { error: membershipCleanupError } = await supabase
        .from('clinic_memberships')
        .delete()
        .eq('clinic_id', membership.clinicId)
        .eq('user_id', membership.userId)
      if (membershipCleanupError) {
        throw new Error(`Cleanup clinic membership failed: ${membershipCleanupError.message}`)
      }
    }
    await deleteRowsByIds(supabase, 'clinics', createdClinicIds, 'Clinics')
  } catch (error) {
    cleanupError = error
  }

  await runCleanupSteps([
    ['data residue verification', () => verifyNoDataResidues(scope)],
  ], { primaryError: cleanupError })
}

async function verifyNoDataResidues({ tutorIds, petIds, laudoIds, storagePaths }) {
  await verifyTableRowsAbsent(supabase, 'laudos_pdf', laudoIds)
  await verifyTableRowsAbsent(supabase, 'pets', petIds)
  await verifyTableRowsAbsent(supabase, 'tutores', tutorIds)
  if (createdMemberships.length > 0 && createdUser) {
    const { data: remainingMembership, error: membershipVerifyError } = await supabase
      .from('clinic_memberships')
      .select('clinic_id')
      .eq('user_id', createdUser.id)
      .in('clinic_id', createdMemberships.map((item) => item.clinicId))
    if (membershipVerifyError) {
      throw new Error(`Failed to verify clinic_memberships cleanup: ${membershipVerifyError.message}`)
    }
    if (remainingMembership && remainingMembership.length > 0) {
      throw new Error('clinic_memberships cleanup left residue.')
    }
  }
  await verifyTableRowsAbsent(supabase, 'clinics', createdClinicIds)
  await verifyStoragePathsAbsent(supabase, 'laudos', storagePaths)
}

async function cleanupAdminUser() {
  if (!createdAdminUser) return
  const { error } = await supabase.auth.admin.deleteUser(createdAdminUser.id)
  if (error) throw new Error(`Cleanup failed for clinic admin (${createdAdminUser.email}): ${error.message}`)
  console.log(`Deleted E2E clinic admin user: ${createdAdminUser.email}`)
}

async function cleanupUser() {
  if (!createdUser) return

  const { error } = await supabase.auth.admin.deleteUser(createdUser.id)
  if (error) throw new Error(`Cleanup failed for vet (${createdUser.email}): ${error.message}`)

  let page = 1
  while (true) {
    const { data, error: listError } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
    if (listError) throw new Error(`Failed to verify E2E user cleanup: ${listError.message}`)
    if (data.users.some((user) => user.id === createdUser.id || user.email === createdUser.email
      || (createdAdminUser && (user.id === createdAdminUser.id || user.email === createdAdminUser.email)))) {
      throw new Error(`E2E user cleanup left residue: ${createdUser.email}`)
    }
    if (data.users.length < 1000) break
    page += 1
  }

  console.log(`Deleted E2E vet user: ${createdUser.email}`)
}

function clearNextCache() {
  rmSync(nextBuildPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
}

let executionError

try {
  clearNextCache()

  const credentials = await createVetUser()
  console.log(`Created E2E vet user: ${credentials.email}`)

  const env = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    E2E_RUN_ID: runId,
    E2E_CLINIC_A_NAME: clinicAName,
    E2E_CLINIC_B_NAME: clinicBName,
    E2E_VET_EMAIL: credentials.email,
    E2E_VET_PASSWORD: credentials.password,
    PORT: process.env.PORT ?? '3316',
    PLAYWRIGHT_HOST: process.env.PLAYWRIGHT_HOST ?? '127.0.0.1',
    PLAYWRIGHT_REUSE_EXISTING_SERVER: '0',
  }

  const playwrightCli = join(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js')
  const result = spawnSync(process.execPath, [playwrightCli, 'test', 'tests/e2e/lab-crud.spec.ts'], {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
  })

  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Playwright exited with status ${result.status}`)
} catch (error) {
  executionError = error
}

await runCleanupSteps([
  ['database and storage', cleanupData],
  ['E2E clinic admin user', cleanupAdminUser],
  ['E2E user', cleanupUser],
  ['Next.js cache', clearNextCache],
], { primaryError: executionError })
