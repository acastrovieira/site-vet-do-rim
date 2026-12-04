import type { Metadata } from 'next'
import Link from 'next/link'
import { VetDoRimLogo } from '@/components/ui/VetDoRimLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { AnderflowSignature } from '@/components/ui/AnderflowSignature'
import {
  EMAIL_CONFIRMATION_VERIFY_PATH,
  parseEmailConfirmationParams,
  type EmailOtpType,
} from '@/lib/auth-email-confirmation'

export const metadata: Metadata = {
  title: 'Confirmar acesso — Lab Evolution',
  description: 'Confirme o link enviado por e-mail.',
  robots: { index: false, follow: false },
}

const COPY: Record<EmailOtpType, { title: string; body: string; button: string }> = {
  recovery: {
    title: 'Redefinir senha',
    body: 'Para continuar e cadastrar uma nova senha, confirme abaixo.',
    button: 'Continuar para nova senha',
  },
  signup: {
    title: 'Confirmar e-mail',
    body: 'Confirme abaixo para ativar sua conta.',
    button: 'Confirmar e-mail',
  },
  email_change: {
    title: 'Confirmar alteração de e-mail',
    body: 'Confirme abaixo para concluir a alteração do e-mail de acesso.',
    button: 'Confirmar alteração',
  },
  magiclink: {
    title: 'Entrar no Vet do Rim',
    body: 'Confirme abaixo para entrar com segurança.',
    button: 'Entrar',
  },
  invite: {
    title: 'Aceitar convite',
    body: 'Confirme abaixo para aceitar o convite de acesso.',
    button: 'Aceitar convite',
  },
  email: {
    title: 'Confirmar acesso',
    body: 'Confirme abaixo para continuar.',
    button: 'Confirmar',
  },
}

type SearchParams = Record<string, string | string[] | undefined>

interface ConfirmarPageProps {
  searchParams?: Promise<SearchParams>
}

function single(params: SearchParams | undefined, name: string) {
  const value = params?.[name]
  return typeof value === 'string' ? value : null
}

/**
 * Página intermediária do link de e-mail (ITER-003, AC17). O GET só renderiza
 * o formulário: nada aqui fala com o provedor de Auth nem consome o token. Scanners e
 * pré-visualizações de e-mail que fazem GET não invalidam o link. A
 * verificação acontece no POST de `/auth/confirmar/verificar`.
 */
export default async function ConfirmarPage({ searchParams }: ConfirmarPageProps) {
  const raw = await searchParams
  const params = parseEmailConfirmationParams({ get: (name) => single(raw, name) })
  const copy = params ? COPY[params.type] : null

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-science-50 to-white dark:from-[#0C1E3D] dark:to-[#091530] px-4 py-12 relative transition-colors duration-300">
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>
      <Link href="/" className="flex flex-col items-center gap-2 mb-10 group" aria-label="Vet do Rim — Voltar ao site">
        <VetDoRimLogo
          className="h-24 w-40 group-hover:scale-103 transition-all duration-300"
          variant="auto"
          showText
          orientation="vertical"
        />
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-science-500">Lab Evolution</span>
      </Link>

      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 shadow-xl shadow-slate-200/50 dark:shadow-black/20 p-8">
          {params && copy ? (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-1">{copy.title}</h1>
              <p className="text-sm text-slate-500 dark:text-science-200 mb-8">{copy.body}</p>
              <form method="post" action={EMAIL_CONFIRMATION_VERIFY_PATH} className="space-y-5">
                <input type="hidden" name="token_hash" value={params.tokenHash} />
                <input type="hidden" name="type" value={params.type} />
                <input type="hidden" name="next" value={params.next} />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 transition-all duration-150"
                >
                  {copy.button}
                </button>
              </form>
              <p className="mt-5 text-xs text-slate-400 dark:text-science-400">
                O link é de uso único e expira por segurança. Se você não fez esta solicitação, feche esta página.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-1">Link inválido</h1>
              <p className="text-sm text-slate-500 dark:text-science-200 mb-6" role="alert">
                Este link está incompleto ou não é reconhecido. Solicite um novo e-mail.
              </p>
              <Link href="/auth/login" className="text-brand-600 dark:text-gold-400 font-semibold hover:underline text-sm">
                Voltar ao login
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Assinatura de desenvolvimento (SITE-001): no fim do conteúdo, sobre o fundo da página. */}
      <div className="mt-10">
        <AnderflowSignature />
      </div>
    </div>
  )
}
