export async function cookies() {
  const jar = (globalThis as { __routeTestCookies?: Record<string, string> }).__routeTestCookies ?? {}
  return {
    get: (name: string) => (Object.hasOwn(jar, name) ? { name, value: jar[name] } : undefined),
  }
}
