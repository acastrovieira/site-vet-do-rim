import { SITE_SIGNATURE } from '@/lib/site-signature'

/**
 * Assinatura de desenvolvimento (Story SITE-001), forma compacta do kit v2 do dono
 * (`COPIAR_ASSINATURA.html`) traduzida para classes Tailwind, sem atributo `style`.
 *
 * Server Component puro: sem hooks, sem manipuladores de evento, sem `headers()`/`cookies()`
 * (páginas estáticas continuam estáticas). O texto herda a cor do contexto; quem encaixa a
 * assinatura num fundo onde a cor herdada não alcança 4,5:1 define a cor com um valor já
 * existente do tema. O símbolo é o SVG original, nunca recolorido.
 *
 * Foco: contorno de 2 px com afastamento de 2 px (medidas do anel de foco do projeto) na
 * cor do próprio texto (`outline-current`), que já passa de 4,5:1 em cada fundo; sem cor nova.
 * `print:hidden`: a assinatura não sai na impressão (resposta 6 do dono).
 */
export function AnderflowSignature() {
  return (
    <a
      href={SITE_SIGNATURE.href}
      target={SITE_SIGNATURE.target}
      rel={SITE_SIGNATURE.rel}
      aria-label={SITE_SIGNATURE.ariaLabel}
      title={SITE_SIGNATURE.title}
      className="inline-flex max-w-full min-h-11 flex-wrap items-center gap-2.5 box-border rounded py-2 leading-[1.4] text-inherit no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current print:hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ativo de marca servido byte a byte de public/brand, fora do otimizador (SITE-001, AC5) */}
      <img
        src={SITE_SIGNATURE.symbolSrc}
        alt=""
        width={SITE_SIGNATURE.symbolWidth}
        height={SITE_SIGNATURE.symbolHeight}
        loading="lazy"
        decoding="async"
        className="block h-auto w-10 shrink-0 grow-0 basis-10 border-0"
      />
      <span className="block min-w-0 [overflow-wrap:anywhere]">
        <span className="block text-[11px] font-normal">{SITE_SIGNATURE.lead}</span>
        {/* Espaço entre as duas linhas: o texto visível (lead + espaço + name) fica contido no nome acessível (WCAG 2.5.3; regra label-content-name-mismatch do axe). */}
        {' '}
        <span className="block text-[14px] font-semibold underline underline-offset-[3px]">{SITE_SIGNATURE.name}</span>
      </span>
    </a>
  )
}
