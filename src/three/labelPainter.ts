import * as THREE from 'three';
import { BeerProduct } from '../data/beers';
import { LABEL_ROWS, VIEW } from '../engine/rig';
import { mulberry32 } from '../utils/kilnhouse';

const labelCanvasCache = new Map<string, HTMLCanvasElement>();
const labelTextureCache = new Map<string, THREE.CanvasTexture>();

export function getLabelCanvas(beerId: string): HTMLCanvasElement | undefined {
  return labelCanvasCache.get(beerId);
}

function renderLabelIntoCanvas(canvas: HTMLCanvasElement, beer: BeerProduct): void {
  const W = canvas.width;
  const H = canvas.height;
  const s = W / 2048;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  // 1. Flat field colour
  ctx.fillStyle = beer.colors.can;
  ctx.fillRect(0, 0, W, H);

  // 2. Motif pattern (integer wrap repeats so seam meets cleanly)
  drawMotif(ctx, beer, W, H, s);

  // 3. Front circular badge + ingredient illustration (centred at x = W / 2)
  const frontX = W * 0.5;
  drawFrontBadge(ctx, beer, frontX, H * 0.61, 250 * s, s);

  // 4. Front brand header & giant condensed beer name with screen-print shadow
  drawFrontTypography(ctx, beer, frontX, H, s);

  // 5. Back label panel drawn twice (at x = 0 and x = W) so it wraps seamlessly across seam
  const rows = drawBackPanel(ctx, beer, 0, W, H, s);
  drawBackPanel(ctx, beer, W, W, H, s);
  LABEL_ROWS[beer.index] = rows;

  // 6. Fine print grain texture overlay
  drawPrintGrain(ctx, beer.index + 17, W, H);
}

/**
 * Paints a 360-degree craft beer can label onto an HTML5 Canvas.
 * Front center is at x = W * 0.5 (u = 0.5 -> +Z).
 * Back center wraps across x = 0 and x = W (u = 0 / 1 -> -Z).
 */
