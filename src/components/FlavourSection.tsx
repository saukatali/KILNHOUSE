import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { generateSplatData } from '../utils/kilnhouse';
import { Stage } from './Stage';

export function FlavourSection() {
  const active = useDeferredValue(useKilnhouseStore((s) => s.active));
  const beer = BEERS[active];

  const [windSpeed, setWindSpeed] = useState('24.4');
  const wordRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const splats = useMemo(
    () => [
      generateSplatData(beer.index * 31 + 11),
      generateSplatData(beer.index * 31 + 23),
      generateSplatData(beer.index * 31 + 37),
    ],
    [beer.index]
  );

  useEffect(() => {
    let raf = 0;
    let lastUi = 0;
    const sync = (now: number) => {
      if (wordRef.current) {
        const shift = (RIG.orbit - 0.5) * -48;
        wordRef.current.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
      }
      if (barRef.current) {
        const pct = Math.min(100, (RIG.wind / 3.6) * 100);
        barRef.current.style.width = `${pct.toFixed(1)}%`;
      }
      if (now - lastUi > 90) {
        lastUi = now;
        const jitter = Math.sin(now * 0.008) * 0.7;
        const val = Math.max(12.0, RIG.wind * 24.4 + jitter);
        setWindSpeed(val.toFixed(1));
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tastesSummary = beer.tastingNotes.map((n) => n.title.toLowerCase()).join(', ');

  return (
    <Stage
      id="section-flavour"
      heightClass="h-[230svh]"
      back={
        <div className="relative w-full h-full bg-[#f2e2d4] flex items-center justify-center overflow-hidden">
          {/* Giant screen-print textured FLAVOUR behind the 3D can */}
          <div ref={wordRef} className="will-change-transform select-none">
            <span
              className="kiln-vtype kiln-ink-texture font-black uppercase tracking-tighter whitespace-nowrap"
              style={{
                fontSize: 'clamp(5.2rem, 22vw, 21rem)',
                color: beer.colors.accent,
                lineHeight: 0.85,
              }}
            >
              FLAVOUR
            </span>
          </div>
        </div>
      }
      front={
        <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 pt-24 pb-7 text-[#16120e]">
          {/* Top row: section tag left + TASTES like panel right */}
          <div className="flex items-start justify-between gap-4">
            <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#16120e]/70">
              (03) ON THE PALATE
            </div>

            <div className="hidden sm:block max-w-[260px] text-left">
              <h2 className="leading-none mb-2">
                <span className="font-display font-black uppercase text-2xl tracking-tight">
                  TASTES{' '}
                </span>
                <span className="font-serif-ed italic font-normal text-3xl">like</span>
              </h2>
              <p className="text-xs leading-relaxed text-[#16120e]/85 mb-2">
                {tastesSummary}. Built to be crushed cold, but it rewards a slow sip too.
              </p>
              <div
                className="font-serif-ed italic font-semibold text-base"
                style={{ color: beer.colors.accent }}
              >
                pour at {beer.serveTemp}°C →
              </div>
            </div>
          </div>

          {/* Three procedural ink-splat tasting note badges positioned around the can */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {beer.tastingNotes.map((note, idx) => {
              const positions = [
                'left-[2%] sm:left-[3%] top-[18%] sm:top-[16%]',
                'left-[4%] sm:left-[6%] bottom-[12%] sm:bottom-[6%]',
                'right-[3%] sm:right-[5%] bottom-[14%] sm:bottom-[7%]',
              ];
              return (
                <div
                  key={note.title}
                  className={`absolute ${positions[idx]} w-36 h-36 sm:w-52 sm:h-52 flex items-center justify-center`}
                >
                  <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full" aria-hidden="true">
                    <path d={splats[idx].path} fill={note.color} />
                    {splats[idx].drops.map((d, dIdx) => (
                      <circle key={dIdx} cx={d.cx} cy={d.cy} r={d.r} fill={note.color} />
                    ))}
                  </svg>
                  <div
                    className="relative z-10 text-center px-5 max-w-[140px]"
                    style={{ color: note.textColor }}
                  >
                    <div className="font-display font-black uppercase text-xs sm:text-sm leading-tight tracking-tight mb-1">
                      {note.title}
                    </div>
                    <div className="text-[9px] sm:text-[11px] leading-tight opacity-90">
                      {note.text}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom-center dynamic wind speed gauge driven by scroll velocity */}
          <div className="mx-auto flex flex-col items-center gap-1.5">
            <div className="flex items-baseline gap-3">
              <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.16em] uppercase text-[#16120e]/75">
                WIND SPEED
              </span>
              <span
                data-testid="wind-speed-value"
                className="font-display font-black text-3xl sm:text-5xl leading-none tabular-nums"
                style={{ color: beer.colors.accent }}
              >
                {windSpeed}
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.16em] uppercase text-[#16120e]/75">
                {beer.windUnit} / SEC
              </span>
            </div>
            <div className="w-56 sm:w-72 h-[2px] bg-[#16120e]/15 rounded-full overflow-hidden">
              <div
                ref={barRef}
                className="h-full rounded-full transition-[width] duration-75"
                style={{ width: '38%', backgroundColor: beer.colors.accent }}
              />
            </div>
          </div>
        </div>
      }
    />
  );
}
