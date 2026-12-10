import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { computePourMetrics } from '../utils/kilnhouse';
import { Stage } from './Stage';

const POUR_STEPS = [
  { num: '01', text: 'Tilt the glass to 45°' },
  { num: '02', text: 'Pour hard down the side' },
  { num: '03', text: 'Straighten up for the head' },
];

export function PerfectPourSection() {
  const active = useDeferredValue(useKilnhouseStore((s) => s.active));
  const beer = BEERS[active];

  const [metrics, setMetrics] = useState(() => computePourMetrics(0));
  const lastPourRef = useRef(-1);
  const counterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      const p = RIG.pour;
      const g = RIG.glass;
      if (counterRef.current) {
        const yPct = (1 - Math.min(1, g * 1.15)) * 100;
        counterRef.current.style.transform = `translate3d(0, ${yPct.toFixed(1)}%, 0)`;
      }
      const q = Math.round(p * 120);
      if (q !== lastPourRef.current) {
        lastPourRef.current = q;
        setMetrics(computePourMetrics(p));
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Stage
      id="section-pour"
      heightClass="h-[300svh]"
      back={
        <div
          className="relative w-full h-full overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 60% 44%, #9c4a1e 0%, #5b280e 48%, #2c1206 100%)',
          }}
        >
          {/* Slanting warm taproom window light shafts */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(112deg, transparent 0 90px, rgba(255,212,154,0.3) 90px 145px, transparent 145px 240px)',
            }}
          />

          {/* Soft warm bar-light bokeh circles */}
          <div className="absolute top-[10%] left-[14%] w-24 h-24 rounded-full bg-[#ffba72]/20 blur-md" />
          <div className="absolute top-[6%] right-[18%] w-32 h-32 rounded-full bg-[#ffad5e]/20 blur-lg" />
          <div className="absolute top-[22%] left-[38%] w-16 h-16 rounded-full bg-[#ffd294]/18 blur-sm" />
          <div className="absolute top-[30%] right-[10%] w-28 h-28 rounded-full bg-[#ffaa5c]/16 blur-md" />
          <div className="absolute top-[4%] right-[3%] w-16 h-16 rounded-full bg-[#ffca88]/22 blur-sm" />

          {/* Giant outlined POUR behind the glass & can */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none -mt-8">
            <span
              className="font-display font-black uppercase tracking-tighter whitespace-nowrap"
              style={{
                fontSize: 'clamp(6.5rem, 26vw, 24rem)',
                color: 'transparent',
                WebkitTextStroke: '1.5px rgba(255, 224, 186, 0.22)',
                fontVariationSettings: `'wght' 900, 'wdth' ${Math.round(84 + metrics.fill * 34)}`,
              }}
            >
              POUR
            </span>
          </div>

          {/* Polished wooden taproom countertop rising from the bottom */}
          <div
            ref={counterRef}
            className="absolute inset-x-0 bottom-0 h-[16svh] border-t border-[#d4965a]/40"
            style={{
              background:
                'linear-gradient(180deg, #6b3516 0%, #48200c 52%, #2c1205 100%)',
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(255,205,148,0.06) 0 2px, transparent 2px 14px), linear-gradient(180deg, #6b3516 0%, #48200c 55%, #2b1104 100%)',
            }}
          />
        </div>
      }
      front={
        <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 pt-24 pb-8 text-[#fff6ea]">
          <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#ffd9b5]/75">
            (05) THE PERFECT POUR
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 w-full my-auto">
            {/* Left: POUR IT LIKE you mean it + 3 interactive highlighted steps */}
            <div className="max-w-xs sm:max-w-sm">
              <h2 className="font-display font-black uppercase text-4xl sm:text-5xl leading-[0.94] tracking-tight">
                POUR IT LIKE
              </h2>
              <p className="font-serif-ed italic font-semibold text-4xl sm:text-5xl leading-[1.02] text-[#fff6ea] mb-7">
                you mean it
              </p>

              <ol className="space-y-3">
                {POUR_STEPS.map((st, idx) => {
                  const isAct = idx <= metrics.activeStep;
                  return (
                    <li
                      key={st.num}
                      className="flex items-center gap-3.5 pb-3 border-b transition-opacity duration-300"
                      style={{
                        borderColor: isAct ? 'rgba(255,212,165,0.34)' : 'rgba(255,212,165,0.12)',
                        opacity: isAct ? 1 : 0.42,
                      }}
                    >
                      <span className="font-mono text-xs font-bold text-[#f49b56]">{st.num}</span>
                      <span className="text-sm sm:text-base font-medium text-[#fff6ea]">
                        {st.text}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Right: Vertical Fill Meter + FILL % + HEAD cm + Beer Pour Note */}
            <div className="flex items-end gap-4 self-end pb-4 sm:pb-6">
              {/* Vertical gauge */}
              <div className="w-2.5 h-36 sm:h-44 rounded-full border border-[#ffcca0]/35 bg-black/25 p-0.5 flex flex-col justify-end overflow-hidden">
                <div
                  className="w-full rounded-full transition-all duration-100"
                  style={{
                    height: `${Math.max(4, metrics.fillPercent)}%`,
                    background: `linear-gradient(180deg, ${beer.colors.foam} 0%, ${beer.colors.accent} 24%, ${beer.colors.liquid} 100%)`,
                  }}
                />
              </div>

              <div className="text-left">
                <div className="mb-3">
                  <div className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#ffd9b5]/65">
                    FILL
                  </div>
                  <div
                    data-testid="pour-fill-value"
                    className="font-display font-black text-4xl sm:text-6xl leading-none tabular-nums"
                  >
                    {metrics.fillPercent}
                    <span className="text-xl sm:text-2xl text-[#f4a266] ml-0.5">%</span>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#ffd9b5]/65">
                    HEAD
                  </div>
                  <div className="font-display font-black text-3xl sm:text-5xl leading-none tabular-nums">
                    {metrics.headCm.toFixed(1)}
                    <span className="text-lg sm:text-xl text-[#f4a266] ml-1">cm</span>
                  </div>
                </div>

                <p className="font-serif-ed italic text-sm sm:text-base text-[#f6c58f]">
                  {beer.pourNote}
                </p>
              </div>
            </div>
          </div>

          <div className="h-6 sm:h-10" />
        </div>
      }
    />
  );
}
