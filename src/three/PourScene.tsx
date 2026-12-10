import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { computePourMetrics, clamp01, smoothstep } from '../utils/kilnhouse';
import { getFoamTextures } from './condensationGenerator';

// Pint glass height in local units = 2.2 (y from 0 at base to 2.2 at rim)
const GLASS_LOCAL_HEIGHT = 2.2;

function createPintGlassOuterGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.50, 0.0),
    new THREE.Vector2(0.55, 0.05),
    new THREE.Vector2(0.59, 0.32),
    new THREE.Vector2(0.66, 1.05),
    new THREE.Vector2(0.73, 1.56), // tulip bulge
    new THREE.Vector2(0.70, 1.98),
    new THREE.Vector2(0.725, 2.18), // rolled rim outer
    new THREE.Vector2(0.70, 2.20),
    new THREE.Vector2(0.675, 2.18), // rolled rim inner
    new THREE.Vector2(0.655, 1.96),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.computeVertexNormals();
  return geo;
}

function createLiquidBodyGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.14),
    new THREE.Vector2(0.50, 0.14),
    new THREE.Vector2(0.54, 0.34),
    new THREE.Vector2(0.61, 1.05),
    new THREE.Vector2(0.675, 1.56),
    new THREE.Vector2(0.648, 1.98),
    new THREE.Vector2(0.66, 2.08),
    new THREE.Vector2(0.01, 2.08),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.computeVertexNormals();
  return geo;
}

function createUnitStreamGeometry(): THREE.BufferGeometry {
  // Cylinder along Y from 0 to 1 so vertex shader bends it along ballistic arc
  const geo = new THREE.CylinderGeometry(1, 1, 1, 20, 48, false);
  geo.translate(0, 0.5, 0);
  return geo;
}

const STREAM_VERT = `
  uniform vec3 uLip;
  uniform vec3 uHit;
  uniform float uTime;
  uniform float uFlow;
  uniform float uU0;
  uniform float uU1;
  varying float vU;
  varying vec3 vNormal;

  void main() {
    float rawU = clamp(position.y, 0.0, 1.0);
    float u = mix(uU0, uU1, rawU);
    vU = u;

    // Ballistic arc from can lip to liquid impact point
    vec3 delta = uHit - uLip;
    vec3 center = vec3(
      mix(uLip.x, uHit.x, pow(u, 0.72)),
      uLip.y + delta.y * (u * u * 0.85 + u * 0.15),
      mix(uLip.z, uHit.z, u)
    );

    // Taper/neck as liquid accelerates downward + travelling varicose ripples
    float baseR = 0.055 * (0.45 + 0.55 * uFlow) * pow(1.0 + u * 3.2, -0.25);
    float ripple = 1.0 + (0.08 * sin(u * 24.0 - uTime * 16.0) + 0.04 * sin(u * 40.0 - uTime * 22.0)) * u;
    float r = baseR * ripple;

    // Round end caps at free front/tail
    float capMask = smoothstep(0.0, 0.05, rawU) * smoothstep(1.0, 0.95, rawU);
    r *= (0.35 + 0.65 * capMask);

    float twist = u * 2.5 - uTime * 4.0;
    float ct = cos(twist);
    float st = sin(twist);
    vec2 radial = vec2(position.x * 1.12, position.z * 0.9);
    vec2 rotR = vec2(radial.x * ct - radial.y * st, radial.x * st + radial.y * ct);

    vec3 worldPos = center + vec3(rotR.x * r, 0.0, rotR.y * r);
    vNormal = normalize(vec3(rotR.x, 0.12, rotR.y));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const STREAM_FRAG = `
  uniform vec3 uColor;
  uniform float uFlow;
  varying float vU;
  varying vec3 vNormal;

  void main() {
    if (uFlow <= 0.01) discard;
    float spec = pow(max(0.0, dot(normalize(vNormal), normalize(vec3(0.4, 0.5, 0.8)))), 6.0);
    vec3 col = mix(uColor * 0.85, uColor * 1.35, vU * 0.4) + vec3(1.0, 0.92, 0.78) * spec * 0.55;
    gl_FragColor = vec4(col, 0.92 * uFlow);
  }
