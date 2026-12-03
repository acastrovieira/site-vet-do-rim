import type { Metadata } from 'next'
import { Header } from '@/components/marketing/Header'
import { Footer } from '@/components/marketing/Footer'
import { organizationSchema } from '@/components/marketing/home/home-data'
import { HeroSection } from '@/components/marketing/home/HeroSection'
import { PrinciplesSection } from '@/components/marketing/home/PrinciplesSection'
import { SpecialtiesSection } from '@/components/marketing/home/SpecialtiesSection'
import { DemoSection } from '@/components/marketing/home/DemoSection'
import { ToolsSection } from '@/components/marketing/home/ToolsSection'
import { AboutSection } from '@/components/marketing/home/AboutSection'
import { EvidenceSection } from '@/components/marketing/home/EvidenceSection'
import { ArticlesSection } from '@/components/marketing/home/ArticlesSection'
import { ManifestoSection } from '@/components/marketing/home/ManifestoSection'
import { FinalCtaSection } from '@/components/marketing/home/FinalCtaSection'
import { serializeJsonLd } from '@/lib/json-ld'
import { StaticDocumentTheme } from '@/components/providers/DocumentTheme'

export const metadata: Metadata = {
  title: 'Nefrologia e Urologia Veterinária Avançada',
  description:
    'Vet do Rim — especialistas em doenças renais e urológicas de cães e gatos. Tratamento individualizado, empatia e rigor técnico científico.',
  alternates: { canonical: '/' },
}

/* ═══════════════════════════════════════════════════════════════
   PÁGINA PRINCIPAL
═══════════════════════════════════════════════════════════════ */
export default function HomePage() {
  // Página pública estática (classe B da CSP híbrida): tema sem nonce.
  return (
    <StaticDocumentTheme>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
      />
      <Header />

      <main id="main-content">
        <HeroSection />
        <PrinciplesSection />
        <SpecialtiesSection />
        <DemoSection />
        <ToolsSection />
        <AboutSection />
        <EvidenceSection />
        <ArticlesSection />
        <ManifestoSection />
        <FinalCtaSection />
      </main>

      <Footer />
    </StaticDocumentTheme>
  )
}
