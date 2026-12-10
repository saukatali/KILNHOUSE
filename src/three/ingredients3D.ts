import * as THREE from 'three';
import { BreathType, IngredientType } from '../data/beers';
import { mulberry32 } from '../utils/kilnhouse';

const ingredientProtoCache = new Map<string, THREE.Group>();

function createLeafTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#a6df42');
  g.addColorStop(0.55, '#64ad27');
  g.addColorStop(1, '#316b14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = 'rgba(220, 250, 155, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 8);
  ctx.lineTo(64, 248);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  for (let y = 36; y < 228; y += 26) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(32, y - 10, 14, y - 24);
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(96, y - 10, 114, y - 24);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedLeafTex: THREE.CanvasTexture | null = null;
function getLeafTex(): THREE.CanvasTexture {
  if (!sharedLeafTex) sharedLeafTex = createLeafTexture();
  return sharedLeafTex;
}

/**
 * Builds a rich multi-part procedural 3D ingredient mesh group (never a single bare primitive).
 */
export function buildIngredientMesh(type: IngredientType | 'leaf'): THREE.Group {
  const cached = ingredientProtoCache.get(type);
  if (cached) return cached.clone(true);

  const g = new THREE.Group();

  if (type === 'hop') {
    // Plump layered green hop cone built from overlapping sculpted bracts
    const matOuter = new THREE.MeshStandardMaterial({ color: '#78b42c', roughness: 0.58, metalness: 0.02 });
    const matTip = new THREE.MeshStandardMaterial({ color: '#a6dc4f', roughness: 0.52, metalness: 0.02 });
    const bractGeo = new THREE.SphereGeometry(0.14, 12, 8);
    bractGeo.scale(1.05, 1.15, 0.52);
    const layers = 4;
    for (let row = 0; row < layers; row++) {
      const y = -0.15 + row * 0.1;
      const count = row === layers - 1 ? 3 : 6;
      const ringR = 0.16 * (1 - row * 0.18);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + row * 0.52;
        const m = new THREE.Mesh(bractGeo, row >= 2 ? matTip : matOuter);
        m.position.set(Math.cos(a) * ringR, y, Math.sin(a) * ringR);
        m.rotation.set(0.36, -a + Math.PI / 2, 0);
        g.add(m);
      }
    }
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.03, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: '#4c7519', roughness: 0.8 })
    );
    stem.position.y = -0.24;
    g.add(stem);
  } else if (type === 'grapefruit') {
    const peelMat = new THREE.MeshStandardMaterial({ color: '#b54524', roughness: 0.52, metalness: 0.04 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), peelMat);
    body.scale.set(1.02, 0.94, 1.0);
    g.add(body);
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.055, 0.05, 10),
      new THREE.MeshStandardMaterial({ color: '#4b661d', roughness: 0.78 })
    );
    crown.position.y = 0.26;
    g.add(crown);
    const dimple = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.018, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#8f3016', roughness: 0.65 })
    );
    dimple.rotation.x = Math.PI / 2;
    dimple.position.y = 0.245;
    g.add(dimple);
  } else if (type === 'lime' || type === 'lemon') {
    const isLime = type === 'lime';
    const mat = new THREE.MeshStandardMaterial({
      color: isLime ? '#7aa824' : '#e6be1c',
      roughness: 0.44,
      metalness: 0.03,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), mat);
    body.scale.set(0.84, 1.15, 0.84);
    g.add(body);
    const tipTop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), mat);
    tipTop.position.y = 0.26;
    g.add(tipTop);
    const tipBot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), mat);
    tipBot.position.y = -0.255;
    g.add(tipBot);
    const calyx = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.045, 0.04, 8),
      new THREE.MeshStandardMaterial({ color: '#456114', roughness: 0.8 })
    );
    calyx.position.y = 0.31;
    g.add(calyx);
  } else if (type === 'mango') {
    const bodyGeo = new THREE.SphereGeometry(0.27, 22, 18);
    bodyGeo.scale(0.82, 1.18, 0.78);
    const mat = new THREE.MeshStandardMaterial({ color: '#eb7a1e', roughness: 0.36, metalness: 0.04 });
    const blush = new THREE.MeshStandardMaterial({ color: '#c42733', roughness: 0.38 });
    const body = new THREE.Mesh(bodyGeo, mat);
    g.add(body);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), blush);
    cheek.position.set(0.07, 0.06, 0.05);
    cheek.scale.set(0.76, 0.95, 0.72);
    g.add(cheek);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.028, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: '#4e3518', roughness: 0.85 })
    );
    stem.position.set(0, 0.33, 0);
    stem.rotation.z = 0.22;
    g.add(stem);
  } else if (type === 'bean') {
    const mat = new THREE.MeshStandardMaterial({ color: '#3b1c0c', roughness: 0.42, metalness: 0.08 });
    const halfGeo = new THREE.SphereGeometry(0.18, 16, 12);
    halfGeo.scale(0.62, 1.05, 0.54);
    const left = new THREE.Mesh(halfGeo, mat);
    left.position.x = -0.055;
    const right = new THREE.Mesh(halfGeo, mat);
    right.position.x = 0.055;
    const crease = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.3, 0.12),
      new THREE.MeshStandardMaterial({ color: '#1b0b04', roughness: 0.8 })
    );
    g.add(left, right, crease);
  } else if (type === 'nib') {
    const mat = new THREE.MeshStandardMaterial({ color: '#3b2012', roughness: 0.65 });
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), mat);
    chunk.scale.set(1.25, 0.72, 0.85);
    const chip = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat);
    chip.position.set(0.08, 0.03, 0.04);
    g.add(chunk, chip);
  } else if (type === 'kokum') {
    const mat = new THREE.MeshStandardMaterial({ color: '#380929', roughness: 0.36, metalness: 0.06 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 16), mat);
    body.scale.set(1.04, 0.92, 1.04);
    g.add(body);
    const calyxMat = new THREE.MeshStandardMaterial({ color: '#6b8f28', roughness: 0.72 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sep = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), calyxMat);
      sep.scale.set(1.2, 0.38, 0.85);
      sep.position.set(Math.cos(a) * 0.09, 0.22, Math.sin(a) * 0.09);
      sep.rotation.y = -a;
      g.add(sep);
    }
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.028, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: '#455918', roughness: 0.85 })
    );
    stem.position.y = 0.27;
    g.add(stem);
  } else if (type === 'salt') {
    const mat = new THREE.MeshStandardMaterial({
      color: '#e5a49b',
      roughness: 0.32,
      metalness: 0.08,
    });
    const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat);
    c1.scale.set(1.1, 0.85, 0.9);
    const c2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.11, 0.12),
      new THREE.MeshStandardMaterial({ color: '#f4c8be', roughness: 0.28 })
    );
    c2.position.set(0.06, -0.04, 0.04);
    c2.rotation.set(0.4, 0.7, 0.2);
    g.add(c1, c2);
  } else if (type === 'berry') {
    const mat = new THREE.MeshStandardMaterial({ color: '#a81d48', roughness: 0.35, metalness: 0.05 });
    const drupeGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const rand = mulberry32(88);
    for (let i = 0; i < 14; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / 14));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const m = new THREE.Mesh(drupeGeo, mat);
      const r = 0.11 + rand() * 0.02;
      m.position.set(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r * 1.15,
        Math.sin(phi) * Math.sin(theta) * r
      );
      g.add(m);
    }
  } else if (type === 'grain' || type === 'oat') {
    const mat = new THREE.MeshStandardMaterial({
      color: type === 'grain' ? '#d9aa3c' : '#e2cfa3',
      roughness: 0.68,
    });
    const kernelGeo = new THREE.SphereGeometry(0.065, 10, 8);
    kernelGeo.scale(0.68, 1.55, 0.62);
    for (let i = 0; i < 5; i++) {
      const kL = new THREE.Mesh(kernelGeo, mat);
      kL.position.set(-0.045, -0.14 + i * 0.075, 0);
      kL.rotation.z = 0.35;
      const kR = new THREE.Mesh(kernelGeo, mat);
      kR.position.set(0.045, -0.11 + i * 0.075, 0);
      kR.rotation.z = -0.35;
      g.add(kL, kR);
    }
  } else {
    // Botanical veined green leaf
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.26);
    shape.quadraticCurveTo(0.18, -0.05, 0.13, 0.12);
    shape.quadraticCurveTo(0.06, 0.25, 0, 0.32);
    shape.quadraticCurveTo(-0.06, 0.25, -0.13, 0.12);
    shape.quadraticCurveTo(-0.18, -0.05, 0, -0.26);

    const geo = new THREE.ShapeGeometry(shape, 10);
    // Curve the leaf slightly in Z for natural 3D volume
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, -x * x * 1.6 + Math.sin(y * 5) * 0.025);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: getLeafTex(),
      roughness: 0.45,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    g.add(new THREE.Mesh(geo, mat));
  }

  ingredientProtoCache.set(type, g);
  return g.clone(true);
}

