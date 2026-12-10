import { useEffect, useId, useRef } from 'react';
import { RIG } from '../engine/rig';
import { clamp, damp } from '../utils/kilnhouse';

interface KilnLogoSVGProps {
  className?: string;
  brandColor?: string;
  liquidLevel?: number; // 0 (empty) .. 1 (full)
  tiltDeg?: number;
  tabOpenDeg?: number;
  showText?: boolean;
  kickNonce?: number;
}

export function KilnLogoSVG({
  className = 'w-10 h-11',
  brandColor = '#8f2e1c',
  liquidLevel = 0.78,
  tiltDeg = 0,
  tabOpenDeg = 0,
  showText = true,
  kickNonce = 0,
}: KilnLogoSVGProps) {
  const uid = useId().replace(/:/g, '');
  const waveARef = useRef<SVGPathElement>(null);
  const waveBRef = useRef<SVGPathElement>(null);
  const bubblesRef = useRef<SVGGElement>(null);
  const simRef = useRef({
    slope: 0,
    slopeVel: 0,
    kick: 0,
    level: liquidLevel,
    phase: 0,
    bubbles: Array.from({ length: 7 }, (_, i) => ({
      x: 24 + ((i * 11) % 52),
      y: 35 + ((i * 17) % 55),
      r: 1.8 + (i % 3) * 0.9,
      speed: 18 + (i % 4) * 6,
    })),
  });

  useEffect(() => {
    if (kickNonce > 0) {
      simRef.current.kick = Math.min(10, simRef.current.kick + 6.5);
    }
  }, [kickNonce]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      const sim = simRef.current;

      const targetSlope =
        Math.tan((-tiltDeg * Math.PI) / 180) * 0.35 +
        clamp(RIG.vel * -0.00005, -0.22, 0.22);
      sim.slopeVel += (targetSlope - sim.slope) * 68 * dt - sim.slopeVel * 6 * dt;
      sim.slope += sim.slopeVel * dt;
      sim.kick *= Math.exp(-2.4 * dt);
      sim.level = damp(sim.level, liquidLevel, 5.5, dt);
      sim.phase += dt * 2.3;

      const amp = reduced ? 1.5 : 3.2 + sim.kick + Math.min(7, Math.abs(sim.slopeVel) * 10);
      const yBase = 104 - sim.level * 58;

      const buildWave = (ampScale: number, freq: number, phaseDir: number) => {
        let d = `M 8 112 L 8 ${yBase.toFixed(1)}`;
        for (let x = 8; x <= 92; x += 6) {
          const dx = x - 50;
          const y =
            yBase +
            sim.slope * dx +
            amp * ampScale * Math.sin(x * freq + sim.phase * phaseDir);
          d += ` L ${x} ${y.toFixed(1)}`;
        }
        d += ' L 92 112 Z';
        return d;
      };

      if (waveARef.current) waveARef.current.setAttribute('d', buildWave(1.0, 0.085, 1));
      if (waveBRef.current) waveBRef.current.setAttribute('d', buildWave(0.6, 0.11, -1));

      if (bubblesRef.current && !reduced) {
        const circles = bubblesRef.current.children;
        for (let i = 0; i < sim.bubbles.length; i++) {
          const b = sim.bubbles[i];
          b.y -= b.speed * dt;
          if (b.y < yBase + 4) {
            b.y = 102;
          }
          const el = circles[i] as SVGCircleElement | undefined;
          if (el) {
            const wx = b.x + Math.sin(sim.phase * 1.4 + i) * 2.2;
            el.setAttribute('cx', wx.toFixed(1));
            el.setAttribute('cy', b.y.toFixed(1));
            const fade = clamp((b.y - yBase) / 14, 0, 0.72);
            el.setAttribute('opacity', fade.toFixed(2));
          }
        }
      }

      if (!reduced) rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [liquidLevel, tiltDeg]);

  return (
    <svg
      viewBox="0 0 100 116"
      className={className}
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      <defs>
        <clipPath id={`can-body-${uid}`}>
          <path d="M22,19 L78,19 L86,32 L86,98 C86,105 80,109 73,109 L27,109 C20,109 14,105 14,98 L14,32 Z" />
        </clipPath>
      </defs>

      {/* Pull tab on top */}
      <g
        style={{
          transformOrigin: '54px 14px',
          transform: `rotate(${-tabOpenDeg}deg)`,
          transition: 'transform 0.25s ease-out',
        }}
      >
        <rect x="44" y="5" width="22" height="8" rx="4" fill="#d8cfc4" stroke="#4a2e22" strokeWidth="2.5" />
      </g>

      {/* Top aluminium lid strip */}
      <rect x="20" y="13" width="60" height="7" rx="3.5" fill="#e8dfd2" stroke="#4a2e22" strokeWidth="2.5" />

      {/* Clipped interior */}
      <g clipPath={`url(#can-body-${uid})`}>
        {/* Cream base */}
        <rect x="10" y="16" width="80" height="96" fill="#f5efe4" />
        {/* Brand color top shoulder fill */}
        <rect x="10" y="16" width="80" height="30" fill={brandColor} />
        {/* Beer liquid wave back */}
        <path ref={waveBRef} fill="#f2cf7a" opacity="0.72" />
        {/* Beer liquid wave front */}
        <path ref={waveARef} fill="#e8b84f" opacity="0.92" />
        {/* Rising bubbles */}
        <g ref={bubblesRef}>
          {simRef.current.bubbles.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} fill="#fff9eb" opacity="0.65" />
          ))}
        </g>
        {/* Bottom band */}
        <rect x="10" y="99" width="80" height="14" fill={brandColor} />
        {/* White specular shine bar */}
        <rect x="20" y="25" width="5" height="74" rx="2.5" fill="#ffffff" opacity="0.34" />
      </g>

      {/* Outer crisp outline */}
      <path
        d="M22,19 L78,19 L86,32 L86,98 C86,105 80,109 73,109 L27,109 C20,109 14,105 14,98 L14,32 Z"
        fill="none"
        stroke="#4a2e22"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Sticker-stroke "Kiln / house" wordmark */}
      {showText && (
        <g textAnchor="middle" className="font-logo">
          <text
            x="50"
            y="63"
            fontSize="24"
            fontWeight="700"
            fill="#f5efe4"
            stroke="#f5efe4"
            strokeWidth="7"
            strokeLinejoin="round"
          >
            Kiln
          </text>
          <text x="50" y="63" fontSize="24" fontWeight="700" fill={brandColor}>
            Kiln
          </text>

          <text
            x="50"
            y="84"
            fontSize="16.5"
            fontWeight="700"
            fill="#f5efe4"
            stroke="#f5efe4"
            strokeWidth="6"
            strokeLinejoin="round"
          >
            house
          </text>
          <text x="50" y="84" fontSize="16.5" fontWeight="700" fill="#c7831a">
            house
          </text>
        </g>
      )}
    </svg>
  );
}
