import * as THREE from 'three';

// Tallboy 500 ml aluminium can proportions (total height = 2.68 world units)
export const CAN_TOTAL_HEIGHT = 2.68;
export const CAN_RADIUS = 0.57;
export const CAN_LABEL_BOTTOM = -1.08;
export const CAN_LABEL_TOP = 1.02;
export const CAN_LABEL_HEIGHT = CAN_LABEL_TOP - CAN_LABEL_BOTTOM; // 2.10

export interface CanGeometryBundle {
  labelWall: THREE.BufferGeometry;
  dropletShell: THREE.BufferGeometry;
  shoulderAndRim: THREE.BufferGeometry;
  bottomChine: THREE.BufferGeometry;
  lidPlate: THREE.BufferGeometry;
  pullTab: THREE.BufferGeometry;
  rivet: THREE.BufferGeometry;
  shadowPlane: THREE.PlaneGeometry;
  brushedRoughnessMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

let cachedBundle: CanGeometryBundle | null = null;

/**
 * Creates a cylinder wall with UVs mapped so u = 0.5 faces +Z (front label)
 * and u = 0 / 1 meets cleanly at -Z (back label center).
 */
function createLabelWallGeometry(radius: number, radialSegs = 72): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    CAN_LABEL_HEIGHT,
    radialSegs,
    1,
    true,
    Math.PI, // start at -Z so u=0.5 faces +Z
    Math.PI * 2
  );
  geo.translate(0, (CAN_LABEL_TOP + CAN_LABEL_BOTTOM) * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered metallic shoulder + rolled double-seam top rim + countersunk well wall.
 */
function createShoulderGeometry(radialSegs = 64): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(CAN_RADIUS, CAN_LABEL_TOP - 0.005),
    new THREE.Vector2(CAN_RADIUS, CAN_LABEL_TOP + 0.04),
    new THREE.Vector2(CAN_RADIUS * 0.96, CAN_LABEL_TOP + 0.11),
    new THREE.Vector2(CAN_RADIUS * 0.86, CAN_LABEL_TOP + 0.21),
    new THREE.Vector2(CAN_RADIUS * 0.81, CAN_LABEL_TOP + 0.265),
    // Rolled double-seam lip
    new THREE.Vector2(CAN_RADIUS * 0.835, CAN_LABEL_TOP + 0.295),
    new THREE.Vector2(CAN_RADIUS * 0.815, CAN_LABEL_TOP + 0.32),
    new THREE.Vector2(CAN_RADIUS * 0.775, CAN_LABEL_TOP + 0.315),
    // Countersunk lid well
    new THREE.Vector2(CAN_RADIUS * 0.755, CAN_LABEL_TOP + 0.245),
    new THREE.Vector2(CAN_RADIUS * 0.72, CAN_LABEL_TOP + 0.235),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered metallic bottom chine + standing rim + recessed dome base.
 */
function createBottomChineGeometry(radialSegs = 64): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, CAN_LABEL_BOTTOM - 0.15),
    new THREE.Vector2(CAN_RADIUS * 0.56, CAN_LABEL_BOTTOM - 0.19),
    new THREE.Vector2(CAN_RADIUS * 0.75, CAN_LABEL_BOTTOM - 0.255),
    new THREE.Vector2(CAN_RADIUS * 0.80, CAN_LABEL_BOTTOM - 0.26),
    new THREE.Vector2(CAN_RADIUS * 0.84, CAN_LABEL_BOTTOM - 0.23),
    new THREE.Vector2(CAN_RADIUS * 0.94, CAN_LABEL_BOTTOM - 0.13),
    new THREE.Vector2(CAN_RADIUS, CAN_LABEL_BOTTOM - 0.03),
    new THREE.Vector2(CAN_RADIUS, CAN_LABEL_BOTTOM + 0.005),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Recessed circular lid plate with slight score-line ridge.
 */
function createLidPlateGeometry(radialSegs = 48): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    CAN_RADIUS * 0.75,
    CAN_RADIUS * 0.75,
    0.018,
    radialSegs
  );
  geo.translate(0, CAN_LABEL_TOP + 0.236, 0);
  return geo;
}

/**
 * Extruded & beveled realistic aluminium pull-tab with finger loop cutout.
 */
function createPullTabGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const w = 0.13;
  const l = 0.34;
  shape.moveTo(-w * 0.78, -0.06);
  shape.quadraticCurveTo(-w, 0.05, -w * 0.85, l * 0.72);
  shape.quadraticCurveTo(-w * 0.7, l, 0, l);
  shape.quadraticCurveTo(w * 0.7, l, w * 0.85, l * 0.72);
  shape.quadraticCurveTo(w, 0.05, w * 0.78, -0.06);
  shape.quadraticCurveTo(0, -0.1, -w * 0.78, -0.06);

  // Finger hole
  const hole = new THREE.Path();
  hole.absellipse(0, l * 0.64, w * 0.5, l * 0.22, 0, Math.PI * 2, false, 0);
  shape.holes.push(hole);

  // Rivet hole
  const hole2 = new THREE.Path();
  hole2.absellipse(0, l * 0.16, w * 0.38, l * 0.12, 0, Math.PI * 2, false, 0);
  shape.holes.push(hole2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, CAN_LABEL_TOP + 0.252, 0.12);
  geo.computeVertexNormals();
  return geo;
}

function createBrushedRoughnessMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 256, 256);

  // Fine horizontal brushed aluminium micro-lines
  for (let y = 0; y < 256; y++) {
    const v = 54 + Math.floor(Math.sin(y * 1.7) * 10 + Math.cos(y * 4.3) * 8);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(22, 18, 14, 0.36)');
  grad.addColorStop(0.5, 'rgba(22, 18, 14, 0.14)');
  grad.addColorStop(1, 'rgba(22, 18, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function getCanGeometryBundle(): CanGeometryBundle {
  if (cachedBundle) return cachedBundle;

  const rivet = new THREE.CylinderGeometry(0.036, 0.04, 0.025, 16);
  rivet.translate(0, CAN_LABEL_TOP + 0.256, 0.02);

  cachedBundle = {
    labelWall: createLabelWallGeometry(CAN_RADIUS, 72),
    dropletShell: createLabelWallGeometry(CAN_RADIUS + 0.0045, 56),
    shoulderAndRim: createShoulderGeometry(64),
    bottomChine: createBottomChineGeometry(64),
    lidPlate: createLidPlateGeometry(48),
    pullTab: createPullTabGeometry(),
    rivet,
    shadowPlane: new THREE.PlaneGeometry(1.7, 1.7),
    brushedRoughnessMap: createBrushedRoughnessMap(),
    contactShadowMap: createContactShadowMap(),
  };
  return cachedBundle;
}