export interface CharacterFaceRig {
  group: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  eyeScaleGroup: THREE.Group;
  smileGroup: THREE.Group;
  oMouth: THREE.Mesh;
  leftCheek: THREE.Mesh;
  rightCheek: THREE.Mesh;
  breathGroup: THREE.Group;
  breathParticles: Array<{ mesh: THREE.Mesh; phase: number; speed: number; spread: number }>;
  update: (time: number, dt: number, pointerX: number, pointerY: number, forceBreath?: boolean) => void;
}

/**
 * Builds the playful cartoon googly-eye character face & beer-specific breath stream
 * matching screenshot 07-hero-ember-garnish.png and 13-the-line-up.png.
 */
export function createCharacterFace(breathType: BreathType): CharacterFaceRig {
  const group = new THREE.Group();
  const eyeScaleGroup = new THREE.Group();
  group.add(eyeScaleGroup);

  const blackMat = new THREE.MeshBasicMaterial({ color: '#14110f', depthTest: false });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false });
  const blushMat = new THREE.MeshBasicMaterial({
    color: '#ff7b93',
    transparent: true,
    opacity: 0.78,
    depthTest: false,
  });
  const tongueMat = new THREE.MeshBasicMaterial({ color: '#ff6d88', depthTest: false });

  const makeEye = (x: number, r: number) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(x, 0.055, 0);
    const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.16, 20), blackMat);
    rim.renderOrder = 30;
    const white = new THREE.Mesh(new THREE.CircleGeometry(r, 20), whiteMat);
    white.position.z = 0.002;
    white.renderOrder = 31;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(r * 0.48, 16), blackMat);
    pupil.position.z = 0.004;
    pupil.renderOrder = 32;
    const glint = new THREE.Mesh(new THREE.CircleGeometry(r * 0.18, 10), whiteMat);
    glint.position.set(-r * 0.16, r * 0.18, 0.006);
    glint.renderOrder = 33;
    pupil.add(glint);
    eyeG.add(rim, white, pupil);
    eyeScaleGroup.add(eyeG);
    return pupil;
  };

  const leftPupil = makeEye(-0.075, 0.068);
  const rightPupil = makeEye(0.072, 0.072);

  // Rosy blush cheeks
  const cheekGeo = new THREE.CircleGeometry(0.042, 16);
  const leftCheek = new THREE.Mesh(cheekGeo, blushMat);
  leftCheek.position.set(-0.135, -0.025, 0.001);
  leftCheek.scale.set(1.25, 0.85, 1);
  leftCheek.renderOrder = 31;

  const rightCheek = new THREE.Mesh(cheekGeo, blushMat);
  rightCheek.position.set(0.138, -0.022, 0.001);
  rightCheek.scale.set(1.25, 0.85, 1);
  rightCheek.renderOrder = 31;
  group.add(leftCheek, rightCheek);

  // Wide playful smile with pink tongue
  const smileGroup = new THREE.Group();
  smileGroup.position.set(0, -0.052, 0.003);
  const mouthBg = new THREE.Mesh(new THREE.CircleGeometry(0.056, 18, Math.PI, Math.PI), blackMat);
  mouthBg.renderOrder = 31;
  const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.032, 14, Math.PI, Math.PI), tongueMat);
  tongue.position.set(0, -0.018, 0.002);
  tongue.renderOrder = 32;
  smileGroup.add(mouthBg, tongue);
  group.add(smileGroup);

  // Gasp / breath "O" mouth
  const oMouth = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), blackMat);
  oMouth.position.set(-0.01, -0.062, 0.004);
  oMouth.visible = false;
  oMouth.renderOrder = 32;
  group.add(oMouth);

  // Beer-specific breath particle stream spraying to the left across the can
  const breathGroup = new THREE.Group();
  breathGroup.position.set(-0.04, -0.06, 0.02);
  group.add(breathGroup);

  const breathColors: Record<BreathType, [string, string]> = {
    fire: ['#ff4514', '#ffd338'],
    frost: ['#3ca4ff', '#d6f2ff'],
    steam: ['#9c8f82', '#f0c55b'],
    sparkle: ['#ffbc00', '#fff29c'],
    juice: ['#ff7a45', '#ff477e'],
    sour: ['#db4da4', '#f7b2db'],
  };
  const [c1, c2] = breathColors[breathType];
  const matA = new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.92, depthTest: false });
  const matB = new THREE.MeshBasicMaterial({ color: c2, transparent: true, opacity: 0.92, depthTest: false });
  const partGeo = new THREE.CircleGeometry(0.065, 14);

  const breathParticles: Array<{ mesh: THREE.Mesh; phase: number; speed: number; spread: number }> = [];
  const rand = mulberry32(breathType.charCodeAt(0) * 97);
  for (let i = 0; i < 9; i++) {
    const mesh = new THREE.Mesh(partGeo, i % 2 === 0 ? matA : matB);
    mesh.renderOrder = 35;
    mesh.visible = false;
    breathGroup.add(mesh);
    breathParticles.push({
      mesh,
      phase: i / 9,
      speed: 1.5 + rand() * 0.6,
      spread: (rand() - 0.5) * 0.22,
    });
  }

  let nextBlink = 2.4;
  let blinkEnd = 0;
  let curPx = 0;
  let curPy = 0;

  const update = (time: number, dt: number, pointerX: number, pointerY: number, forceBreath = false) => {
    // Smooth cursor-chasing googly pupils
    const targetX = Math.max(-0.024, Math.min(0.024, pointerX * 0.026));
    const targetY = Math.max(-0.024, Math.min(0.024, pointerY * 0.026));
    const factor = 1 - Math.exp(-10 * dt);
    curPx += (targetX - curPx) * factor;
    curPy += (targetY - curPy) * factor;
    leftPupil.position.x = curPx;
    leftPupil.position.y = curPy;
    rightPupil.position.x = curPx;
    rightPupil.position.y = curPy;

    // Periodic blinking
    if (time > nextBlink) {
      blinkEnd = time + 0.15;
      nextBlink = time + 2.4 + ((time * 1.7) % 2.2);
    }
    const blinking = time < blinkEnd;
    eyeScaleGroup.scale.y = blinking ? 0.14 : 1;

    // Periodic flavour breath every ~7s for 2.2s (or forced when card is open)
    const cycle = time % 7.2;
    const isBreathing = forceBreath || (cycle > 1.4 && cycle < 3.6);
    smileGroup.visible = !isBreathing;
    oMouth.visible = isBreathing;

    const swell = isBreathing ? 1.45 : 1.0;
    leftCheek.scale.set(1.25 * swell, 0.85 * swell, 1);
    rightCheek.scale.set(1.25 * swell, 0.85 * swell, 1);

    for (const p of breathParticles) {
      p.mesh.visible = isBreathing;
      if (isBreathing) {
        const u = (time * p.speed + p.phase) % 1;
        p.mesh.position.set(
          -0.06 - u * 0.52,
          p.spread * u + Math.sin(time * 9 + p.phase * 12) * 0.025,
          0.02
        );
        const sc = Math.sin(u * Math.PI) * (0.75 + u * 0.9);
        p.mesh.scale.set(sc * 1.5, sc * 0.95, 1);
      }
    }
  };

  return {
    group,
    leftPupil,
    rightPupil,
    eyeScaleGroup,
    smileGroup,
    oMouth,
    leftCheek,
    rightCheek,
    breathGroup,
    breathParticles,
    update,
  };
}
