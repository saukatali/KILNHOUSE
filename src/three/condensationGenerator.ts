import * as THREE from 'three';
import { mulberry32 } from '../utils/kilnhouse';
import { VIEW } from '../engine/rig';

export interface CondensationMaps {
  normalMap: THREE.DataTexture;
  dataMap: THREE.DataTexture; // RG = refraction offset, B = bead coverage, A = mist
}

let cachedCondensation: CondensationMaps | null = null;
let cachedFoamMaps: { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;

/**
 * Deterministically generates wrapping condensation bead maps:
 * - Four droplet size passes (big sagging beads -> micro mist)
 * - Dry halos cleared around each bead
 * - 9 vertical sliding runners leaving clean trails and trailing drops
 */
export function getCondensationMaps(): CondensationMaps {
  if (cachedCondensation) return cachedCondensation;

  const W = VIEW.isMobile ? 256 : 512;
  const H = VIEW.isMobile ? 168 : 330;

  const height = new Float32Array(W * H);
  const coverage = new Float32Array(W * H);
  const mist = new Float32Array(W * H);

  const rand = mulberry32(202604);

  // Base wrapping frost mist
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const nx = (x / W) * Math.PI * 2;
      const ny = (y / H) * Math.PI * 2;
      const wave =
        0.55 +
        0.22 * Math.sin(nx * 5 + Math.cos(ny * 4)) +
        0.15 * Math.cos(ny * 7 - nx * 3);
      mist[idx] = Math.max(0.18, Math.min(1, wave * (0.72 + rand() * 0.28)));
    }
  }

  const stampBead = (cx: number, cy: number, radius: number, sag: number, haloFactor: number) => {
    const rOuter = Math.ceil(radius * haloFactor);
    for (let dy = -rOuter; dy <= rOuter; dy++) {
      const py = Math.round(cy + dy);
      if (py < 0 || py >= H) continue;
      for (let dx = -rOuter; dx <= rOuter; dx++) {
        const px = ((Math.round(cx + dx) % W) + W) % W;
        const idx = py * W + px;

        // Slight vertical sag on larger beads
        const sy = dy > 0 ? dy / (1 + sag) : dy / (1 - sag * 0.25);
        const dist = Math.sqrt(dx * dx + sy * sy);

        if (dist < radius * haloFactor) {
          const clearT = Math.min(1, dist / (radius * haloFactor));
          mist[idx] *= 0.15 + 0.85 * clearT * clearT;
        }
        if (dist < radius) {
          const u = dist / radius;
          const cap = Math.sqrt(Math.max(0, 1 - u * u)) * (0.65 + radius * 0.045);
          if (cap > height[idx]) height[idx] = cap;
          const cov = Math.min(1, (1 - u) * 3.8);
          if (cov > coverage[idx]) coverage[idx] = cov;
        }
      }
    }
  };

  const scale = W / 512;
  const passes: Array<[number, number, number, number, number]> = [
    [55, 6.5 * scale, 11.5 * scale, 0.35, 1.5],
    [320, 3.2 * scale, 6.2 * scale, 0.15, 1.4],
    [1200, 1.4 * scale, 3.1 * scale, 0.0, 1.25],
    [1600, 0.8 * scale, 1.5 * scale, 0.0, 1.15],
  ];

  for (const [count, minR, maxR, sag, halo] of passes) {
    for (let i = 0; i < count; i++) {
      const cx = rand() * W;
      const cy = rand() * H;
      const r = minR + rand() * (maxR - minR);
      // Avoid big overlaps on large passes
      const centerIdx = Math.min(H - 1, Math.floor(cy)) * W + (Math.floor(cx) % W);
      if (r > 3.2 * scale && coverage[centerIdx] > 0.5) continue;
      stampBead(cx, cy, r, sag, halo);
    }
  }

  // 9 downward sliding runners wiping a clean channel and leaving trail beads
  for (let rIdx = 0; rIdx < 9; rIdx++) {
    let rx = rand() * W;
    const startY = (0.1 + rand() * 0.35) * H;
    const travel = (0.25 + rand() * 0.45) * H;
    const endY = Math.min(H - 10, startY + travel);
    let nextDrop = startY + 8 * scale;

    for (let y = startY; y < endY; y += 2) {
      rx += (rand() - 0.5) * 1.4 * scale;
      const trailR = 3.6 * scale;
      for (let dy = -3; dy <= 3; dy++) {
        const py = Math.round(y + dy);
        if (py < 0 || py >= H) continue;
        for (let dx = -Math.ceil(trailR); dx <= Math.ceil(trailR); dx++) {
          const px = ((Math.round(rx + dx) % W) + W) % W;
          mist[py * W + px] *= 0.35;
        }
      }
      if (y >= nextDrop) {
        stampBead(rx, y, (1.6 + rand() * 1.6) * scale, 0.1, 1.35);
        nextDrop = y + (10 + rand() * 14) * scale;
      }
    }
    stampBead(rx, endY, (7 + rand() * 4) * scale, 0.4, 1.55);
  }

  // Compute normal map + refraction/coverage/mist data map
  const normalBytes = new Uint8Array(W * H * 4);
  const dataBytes = new Uint8Array(W * H * 4);

  for (let y = 0; y < H; y++) {
    const yU = Math.max(0, y - 1);
    const yD = Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xL = (x - 1 + W) % W;
      const xR = (x + 1) % W;
      const idx = y * W + x;

      const gx = (height[y * W + xR] - height[y * W + xL]) * 2.6;
      const gy = (height[yD * W + x] - height[yU * W + x]) * 2.6;

      let nx = -gx;
      let ny = -gy;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const o = idx * 4;
      normalBytes[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normalBytes[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalBytes[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalBytes[o + 3] = 255;

      const refX = Math.max(-1, Math.min(1, gx * 0.5));
      const refY = Math.max(-1, Math.min(1, gy * 0.5));
      dataBytes[o] = Math.round((refX * 0.5 + 0.5) * 255);
      dataBytes[o + 1] = Math.round((refY * 0.5 + 0.5) * 255);
      dataBytes[o + 2] = Math.round(Math.min(1, coverage[idx]) * 255);
      dataBytes[o + 3] = Math.round(Math.min(1, mist[idx]) * 255);
    }
  }

  const normalMap = new THREE.DataTexture(normalBytes, W, H, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.needsUpdate = true;

  const dataMap = new THREE.DataTexture(dataBytes, W, H, THREE.RGBAFormat);
  dataMap.wrapS = THREE.RepeatWrapping;
  dataMap.wrapT = THREE.RepeatWrapping;
  dataMap.needsUpdate = true;

  cachedCondensation = { normalMap, dataMap };
  return cachedCondensation;
}

/**
 * Generates creamy micro-bubble foam color + bump textures for the Perfect Pour head.
 */
export function getFoamTextures(): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedFoamMaps) return cachedFoamMaps;

  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const colCtx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  colCtx.fillStyle = '#f8f0df';
  colCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#909090';
  bumpCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(777);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 5.2;

    // Creamy bubble highlight + subtle amber tint
    colCtx.beginPath();
    colCtx.arc(x, y, r, 0, Math.PI * 2);
    colCtx.fillStyle = rand() > 0.45 ? 'rgba(255, 252, 245, 0.7)' : 'rgba(232, 214, 185, 0.55)';
    colCtx.fill();
    colCtx.strokeStyle = 'rgba(195, 170, 138, 0.32)';
    colCtx.lineWidth = 0.8;
    colCtx.stroke();

    const g = bumpCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.8, '#b8b8b8');
    g.addColorStop(1, '#585858');
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r, 0, Math.PI * 2);
    bumpCtx.fillStyle = g;
    bumpCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  cachedFoamMaps = { colorMap, bumpMap };
  return cachedFoamMaps;
}
