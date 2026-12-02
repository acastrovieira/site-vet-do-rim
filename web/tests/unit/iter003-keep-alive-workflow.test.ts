import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

// ITER-003 (AC25, T-CI-1, D13): o keep-alive do GitHub só aciona o endpoint
// do site com CRON_SECRET; a service role não passa mais pelo GitHub.

const repoRoot = resolve(import.meta.dirname, '../../..')
const workflow = readFileSync(resolve(repoRoot, '.github/workflows/supabase-keep-alive.yml'), 'utf8')

test('keep-alive workflow never references the service role or the Supabase REST API', () => {
  assert.doesNotMatch(workflow, /SERVICE_ROLE/i)
  assert.doesNotMatch(workflow, /SUPABASE_KEY/)
  assert.doesNotMatch(workflow, /SUPABASE_URL/)
  assert.doesNotMatch(workflow, /\/rest\/v1\//)
  assert.doesNotMatch(workflow, /apikey:/i)
  assert.doesNotMatch(workflow, /sb_secret_|eyJ[A-Za-z0-9_-]{10,}/)
})

test('keep-alive workflow only calls the site cron endpoints with CRON_SECRET and fails red', () => {
  assert.match(workflow, /CRON_SECRET: \$\{\{ secrets\.CRON_SECRET \}\}/)
  assert.match(workflow, /Authorization: Bearer \$CRON_SECRET/)
  assert.match(workflow, /\$SITE_URL\/api\/cron\/keep-alive/)
  assert.match(workflow, /\$SITE_URL\/api\/cron\/purge-claim-events/)
  assert.match(workflow, /^permissions: \{\}$/m)
  // Falta do segredo ou resposta fora de 2xx tornam o job vermelho.
  const keepAliveStep = workflow.split('- name: Purge old laudo claim events')[0]
  assert.match(keepAliveStep, /if \[ -z "\$\{CRON_SECRET:-\}" \]; then[\s\S]*?exit 1/)
  assert.match(keepAliveStep, /-lt 200 \] \|\| \[ "\$HTTP_CODE" -ge 300 \][\s\S]*?exit 1/)
  const secrets = [...workflow.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1])
  assert.deepEqual([...new Set(secrets)].sort(), ['CRON_SECRET', 'SITE_URL'])
})
