import { useCallback, useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { BEERS, BeerProduct } from '../data/beers';
import { RANGE_BOXES, RIG, VIEW, wakeRenderer } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { formatINR } from '../utils/kilnhouse';

function PeekingCharacter({ beer, lifted }: { beer: BeerProduct; lifted: boolean }) {
  const bodyColors: Record<string, string> = {
    ember: '#7cb530',
    tide: '#88aa28',
    nightjar: '#3d1e0e',
    'golden-hour': '#d9b024',
    haze: '#e56f1e',
    kokum: '#3b092c',
  };
  const fill = bodyColors[beer.id] ?? '#7cb530';

  return (
    <svg
      viewBox="0 0 80 70"
      className="w-12 h-11 sm:w-16 sm:h-14 transition-transform duration-300 pointer-events-none select-none drop-shadow-md"
      style={{
        transform: lifted ? 'translateX(10px) translateY(-6px) scale(1.12)' : 'translateX(0px)',
      }}
      aria-hidden="true"
    >
      <circle cx="34" cy="38" r="24" fill={fill} />
      {/* Googly eyes */}
      <circle cx="28" cy="30" r="10.5" fill="#fff" stroke="#16120e" strokeWidth="2.4" />
      <circle cx="47" cy="30" r="11" fill="#fff" stroke="#16120e" strokeWidth="2.4" />
      <circle cx="30" cy="31" r="4.8" fill="#16120e" />
      <circle cx="49" cy="31" r="5" fill="#16120e" />
      <circle cx="28.5" cy="29" r="1.8" fill="#fff" />
      <circle cx="47.5" cy="29" r="1.8" fill="#fff" />
      {/* Rosy blush */}
      <ellipse cx="18" cy="41" rx="5" ry="3.2" fill="#ff7b93" opacity="0.82" />
      <ellipse cx="56" cy="41" rx="5" ry="3.2" fill="#ff7b93" opacity="0.82" />
      {/* Smile + tongue */}
      <path d="M 30 43 Q 38 54 46 43 Z" fill="#16120e" />
      <path d="M 34 46 Q 38 52 42 46 Z" fill="#ff6d88" />
    </svg>
  );
}

export function LineUpSection() {
  const hoveredCard = useKilnhouseStore((s) => s.hoveredCard);
  const openCard = useKilnhouseStore((s) => s.openCard);
  const setHoveredCard = useKilnhouseStore((s) => s.setHoveredCard);
  const tapCard = useKilnhouseStore((s) => s.tapCard);
  const closeCard = useKilnhouseStore((s) => s.closeCard);
  const launchFlyToken = useKilnhouseStore((s) => s.launchFlyToken);

  const sectionRef = useRef<HTMLElement>(null);
  const boxRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Measure every card's reserved can box relative to section-range so the 3D cans land right inside
  const measureBoxes = useCallback(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    const secTop = sec.getBoundingClientRect().top + window.scrollY;
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);

    RIG.rangeTop = secTop;
    RIG.rangeEnd = secTop + sec.offsetHeight;

    boxRefs.current.forEach((el, idx) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const docCenterY = r.top + window.scrollY + r.height * 0.5;
      const centerX = (r.left + r.width * 0.5) / vw - 0.5;
      // At scrollY == secTop, element's viewport Y is (docCenterY - secTop)
      const viewportYAtRangeTop = 0.5 - (docCenterY - secTop) / vh - 0.012;
      const scaleH = (r.height * 0.78) / vh;

      RANGE_BOXES[idx] = {
        x: centerX,
        y: viewportYAtRangeTop,
        s: scaleH,
        ready: true,
      };
    });
    wakeRenderer();
  }, []);

  useEffect(() => {
    measureBoxes();
    const ro = new ResizeObserver(() => measureBoxes());
    if (sectionRef.current) ro.observe(sectionRef.current);
    window.addEventListener('resize', measureBoxes);
    const t = window.setTimeout(measureBoxes, 300);

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCard();
    };
    window.addEventListener('keydown', onEsc);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureBoxes);
      window.removeEventListener('keydown', onEsc);
      window.clearTimeout(t);
    };
  }, [measureBoxes, closeCard]);

  // Close open card if user scrolls away from line-up
  useEffect(() => {
    const onScroll = () => {
      if (useKilnhouseStore.getState().openCard === null) return;
      if (Math.abs(VIEW.y - RIG.rangeTop) > VIEW.height * 0.9) {
        closeCard();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [closeCard]);

  const handleQuickAdd = (e: React.MouseEvent, beerIndex: number) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    launchFlyToken(beerIndex, {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    });
  };

  return (
    <section
      id="section-range"
      ref={sectionRef}
      data-testid="lineup-section"
      className="relative z-10 w-full min-h-[100svh] bg-[#f2e2d4] text-[#16120e] pt-24 sm:pt-28 pb-16 px-4 sm:px-8 flex flex-col justify-center"
    >
      {/* Header */}
      <div className="text-center mb-8 sm:mb-12">
        <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#16120e]/65 mb-2">
          (06) THE RANGE
        </div>
        <h2 className="leading-none flex items-baseline justify-center gap-3 flex-wrap">
          <span className="kiln-vtype font-black uppercase text-5xl sm:text-7xl tracking-tight">
            THE
          </span>
          <span className="font-serif-ed italic font-medium text-5xl sm:text-7xl">
            line-up
          </span>
        </h2>
        <p className="font-serif-ed italic text-base sm:text-xl text-[#16120e]/75 mt-2">
          Six cans. One brewery. Zero filler.
        </p>
      </div>

      {/* Six Product Cards: 6-col row on desktop, 2x3 grid on mobile */}
      <div className="w-full max-w-[1380px] mx-auto grid grid-cols-2 lg:grid-cols-6 gap-3.5 sm:gap-4">
        {BEERS.map((beer, idx) => {
          const isOpen = openCard === idx;
          const isHovered = hoveredCard === idx;
          const isDimmed = openCard !== null && !isOpen;

          return (
            <div
              key={beer.id}
              data-testid={`range-card-${beer.id}`}
              onMouseEnter={() => setHoveredCard(idx)}
              onMouseLeave={() => setHoveredCard(null)}
              onClick={() => tapCard(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  tapCard(idx);
                }
              }}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              aria-label={`${beer.name} — ${beer.style}, ${formatINR(beer.price)}. Click for details.`}
              className="relative rounded-2xl p-2.5 sm:p-3 transition-all duration-300 cursor-pointer select-none"
              style={{
                background: isOpen
                  ? `radial-gradient(circle at 50% 42%, ${beer.colors.bgWash} 0%, ${beer.colors.accent} 100%)`
                  : `radial-gradient(circle at 50% 45%, ${beer.colors.cardBg} 0%, ${beer.colors.cardEdge} 100%)`,
                transform: isOpen
                  ? 'translateY(-10px) scale(1.03)'
                  : isHovered
                    ? 'translateY(-6px)'
                    : 'translateY(0px)',
                opacity: isDimmed ? 0.55 : 1,
                boxShadow: isOpen
                  ? `0 22px 45px -10px ${beer.colors.accent}88`
                  : isHovered
                    ? '0 16px 32px rgba(22,18,14,0.22)'
                    : '0 8px 20px rgba(22,18,14,0.12)',
              }}
            >
              {/* Dashed inner frame matching screenshot 13-the-line-up.png */}
              <div
                className="relative w-full h-[270px] sm:h-[360px] rounded-xl border border-dashed p-3 flex flex-col justify-between"
                style={{
                  borderColor: isOpen ? 'rgba(22,18,14,0.28)' : 'rgba(255,255,255,0.28)',
                }}
              >
                {/* Top: Either Beer Name (closed) OR ABV/IBU/SERVE stats strip (open) */}
                {isOpen ? (
                  <div className="grid grid-cols-3 divide-x divide-[#16120e]/20 text-center text-[#16120e]">
                    <div className="px-1">
                      <div className="text-[9px] font-bold tracking-wider uppercase opacity-70">ABV</div>
                      <div className="font-display font-black text-sm sm:text-base">{beer.abv}</div>
                    </div>
                    <div className="px-1">
                      <div className="text-[9px] font-bold tracking-wider uppercase opacity-70">IBU</div>
                      <div className="font-display font-black text-sm sm:text-base">{beer.ibu}</div>
                    </div>
                    <div className="px-1">
                      <div className="text-[9px] font-bold tracking-wider uppercase opacity-70">SERVE</div>
                      <div className="font-display font-black text-sm sm:text-base">{beer.serveTemp}°C</div>
                    </div>
                  </div>
                ) : (
                  <div className="h-8 sm:h-10 flex items-center justify-center text-center font-display font-black uppercase text-base sm:text-xl tracking-tight leading-none text-white/80 whitespace-nowrap">
                    {beer.name}
                  </div>
                )}

                {/* Middle: Measured Can Box where the 3D WebGL can lands + Peeking Character */}
                <div
                  ref={(el) => {
                    boxRefs.current[idx] = el;
                  }}
                  className="relative flex-1 my-1.5 flex items-center justify-center"
                >
                  {/* Peeking playful fruit character positioned in right margin */}
                  <div className="absolute -right-4 sm:-right-6 top-1/2 -translate-y-1/2 z-0">
                    <PeekingCharacter beer={beer} lifted={isHovered || isOpen} />
                  </div>
                </div>

                {/* Bottom: Either Price + Plus circle (closed) OR full "Add · ₹250" pill (open) */}
                {isOpen ? (
                  <div className="relative z-30 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => handleQuickAdd(e, idx)}
                      className="w-full py-2.5 px-4 rounded-full bg-[#16120e] text-white font-display font-bold text-xs sm:text-sm tracking-wide hover:bg-black transition-colors cursor-pointer"
                    >
                      Add · {formatINR(beer.price)}
                    </button>
                  </div>
                ) : (
                  <div className="relative z-30 flex items-center justify-between text-white/85">
                    <span className="font-body font-semibold text-sm sm:text-base tabular-nums">
                      {formatINR(beer.price)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleQuickAdd(e, idx)}
                      aria-label={`Add ${beer.name} to cart`}
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/40 bg-black/20 hover:bg-white hover:text-[#16120e] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
