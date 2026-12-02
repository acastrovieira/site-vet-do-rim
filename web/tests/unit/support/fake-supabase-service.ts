export function createServiceClient() {
  const state = globalThis as { __routeTestServiceClient?: unknown; __routeTestServiceClientCalls?: number }
  state.__routeTestServiceClientCalls = (state.__routeTestServiceClientCalls ?? 0) + 1
  if (!state.__routeTestServiceClient) throw new Error('route test: service client not configured')
  return state.__routeTestServiceClient
}
