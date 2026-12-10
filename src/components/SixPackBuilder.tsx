import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { BEERS, BeerProduct } from '../data/beers';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { getLabelCanvas, paintCanLabelTexture } from '../three/labelPainter';
import { clamp, formatINR, packPrice } from '../utils/kilnhouse';

interface PackedItem {
  key: number;
  beerIndex: number;
  slot: number;
}

/**
 * Renders a crisp cylindrical foreshortened beer can image using the real painted CanvasTexture.
 */
function MiniCanVisual({ beer, className = 'w-14 h-28' }: { beer: BeerProduct; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    // Ensure label exists even if user jumped straight down
    paintCanLabelTexture(beer, 4);
    const src = getLabelCanvas(beer.id);

    const w = 112;
    const h = 216;
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // Metallic top shoulder & lid rim
    const topGrad = ctx.createLinearGradient(14, 0, w - 14, 0);
    topGrad.addColorStop(0, '#444');
    topGrad.addColorStop(0.25, '#f2f2f2');
    topGrad.addColorStop(0.5, beer.colors.lid);
    topGrad.addColorStop(0.78, '#ffffff');
    topGrad.addColorStop(1, '#3d3d3d');

    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(22, 6);
    ctx.lineTo(w - 22, 6);
    ctx.quadraticCurveTo(w - 10, 12, w - 8, 28);
    ctx.lineTo(8, 28);
    ctx.quadraticCurveTo(10, 12, 22, 6);
    ctx.closePath();
    ctx.fill();

    // Rolled lip highlight
    ctx.fillStyle = '#e5e5e5';
    ctx.beginPath();
    ctx.ellipse(w / 2, 7, (w - 44) / 2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Bottom metallic chine
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.roundRect(12, h - 22, w - 24, 18, 8);
    ctx.fill();

    // Cylindrical arcsine foreshortened label body
    const bodyTop = 26;
    const bodyH = h - 44;
    if (src) {
      const sw = src.width;
      const sh = src.height;
      for (let x = 8; x < w - 8; x++) {
        const nx = ((x - 8) / (w - 16)) * 2 - 1;
        const u = 0.5 + (Math.asin(clamp(nx, -0.99, 0.99)) / Math.PI) * 0.44;
        const sx = Math.floor(u * sw);
        ctx.drawImage(src, sx, 0, 2, sh, x, bodyTop, 1, bodyH);
      }
    } else {
      ctx.fillStyle = beer.colors.can;
      ctx.fillRect(8, bodyTop, w - 16, bodyH);
    }

    // Studio cylinder lighting & specular strip
    const shade = ctx.createLinearGradient(8, 0, w - 8, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.52)');
    shade.addColorStop(0.18, 'rgba(255,255,255,0.22)');
    shade.addColorStop(0.32, 'rgba(255,255,255,0.04)');
    shade.addColorStop(0.74, 'rgba(255,255,255,0.16)');
    shade.addColorStop(0.88, 'rgba(0,0,0,0.22)');
    shade.addColorStop(1, 'rgba(0,0,0,0.56)');
    ctx.fillStyle = shade;
    ctx.fillRect(8, bodyTop, w - 16, bodyH);
  }, [beer]);

  return <canvas ref={ref} className={`${className} drop-shadow-[0_10px_14px_rgba(0,0,0,0.45)]`} />;
}

