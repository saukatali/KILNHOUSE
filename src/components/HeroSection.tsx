import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { BEERS, BeerProduct } from '../data/beers';
import { RIG, SLIDER_STATE, wakeRenderer } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { formatINR, mulberry32, shortestStep } from '../utils/kilnhouse';

function HeroPaintBackdrop({ beer }: { beer: BeerProduct }) {
  const droplets = useMemo(() => {
    const rand = mulberry32(beer.index * 131 + 19);
    return Array.from({ length: 42 }, (_, i) => ({
      cx: 120 + rand() * 1160,
      cy: 110 + rand() * 580,
      r: 3 + rand() * 10,
      rx: i % 5 === 0 ? 14 + rand() * 20 : 0,
      rot: -25 + rand() * 20,
      primary: rand() > 0.4,
    }));
  }, [beer.index]);

  return (
    <svg
      viewBox="0 0 1400 800"
      className="w-[92vw] max-w-[1260px] h-auto select-none pointer-events-none overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id={`brush-rough-${beer.id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.025 0.08" numOctaves="3" seed={beer.index + 7} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={`brush-text-${beer.id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.14" numOctaves="2" seed={beer.index + 21} result="txtNoise" />
          <feDisplacementMap in="SourceGraphic" in2="txtNoise" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>

      {/* 4 layered rough diagonal brush swipes behind the beer name */}
      <g filter={`url(#brush-rough-${beer.id})`} transform="rotate(-8 700 400)">
        <path
          d="M 170 480 Q 480 435 760 448 T 1240 375 L 1220 465 Q 840 535 520 520 T 205 568 Z"
          fill={beer.colors.swipeSecondary}
          opacity="0.88"
        />
        <path
          d="M 140 355 Q 470 300 790 325 T 1265 268 L 1245 360 Q 860 405 510 412 T 158 465 Z"
          fill={beer.colors.swipePrimary}
        />
        <path
          d="M 190 422 Q 530 375 860 392 T 1210 342"
          fill="none"
          stroke="#fff6ee"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.62"
        />
        <path
          d="M 240 495 Q 610 450 930 462 T 1180 415"
          fill="none"
          stroke="#fff6ee"
          strokeWidth="7"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>

      {/* Paint spatter droplets */}
      <g>
        {droplets.map((d, idx) =>
          d.rx > 0 ? (
            <ellipse
              key={idx}
              cx={d.cx}
              cy={d.cy}
              rx={d.rx}
              ry={d.r * 0.42}
              transform={`rotate(${d.rot} ${d.cx} ${d.cy})`}
              fill={d.primary ? beer.colors.swipePrimary : beer.colors.swipeSecondary}
              opacity="0.85"
            />
          ) : (
            <circle
              key={idx}
              cx={d.cx}
              cy={d.cy}
              r={d.r}
              fill={d.primary ? beer.colors.swipePrimary : beer.colors.swipeSecondary}
              opacity="0.82"
            />
          )
        )}
      </g>
    </svg>
  );
}

export function HeroSection() {
  const active = useKilnhouseStore((s) => s.active);
  const dir = useKilnhouseStore((s) => s.dir);
  const setActive = useKilnhouseStore((s) => s.setActive);
  const next = useKilnhouseStore((s) => s.next);
  const launchFlyToken = useKilnhouseStore((s) => s.launchFlyToken);

  const [prevBgIdx, setPrevBgIdx] = useState(0);
  const [fadeT, setFadeT] = useState(1);
  const prevActiveRef = useRef(0);
  const touchStartX = useRef<number | null>(null);
  const wheelLockRef = useRef(0);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const beer = BEERS[active];
  const prevBeer = BEERS[prevBgIdx];

  // Choreographed 3D can hand-off & backdrop cross-fade when active beer changes
  useEffect(() => {
    const prevIdx = prevActiveRef.current;
    if (prevIdx === active) return;

    const step = shortestStep(prevIdx, active, BEERS.length);
    const d: 1 | -1 = step >= 0 ? 1 : -1;

    setPrevBgIdx(prevIdx);
    setFadeT(0);
    const fadeRaf = requestAnimationFrame(() => setFadeT(1));

    // Animate outgoing & incoming 3D cans via SLIDER_STATE
    const oldSlot = SLIDER_STATE.cans[prevIdx];
    const newSlot = SLIDER_STATE.cans[active];
    oldSlot.side = (d * -1) as 1 | -1;
    gsap.killTweensOf(oldSlot);
    gsap.to(oldSlot, { off: 1, duration: 0.65, ease: 'power3.in', onUpdate: wakeRenderer });

    newSlot.side = d;
    newSlot.off = 1;
    gsap.killTweensOf(newSlot);
    gsap.to(newSlot, {
      off: 0,
      duration: 1.05,
      delay: 0.22,
      ease: 'power4.out',
      onUpdate: wakeRenderer,
    });

    // Garnish blow-out / blow-in hand-off
    const nowSec = performance.now() / 1000;
    SLIDER_STATE.garnishPrevBeer = prevIdx;
    SLIDER_STATE.garnishDir = d;
    SLIDER_STATE.garnishLeaveStart = nowSec;
    SLIDER_STATE.garnishArriveStart = nowSec;

    prevActiveRef.current = active;
    wakeRenderer();

    return () => cancelAnimationFrame(fadeRaf);
  }, [active]);

  // Keyboard arrow navigation while hero is on screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (RIG.story > 0.2) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        next(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next]);

  // Horizontal trackpad wheel switching while hero is visible
  const onWheel = (e: React.WheelEvent) => {
    if (RIG.story > 0.15) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 36) {
      const now = performance.now();
      if (now - wheelLockRef.current < 700) return;
      wheelLockRef.current = now;
      next(e.deltaX > 0 ? 1 : -1);
    }
  };

  // Touch swipe support on mobile
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 45) {
      next(dx < 0 ? 1 : -1);
    }
  };

  const handleAdd = () => {
    const rect = addBtnRef.current?.getBoundingClientRect() ?? {
      left: window.innerWidth - 160,
      top: window.innerHeight - 90,
      width: 120,
      height: 48,
    };
    launchFlyToken(active, {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    });
  };

  return (
    <section
      id="section-hero"
      data-testid="hero-section"
      data-active-beer={beer.id}
      onWheel={onWheel}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative w-full h-[100svh] overflow-hidden select-none"
    >
      {/* Layer 1: Cross-fading color-washed backdrops (opacity only for zero jank) */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background: `radial-gradient(circle at 50% 48%, #ffffff 0%, #fcf7f0 24%, ${prevBeer.colors.bgWash} 100%)`,
        }}
      />
      <div
        key={beer.id}
        className="absolute inset-0 z-0 transition-opacity duration-700 ease-out"
        style={{
          opacity: fadeT,
          background: `radial-gradient(circle at 50% 48%, #ffffff 0%, #fcf7f0 24%, ${beer.colors.bgWash} 100%)`,
        }}
      />

      {/* Layer 2 (z-10, BEHIND 3D Can): Paint swipes + Huge brushed Sedgwick Ave Display beer name */}
      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none overflow-hidden">
        <div
          key={`paint-${beer.id}`}
          className="relative flex items-center justify-center w-full -translate-y-12 sm:translate-y-0 transition-all duration-700"
          style={{
            animation: 'none',
          }}
        >
          <HeroPaintBackdrop beer={beer} />

          {/* Oversized hand-painted black beer name behind can */}
          <h1
            className="absolute font-brush text-[#14100d] uppercase tracking-tight leading-[0.88] text-center whitespace-nowrap select-none"
            style={{
              fontSize:
                beer.name.length > 8
                  ? 'clamp(3.8rem, 12.6vw, 12rem)'
                  : 'clamp(5.2rem, 18.2vw, 16.4rem)',
              transform: `rotate(-7deg) translateX(${dir * 0}px)`,
              textShadow: '0 4px 18px rgba(0,0,0,0.08)',
              filter: `url(#brush-text-${beer.id})`,
            }}
          >
            {beer.name}
          </h1>
        </div>
      </div>

      {/* Layer 4 (z-30, IN FRONT of 3D Can): Arrows, Product Info, Pager & Buy Controls */}
      <div className="relative z-30 w-full h-full flex flex-col justify-between px-5 sm:px-9 pt-20 pb-6 sm:pb-8 pointer-events-none">
        {/* Top mobile pager spacer */}
        <div className="flex sm:hidden justify-center pt-1 pointer-events-auto">
          <div className="flex items-center gap-2">
            {BEERS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Select ${b.name}`}
                className="h-2 rounded-full transition-all duration-300 cursor-pointer"
                style={{
                  width: i === active ? 24 : 7,
                  backgroundColor: beer.colors.accent,
                  opacity: i === active ? 1 : 0.35,
                }}
              />
            ))}
          </div>
        </div>

        {/* Middle: Left & Right Slider Arrows */}
        <div className="my-auto flex items-center justify-between w-full">
          <button
            type="button"
            onClick={() => next(-1)}
            aria-label="Previous beer"
            className="pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer bg-white/35 hover:bg-white/60"
            style={{
              borderColor: `${beer.colors.accent}66`,
              color: beer.colors.deep,
            }}
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={() => next(1)}
            aria-label="Next beer"
            className="pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer bg-white/35 hover:bg-white/60"
            style={{
              borderColor: `${beer.colors.accent}66`,
              color: beer.colors.deep,
            }}
          >
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Bottom bar: Info left, Pager center, Price + CTA right */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-end gap-4 w-full">
          {/* Bottom-Left: Number chip, Italic style, Blurb, Specs */}
          <div className="pointer-events-auto max-w-sm">
            <div className="flex items-center gap-2.5 mb-1.5">
              <span
                className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white tabular-nums"
                style={{ backgroundColor: beer.colors.accent }}
              >
                {beer.number}
              </span>
              <span
                className="font-serif-ed italic font-medium text-xl sm:text-2xl leading-none"
                style={{ color: beer.colors.deep }}
              >
                {beer.style}
              </span>
            </div>
            <p
              className="hidden sm:block text-[13px] leading-snug mb-2.5 font-medium"
              style={{ color: `${beer.colors.deep}dd` }}
            >
              {beer.blurb}
            </p>
            <div
              className="text-[11px] font-bold tracking-[0.12em] uppercase tabular-nums"
              style={{ color: beer.colors.deep }}
            >
              {beer.abv} ABV · {beer.ibu} IBU · {beer.volume.toUpperCase()}
            </div>
          </div>

          {/* Bottom-Center: Desktop Pager Dots + 01 / 06 */}
          <div className="hidden sm:flex flex-col items-center gap-2 pointer-events-auto pb-1">
            <div className="flex items-center gap-2">
              {BEERS.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Select ${b.name}`}
                  className="h-2 rounded-full transition-all duration-300 cursor-pointer"
                  style={{
                    width: i === active ? 28 : 7,
                    backgroundColor: beer.colors.accent,
                    opacity: i === active ? 1 : 0.35,
                  }}
                />
              ))}
            </div>
            <div
              className="text-[11px] font-mono font-semibold tracking-widest tabular-nums"
              style={{ color: beer.colors.deep }}
            >
              {beer.number} <span className="opacity-45">/ 06</span>
            </div>
          </div>

          {/* Bottom-Right: Price & ADD TO CART + */}
          <div className="pointer-events-auto flex items-center justify-between sm:justify-end gap-4">
            <span
              className="font-display font-black text-3xl sm:text-4xl tracking-tight tabular-nums"
              style={{ color: beer.colors.accent }}
            >
              {formatINR(beer.price)}
            </span>
            <button
              ref={addBtnRef}
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full text-white font-display font-extrabold text-xs sm:text-sm tracking-wider uppercase shadow-lg transition-transform duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: beer.colors.accent }}
            >
              <span>ADD TO CART</span>
              <Plus className="w-4 h-4 stroke-[2.8]" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
