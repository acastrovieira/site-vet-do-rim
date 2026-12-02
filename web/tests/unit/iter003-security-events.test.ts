import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getSecurityTelemetrySnapshot,
  recordSecurityEvent,
  resetSecurityTelemetryForTests,
  SECURITY_ALERT_THRESHOLDS,
  SECURITY_EVENT_TYPES,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'

/**
 * ITER-003, AC21: eventos novos allowlisted, com limiar de alerta e sem PII.
 * Lista para o runbook de log drain (Onda 3): ver Dev Agent Record, bloco 2c.
 */

const NEW_EVENTS = {
  // Condição do dono (2026-12-02) para aceitar a falha fechada do login: se
  // ocorrer em produção, a equipe recebe alerta. Limiar 1 (era 3).
  distributed_rate_limit_unavailable: { count: 1, severity: 'critical' },
  privileged_rpc_denied: { count: 1, severity: 'critical' },
  auth_confirm_failed: { count: 10, severity: 'medium' },
  // Revisão adversarial: ADV-04 (IP não resolvido em produção) e ADV-05
  // (CSP_REPORT_ONLY ativo em produção).
  client_ip_unresolved: { count: 3, severity: 'critical' },
  csp_report_only_active: { count: 1, severity: 'high' },
} as const

test('AC21: eventos novos da ITER-003 estão na allowlist com limiar e severidade', () => {
  for (const [event, threshold] of Object.entries(NEW_EVENTS)) {
    assert.ok((SECURITY_EVENT_TYPES as readonly string[]).includes(event), `${event} allowlisted`)
    assert.deepEqual(
      SECURITY_ALERT_THRESHOLDS[event as keyof typeof SECURITY_ALERT_THRESHOLDS],
      threshold,
      `${event}: limiar`,
    )
  }
  // Todo evento allowlisted tem limiar (o snapshot depende disso).
  for (const event of SECURITY_EVENT_TYPES) {
    assert.ok(SECURITY_ALERT_THRESHOLDS[event], `${event} sem limiar`)
  }
})

test('AC21: eventos novos entram no snapshot e disparam alerta no limiar', () => {
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests(() => undefined)
  try {
    recordSecurityEvent({
      event: 'privileged_rpc_denied',
      status: 500,
      layer: 'api',
      scope: 'create_tutor',
      code: 'PRIVILEGED_RPC_DENIED',
    })
    for (let index = 0; index < 3; index += 1) {
      recordSecurityEvent({
        event: 'distributed_rate_limit_unavailable',
        status: 503,
        layer: 'rate_limit_db',
        scope: 'auth_confirm',
        code: 'RATE_LIMIT_UNAVAILABLE',
      })
    }
    const snapshot = getSecurityTelemetrySnapshot()
    assert.equal(snapshot.byEvent.privileged_rpc_denied.window, 1)
    assert.equal(snapshot.byEvent.distributed_rate_limit_unavailable.window, 3)
    assert.equal(snapshot.byEvent.auth_confirm_failed.total, 0)
    assert.equal(snapshot.status, 'degraded')
    assert.deepEqual(
      snapshot.activeAlerts.map((alert) => alert.event).sort(),
      ['distributed_rate_limit_unavailable', 'privileged_rpc_denied'],
    )
  } finally {
    setSecurityEventSinkForTests(null)
    resetSecurityTelemetryForTests()
  }
})

test('AC20 (condição do dono): uma única falha fechada do contador distribuído já é alerta ativo', () => {
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests(() => undefined)
  try {
    recordSecurityEvent({
      event: 'distributed_rate_limit_unavailable',
      status: 503,
      layer: 'rate_limit_db',
      scope: 'auth_callback',
      code: 'RATE_LIMIT_PEPPER_MISSING',
    })
    const snapshot = getSecurityTelemetrySnapshot()
    const alert = snapshot.activeAlerts.find((entry) => entry.event === 'distributed_rate_limit_unavailable')
    assert.ok(alert, 'uma ocorrência basta para o alerta')
    assert.equal(alert.severity, 'critical')
  } finally {
    setSecurityEventSinkForTests(null)
    resetSecurityTelemetryForTests()
  }
})

test('AC21/AC30: escopo com IP, e-mail, UUID ou token é redigido nos eventos novos', () => {
  resetSecurityTelemetryForTests()
  const lines: string[] = []
  setSecurityEventSinkForTests((_severity, line) => lines.push(line))
  try {
    for (const scope of [
      '203.0.113.7',
      '2001:db8::1',
      'pessoa@example.invalid',
      '00000000-0000-4000-8000-00000000000a',
      'eyJhbGciOiJIUzI1NiJ9',
    ]) {
      recordSecurityEvent({ event: 'auth_confirm_failed', status: 303, layer: 'auth', scope, code: 'AUTH_CONFIRM_FAILED' })
    }
    const joined = lines.join('\n')
    assert.doesNotMatch(joined, /203\.0\.113\.7|2001:db8|example\.invalid|00000000-0000|eyJhbGci/)
    assert.equal(lines.length, 5)
    assert.ok(lines.every((line) => line.includes('"scope":"redacted"')))
  } finally {
    setSecurityEventSinkForTests(null)
    resetSecurityTelemetryForTests()
  }
})