export function SixPackBuilder() {
  const launchFlyToken = useKilnhouseStore((s) => s.launchFlyToken);
  const showToast = useKilnhouseStore((s) => s.showToast);
  const active = useKilnhouseStore((s) => s.active);

  const [items, setItems] = useState<PackedItem[]>([]);
  const [shaking, setShaking] = useState(false);
  const [hopping, setHopping] = useState(false);
  const [packedDone, setPackedDone] = useState(false);
  const [dragBeerIdx, setDragBeerIdx] = useState<number | null>(null);
  const [dragOverCarrier, setDragOverCarrier] = useState(false);

  const seqRef = useRef(1);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const beerAccent = BEERS[active].colors.accent;

  const triggerShake = () => {
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    window.setTimeout(() => setShaking(false), 480);
  };

  const addCan = (beerIndex: number) => {
    setPackedDone(false);
    setItems((prev) => {
      if (prev.length >= 6) {
        triggerShake();
        return prev;
      }
      const usedSlots = new Set(prev.map((it) => it.slot));
      let freeSlot = 0;
      while (usedSlots.has(freeSlot) && freeSlot < 6) freeSlot++;
      return [...prev, { key: ++seqRef.current, beerIndex, slot: freeSlot }];
    });
  };

  const removeSlot = (slot: number) => {
    setPackedDone(false);
    setItems((prev) => prev.filter((it) => it.slot !== slot));
  };

  const handleOneOfEach = () => {
    setPackedDone(false);
    setItems((prev) => {
      if (prev.length >= 6) {
        return BEERS.map((_, i) => ({ key: ++seqRef.current, beerIndex: i, slot: i }));
      }
      const present = new Set(prev.map((it) => it.beerIndex));
      const missing = BEERS.map((_, i) => i).filter((i) => !present.has(i));
      const next = [...prev];
      const used = new Set(next.map((it) => it.slot));
      let mCursor = 0;
      for (let slot = 0; slot < 6 && next.length < 6; slot++) {
        if (!used.has(slot)) {
          const bIdx = missing[mCursor] ?? (slot % 6);
          mCursor++;
          next.push({ key: ++seqRef.current, beerIndex: bIdx, slot });
        }
      }
      return next;
    });
  };

  const handleSurpriseMe = () => {
    setPackedDone(false);
    setItems((prev) => {
      const next = prev.length >= 6 ? [] : [...prev];
      const used = new Set(next.map((it) => it.slot));
      for (let slot = 0; slot < 6; slot++) {
        if (!used.has(slot)) {
          const bIdx = Math.floor(Math.random() * BEERS.length);
          next.push({ key: ++seqRef.current, beerIndex: bIdx, slot });
        }
      }
      return next;
    });
  };

  const handleEmpty = () => {
    setPackedDone(false);
    setItems([]);
  };

  const rawSum = items.reduce((acc, it) => acc + BEERS[it.beerIndex].price, 0);
  const discountedTotal = items.length === 6 ? packPrice(rawSum) : rawSum;
  const remaining = 6 - items.length;

  const handleCheckoutPack = () => {
    if (items.length < 6) {
      triggerShake();
      return;
    }

    setHopping(true);
    setPackedDone(true);
    const snapshot = [...items];
    const finalPrice = packPrice(snapshot.reduce((acc, it) => acc + BEERS[it.beerIndex].price, 0));

    snapshot.forEach((it, k) => {
      window.setTimeout(() => {
        const el = slotRefs.current[it.slot];
        const rect = el?.getBoundingClientRect() ?? {
          left: window.innerWidth * 0.65,
          top: window.innerHeight * 0.5,
          width: 60,
          height: 120,
        };
        launchFlyToken(
          it.beerIndex,
          { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
          true
        );
      }, 320 + k * 75);
    });

    window.setTimeout(() => {
      showToast(`Your six-pack is in the cart: 6 cans for ${formatINR(finalPrice)}`);
      setHopping(false);
      setItems([]);
    }, 980);
  };

  const countByBeer = (bIdx: number) => items.filter((it) => it.beerIndex === bIdx).length;

  return (
    <section
      id="section-sixpack"
      data-testid="sixpack-section"
      className="relative z-30 w-full bg-[#f2e2d4] px-3 sm:px-7 py-10 sm:py-16"
    >
      <div className="relative max-w-[1380px] mx-auto rounded-[28px] sm:rounded-[34px] bg-[#140f0c] text-[#f5efe4] px-5 sm:px-12 py-8 sm:py-12 overflow-hidden shadow-2xl border border-white/5">
        {/* Warm ambient corner glow */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl opacity-25"
          style={{ background: `radial-gradient(circle, ${beerAccent}, transparent 70%)` }}
        />

        {/* Spinning "ANY SIX ✦ ANY MIX ✦ save 12%" Stamp */}
        <div className="hidden sm:flex absolute top-7 right-8 w-24 h-24 rounded-full bg-[#f26735] text-white items-center justify-center shadow-lg select-none pointer-events-none">
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full animate-spin-slow">
            <defs>
              <path
                id="sixpack-stamp-circle"
                d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
              />
            </defs>
            <text fill="#ffffff" fontSize="8.8" fontWeight="700" letterSpacing="1.8">
              <textPath href="#sixpack-stamp-circle">
                ANY SIX ✦ ANY MIX ✦ ANY SIX ✦ ANY MIX ✦
              </textPath>
            </text>
          </svg>
          <div className="text-center leading-none">
            <div className="font-serif-ed italic text-xs">save</div>
            <div className="font-display font-black text-xl">12%</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* LEFT: Heading + 6 Beer Selectable / Draggable Tiles */}
          <div className="lg:col-span-5 flex flex-col">
            <p className="font-serif-ed italic text-lg sm:text-xl text-[#f26735] mb-1">
              can&apos;t pick one?
            </p>
            <h2 className="font-display font-black uppercase text-3xl sm:text-[42px] leading-[1.02] tracking-tight mb-6">
              <span className="inline-flex items-center gap-2 flex-wrap">
                <span>BUILD YOUR</span>
                <span className="inline-flex items-center justify-center w-9 h-10 sm:w-11 sm:h-12 rounded-lg bg-[#f5efe4] text-[#140f0c] leading-none">
                  6
                </span>
                <span>PACK &amp;</span>
              </span>
              <span
                className="block mt-1"
                style={{
                  color: 'transparent',
                  WebkitTextStroke: '1.5px #f5efe4',
                }}
              >
                SAVE 12%
              </span>
            </h2>

            {/* 6 Beer Selector Tiles */}
            <div className="grid grid-cols-3 gap-3 sm:gap-3.5">
              {BEERS.map((beer, idx) => {
                const count = countByBeer(idx);
                return (
                  <div key={beer.id} className="flex flex-col items-center">
                    <div className="text-center mb-1.5 leading-tight">
                      <div className="font-display font-black text-xs sm:text-sm uppercase tracking-tight">
                        {beer.name}
                      </div>
                      <div className="text-[10px] text-white/55 truncate max-w-[100px]">
                        {beer.style}
                      </div>
                    </div>

                    <button
                      type="button"
                      draggable
                      onDragStart={() => setDragBeerIdx(idx)}
                      onDragEnd={() => {
                        setDragBeerIdx(null);
                        setDragOverCarrier(false);
                      }}
                      onClick={() => addCan(idx)}
                      aria-label={`Add ${beer.name} to six-pack (${count} currently in pack)`}
                      className="group relative w-full aspect-[4/5] rounded-2xl border flex flex-col items-center justify-center p-2 transition-transform duration-200 hover:-translate-y-1 active:scale-95 cursor-pointer"
                      style={{
                        borderColor: `${beer.colors.accent}aa`,
                        background: `radial-gradient(circle at 50% 48%, ${beer.colors.accent}44 0%, #1d1511 90%)`,
                      }}
                    >
                      <span className="absolute top-1.5 left-2 text-[10px] font-bold text-white/80 tabular-nums">
                        {formatINR(beer.price)}
                      </span>
                      {count > 0 && (
                        <span
                          data-testid={`sixpack-tile-count-${beer.id}`}
                          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-white text-[#140f0c] text-[10px] font-black leading-none tabular-nums"
                        >
                          ×{count}
                        </span>
                      )}

                      <MiniCanVisual beer={beer} className="w-10 h-20 sm:w-12 sm:h-24 mt-2" />

                      <span className="absolute -bottom-3 w-7 h-7 rounded-full bg-[#1e1814] border border-white/25 text-white flex items-center justify-center group-hover:bg-white group-hover:text-[#140f0c] transition-colors">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="mt-6 text-[10px] font-bold tracking-[0.18em] uppercase text-white/45 text-center sm:text-left">
              TAP A CAN, OR DRAG IT INTO THE CARRIER
            </p>
          </div>

          {/* RIGHT: Kraft Cardboard Six-Pack Carrier + Quick Chips + CTA Bar */}
          <div className="lg:col-span-7 flex flex-col items-center">
            {/* Interactive Kraft Carrier Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCarrier(true);
              }}
              onDragLeave={() => setDragOverCarrier(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCarrier(false);
                if (dragBeerIdx !== null) addCan(dragBeerIdx);
                setDragBeerIdx(null);
              }}
              className={`relative w-full max-w-[590px] pt-10 pb-4 px-2 select-none transition-transform ${
                shaking ? 'animate-kiln-shake' : ''
              } ${hopping ? 'animate-kiln-hop' : ''}`}
            >
              {/* Back cardboard handle board */}
              <div
                className="relative mx-auto w-[44%] h-16 sm:h-20 rounded-t-2xl border-t border-x border-[#e0b87d]/35 flex items-center justify-center shadow-inner"
                style={{
                  background: 'linear-gradient(180deg, #b88c53 0%, #986f3c 100%)',
                }}
              >
                {/* Die-cut hand grip hole */}
                <div className="w-24 sm:w-28 h-6 sm:h-7 rounded-full bg-[#140f0c] shadow-inner border border-[#6e4d23]/40" />
              </div>

              {/* 6 Carrier Cells holding the cans */}
              <div
                data-testid="sixpack-carrier"
                className={`relative -mt-3 mx-auto w-full rounded-t-2xl px-3 sm:px-5 pt-2 pb-16 sm:pb-20 transition-colors ${
                  dragOverCarrier ? 'ring-2 ring-[#f26735]' : ''
                }`}
                style={{
                  background: 'linear-gradient(180deg, #7e5b2e 0%, #593e1d 100%)',
                }}
              >
                <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5 items-end min-h-[126px] sm:min-h-[175px]">
                  {[0, 1, 2, 3, 4, 5].map((slot) => {
                    const packed = items.find((it) => it.slot === slot);
                    return (
                      <div key={slot} className="relative flex flex-col items-center justify-end h-full">
                        {packed ? (
                          <button
                            ref={(el) => {
                              slotRefs.current[slot] = el;
                            }}
                            type="button"
                            onClick={() => removeSlot(slot)}
                            aria-label={`Remove ${BEERS[packed.beerIndex].name} from slot ${slot + 1}`}
                            className="group relative transition-transform duration-300 hover:-translate-y-2 cursor-pointer"
                          >
                            <MiniCanVisual
                              beer={BEERS[packed.beerIndex]}
                              className="w-12 h-24 sm:w-[82px] sm:h-[158px]"
                            />
                          </button>
                        ) : (
                          <div className="w-10 h-20 sm:w-16 sm:h-32 rounded-xl border border-dashed border-[#f5d5a6]/20 bg-black/20 flex items-center justify-center text-[10px] font-mono text-[#f5d5a6]/35">
                            0{slot + 1}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Front Scalloped Kraft Cardboard Panel ("THE KILNHOUSE SIX") */}
                <div
                  className="absolute inset-x-0 bottom-0 h-[76px] sm:h-[94px] rounded-b-xl border-t border-[#e8c38c]/45 flex flex-col items-center justify-center px-3 shadow-[0_-8px_22px_rgba(0,0,0,0.45)]"
                  style={{
                    background:
                      'repeating-linear-gradient(90deg, rgba(80,50,20,0.06) 0 3px, transparent 3px 11px), linear-gradient(180deg, #c69a60 0%, #a57a43 100%)',
                  }}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#d23a22]" />
                      <span className="w-2 h-2 rounded-full bg-[#2457d6]" />
                      <span className="w-2 h-2 rounded-full bg-[#c9962f]" />
                    </span>
                    <span className="font-display font-black uppercase tracking-tight text-sm sm:text-xl text-[#1b140d]">
                      THE KILNHOUSE SIX
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#e9a800]" />
                      <span className="w-2 h-2 rounded-full bg-[#ff7a45]" />
                      <span className="w-2 h-2 rounded-full bg-[#9b2f7c]" />
                    </span>
                  </div>
                  <div className="text-[8px] sm:text-[10px] font-bold tracking-[0.2em] uppercase text-[#2e2012]/80 mt-0.5">
                    6 × 500 ML · PACKED BY YOU · BREWED IN BENGALURU
                  </div>
                </div>
              </div>
            </div>

            {/* Quick-fill action chips */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4 mb-4">
              <button
                type="button"
                onClick={handleOneOfEach}
                className="px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] font-bold tracking-[0.12em] uppercase text-white/85 transition-colors cursor-pointer"
              >
                ONE OF EACH
              </button>
              <button
                type="button"
                onClick={handleSurpriseMe}
                className="px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] font-bold tracking-[0.12em] uppercase text-white/85 transition-colors cursor-pointer"
              >
                SURPRISE ME
              </button>
              <button
                type="button"
                onClick={handleEmpty}
                className="px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] font-bold tracking-[0.12em] uppercase text-white/85 transition-colors cursor-pointer"
              >
                EMPTY IT
              </button>
            </div>

            {/* Main Six-Pack Checkout CTA Bar */}
            <button
              type="button"
              data-testid="sixpack-checkout-btn"
              onClick={handleCheckoutPack}
              className={`w-full max-w-[590px] rounded-2xl px-5 sm:px-6 py-4 flex items-center justify-between gap-3 transition-all duration-300 cursor-pointer ${
                shaking ? 'animate-kiln-shake' : ''
              }`}
              style={{
                backgroundColor: packedDone
                  ? '#2f854a'
                  : items.length === 6
                    ? '#f26735'
                    : 'rgba(255,255,255,0.08)',
                color: items.length === 6 || packedDone ? '#ffffff' : 'rgba(255,255,255,0.65)',
              }}
            >
              <div className="flex items-center gap-3.5">
                {/* 6 progress pips */}
                <div className="grid grid-cols-3 gap-1">
                  {[0, 1, 2, 3, 4, 5].map((slot) => {
                    const p = items.find((it) => it.slot === slot);
                    return (
                      <span
                        key={slot}
                        className="w-2 h-2 rounded-full border border-white/40"
                        style={{
                          backgroundColor: p ? BEERS[p.beerIndex].colors.accent : 'transparent',
                        }}
                      />
                    );
                  })}
                </div>
                <span className="font-display font-black uppercase text-sm sm:text-lg tracking-wide">
                  {packedDone
                    ? 'PACKED! IN YOUR CART ✓'
                    : items.length === 0
                      ? 'PICK 6 CANS'
                      : remaining > 0
                        ? `PICK ${remaining} MORE`
                        : 'ADD THE SIX-PACK →'}
                </span>
              </div>

              <div className="flex items-baseline gap-2.5 tabular-nums">
                {items.length === 6 && (
                  <span className="text-sm sm:text-base font-bold line-through opacity-75">
                    {formatINR(rawSum)}
                  </span>
                )}
                {items.length > 0 && (
                  <span
                    data-testid="sixpack-total-price"
                    className="font-display font-black text-xl sm:text-2xl"
                  >
                    {formatINR(discountedTotal)}
                  </span>
                )}
              </div>
            </button>

            <p className="mt-3 text-[10px] font-bold tracking-[0.18em] uppercase text-white/40">
              TAP A CAN IN THE CARRIER TO PUT IT BACK
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