`;

const GLASS_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vLocalY;
  void main() {
    vLocalY = position.y;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const GLASS_FRAG = `
  uniform float uCondense;
  uniform float uLiquidY;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vLocalY;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float ndotv = max(0.0, abs(dot(N, V)));
    float fresnel = pow(1.0 - ndotv, 2.8);

    // Crisp vertical studio highlight strips on the glass wall
    float stripL = pow(max(0.0, dot(N, normalize(vec3(-0.78, 0.15, 0.6)))), 18.0);
    float stripR = pow(max(0.0, dot(N, normalize(vec3(0.82, 0.1, 0.55)))), 24.0);
    float rimGlow = smoothstep(2.05, 2.20, vLocalY) * 0.42;
    float baseThick = smoothstep(0.24, 0.0, vLocalY) * 0.35;

    float mistBelow = smoothstep(uLiquidY + 0.05, uLiquidY - 0.15, vLocalY) * uCondense * 0.16;

    vec3 col = vec3(1.0, 0.96, 0.90) * (fresnel * 0.78 + stripL * 0.85 + stripR * 0.75 + rimGlow + baseThick + mistBelow);
    float alpha = clamp(0.05 + fresnel * 0.62 + stripL * 0.5 + stripR * 0.42 + rimGlow + baseThick + mistBelow, 0.0, 0.88);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function PourScene() {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const glassGroupRef = useRef<THREE.Group>(null);
  const liquidRef = useRef<THREE.Mesh>(null);
  const foamRef = useRef<THREE.Mesh>(null);
  const churnRef = useRef<THREE.Mesh>(null);
  const streamRef = useRef<THREE.Mesh>(null);
  const poolRef = useRef<THREE.Mesh>(null);
  const fizzRef = useRef<THREE.Points>(null);

  const foamTextures = useMemo(() => getFoamTextures(), []);
  const glassGeo = useMemo(() => createPintGlassOuterGeometry(), []);
  const liquidGeo = useMemo(() => createLiquidBodyGeometry(), []);
  const streamGeo = useMemo(() => createUnitStreamGeometry(), []);

  const glassMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GLASS_VERT,
        fragmentShader: GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uCondense: { value: 0 },
          uLiquidY: { value: 0.2 },
        },
      }),
    []
  );

  const liquidMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(BEERS[0].colors.liquid),
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: 0.92,
      }),
    []
  );

  const foamMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(BEERS[0].colors.foam),
        map: foamTextures.colorMap,
        bumpMap: foamTextures.bumpMap,
        bumpScale: 0.035,
        roughness: 0.78,
        metalness: 0.0,
      }),
    [foamTextures]
  );

  const streamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STREAM_VERT,
        fragmentShader: STREAM_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uLip: { value: new THREE.Vector3(0, 1, 0) },
          uHit: { value: new THREE.Vector3(0, -1, 0) },
          uTime: { value: 0 },
          uFlow: { value: 0 },
          uU0: { value: 0 },
          uU1: { value: 1 },
          uColor: { value: new THREE.Color(BEERS[0].colors.liquid) },
        },
      }),
    []
  );

  const carbonation = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 * 7;
      const r = 0.08 + ((i * 0.17) % 0.46);
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.2 + ((i * 0.29) % 1.4);
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fff6e3',
      size: 0.045,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    return { geo, mat, count };
  }, []);

  const poolMat = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0, 'rgba(255, 196, 110, 0.72)');
    g.addColorStop(0.6, 'rgba(220, 120, 42, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;
    const show = RIG.glass > 0.005 && RIG.range < 0.96;
    if (!groupRef.current) return;
    groupRef.current.visible = show;
    if (!show) return;

    const beer = BEERS[useKilnhouseStore.getState().active];
    const persp = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(persp.fov);
    const worldH = 2 * Math.tan(fovRad * 0.5) * persp.position.z;
    const worldW = worldH * (persp.aspect || 16 / 9);

    const glassScale = (RIG.gs * worldH) / GLASS_LOCAL_HEIGHT;
    const gx = RIG.gx * worldW;
    const riseOffset = (1 - smoothstep(0, 1, RIG.glass)) * -worldH * 0.42;
    const gy = RIG.gy * worldH + 0.35 - (GLASS_LOCAL_HEIGHT * glassScale) * 0.5 + riseOffset;

    if (glassGroupRef.current) {
      glassGroupRef.current.position.set(gx, gy, 0.08);
      glassGroupRef.current.scale.setScalar(glassScale);
      // Slight 45° bartender tilt during step 01, straightening up as glass fills
      const tilt = (1 - smoothstep(0.18, 0.65, RIG.pour)) * 0.24 * RIG.glass;
      glassGroupRef.current.rotation.z = tilt;
    }

    const metrics = computePourMetrics(RIG.pour);

    liquidMat.color.set(beer.colors.liquid);
    foamMat.color.set(beer.colors.foam);
    streamMat.uniforms.uColor.value.set(beer.colors.liquid);

    const localLiqTop = Math.max(0.16, metrics.liquidY * GLASS_LOCAL_HEIGHT);

    if (liquidRef.current) {
      liquidRef.current.visible = metrics.fill > 0.008;
      const frac = clamp01((localLiqTop - 0.14) / (2.08 - 0.14));
      liquidRef.current.scale.set(1, Math.max(0.001, frac), 1);
      liquidRef.current.position.y = 0.14 * (1 - frac);
    }

    if (foamRef.current) {
      const headH = Math.max(0.01, metrics.head * GLASS_LOCAL_HEIGHT * 1.4);
      foamRef.current.visible = metrics.head > 0.003;
      foamRef.current.position.y = localLiqTop + headH * 0.45;
      foamRef.current.scale.set(1, headH / 0.22, 1);
    }

    if (churnRef.current) {
      churnRef.current.visible = metrics.flow > 0.05 && metrics.fill > 0.01;
      churnRef.current.position.set(-0.08, localLiqTop + 0.02, 0);
      const cs = Math.sqrt(metrics.flow) * 0.22;
      churnRef.current.scale.set(cs, cs * 0.45, cs);
      churnRef.current.rotation.y = t * 6;
    }

    glassMat.uniforms.uCondense.value = smoothstep(0.15, 0.9, RIG.pour);
    glassMat.uniforms.uLiquidY.value = localLiqTop;

    // Carbonation bubble strings rising inside liquid
    if (fizzRef.current) {
      fizzRef.current.visible = metrics.fill > 0.08;
      if (fizzRef.current.visible) {
        const pos = carbonation.geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < carbonation.count; i++) {
          let y = pos.getY(i) + (0.65 + (i % 5) * 0.15) * dt;
          if (y > localLiqTop) y = 0.18;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    // Ballistic pour stream from tilted can lip into pint glass
    if (streamRef.current) {
      streamRef.current.visible = metrics.flow > 0.01 && RIG.lock > 0.25;
      if (streamRef.current.visible) {
        const lipWorldX = RIG.pourLipX * worldW;
        const lipWorldY = RIG.pourLipY * worldH + 0.35;
        const hitWorldX = gx - glassScale * 0.04;
        const hitWorldY = gy + localLiqTop * glassScale;

        streamMat.uniforms.uLip.value.set(lipWorldX, lipWorldY, 0.06);
        streamMat.uniforms.uHit.value.set(hitWorldX, hitWorldY, 0.06);
        streamMat.uniforms.uTime.value = t;
        streamMat.uniforms.uFlow.value = metrics.flow;
        streamMat.uniforms.uU0.value = smoothstep(0.81, 0.87, RIG.pour);
        streamMat.uniforms.uU1.value = smoothstep(0.06, 0.14, RIG.pour);
      }
    }

    if (poolRef.current) {
      poolRef.current.position.set(gx, gy - 0.02, -0.05);
      poolRef.current.scale.set(glassScale * 2.6, glassScale * 0.85, 1);
      poolMat.opacity = 0.42 * metrics.fill * RIG.glass;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={poolRef} rotation={[-Math.PI / 2, 0, 0]} material={poolMat} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
      </mesh>

      <mesh ref={streamRef} geometry={streamGeo} material={streamMat} renderOrder={14} visible={false} />

      <group ref={glassGroupRef}>
        <mesh ref={liquidRef} geometry={liquidGeo} material={liquidMat} renderOrder={15} visible={false} />
        <mesh ref={foamRef} material={foamMat} renderOrder={16} visible={false}>
          <cylinderGeometry args={[0.635, 0.655, 0.22, 36]} />
        </mesh>
        <mesh ref={churnRef} material={foamMat} renderOrder={17} visible={false}>
          <sphereGeometry args={[0.7, 16, 12]} />
        </mesh>
        <points ref={fizzRef} geometry={carbonation.geo} material={carbonation.mat} renderOrder={17} visible={false} />
        <mesh geometry={glassGeo} material={glassMat} renderOrder={19} />
      </group>
    </group>
  );
}
