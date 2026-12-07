import { recordSecurityEvent } from './security-telemetry.ts'

/**
 * ITER-003 (D1 = i, AC9): tradução dos erros das RPCs service role
 * `create_tutor`, `update_tutor`, `create_pet` e `update_pet` para a resposta
 * HTTP das rotas. Contrato em `docs/stories/ITER-003...md`, "Registro da Onda 1".
 *
 * Regras:
 * - só `code` (SQLSTATE) e `message` (token fixo do banco) são lidos; `details`
 *   e `hint` nunca são lidos, registrados nem repassados;
 * - a mensagem ao cliente é fixa por caso (nada do erro do banco vai ao corpo);
 * - `42501` vindo do cliente service role é erro de configuração do servidor
 *   (chave errada, GRANT perdido), não falta de permissão do usuário — o helper
 *   de clínica ativa já autorizou. Resposta 500 `INTERNAL` + evento crítico
 *   `privileged_rpc_denied` (decisão registrada no Dev Agent Record, bloco 2a).
 */

export type TenantWriteRpcName = 'create_tutor' | 'update_tutor' | 'create_pet' | 'update_pet'

export type TenantWriteRpcError = { code?: string | null; message?: string | null } | null | undefined

export type TenantWriteFailure = {
  status: 400 | 403 | 404 | 409 | 500
  code:
    | 'VALIDATION'
    | 'CLINIC_REQUIRED'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'STATE_CONFLICT'
    | 'DEATH_WORKFLOW_UNAVAILABLE'
    | 'DEATH_STATUS_IMMUTABLE'
    | 'INTERNAL'
    | 'DATABASE'
  error: string
}

const MESSAGES: Record<TenantWriteRpcName, { invalid: string; failed: string; conflict: string }> = {
  create_tutor: {
    invalid: 'Dados inválidos para criar tutor.',
    failed: 'Não foi possível criar o tutor.',
    conflict: 'Tutor já cadastrado com estes dados.',
  },
  update_tutor: {
    invalid: 'Dados inválidos para atualizar tutor.',
    failed: 'Não foi possível atualizar o tutor.',
    conflict: 'Dados em conflito com outro registro de tutor.',
  },
  create_pet: {
    invalid: 'Dados inválidos para criar paciente.',
    failed: 'Não foi possível criar o paciente.',
    conflict: 'Dados em conflito com outro registro de paciente.',
  },
  update_pet: {
    invalid: 'Dados inválidos para atualizar paciente.',
    failed: 'Não foi possível atualizar o paciente.',
    conflict: 'Dados em conflito com outro registro de paciente.',
  },
}

const SAFE_TOKEN_RE = /^[a-z_]{1,48}$/

/** Token de log: só o `message` quando é um token fixo do contrato. */
export function tenantWriteLogFields(error: TenantWriteRpcError) {
  const message = typeof error?.message === 'string' && SAFE_TOKEN_RE.test(error.message)
    ? error.message
    : 'other'
  const code = typeof error?.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : 'UNKNOWN'
  return { code, message }
}

export function mapTenantWriteRpcError(
  rpc: TenantWriteRpcName,
  error: TenantWriteRpcError,
): TenantWriteFailure {
  const messages = MESSAGES[rpc]
  const code = error?.code ?? ''
  const token = typeof error?.message === 'string' ? error.message : ''

  if (code === 'P0002') {
    if (token === 'clinic_not_found') {
      // O helper já confirmou a clínica: aqui é corrida (membership revogada
      // entre a autorização e a escrita).
      return { status: 403, code: 'CLINIC_REQUIRED', error: 'Clínica ativa não confirmada' }
    }
    if (token === 'tutor_not_found') {
      return { status: 404, code: 'NOT_FOUND', error: 'Tutor não encontrado.' }
    }
    if (token === 'pet_not_found') {
      return { status: 404, code: 'NOT_FOUND', error: 'Paciente não encontrado.' }
    }
    return { status: 404, code: 'NOT_FOUND', error: 'Registro não encontrado.' }
  }

  if (code === '22023' && token === 'death_workflow_required') {
    return {
      status: 409,
      code: 'DEATH_WORKFLOW_UNAVAILABLE',
      error: 'O registro de óbito exige fluxo clínico dedicado com confirmação transacional.',
    }
  }

  if (code === 'P0001' && token === 'state_conflict') {
    return {
      status: 409,
      code: 'STATE_CONFLICT',
      error: 'O paciente foi alterado por outra operação. Atualize a tela antes de tentar novamente.',
    }
  }
  if (code === 'P0001' && token === 'death_status_immutable') {
    return {
      status: 409,
      code: 'DEATH_STATUS_IMMUTABLE',
      error: 'O status de óbito exige um fluxo auditável de correção.',
    }
  }

  if (code === '22023' || code === '23514' || code === '23503' || code === '22P02') {
    return { status: 400, code: 'VALIDATION', error: messages.invalid }
  }
  if (code === '23505') {
    return { status: 409, code: 'CONFLICT', error: messages.conflict }
  }

  if (code === '42501') {
    recordSecurityEvent({
      event: 'privileged_rpc_denied',
      status: 500,
      layer: 'api',
      scope: rpc,
      code: 'PRIVILEGED_RPC_DENIED',
    })
    return { status: 500, code: 'INTERNAL', error: 'Erro interno inesperado' }
  }

  return { status: 500, code: 'DATABASE', error: messages.failed }
}
