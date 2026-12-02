'use client'

import { useEffect, useRef } from 'react'
import { captchaScriptUrl, type CaptchaConfig } from '@/lib/captcha'

/**
 * Widget de captcha (ITER-003, AC15). Só é montado quando
 * `publicCaptchaConfig()` devolve configuração; sem a variável pública, os
 * formulários não renderizam nada disto. O script do provedor é carregado do
 * domínio dele, que a CSP só libera nesse caso.
 */

type RenderOptions = {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
}

type CaptchaApi = {
  render: (container: HTMLElement, options: RenderOptions) => string | number
  reset: (widgetId?: string | number) => void
  remove?: (widgetId?: string | number) => void
}

declare global {
  interface Window {
    turnstile?: CaptchaApi
    hcaptcha?: CaptchaApi
  }
}

const scriptLoads = new Map<string, Promise<void>>()

function loadScript(src: string) {
  const existing = scriptLoads.get(src)
  if (existing) return existing
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptLoads.delete(src)
      reject(new Error('captcha_script_unavailable'))
    }
    document.head.appendChild(script)
  })
  scriptLoads.set(src, promise)
  return promise
}

function providerApi(config: CaptchaConfig): CaptchaApi | undefined {
  return config.provider === 'turnstile' ? window.turnstile : window.hcaptcha
}

interface CaptchaWidgetProps {
  config: CaptchaConfig
  onToken: (token: string | null) => void
  /** Incrementar para descartar o token usado e pedir um novo desafio. */
  resetSignal: number
}

export function CaptchaWidget({ config, onToken, resetSignal }: CaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | number | null>(null)
  const onTokenRef = useRef(onToken)

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useEffect(() => {
    let cancelled = false
    loadScript(captchaScriptUrl(config.provider))
      .then(() => {
        const api = providerApi(config)
        const container = containerRef.current
        if (cancelled || !api || !container || widgetIdRef.current !== null) return
        widgetIdRef.current = api.render(container, {
          sitekey: config.siteKey,
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        })
      })
      .catch(() => {
        if (!cancelled) onTokenRef.current(null)
      })
    return () => {
      cancelled = true
      const api = providerApi(config)
      if (api?.remove && widgetIdRef.current !== null) api.remove(widgetIdRef.current)
      widgetIdRef.current = null
    }
  }, [config])

  useEffect(() => {
    if (resetSignal === 0 || widgetIdRef.current === null) return
    providerApi(config)?.reset(widgetIdRef.current)
    onTokenRef.current(null)
  }, [config, resetSignal])

  return (
    <div className="flex flex-col items-center gap-1">
      <div ref={containerRef} />
      <p className="text-xs text-slate-400 dark:text-science-400">Verificação de segurança</p>
    </div>
  )
}
