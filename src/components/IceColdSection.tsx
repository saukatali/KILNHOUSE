import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { clamp01, lerp } from '../utils/kilnhouse';
import { Stage } from './Stage';

export function IceColdSection() {
  const active = useDeferredValue(useKilnhouseStore((s) => s.active));
  const beer = BEERS[active];

  const roomRef = useRef<HTMLDivElement>(null);
  const row1Ref = useRef<HTMLDivElement>(null);
  const row2Ref = useRef<HTMLDivElement>(null);
  const [tempVal, setTempVal] = useState(24);
  const lastTempRef = useRef(24);

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      const frost = clamp01(RIG.frost);
      const fizz = clamp01(RIG.fizz);

      // Circular icy-blue cold room expanding from the center can
      if (roomRef.current) {
        const radiusPct = 18 + frost * 92;
        roomRef.current.style.clipPath = `circle(${radiusPct.toFixed(1)}% at 50% 50%)`;
      }

      // Opposite-scrolling marquee rows
      const shift = (fizz - 0.5) * 380;
      if (row1Ref.current) {
        row1Ref.current.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
      }
      if (row2Ref.current) {
        row2Ref.current.style.transform = `translate3d(${(-shift).toFixed(1)}px, 0, 0)`;
      }

      // Countdown from 24°C down to the selected beer's serving temperature
      const currentTemp = Math.round(lerp(24, beer.serveTemp, clamp01(frost * 0.7 + fizz * 0.55)));
      if (currentTemp !== lastTempRef.current) {
        lastTempRef.current = currentTemp;
        setTempVal(currentTemp);
      }

      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [beer.serveTemp]);

  return (
    <Stage
      id="section-chill"
      heightClass="h-[220svh]"
      back={
        <div className="relative w-full h-full bg-[#f2e2d4] overflow-hidden">
          {/* Expanding icy blue cold-room backdrop */}
          <div
            ref={roomRef}
            className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, #9cb8d1 0%, #6d90b2 42%, #4c6d8e 100%)',
              clipPath: 'circle(75% at 50% 50%)',
            }}
          >
            {/* Subtle frost crystal speckle overlay */}
            <div
              className="absolute inset-0 opacity-35 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), radial-gradient(rgba(220,242,255,0.65) 1.5px, transparent 1.5px)',
                backgroundSize: '42px 42px, 74px 74px',
                backgroundPosition: '0 0, 18px 26px',
              }}
            />

            {/* Two-row opposite-sliding marquee behind the beaded 3D can */}
            <div className="relative z-10 w-full flex flex-col gap-2 sm:gap-4 select-none pointer-events-none">
              <div
                ref={row1Ref}
                className="flex items-center justify-center gap-8 whitespace-nowrap will-change-transform"
                style={{ color: beer.colors.accent }}
              >
                {[0, 1, 2].map((k) => (
                  <div key={k} className="flex items-center gap-8">
                    <span className="font-display font-black uppercase text-6xl sm:text-[118px] leading-none tracking-tight">
                      CRACK
                    </span>
                    <span className="text-4xl sm:text-7xl">✦</span>
                    <span className="font-display font-black uppercase text-6xl sm:text-[118px] leading-none tracking-tight">
                      POUR
                    </span>
                    <span className="text-4xl sm:text-7xl">✦</span>
                    <span className="font-serif-ed italic font-medium text-6xl sm:text-[118px] leading-none">
                      repeat
                    </span>
                    <span className="text-4xl sm:text-7xl">✦</span>
                  </div>
                ))}
              </div>

              <div
                ref={row2Ref}
                className="flex items-center justify-center gap-8 whitespace-nowrap text-[#f2ece1] will-change-transform"
              >
                {[0, 1, 2].map((k) => (
                  <div key={k} className="flex items-center gap-8">
                    <span className="font-display font-black uppercase text-6xl sm:text-[118px] leading-none tracking-tight">
                      ICE
                    </span>
                    <span className="font-serif-ed italic font-medium text-6xl sm:text-[118px] leading-none">
                      cold
                    </span>
                    <span className="text-4xl sm:text-7xl">✦</span>
                    <span className="font-display font-black uppercase text-6xl sm:text-[118px] leading-none tracking-tight">
                      {beer.name}
                    </span>
                    <span className="text-4xl sm:text-7xl">✦</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      }
      front={
        <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 pt-24 pb-8 text-[#f5efe4]">
          <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/80">
            (04) SERVED ICE COLD
          </div>

          <div className="flex items-end justify-between gap-4 w-full">
            {/* Bottom-left giant temperature countdown */}
            <div className="flex items-start leading-none">
              <span
                data-testid="serve-temp-value"
                className="font-display font-black text-7xl sm:text-[112px] tracking-tighter text-[#f5efe4] tabular-nums"
              >
                {tempVal}
              </span>
              <span
                className="font-display font-black text-2xl sm:text-4xl mt-2 ml-1"
                style={{ color: beer.colors.accent }}
              >
                °C
              </span>
            </div>

            {/* Bottom-right cold-conditioned editorial copy */}
            <div className="max-w-[260px] sm:max-w-xs text-left">
              <h2 className="font-display font-black uppercase text-lg sm:text-2xl leading-tight tracking-tight text-white">
                COLD-CONDITIONED.
              </h2>
              <p className="font-serif-ed italic font-semibold text-2xl sm:text-3xl leading-none text-white mb-2.5">
                Never rushed.
              </p>
              <p className="text-xs sm:text-[13px] leading-relaxed text-white/85">
                Every batch rests at near-freezing for three weeks before it is canned, so it stays
                bright, crisp and fizzy from the first sip to the last.
              </p>
            </div>
          </div>
        </div>
      }
    />
  );
}
