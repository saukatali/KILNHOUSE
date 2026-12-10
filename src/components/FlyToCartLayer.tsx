import { useEffect, useRef } from 'react';
import { BEERS } from '../data/beers';
import { FlyToken, useKilnhouseStore } from '../store/useKilnhouseStore';
import { getLabelCanvas } from '../three/labelPainter';
import { clamp } from '../utils/kilnhouse';

function FlyingCanToken({ token }: { token: FlyToken }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const removeFlyToken = useKilnhouseStore((s) => s.removeFlyToken);
  const addToCart = useKilnhouseStore((s) => s.addToCart);

  useEffect(() => {
    const beer = BEERS[token.beerIndex];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      addToCart(beer.id, { quiet: token.quiet });
      removeFlyToken(token.id);
      return;
    }

    // Paint cylindrical arcsine-foreshortened mini can token from real label canvas
    const cv = canvasRef.current;
    if (cv) {
      const w = 64;
      const h = 122;
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d')!;
      // Top & bottom metallic rims
      ctx.fillStyle = beer.colors.lid;
      ctx.beginPath();
      ctx.roundRect(6, 2, w - 12, h - 4, 12);
      ctx.fill();

      const src = getLabelCanvas(beer.id);
      if (src) {
        const sw = src.width;
        const sh = src.height;
        for (let x = 4; x < w - 4; x++) {
          const nx = ((x - 4) / (w - 8)) * 2 - 1; // -1..1
          const u = 0.5 + (Math.asin(clamp(nx, -0.99, 0.99)) / Math.PI) * 0.44;
          const sx = Math.floor(u * sw);
          ctx.drawImage(src, sx, 0, 2, sh, x, 13, 1, h - 26);
        }
      } else {
        ctx.fillStyle = beer.colors.can;
        ctx.fillRect(4, 13, w - 8, h - 26);
      }

      // Cylindrical specular shading strip
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.45)');
      grad.addColorStop(0.24, 'rgba(255,255,255,0.28)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      grad.addColorStop(0.8, 'rgba(255,255,255,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = grad;
      ctx.fillRect(4, 12, w - 8, h - 24);
    }

    const badge = document.getElementById('kiln-cart-badge');
    const targetRect = badge?.getBoundingClientRect() ?? {
      left: window.innerWidth - 60,
      top: 24,
      width: 28,
      height: 28,
    };

    const p0x = token.fromRect.left + token.fromRect.width * 0.5;
    const p0y = token.fromRect.top + token.fromRect.height * 0.5;
    const p2x = targetRect.left + targetRect.width * 0.5;
    const p2y = targetRect.top + targetRect.height * 0.5;
    const p1x = p0x + (p2x - p0x) * 0.35;
    const p1y = Math.min(p0y, p2y) - clamp(Math.abs(p2y - p0y) * 0.35 + 60, 70, 200);

    const rotDir = p2x >= p0x ? 1 : -1;
    const startTime = performance.now();
    const dur = 760;
    let raf = 0;

    const animate = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / dur);
      const t = rawT * rawT; // power2.in acceleration into cart
      const inv = 1 - t;
      const x = inv * inv * p0x + 2 * inv * t * p1x + t * t * p2x;
      const y = inv * inv * p0y + 2 * inv * t * p1y + t * t * p2y;
      const sc = 1 - t * t * 0.72;
      const rot = rotDir * 22 * Math.sin(Math.PI * t);
      const op = rawT < 0.14 ? rawT / 0.14 : rawT > 0.88 ? (1 - rawT) / 0.12 : 1;

      if (wrapRef.current) {
        wrapRef.current.style.transform = `translate3d(${x - 32}px, ${y - 61}px, 0) rotate(${rot}deg) scale(${sc})`;
        wrapRef.current.style.opacity = String(op);
      }

      if (rawT < 1) {
        raf = requestAnimationFrame(animate);
      } else {
        addToCart(beer.id, { quiet: token.quiet });
        removeFlyToken(token.id);
      }
    };

    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [token, addToCart, removeFlyToken]);

  return (
    <div
      ref={wrapRef}
      className="fixed top-0 left-0 z-50 pointer-events-none will-change-transform"
      style={{ opacity: 0 }}
    >
      <canvas ref={canvasRef} className="w-16 h-[122px] drop-shadow-xl" />
    </div>
  );
}

export function FlyToCartLayer() {
  const flyTokens = useKilnhouseStore((s) => s.flyTokens);
  if (flyTokens.length === 0) return null;
  return (
    <div className="fixed inset-0 z-50 pointer-events-none" aria-hidden="true">
      {flyTokens.map((t) => (
        <FlyingCanToken key={t.id} token={t} />
      ))}
    </div>
  );
}
