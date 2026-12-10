import { useEffect } from 'react';
import { initScrollDirector } from './engine/scrollDirector';
import { KilnhouseScene } from './three/KilnhouseScene';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { FlyToCartLayer } from './components/FlyToCartLayer';
import { HeroSection } from './components/HeroSection';
import { DiveInSection } from './components/DiveInSection';
import { ReadTheCanSection } from './components/ReadTheCanSection';
import { FlavourSection } from './components/FlavourSection';
import { IceColdSection } from './components/IceColdSection';
import { PerfectPourSection } from './components/PerfectPourSection';
import { LineUpSection } from './components/LineUpSection';
import { SixPackBuilder } from './components/SixPackBuilder';
import { FooterSection } from './components/FooterSection';

export default function App() {
  useEffect(() => {
    const cleanup = initScrollDirector();
    return cleanup;
  }, []);

  return (
    <div className="relative w-full min-h-screen bg-[#f2ece1] text-[#16120e] overflow-x-clip">
      {/* Subtle film grain overlay (hidden on mobile) */}
      <div className="kiln-grain" aria-hidden="true" />

      {/* Single fixed full-screen transparent WebGL Canvas (z-20) */}
      <KilnhouseScene />

      {/* Floating Frosted/Smoked Pill Navigation + Cart Drawer + Toast (z-40/50) */}
      <Navbar />

      {/* Cylindrical Fly-To-Cart 2D Can Tokens (z-50) */}
      <FlyToCartLayer />

      {/* Animated Cream Preloader Gate (z-50) */}
      <Preloader />

      {/* Continuous Scroll Story */}
      <main className="relative w-full">
        <HeroSection />
        <DiveInSection />
        <ReadTheCanSection />
        <FlavourSection />
        <IceColdSection />
        <PerfectPourSection />
        <LineUpSection />
        <SixPackBuilder />
      </main>

      <FooterSection />
    </div>
  );
}
