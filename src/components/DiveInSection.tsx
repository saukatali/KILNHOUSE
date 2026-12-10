import { useDeferredValue, useEffect, useRef } from 'react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { clamp01 } from '../utils/kilnhouse';
import { Stage } from './Stage';

export function DiveInSection() {
  const active = useDeferredValue(useKilnhouseStore((s) => s.active));
  const beer = BEERS[active];

  const copyRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      const dive = RIG.dive;
      const deep = RIG.deep;
      const copyOp = clamp01((dive - 0.55) / 0.35) * clamp01(1 - RIG.spot * 1.6);
      const hintOp = clamp01(1 - dive * 2.4);

      if (copyRef.current) {
        copyRef.current.style.opacity = copyOp.toFixed(3);
        copyRef.current.style.transform = `translate3d(0, ${(1 - copyOp) * 28}px, 0)`;
      }
      if (hintRef.current) {
        hintRef.current.style.opacity = hintOp.toFixed(3);
      }
      if (bgRef.current) {
        bgRef.current.style.opacity = clamp01(1 - deep * 0.65).toFixed(3);
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Stage
      id="section-dive"
      heightClass="h-[280svh]"
      back={
        <div
          ref={bgRef}
          className="relative w-full h-full flex flex-col items-center justify-center bg-[#f2ece1]"
        >
          {/* Giant DIVE + italic in. sits behind the beer can & liquid */}
          <div className="flex flex-col items-center justify-center leading-none select-none -mt-6">
            <span
              className="kiln-vtype kiln-ink-texture font-black uppercase tracking-tighter"
              style={{
                fontSize: 'clamp(6rem, 24vw, 22rem)',
                color: beer.colors.accent,
                lineHeight: 0.84,
              }}
            >
              DIVE
            </span>
            <span
              className="font-serif-ed italic font-semibold -mt-4 sm:-mt-8"
              style={{
                fontSize: 'clamp(4.5rem, 15vw, 13.5rem)',
                color: '#16120e',
                lineHeight: 0.9,
              }}
            >
              in.
            </span>
          </div>
        </div>
      }
      front={
        <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 pt-24 pb-10">
          {/* Top-left section badge */}
          <div>
            <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#f5efe4]/90 text-[#16120e] text-[11px] font-bold tracking-[0.14em] uppercase shadow-sm">
              (01) DIVE IN
            </span>
          </div>

          {/* Left underwater editorial copy (fades in once submerged) */}
          <div
            ref={copyRef}
            className="my-auto max-w-md text-[#fcf6ec]"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          >
            <p className="font-serif-ed italic text-base sm:text-xl text-[#fdecd4]/95 mb-2.5">
              unfiltered · unpasteurised · alive —
            </p>
            <h2 className="font-display font-black uppercase text-4xl sm:text-5xl leading-[0.94] tracking-tight">
              TANK TO FRIDGE
            </h2>
            <p className="font-serif-ed italic font-semibold text-3xl sm:text-5xl leading-[1.02] text-[#fff6ea] mb-5">
              in days, not months
            </p>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#fff5e8]/90 max-w-sm">
              We brew small, can it the day it&apos;s ready and send it out within the week. Nothing
              filtered out, nothing cooked off. Open a can of {beer.name.charAt(0) + beer.name.slice(1).toLowerCase()} and
              it tastes the way it did in our tanks.
            </p>
          </div>

          {/* Bottom scroll hint with dripping line */}
          <div ref={hintRef} className="flex flex-col items-center gap-2 text-[#16120e]/70">
            <span className="font-serif-ed italic text-xs sm:text-sm">
              keep going, it&apos;s rising
            </span>
            <div className="w-[2px] h-9 bg-[#16120e]/20 rounded-full overflow-hidden">
              <div
                className="w-full h-1/2 rounded-full animate-kiln-drip"
                style={{ backgroundColor: beer.colors.accent }}
              />
            </div>
          </div>
        </div>
      }
    />
  );
}
