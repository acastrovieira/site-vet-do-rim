// Stub de `next/navigation`: `notFound` e `redirect` lançam, como no Next, com marca reconhecível.
export function notFound() {
  throw new Error('NEXT_NOT_FOUND')
}

export function redirect() {
  throw new Error('NEXT_REDIRECT')
}
