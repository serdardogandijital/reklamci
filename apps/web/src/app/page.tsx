import type { Metadata } from 'next';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { Hero, Modules, Steps } from '@/components/landing/Sections';
import { Faq, FinalCta, Footer, Pricing } from '@/components/landing/Pricing';

export const metadata: Metadata = {
  title: 'reklamci.ai — Instagram, Meta reklam ve Trendyol tek panelde',
  description:
    'E-ticaret girişimcileri için AI destekli panel: Instagram profil karnesi, Meta reklam analizi, Trendyol ilan optimizasyonu. Abonelik yok, kullandığın kadar öde.',
};

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <LandingHeader />
      <main>
        <Hero />
        <Modules />
        <Steps />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
