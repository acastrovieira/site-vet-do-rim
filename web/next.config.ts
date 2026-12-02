import type { NextConfig } from 'next'
import path from 'node:path'
import {
  PROXY_EXCLUDED_STATIC_SOURCES,
  SECURITY_HEADERS,
  STATIC_ASSET_CONTENT_SECURITY_POLICY,
} from './src/lib/security-headers'

const nextConfig: NextConfig = {
  // ── Segurança ─────────────────────────────────────────────
  // Remove o header "X-Powered-By: Next.js" para não expor informações do servidor
  poweredByHeader: false,

  // Fonte única de headers (ITER-003, D12): headers sem CSP para tudo; CSP
  // com nonce vem do proxy (documentos e /api). Aqui a CSP entra só nos
  // estáticos excluídos do matcher do proxy, para nenhuma resposta ter duas.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [...SECURITY_HEADERS],
      },
      ...PROXY_EXCLUDED_STATIC_SOURCES.map((source) => ({
        source,
        headers: [
          { key: 'Content-Security-Policy', value: STATIC_ASSET_CONTENT_SECURITY_POLICY },
        ],
      })),
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-store, no-cache, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/auth/(.*)',
        headers: [
          {
            key: 'Referrer-Policy',
            value: 'no-referrer',
          },
        ],
      },
      {
        // Página intermediária de link de e-mail (ITER-003, AC17): fora de indexação.
        source: '/auth/confirmar/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ]
  },

  // Unificação das telas de estadiamento IRIS (ITER-005 AC21, D2): a antiga rota da
  // calculadora responde com redirecionamento permanente (308) para a sobrevivente,
  // antes do sistema de arquivos e do proxy. Sem página nem componente próprios.
  async redirects() {
    return [
      {
        source: '/ferramentas/calculadora-tfg',
        destination: '/ferramentas/estadiamento-iris',
        permanent: true,
      },
    ]
  },

  // ── Imagens ───────────────────────────────────────────────
  images: {
    // Formatos modernos para imagens otimizadas
    formats: ['image/avif', 'image/webp'],
    // Qualidades suportadas (75 = padrão, 95 = logo premium)
    qualities: [75, 95],
    // Cache TTL mínimo para imagens otimizadas (60 dias)
    minimumCacheTTL: 5184000,
    // Sem origem remota (ITER-003, revisão adversarial ADV-07): next/image só
    // otimiza arquivos de /public. Um padrão remoto (antes, curinga do Supabase)
    // transformaria /_next/image em proxy de imagens de terceiros. Teste de
    // guarda: iter003-csp-headers.test.ts.
  },

  // ── Performance ───────────────────────────────────────────
  // Compressão gzip habilitada
  compress: true,

  turbopack: {
    root: path.resolve(__dirname),
  },

  // ── Experimental ─────────────────────────────────────────
  experimental: {
    // Otimiza importações de pacotes de ícones (reduz bundle size)
    optimizePackageImports: ['lucide-react'],
  },
}

export default nextConfig
