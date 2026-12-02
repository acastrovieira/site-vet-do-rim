import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SRC_ROOT = new URL('../../../src/', import.meta.url)
const FAKES = {
  '@/lib/supabase/server': new URL('./fake-supabase-server.ts', import.meta.url).href,
  '@/lib/supabase/service': new URL('./fake-supabase-service.ts', import.meta.url).href,
  'next/headers': new URL('./fake-next-headers.ts', import.meta.url).href,
}

function resolveSourceAlias(specifier) {
  const base = new URL(specifier.slice(2), SRC_ROOT)
  for (const suffix of ['.ts', '.tsx', '/index.ts']) {
    const candidate = new URL(`${base.href}${suffix}`)
    if (existsSync(fileURLToPath(candidate))) return candidate.href
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(FAKES, specifier)) return { url: FAKES[specifier], shortCircuit: true }
  if (specifier === 'next/server') return nextResolve('next/server.js', context)
  if (specifier.startsWith('@/')) {
    const url = resolveSourceAlias(specifier)
    if (url) return { url, shortCircuit: true }
  }
  return nextResolve(specifier, context)
}
