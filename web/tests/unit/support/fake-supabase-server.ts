export async function createClient() {
  const client = (globalThis as { __routeTestUserClient?: unknown }).__routeTestUserClient
  if (!client) throw new Error('route test: user client not configured')
  return client
}
