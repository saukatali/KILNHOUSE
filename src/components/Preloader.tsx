import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { getLenis } from '../engine/scrollDirector';
import { KilnLogoSVG } from './KilnLogoSVG';

export function Preloader() {
  const ready = useKilnhouseStore((s) => s.ready);
  const entered = useKilnhouseStore((s) => s.entered);
  const setEntered = useKilnhouseStore((s) => s.setEntered);
  const setLogoDone = useKilnhouseStore((s) => s.setLogoDone);

  const [visible, setVisible] = useState(true);
  const [status, setStatus] = useState('Chilling the cans');
  const [phase, setPhase] = useState<'loading' | 'clink' | 'merged' | 'wiping'>('loading');
  const [liquidLevel, setLiquidLevel] = useState(0.25);
  const [kickNonce, setKickNonce] = useState(0);

  const gateRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLDivElement>(null);
  const pctVal = useRef({ v: 0 });
  const finaleStartedRef = useRef(false);

  // Instant skip for ?autostart=1 or prefers-reduced-motion
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (params.get('autostart') === '1' || reduced) {
      RIG.intro = 1;
      setLogoDone(true);
      setEntered(true);
      setVisible(false);
      getLenis()?.start();
      return;
    }

    getLenis()?.stop();

    // Smooth counter run to 86% while scene initializes
    const tween = gsap.to(pctVal.current, {
      v: 86,
      duration: 1.35,
      ease: 'power2.out',
      onUpdate: () => {
        const n = Math.round(pctVal.current.v);
        if (pctRef.current) pctRef.current.textContent = `${n}%`;
        setLiquidLevel(0.18 + (n / 100) * 0.68);
      },
    });

    // Safety timeout so preloader never stalls
    const safety = window.setTimeout(() => {
      if (!useKilnhouseStore.getState().ready) {
        useKilnhouseStore.getState().setReady(true);
      }
    }, 2400);

    return () => {
      tween.kill();
      window.clearTimeout(safety);
    };
  }, [setEntered, setLogoDone]);

  // Run the clink + merge + upward wipe finale once 3D is ready
  useEffect(() => {
    if (!ready || entered || finaleStartedRef.current) return;
    finaleStartedRef.current = true;

    const tl = gsap.timeline();

    // 1. Finish counter to 100%
    tl.to(pctVal.current, {
      v: 100,
      duration: 0.35,
      ease: 'power2.out',
      onUpdate: () => {
        const n = Math.round(pctVal.current.v);
        if (pctRef.current) pctRef.current.textContent = `${n}%`;
        setLiquidLevel(0.18 + (n / 100) * 0.72);
      },
    });

    // 2. Crack & Clink
    tl.call(() => {
      setStatus('Cracking one open');
      setPhase('clink');
      setKickNonce((n) => n + 1);
    });

    tl.to({}, { duration: 0.52 });

    // 3. Cheers & Merge
    tl.call(() => {
      setStatus('Cheers!');
      setPhase('merged');
      setKickNonce((n) => n + 1);
      setLogoDone(true);
    });

    tl.to({}, { duration: 0.45 });

    // 4. Upward gate wipe & Hero can rise-in
    tl.call(() => {
      setPhase('wiping');
      setEntered(true);
      getLenis()?.start();
      gsap.to(RIG, { intro: 1, duration: 1.5, ease: 'power3.out' });
    });

    if (gateRef.current) {
      tl.to(gateRef.current, {
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 0.85,
        ease: 'expo.inOut',
      });
    }

    tl.call(() => {
      setVisible(false);
    });

    return () => {
      tl.kill();
    };
  }, [ready, entered, setEntered, setLogoDone]);

  if (!visible) return null;

  const isClink = phase === 'clink';
  const isMerged = phase === 'merged' || phase === 'wiping';

  return (
    <div
      ref={gateRef}
      data-testid="preloader-gate"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f2ece1] text-[#16120e] select-none"
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
    >
      <div className="relative flex items-center justify-center h-44 w-72">
        {/* Starburst clink rays */}
        {isClink && (
          <svg
            viewBox="0 0 120 120"
            className="absolute -top-6 left-1/2 -translate-x-1/2 w-24 h-24 text-[#d23a22] pointer-events-none"
            aria-hidden="true"
          >
            {Array.from({ length: 10 }, (_, i) => {
              const a = (i / 10) * Math.PI * 2;
              const x1 = 60 + Math.cos(a) * 18;
              const y1 = 60 + Math.sin(a) * 18;
              const x2 = 60 + Math.cos(a) * (i % 2 === 0 ? 48 : 34);
              const y2 = 60 + Math.sin(a) * (i % 2 === 0 ? 48 : 34);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i % 2 === 0 ? '#d23a22' : '#e9a800'}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
        )}

        {/* Primary Red Kilnhouse Can */}
        <div
          className="transition-all duration-500 ease-out"
          style={{
            transform: isMerged
              ? 'translateX(0px) rotate(0deg) scale(1.08)'
              : isClink
                ? 'translateX(-12px) rotate(14deg) scale(1.02)'
                : 'translateX(-38px) rotate(-6deg)',
          }}
        >
          <KilnLogoSVG
            className="w-24 h-28 drop-shadow-md"
            brandColor="#8f2e1c"
            liquidLevel={liquidLevel}
            tiltDeg={isClink ? 14 : isMerged ? 0 : -6}
            tabOpenDeg={isClink || isMerged ? 24 : 0}
            showText={isMerged}
            kickNonce={kickNonce}
          />
        </div>

        {/* Twin Blue Lager Can that swings in for the clink and merges */}
        <div
          className="absolute transition-all duration-500 ease-out"
          style={{
            opacity: isMerged ? 0 : 1,
            transform: isMerged
              ? 'translateX(0px) rotate(0deg) scale(0.85)'
              : isClink
                ? 'translateX(26px) rotate(-14deg) scale(1.02)'
                : 'translateX(64px) rotate(8deg)',
          }}
        >
          <KilnLogoSVG
            className="w-24 h-28 drop-shadow-md"
            brandColor="#1d4ed8"
            liquidLevel={liquidLevel}
            tiltDeg={isClink ? -14 : 8}
            tabOpenDeg={isClink ? 24 : 0}
            showText={false}
            kickNonce={kickNonce}
          />
        </div>
      </div>

      {/* Percentage counter */}
      <div
        ref={pctRef}
        className="mt-4 font-logo text-4xl font-bold tracking-tight text-[#8f2e1c] tabular-nums"
      >
        0%
      </div>
      <div className="mt-1.5 text-xs font-medium tracking-wide text-[#5a4a3c]">
        {status}
      </div>
    </div>
  );
}
