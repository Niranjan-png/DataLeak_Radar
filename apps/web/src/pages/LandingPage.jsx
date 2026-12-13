import { useEffect } from 'react';
import { AnalyticsSection } from '../components/landing/AnalyticsSection.jsx';
import { CapabilitiesSection } from '../components/landing/CapabilitiesSection.jsx';
import { FinaleFooter } from '../components/landing/FinaleFooter.jsx';
import { LandingHero } from '../components/landing/LandingHero.jsx';
import { LifecycleSection } from '../components/landing/LifecycleSection.jsx';
import { PlatformSection } from '../components/landing/PlatformSection.jsx';
import { ProcessSection } from '../components/landing/ProcessSection.jsx';
import { RiskSection } from '../components/landing/RiskSection.jsx';
import { SignalMarquee } from '../components/landing/SignalMarquee.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Public marketing page. Lazy-loaded so its WebGL and scroll effects never ship with the console.
 * Sections follow the Molten Ink structure: hero → growing panel → curved manifesto →
 * liquid-reveal grid → ink footer, with cybersecurity content in between.
 */
export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const previous = document.title;
    document.title = 'DataLeak Radar — Your sensitive data, under your radar? Never.';
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="on-yellow relative w-full overflow-x-clip bg-molten-yellow font-sans text-molten-black">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-molten-black focus:px-3 focus:py-2 focus:text-sm focus:text-molten-yellow"
      >
        Skip to content
      </a>
      <LandingHero isAuthenticated={isAuthenticated} />
      <main id="main">
        <PlatformSection />
        <ProcessSection />
        <CapabilitiesSection />
        <SignalMarquee />
        <div className="on-dark text-ink-primary">
          <RiskSection />
          <LifecycleSection />
          <AnalyticsSection />
        </div>
      </main>
      <FinaleFooter isAuthenticated={isAuthenticated} />
    </div>
  );
}
