import { Audiences, FinalCta, Hero, HowItWorks, MatchCard, SiteFooter, SiteHeader, TrustBand } from '@/features/marketing';

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <MatchCard />
        <HowItWorks />
        <Audiences />
        <TrustBand />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