export function paintCanLabelTexture(
  beer: BeerProduct,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const existing = labelTextureCache.get(beer.id);
  if (existing) return existing;

  const scale = VIEW.isMobile ? 0.55 : 0.78;
  const W = Math.round(2048 * scale);
  const H = Math.round(1316 * scale);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  renderLabelIntoCanvas(canvas, beer);

  labelCanvasCache.set(beer.id, canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;

  labelTextureCache.set(beer.id, texture);
  return texture;
}

/**
 * Repaints an existing beer label canvas in place (called after document.fonts.ready)
 * so Big Shoulders Display 900 & Instrument Serif render crisply on every can.
 */
export function repaintCanLabelTexture(beer: BeerProduct, maxAnisotropy = 4): void {
  const canvas = labelCanvasCache.get(beer.id);
  const texture = labelTextureCache.get(beer.id);
  if (!canvas || !texture) return;
  renderLabelIntoCanvas(canvas, beer);
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  beer: BeerProduct,
  W: number,
  H: number,
  s: number
): void {
  const cx = W * 0.5;
  const cy = H * 0.58;

  if (beer.motif === 'flames') {
    // Sunburst rays radiating from badge center
    ctx.save();
    ctx.translate(cx, cy);
    const rays = 36;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2;
      const a1 = ((i + 0.45) / rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, W * 0.85, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 140, 36, 0.24)' : 'rgba(140, 18, 6, 0.14)';
      ctx.fill();
    }
    ctx.restore();

    // Small golden star sparkles
    const rand = mulberry32(101);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 42; i++) {
      const sx = rand() * W;
      const sy = rand() * H * 0.72;
      drawFourPointStar(ctx, sx, sy, (4 + rand() * 5) * s);
    }

    // Licking flames at bottom (integer repeat across W)
    const flameCount = 16;
    const step = W / flameCount;
    // Yellow-orange outer flames
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < flameCount; i++) {
      const x0 = i * step;
      const peakY = H - (220 + (i % 2) * 85) * s;
      ctx.quadraticCurveTo(x0 + step * 0.25, peakY + 40 * s, x0 + step * 0.5, peakY);
      ctx.quadraticCurveTo(x0 + step * 0.75, peakY + 50 * s, x0 + step, H - 90 * s);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const fGrad = ctx.createLinearGradient(0, H - 300 * s, 0, H);
    fGrad.addColorStop(0, '#ffd026');
    fGrad.addColorStop(0.55, '#f47e18');
    fGrad.addColorStop(1, '#b8210c');
    ctx.fillStyle = fGrad;
    ctx.fill();

    // Inner dark red flame strip
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < flameCount; i++) {
      const x0 = i * step;
      const peakY = H - (125 + ((i + 1) % 2) * 55) * s;
      ctx.quadraticCurveTo(x0 + step * 0.5, peakY, x0 + step, H - 40 * s);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#991808';
    ctx.fill();
  } else if (beer.motif === 'waves') {
    // Rich blue radial glow + tiny coastal stars
    const grad = ctx.createRadialGradient(cx, cy, 40 * s, cx, cy, W * 0.5);
    grad.addColorStop(0, '#2e6bf0');
    grad.addColorStop(1, '#10359c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle dot speckles & 4-point stars
    const rand = mulberry32(202);
    ctx.fillStyle = 'rgba(232, 243, 255, 0.55)';
    for (let i = 0; i < 90; i++) {
      const x = rand() * W;
      const y = rand() * H * 0.78;
      if (i % 5 === 0) drawFourPointStar(ctx, x, y, (4 + rand() * 5) * s);
      else {
        ctx.beginPath();
        ctx.arc(x, y, (1.5 + rand() * 2.5) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Layered coastal wave bands at bottom (integer 8 cycles across W)
    const drawWaveBand = (yBase: number, amp: number, color: string, phase: number) => {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const theta = (x / W) * Math.PI * 2 * 8 + phase;
        const y = yBase + Math.sin(theta) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawWaveBand(H * 0.77, 26 * s, '#f2ecdc', 0);
    drawWaveBand(H * 0.83, 24 * s, '#1742b3', 0.6);
    drawWaveBand(H * 0.89, 22 * s, '#f2ecdc', 1.2);
    drawWaveBand(H * 0.94, 18 * s, '#0e2873', 1.8);
  } else if (beer.motif === 'stars') {
    // Deep obsidian black with concentric golden orbital arcs & starlight
    const grad = ctx.createRadialGradient(cx, cy, 40 * s, cx, cy, W * 0.45);
    grad.addColorStop(0, '#271e12');
    grad.addColorStop(1, '#0e0b09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(209, 162, 58, 0.28)';
    ctx.lineWidth = 2.5 * s;
    for (let r = 280; r <= 720; r += 62) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * s, 0, Math.PI * 2);
      ctx.stroke();
    }

    const rand = mulberry32(303);
    ctx.fillStyle = '#e8bd5a';
    for (let i = 0; i < 85; i++) {
      const x = rand() * W;
      const y = rand() * H;
      if (i % 4 === 0) drawFourPointStar(ctx, x, y, (3 + rand() * 5) * s);
      else {
        ctx.beginPath();
        ctx.arc(x, y, (1.5 + rand() * 2.2) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Scattered roasted coffee beans along the base
    for (let i = 0; i < 14; i++) {
      const bx = (i / 14) * W + 40 * s;
      const by = H - (65 + (i % 3) * 35) * s;
      drawCoffeeBean(ctx, bx, by, 26 * s, (i * 0.7) % Math.PI);
    }
  } else if (beer.motif === 'rays') {
    // Golden Hour sunburst rays
    ctx.save();
    ctx.translate(cx, cy);
    const rays = 32;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2;
      const a1 = ((i + 0.5) / rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, W * 0.85, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#f6cb2e' : '#e09b00';
      ctx.fill();
    }
    ctx.restore();

    // Horizontal warm horizon stripes at bottom
    const stripeColors = ['#ee8c00', '#d97200', '#c45b00', '#ae4700'];
    for (let i = 0; i < 4; i++) {
      const y = H * (0.8 + i * 0.05);
      ctx.fillStyle = stripeColors[i];
      ctx.fillRect(0, y, W, H * 0.032);
    }
  } else if (beer.motif === 'halftone') {
    // Mango NEIPA vibrant coral-orange gradient + pink halftone grid at base
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#f5773c');
    grad.addColorStop(0.65, '#f26532');
    grad.addColorStop(1, '#d9376e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle sparkles
    const rand = mulberry32(505);
    ctx.fillStyle = 'rgba(255, 232, 185, 0.7)';
    for (let i = 0; i < 40; i++) {
      drawFourPointStar(ctx, rand() * W, rand() * H * 0.65, (3 + rand() * 4.5) * s);
    }

    // Halftone dot matrix rising from bottom
    const cell = 32 * s;
    ctx.fillStyle = 'rgba(230, 34, 114, 0.52)';
    for (let row = 0; row < 12; row++) {
      const y = H - row * cell;
      const radius = Math.max(2, (11 - row) * 1.15) * s;
      const offset = (row % 2) * (cell * 0.5);
      for (let x = -cell; x <= W + cell; x += cell) {
        ctx.beginPath();
        ctx.arc(x + offset, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (beer.motif === 'rings') {
    // Kokum deep purple with concentric pink ripple rings
    const grad = ctx.createRadialGradient(cx, cy, 40 * s, cx, cy, W * 0.5);
    grad.addColorStop(0, '#962988');
    grad.addColorStop(1, '#58114f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(247, 138, 198, 0.34)';
    ctx.lineWidth = 4 * s;
    for (let r = 270; r <= 780; r += 54) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * s, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Wavy pink ribbon at base
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) {
      const y = H * 0.86 + Math.sin((x / W) * Math.PI * 2 * 6) * 24 * s;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#e868aa';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) {
      const y = H * 0.91 + Math.sin((x / W) * Math.PI * 2 * 6 + 1.1) * 18 * s;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#470d3e';
    ctx.fill();
  }
}

function drawFrontBadge(
  ctx: CanvasRenderingContext2D,
  beer: BeerProduct,
  cx: number,
  cy: number,
  radius: number,
  s: number
): void {
  ctx.save();

  // Outer badge circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  if (beer.id === 'ember') {
    ctx.fillStyle = '#efe5d2';
    ctx.fill();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#f8f2e7';
    ctx.stroke();

    // Inner ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 18 * s, 0, Math.PI * 2);
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = 'rgba(210, 58, 34, 0.35)';
    ctx.stroke();

    // Detailed hop cone & leaf
    drawHopConeArt(ctx, cx + 10 * s, cy - 10 * s, 118 * s);
    // Grapefruit half at lower-left of badge
    drawGrapefruitArt(ctx, cx - 125 * s, cy + 125 * s, 92 * s);
  } else if (beer.id === 'tide') {
    const bg = ctx.createRadialGradient(cx, cy - 30 * s, 20 * s, cx, cy, radius);
    bg.addColorStop(0, '#9bd2f5');
    bg.addColorStop(1, '#5fa3df');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#d4e9fa';
    ctx.stroke();

    // Pale sun disc top-right inside badge
    ctx.beginPath();
    ctx.arc(cx + 95 * s, cy - 82 * s, 44 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#f4e3a4';
    ctx.fill();

    // Lime fruit center
    drawCitrusFruitArt(ctx, cx - 8 * s, cy + 28 * s, 108 * s, '#9ab534', '#6d8a1d');
  } else if (beer.id === 'nightjar') {
    const moonGrad = ctx.createRadialGradient(cx - 30 * s, cy - 30 * s, 20 * s, cx, cy, radius);
    moonGrad.addColorStop(0, '#f3ca63');
    moonGrad.addColorStop(1, '#c58f23');
    ctx.fillStyle = moonGrad;
    ctx.fill();
    ctx.lineWidth = 6 * s;
    ctx.strokeStyle = '#14110e';
    ctx.stroke();

    // Sleek Nightjar bird silhouette flying across the gold moon
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#14110e';
    ctx.beginPath();
    ctx.moveTo(155 * s, -6 * s); // beak
    ctx.quadraticCurveTo(60 * s, -18 * s, 18 * s, -22 * s);
    ctx.lineTo(-92 * s, -165 * s); // upper swept wing
    ctx.quadraticCurveTo(-50 * s, -40 * s, -48 * s, -16 * s);
    ctx.lineTo(-160 * s, -28 * s); // forked tail top
    ctx.lineTo(-125 * s, 0);
    ctx.lineTo(-162 * s, 24 * s); // forked tail bottom
    ctx.lineTo(-44 * s, 14 * s);
    ctx.lineTo(-82 * s, 165 * s); // lower swept wing
    ctx.quadraticCurveTo(-18 * s, 50 * s, 26 * s, 18 * s);
    ctx.quadraticCurveTo(86 * s, 12 * s, 155 * s, -6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (beer.id === 'golden-hour') {
    ctx.fillStyle = '#f2e8cc';
    ctx.fill();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#fff8e2';
    ctx.stroke();

    // Delicate golden barley stalks
    ctx.save();
    ctx.strokeStyle = '#c89b32';
    ctx.lineWidth = 5 * s;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 55 * s, cy + 170 * s);
      ctx.quadraticCurveTo(cx + k * 25 * s, cy + 20 * s, cx + k * 65 * s, cy - 125 * s);
      ctx.stroke();
      for (let g = 0; g < 6; g++) {
        const gy = cy - 95 * s + g * 34 * s;
        const gx = cx + k * (58 - g * 4) * s;
        ctx.fillStyle = '#d9ac3c';
        ctx.beginPath();
        ctx.ellipse(gx - 14 * s, gy, 18 * s, 8 * s, -0.5, 0, Math.PI * 2);
        ctx.ellipse(gx + 14 * s, gy + 8 * s, 18 * s, 8 * s, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (beer.id === 'haze') {
    // Pink offset crescent behind yellow mango badge
    ctx.beginPath();
    ctx.arc(cx - 58 * s, cy, radius * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = '#e8297b';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + 12 * s, cy, radius * 0.94, 0, Math.PI * 2);
    ctx.fillStyle = '#f7cb38';
    ctx.fill();
    ctx.lineWidth = 7 * s;
    ctx.strokeStyle = '#ffdf78';
    ctx.stroke();

    // Lush Alphonso mango + green leaves
    drawLeafArt(ctx, cx - 92 * s, cy + 112 * s, 68 * s, -0.7);
    drawMangoArt(ctx, cx + 10 * s, cy + 12 * s, 128 * s);
  } else if (beer.id === 'kokum') {
    const bg = ctx.createRadialGradient(cx, cy, 20 * s, cx, cy, radius);
    bg.addColorStop(0, '#f598c5');
    bg.addColorStop(1, '#d95497');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#f9c2de';
    ctx.stroke();

    // Green leaves behind kokum fruit
    drawLeafArt(ctx, cx - 50 * s, cy - 125 * s, 72 * s, -0.9);
    drawLeafArt(ctx, cx + 52 * s, cy - 115 * s, 68 * s, 0.7);
    // Dark plum kokum/mangosteen fruits
    drawKokumFruitArt(ctx, cx + 16 * s, cy + 12 * s, 108 * s);
    drawKokumFruitArt(ctx, cx - 108 * s, cy + 116 * s, 72 * s);
  }

  ctx.restore();
}

function drawFrontTypography(
  ctx: CanvasRenderingContext2D,
  beer: BeerProduct,
  cx: number,
  H: number,
  s: number
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // "— KILNHOUSE —" top lockup
  const headerY = H * 0.145;
  ctx.font = `800 ${Math.round(52 * s)}px "Big Shoulders Display", sans-serif`;
  ctx.fillStyle = beer.colors.labelInk;
  ctx.fillText('KILNHOUSE', cx, headerY);

  // Flanking hairline rules
  ctx.strokeStyle = beer.colors.labelInk;
  ctx.lineWidth = 3.5 * s;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(cx - 210 * s, headerY);
  ctx.lineTo(cx - 120 * s, headerY);
  ctx.moveTo(cx + 120 * s, headerY);
  ctx.lineTo(cx + 210 * s, headerY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Giant beer title in Big Shoulders 900 with two-color screen-print offset shadow
  const lines = beer.shortName.split('\n');
  const fontSize = lines.length > 1 ? Math.round(165 * s) : beer.shortName.length > 6 ? Math.round(182 * s) : Math.round(225 * s);
  ctx.font = `900 ${fontSize}px "Big Shoulders Display", sans-serif`;

  const startY = lines.length > 1 ? H * 0.275 : H * 0.295;
  const lineGap = fontSize * 0.84;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineGap;
    // Screen-print offset shadow
    ctx.fillStyle = beer.id === 'nightjar' ? 'rgba(0,0,0,0.65)' : 'rgba(22, 18, 14, 0.34)';
    ctx.fillText(line, cx + 10 * s, y + 10 * s, 570 * s);

    // Primary ink
    ctx.fillStyle = beer.colors.labelInk;
    ctx.fillText(line, cx, y, 570 * s);
  });

  ctx.restore();
}

function drawBackPanel(
  ctx: CanvasRenderingContext2D,
  beer: BeerProduct,
  centerX: number,
  W: number,
  H: number,
  s: number
): { top: number; descTop: number; descBottom: number; end: number } {
  ctx.save();

  // Slightly darkened panel backdrop for crisp back-label legibility
  const panelW = 680 * s;
  ctx.fillStyle = beer.id === 'nightjar' ? 'rgba(0,0,0,0.45)' : 'rgba(18, 10, 8, 0.24)';
  ctx.fillRect(centerX - panelW * 0.5, H * 0.08, panelW, H * 0.84);

  // Subtle top & bottom framing hairlines
  ctx.strokeStyle = 'rgba(255, 245, 232, 0.28)';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(centerX - panelW * 0.42, H * 0.24);
  ctx.lineTo(centerX + panelW * 0.42, H * 0.24);
  ctx.moveTo(centerX - panelW * 0.42, H * 0.65);
  ctx.lineTo(centerX + panelW * 0.42, H * 0.65);
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = beer.colors.labelInk;
  ctx.font = `900 ${Math.round(86 * s)}px "Big Shoulders Display", sans-serif`;
  ctx.fillText('KILNHOUSE', centerX, H * 0.145);

  ctx.font = `700 ${Math.round(28 * s)}px "Inter Tight", sans-serif`;
  ctx.globalAlpha = 0.82;
  ctx.fillText('BREWED & CANNED IN BENGALURU', centerX, H * 0.205);
  ctx.globalAlpha = 1;

  // Wrapped description lines with highlighted marked phrases
  const descStartY = H * 0.305;
  const lineH = 54 * s;
  const maxW = panelW * 0.82;
  ctx.font = `italic 400 ${Math.round(44 * s)}px "Instrument Serif", Georgia, serif`;

  const words = beer.description.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const testLine = current ? `${current} ${w}` : w;
    if (ctx.measureText(testLine).width > maxW && current) {
      lines.push(current);
      current = w;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);

  const mark0 = beer.marks[0].phrase.toLowerCase();
  const mark1 = beer.marks[1].phrase.toLowerCase();

  lines.forEach((line, idx) => {
    const y = descStartY + idx * lineH;
    const lower = line.toLowerCase();

    // Draw first marked phrase inside a warm reversed band (matches 09-read-the-can.png)
    if (lower.includes(mark0.split(' ')[0]) && idx === 0) {
      const upperText = line.toUpperCase();
      ctx.font = `900 ${Math.round(40 * s)}px "Big Shoulders Display", sans-serif`;
      const measuredW = Math.min(maxW * 0.92, ctx.measureText(upperText).width);
      const boxW = Math.min(maxW * 0.98, measuredW + 28 * s);
      ctx.fillStyle = '#f8efe2';
      ctx.fillRect(centerX - boxW * 0.5, y - 22 * s, boxW, 44 * s);
      ctx.fillStyle = '#18110c';
      ctx.fillText(upperText, centerX, y, boxW - 16 * s);
    } else {
      ctx.fillStyle = '#fff5e8';
      ctx.font = `italic 400 ${Math.round(44 * s)}px "Instrument Serif", Georgia, serif`;
      ctx.fillText(line, centerX, y);
      if (lower.includes(mark1.split(' ')[0])) {
        const tw = ctx.measureText(line).width * 0.78;
        ctx.strokeStyle = '#ffaa66';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(centerX - tw * 0.5, y + 20 * s);
        ctx.lineTo(centerX + tw * 0.5, y + 20 * s);
        ctx.stroke();
      }
    }
  });

  const descEndY = descStartY + Math.max(1, lines.length - 1) * lineH;

  // Spec table: ABV, IBU, SERVE
  const specs = [
    ['ABV', beer.abv],
    ['IBU', String(beer.ibu)],
    ['SERVE', `${beer.serveTemp}°C`],
  ];
  const specStart = H * 0.695;
  const specStep = 44 * s;
  ctx.font = `700 ${Math.round(26 * s)}px "Inter Tight", sans-serif`;
  specs.forEach(([label, val], i) => {
    const y = specStart + i * specStep;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 244, 232, 0.72)';
    ctx.fillText(label, centerX - panelW * 0.4, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff7ec';
    ctx.fillText(val, centerX + panelW * 0.4, y);
  });

  // Realistic vertical barcode at bottom
  const bcX = centerX - 180 * s;
  const bcY = H * 0.835;
  const bcW = 360 * s;
  const bcH = 74 * s;
  const rand = mulberry32(900 + beer.index * 31);
  ctx.fillStyle = '#120d0a';
  let cursor = bcX;
  while (cursor < bcX + bcW) {
    const barW = (2 + Math.floor(rand() * 7)) * s;
    const gapW = (2 + Math.floor(rand() * 6)) * s;
    if (cursor + barW <= bcX + bcW) {
      ctx.fillRect(cursor, bcY, barW, bcH);
    }
    cursor += barW + gapW;
  }
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.round(22 * s)}px monospace`;
  ctx.fillStyle = 'rgba(255, 245, 232, 0.78)';
  ctx.fillText(beer.colors.barcode, centerX, bcY + bcH + 22 * s);

  ctx.restore();

  // Convert canvas Y (0 top -> H bottom) to Three.js UV V (1 top -> 0 bottom)
  return {
    top: 1 - 0.145,
    descTop: 1 - descStartY / H,
    descBottom: 1 - descEndY / H,
    end: 1 - 0.82,
  };
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function drawHopConeArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Side leaf
  drawLeafArt(ctx, size * 0.62, size * 0.25, size * 0.56, 0.22);

  // Layered hop petals (bracts)
  const rows = [
    { y: -0.68, count: 1, w: 0.28, h: 0.34, c: '#a4d354' },
    { y: -0.38, count: 2, w: 0.32, h: 0.38, c: '#94c645' },
    { y: -0.04, count: 3, w: 0.34, h: 0.42, c: '#86ba38' },
    { y: 0.34, count: 3, w: 0.32, h: 0.42, c: '#75a82c' },
    { y: 0.68, count: 2, w: 0.28, h: 0.36, c: '#669422' },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      const spread = row.count === 1 ? 0 : (i / (row.count - 1) - 0.5) * 0.72;
      const px = spread * size;
      const py = row.y * size;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(spread * 0.45);
      const g = ctx.createLinearGradient(0, -row.h * size, 0, row.h * size);
      g.addColorStop(0, '#c6e87c');
      g.addColorStop(0.55, row.c);
      g.addColorStop(1, '#4c7518');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -row.h * size * 0.8);
      ctx.quadraticCurveTo(row.w * size, 0, 0, row.h * size * 0.9);
      ctx.quadraticCurveTo(-row.w * size, 0, 0, -row.h * size * 0.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 86, 18, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawGrapefruitArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ea6c3c';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fillStyle = '#fbe9d8';
  ctx.fill();

  // Ruby grapefruit segments
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + 0.08;
    const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.08;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.78, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#e35542' : '#d64736';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = '#fbe9d8';
  ctx.fill();
  ctx.restore();
}

function drawCitrusFruitArt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  light: string,
  dark: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
  g.addColorStop(0, '#c8de62');
  g.addColorStop(0.55, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.86, r * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dimpled citrus pores
  const rand = mulberry32(44);
  ctx.fillStyle = 'rgba(42, 68, 12, 0.22)';
  for (let i = 0; i < 45; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * r * 0.74;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d * 0.85, Math.sin(a) * d, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMangoArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.14);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
  g.addColorStop(0, '#ffd43b');
  g.addColorStop(0.42, '#f58b20');
  g.addColorStop(0.8, '#d42c3c');
  g.addColorStop(1, '#7c1724');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.85, -r * 0.9, r * 0.95, r * 0.35, r * 0.25, r * 0.98);
  ctx.bezierCurveTo(-r * 0.45, r * 1.05, -r * 0.92, r * 0.25, -r * 0.72, -r * 0.55);
  ctx.bezierCurveTo(-r * 0.58, -r * 0.96, -r * 0.2, -r, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawKokumFruitArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, 0, 0, r * 1.08);
  g.addColorStop(0, '#78225d');
  g.addColorStop(0.5, '#3b0b2d');
  g.addColorStop(1, '#190414');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Green calyx crown at top
  ctx.fillStyle = '#739e2d';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * r * 0.22, -r * 0.82, r * 0.24, r * 0.14, i * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCoffeeBean(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = '#4c2612';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.74, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e0e06';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.bezierCurveTo(r * 0.22, -r * 0.3, -r * 0.22, r * 0.3, 0, r * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawLeafArt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  len: number,
  rot: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-len, 0, len, 0);
  g.addColorStop(0, '#3e8022');
  g.addColorStop(0.6, '#7ec437');
  g.addColorStop(1, '#a9df54');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-len * 0.65, 0);
  ctx.quadraticCurveTo(0, -len * 0.55, len * 0.75, 0);
  ctx.quadraticCurveTo(0, len * 0.55, -len * 0.65, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 255, 195, 0.55)';
  ctx.lineWidth = Math.max(1.5, len * 0.04);
  ctx.beginPath();
  ctx.moveTo(-len * 0.55, 0);
  ctx.lineTo(len * 0.65, 0);
  ctx.stroke();
  ctx.restore();
}

function drawPrintGrain(ctx: CanvasRenderingContext2D, seed: number, W: number, H: number): void {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.fillStyle = 'rgba(255, 248, 236, 0.045)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  ctx.fillStyle = 'rgba(20, 14, 10, 0.045)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  ctx.restore();
}
