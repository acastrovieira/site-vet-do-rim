/**
 * Assinatura de desenvolvimento do site (Story SITE-001).
 *
 * Fonte única dos textos, do destino, do nome acessível, do `title` e do caminho do
 * símbolo, todos tirados do kit "Assinatura Universal v2" entregue pelo dono
 * (`COPIAR_ASSINATURA.html` e `LEIA-ME.md`). Nenhum outro arquivo de `src/` repete
 * esses valores (guardrail `tests/unit/guardrails/assinatura-anderflow.test.ts`).
 *
 * O símbolo em `public/brand/` é cópia byte a byte do kit (SHA-256 conferido por teste)
 * e acompanha o `AVISO-DE-USO.md`: não redesenhar, recortar, filtrar nem recolorir.
 */
export const SITE_SIGNATURE = {
  /** Linha de cima (11 px, peso 400). */
  lead: 'Desenvolvido por',
  /** Linha de baixo (14 px, peso 600, sublinhada). */
  name: 'Anderflow Labs',
  /** Destino exato do kit: sem `www`, caminho, consulta nem UTM. */
  href: 'https://anderflow.com',
  /** Nova aba (resposta 2 do dono). */
  target: '_blank',
  rel: 'noopener noreferrer',
  /** Nome acessível do kit: contém o texto visível (WCAG 2.5.3). */
  ariaLabel: 'Desenvolvido por Anderflow Labs — abre em nova aba',
  title: 'Visitar Anderflow Labs — abre em nova aba',
  /** Servido como arquivo estático do próprio site (sem `/_next/image`). */
  symbolSrc: '/brand/anderflow-af-fluido-symbol-mint.svg',
  /** Largura do kit (40 px); altura proporcional ao `viewBox` 489×340 (≈ 27,8 px). */
  symbolWidth: 40,
  symbolHeight: 28,
} as const
