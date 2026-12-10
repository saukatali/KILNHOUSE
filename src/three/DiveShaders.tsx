import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BEERS } from '../data/beers';
import { RIG, VIEW } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { mulberry32 } from '../utils/kilnhouse';

const DIVE_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DIVE_FRAG = `
  uniform float uTime;
  uniform float uDive;
  uniform float uDeep;
  uniform float uFront;
  uniform vec3 uBeerColor;
  uniform vec3 uFoamColor;
  uniform vec3 uDarkColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    if (uDive <= 0.002) discard;

    vec2 uv = vUv;
    float x = uv.x * 2.0 - 1.0;
    float y = uv.y; // 0 bottom .. 1 top

    float level = -0.10 + 1.28 * uDive;
    float ripple = 0.011 * sin(x * 5.8 + uTime * 1.4)
                 + 0.006 * sin(x * 13.0 - uTime * 1.8)
                 + 0.003 * sin(x * 27.0 + uTime * 2.5);
    float surface = level + ripple;

    float nFoam = noise(vec2(uv.x * 18.0 + uTime * 0.25, uv.y * 22.0));
    float foamThickness = 0.042 + 0.022 * nFoam;

    if (y > surface + foamThickness) discard;

    float distToSurf = surface - y;

    // Creamy cellular foam head band
    if (distToSurf < 0.018 && y >= surface - 0.018) {
      float cell = noise(vec2(uv.x * 48.0, (y - surface) * 90.0 + uTime * 0.5));
      vec3 col = mix(uFoamColor * 0.88, uFoamColor, cell);
      float edgeAlpha = smoothstep(surface + foamThickness, surface + foamThickness * 0.2, y);
      float alpha = (uFront > 0.5 ? 0.94 : 0.96) * edgeAlpha;
      gl_FragColor = vec4(col, alpha);
      return;
    }

    float depth = clamp(distToSurf, 0.0, 1.0);
    vec3 glowBeer = mix(uBeerColor * 1.38, uBeerColor, smoothstep(0.0, 0.28, depth));
    vec3 deepBeer = mix(glowBeer, uBeerColor * 0.42, smoothstep(0.25, 0.95, depth));

    // Slanted underwater light shafts
    float shaftCoord = uv.x * 5.5 + (1.0 - uv.y) * 2.4 - uTime * 0.14;
    float shafts = pow(0.5 + 0.5 * sin(shaftCoord * 3.14159), 4.0) * (1.0 - depth * 0.72);
    float shaft2 = pow(0.5 + 0.5 * sin(shaftCoord * 5.2 + 1.4), 5.0) * (1.0 - depth * 0.65);

    // Surface caustics ribbons
    float caustic = pow(noise(vec2(uv.x * 12.0 + uTime * 0.4, uv.y * 9.0 - uTime * 0.2)), 2.2)
                  * smoothstep(0.45, 0.0, depth);

    vec3 color = deepBeer + vec3(0.26, 0.18, 0.10) * (shafts * 0.42 + shaft2 * 0.25 + caustic * 0.4);
    color = mix(color, uDarkColor * 0.34, uDeep * 0.85);

    float alpha = uFront > 0.5
      ? clamp(0.22 + shafts * 0.12 + smoothstep(0.05, 0.0, depth) * 0.55, 0.0, 0.94)
      : 0.96;

    gl_FragColor = vec4(color, alpha * smoothstep(0.0, 0.05, uDive));
  }
`;

function createBubbleSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(24, 22, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(255,244,225,0.22)');
  g.addColorStop(0.82, 'rgba(255,248,236,0.58)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function DiveShaders() {
  const active = useKilnhouseStore((s) => s.active);
  const { camera } = useThree();
  const backRef = useRef<THREE.Mesh>(null);
  const frontRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.Points>(null);

  const beer = BEERS[active];

  const backMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DIVE_VERT,
        fragmentShader: DIVE_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDive: { value: 0 },
          uDeep: { value: 0 },
          uFront: { value: 0 },
          uBeerColor: { value: new THREE.Color(beer.colors.liquid) },
          uFoamColor: { value: new THREE.Color(beer.colors.foam) },
          uDarkColor: { value: new THREE.Color(beer.colors.deep) },
        },
      }),
    []
  );

  const frontMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DIVE_VERT,
        fragmentShader: DIVE_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDive: { value: 0 },
          uDeep: { value: 0 },
          uFront: { value: 1 },
          uBeerColor: { value: new THREE.Color(beer.colors.liquid) },
          uFoamColor: { value: new THREE.Color(beer.colors.foam) },
          uDarkColor: { value: new THREE.Color(beer.colors.deep) },
        },
      }),
    []
  );

  const bubbleData = useMemo(() => {
    const count = VIEW.isMobile ? 130 : 260;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const rand = mulberry32(4041);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 14;
      positions[i * 3 + 1] = (rand() - 0.5) * 8;
      positions[i * 3 + 2] = (rand() - 0.5) * 4;
      speeds[i] = 0.55 + rand() * 1.45;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: createBubbleSpriteTexture(),
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geo, mat, speeds, count };
  }, []);

  const targetBeerColor = useMemo(() => new THREE.Color(), []);
  const targetFoamColor = useMemo(() => new THREE.Color(), []);
  const targetDarkColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;
    const activeBeer = BEERS[useKilnhouseStore.getState().active];

    const showDive = RIG.dive > 0.004 && RIG.spot < 0.98;
    const showChillBubbles = RIG.bubbles > 0.01 && RIG.range < 0.95;

    if (backRef.current) backRef.current.visible = showDive;
    if (frontRef.current) frontRef.current.visible = showDive;

    if (showDive) {
      const persp = camera as THREE.PerspectiveCamera;
      const fovRad = THREE.MathUtils.degToRad(persp.fov);
      const aspect = persp.aspect || 16 / 9;

      const sizeAtZ = (z: number) => {
        const dist = Math.abs(persp.position.z - z);
        const h = 2 * Math.tan(fovRad * 0.5) * dist;
        return [h * aspect * 1.05, h * 1.05] as const;
      };

      const [bw, bh] = sizeAtZ(-4.5);
      backRef.current?.scale.set(bw, bh, 1);
      const [fw, fh] = sizeAtZ(2.6);
      frontRef.current?.scale.set(fw, fh, 1);

      targetBeerColor.set(activeBeer.colors.liquid);
      targetFoamColor.set(activeBeer.colors.foam);
      targetDarkColor.set(activeBeer.colors.deep);

      for (const m of [backMat, frontMat]) {
        m.uniforms.uTime.value = t;
        m.uniforms.uDive.value = RIG.dive * (1 - RIG.spot);
        m.uniforms.uDeep.value = RIG.deep;
        m.uniforms.uBeerColor.value.lerp(targetBeerColor, 0.15);
        m.uniforms.uFoamColor.value.lerp(targetFoamColor, 0.15);
        m.uniforms.uDarkColor.value.lerp(targetDarkColor, 0.15);
      }
    }

    if (bubblesRef.current) {
      const bubbleOpacity = Math.max(
        showDive ? RIG.dive * (1 - RIG.spot) * 0.65 : 0,
        showChillBubbles ? RIG.bubbles * 0.5 : 0
      );
      bubblesRef.current.visible = bubbleOpacity > 0.01;
      if (bubblesRef.current.visible) {
        bubbleData.mat.opacity = bubbleOpacity;
        const pos = bubbleData.geo.attributes.position as THREE.BufferAttribute;
        const boost = 0.85 + Math.min(3.5, Math.abs(RIG.vel) / 500);
        const surfaceY = showDive ? -3.4 + RIG.dive * 7.2 : 4.2;

        for (let i = 0; i < bubbleData.count; i++) {
          let y = pos.getY(i) + bubbleData.speeds[i] * boost * dt;
          const x = pos.getX(i) + Math.sin(t * 2 + i) * 0.004;
          if (y > surfaceY) y = -3.8 - (i % 7) * 0.25;
          pos.setXY(i, x, y);
        }
        pos.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      <mesh ref={backRef} position={[0, 0.35, -4.5]} material={backMat} renderOrder={1} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh ref={frontRef} position={[0, 0.35, 2.6]} material={frontMat} renderOrder={22} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <points
        ref={bubblesRef}
        geometry={bubbleData.geo}
        material={bubbleData.mat}
        renderOrder={24}
        visible={false}
      />
    </group>
  );
}
