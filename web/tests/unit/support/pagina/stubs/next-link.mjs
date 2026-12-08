// Stub de `next/link`: um `<a>` simples com o `href` e os demais atributos recebidos.
import { createElement } from 'react'

export default function Link({ href, children, ...rest }) {
  return createElement('a', { href, ...rest }, children)
}
