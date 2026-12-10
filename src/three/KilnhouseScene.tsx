import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { BEERS, BeerProduct } from '../data/beers';
import {
  choosePoseSet,
  detectSoftwareGl,
  LABEL_ROWS,
  RANGE_BOXES,
  RIG,
  SLIDER_STATE,
  subscribeRenderWakeup,
  VIEW,
  wakeRenderer,
} from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import {
  clamp,
  clamp01,
  computeReadLitRow,
  damp,
  easeOutBack,
  easeOutCubic,
  lerp,
  mulberry32,
  solveLipOverRim,
} from '../utils/kilnhouse';
import { CAN_LABEL_BOTTOM, CAN_LABEL_HEIGHT, CAN_TOTAL_HEIGHT, getCanGeometryBundle } from './canGeometry';
import { paintCanLabelTexture, repaintCanLabelTexture } from './labelPainter';
import { getCondensationMaps } from './condensationGenerator';
import { buildIngredientMesh, CharacterFaceRig, createCharacterFace } from './ingredients3D';
import { DiveShaders } from './DiveShaders';
import { PourScene } from './PourScene';

interface LabelShaderUniforms {
  uSpot: { value: number };
  uLitRow: { value: number };
  uFrost: { value: number };
  uCondenseData: { value: THREE.DataTexture };
}

/**
 * Extends MeshPhysicalMaterial with onBeforeCompile so the printed label stays fully PBR
 * while supporting both Read-The-Can warm spotlight band AND Ice-Cold condensation refraction/wetness.
 */
function createPatchedLabelMaterial(
  labelTex: THREE.CanvasTexture,
  brushedRoughness: THREE.CanvasTexture,
  condenseNormal: THREE.DataTexture,
  condenseData: THREE.DataTexture
): { material: THREE.MeshPhysicalMaterial; uniforms: LabelShaderUniforms } {
  const uniforms: LabelShaderUniforms = {
    uSpot: { value: 0 },
    uLitRow: { value: 0.65 },
    uFrost: { value: 0 },
    uCondenseData: { value: condenseData },
  };

  const material = new THREE.MeshPhysicalMaterial({
    map: labelTex,
    roughnessMap: brushedRoughness,
    normalMap: condenseNormal,
    normalScale: new THREE.Vector2(0, 0),
    metalness: 0.16,
    roughness: 0.25,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSpot = uniforms.uSpot;
    shader.uniforms.uLitRow = uniforms.uLitRow;
    shader.uniforms.uFrost = uniforms.uFrost;
    shader.uniforms.uCondenseData = uniforms.uCondenseData;

    shader.fragmentShader =
      `
      uniform float uSpot;
      uniform float uLitRow;
      uniform float uFrost;
      uniform sampler2D uCondenseData;
      ` + shader.fragmentShader;

    // Refract & deepen label under water beads + frost mist in Ice Cold section
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #ifdef USE_MAP
        vec2 kilnUv = vMapUv;
        vec4 cData = texture2D(uCondenseData, kilnUv * vec2(1.0, 1.0));
        float beadCov = cData.b * uFrost;
        float mistAmt = cData.a * uFrost;
        vec2 refr = (cData.rg - 0.5) * 0.018 * beadCov;
        vec4 sampledDiffuseColor = texture2D(map, kilnUv + refr);
        // Wet print deepens inside beads, subtle cold mist pales dry areas without washing out ink
        sampledDiffuseColor.rgb *= mix(1.0, 0.84, beadCov * 0.55);
        sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.86, 0.92, 0.98), mistAmt * 0.11);
        // Subtle bright lower caustic edge on water droplets
        float causticEdge = smoothstep(0.22, 0.78, cData.g) * beadCov;
        sampledDiffuseColor.rgb += vec3(0.24, 0.30, 0.38) * causticEdge * 0.28;
        diffuseColor *= sampledDiffuseColor;
      #endif
      `
    );

    // Read-The-Can warm spotlight band sweeping down the back panel
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      #ifdef USE_MAP
        if (uSpot > 0.005) {
          float dy = abs(vMapUv.y - uLitRow);
          float band = exp(-(dy * dy) / (2.0 * 0.052 * 0.052));
          float spill = exp(-(dy * dy) / (2.0 * 0.18 * 0.18)) * 0.26;
          float lit = 0.14 + band * 1.42 + spill;
          vec3 warmTint = mix(vec3(1.0), vec3(1.22, 0.92, 0.72), band * uSpot);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * lit * warmTint, uSpot);
        }
      #endif
      #include <dithering_fragment>
      `
    );
  };

  material.customProgramCacheKey = () => 'kilnhouse-label-v1';
  return { material, uniforms };
}

interface SingleCanItem {
  beer: BeerProduct;
  groupRef: React.RefObject<THREE.Group | null>;
  labelMat: THREE.MeshPhysicalMaterial;
  uniforms: LabelShaderUniforms;
  dropletMat: THREE.MeshPhysicalMaterial;
  metalMat: THREE.MeshStandardMaterial;
  curPose: { x: number; y: number; z: number; s: number; rx: number; ry: number; rz: number };
  openTurn: number;
}

const GARNISH_SLOTS = [
  // 2 large fruits (left-high + right-low character)
  { kind: 'fruitA', x: -0.44, y: 0.22, z: 0.35, size: 0.84, delay: 0.0 },
  { kind: 'char', x: 0.38, y: -0.22, z: 0.45, size: 0.86, delay: 0.08 },
  // 3 small secondary ingredients
  { kind: 'sec', x: -0.68, y: -0.24, z: 0.2, size: 0.56, delay: 0.14 },
  { kind: 'sec', x: 0.58, y: 0.34, z: 0.22, size: 0.54, delay: 0.2 },
  { kind: 'sec', x: 0.82, y: 0.04, z: -0.1, size: 0.48, delay: 0.24 },
  // 4 scanned botanical leaves
  { kind: 'leaf', x: -0.58, y: -0.55, z: 0.25, size: 0.85, delay: 0.16 },
  { kind: 'leaf', x: 0.74, y: 0.52, z: 0.1, size: 0.78, delay: 0.22 },
  { kind: 'leaf', x: 0.56, y: -0.52, z: 0.3, size: 0.92, delay: 0.26 },
  { kind: 'leaf', x: 0.84, y: -0.78, z: 0.15, size: 0.76, delay: 0.3 },
] as const;

interface GarnishKit {
  root: THREE.Group;
  pieces: THREE.Group[];
  face: CharacterFaceRig;
}

function HeroGarnishLayer() {
  const containerRef = useRef<THREE.Group>(null);
  const kitsRef = useRef<Map<number, GarnishKit>>(new Map());
  const { camera } = useThree();

  useEffect(() => {
    if (!containerRef.current) return;
    const kits = new Map<number, GarnishKit>();

    BEERS.forEach((beer) => {
      const root = new THREE.Group();
      root.visible = beer.index === 0;
      const pieces: THREE.Group[] = [];

      const slotCount = VIEW.isMobile ? 5 : GARNISH_SLOTS.length;
      for (let i = 0; i < slotCount; i++) {
        const slot = GARNISH_SLOTS[i];
        const holder = new THREE.Group();
        const type =
          slot.kind === 'leaf'
            ? 'leaf'
            : slot.kind === 'sec'
              ? beer.ingredients[1]
              : beer.ingredients[0];
        const mesh = buildIngredientMesh(type);
        holder.add(mesh);
        root.add(holder);
        pieces.push(holder);
      }

      const face = createCharacterFace(beer.breath);
      // Attach face to the character slot (index 1)
      if (pieces[1]) {
        face.group.position.set(0.02, 0.02, 0.32);
        face.group.scale.setScalar(1.18);
        pieces[1].add(face.group);
      }

      containerRef.current!.add(root);
      kits.set(beer.index, { root, pieces, face });
    });

    kitsRef.current = kits;
    return () => {
      kits.forEach((k) => containerRef.current?.remove(k.root));
      kits.clear();
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;
    const activeIdx = useKilnhouseStore.getState().active;
    const heroPresence = clamp01(1 - RIG.story * 1.45) * clamp01(RIG.intro);

    const persp = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(persp.fov);
    const worldH = 2 * Math.tan(fovRad * 0.5) * persp.position.z;
    const poseSet = choosePoseSet();
    const canH = poseSet.heroRest.s * worldH;

    const nowSec = performance.now() / 1000;
    const arriveAge = Math.max(0, nowSec - SLIDER_STATE.garnishArriveStart);
    const leaveAge = Math.max(0, nowSec - SLIDER_STATE.garnishLeaveStart);
    const prevIdx = SLIDER_STATE.garnishPrevBeer;

    kitsRef.current.forEach((kit, idx) => {
      const isCurrent = idx === activeIdx;
      const isLeaving = idx === prevIdx && idx !== activeIdx && leaveAge < 0.85;

      kit.root.visible = heroPresence > 0.01 && (isCurrent || isLeaving);
      if (!kit.root.visible) return;

      const spread = 1 + RIG.story * 1.5;

      kit.pieces.forEach((piece, sIdx) => {
        const slot = GARNISH_SLOTS[sIdx];
        const baseX = slot.x * canH * spread;
        const baseY = slot.y * canH * spread;
        const baseZ = slot.z;

        if (isLeaving) {
          const q = clamp01(leaveAge / 0.72);
          const q2 = q * q;
          piece.position.set(
            baseX - SLIDER_STATE.garnishDir * canH * 2.2 * q2,
            baseY + canH * 0.85 * q2,
            baseZ
          );
          piece.scale.setScalar(slot.size * canH * 0.28 * Math.max(0.001, 1 - 0.65 * q) * heroPresence);
          piece.rotation.z = q * 5.2 * SLIDER_STATE.garnishDir;
        } else {
          const p = clamp01((arriveAge - 0.14 - slot.delay * 0.7) / 0.82);
          const e = easeOutCubic(p);
          const offsetX = SLIDER_STATE.garnishDir * lerp(canH * 1.65, 0, e);
          const bob = Math.sin(t * (1.2 + sIdx * 0.18) + sIdx * 1.4) * 0.07;
          const parX = RIG.pointerX * (0.14 + (sIdx % 3) * 0.05);
          const parY = RIG.pointerY * (0.09 + (sIdx % 2) * 0.04);

          piece.position.set(baseX + offsetX + parX, baseY + bob + parY, baseZ);
          const popScale = slot.size * canH * 0.28 * Math.max(0.001, easeOutBack(p)) * heroPresence;
          piece.scale.setScalar(popScale);

          if (slot.kind === 'char') {
            // Keep character upright so googly eyes and smile always read cleanly
            piece.rotation.set(
              Math.sin(t * 1.4) * 0.08,
              Math.cos(t * 1.1) * 0.12,
              Math.sin(t * 1.8) * 0.06 + (1 - p) * 2.2
            );
          } else {
            piece.rotation.set(
              t * 0.22 + sIdx,
              t * 0.28 + sIdx * 1.7 + (1 - p) * 3.8,
              Math.sin(t * 0.7 + sIdx) * 0.3
            );
          }
        }
      });

      if (isCurrent) {
        kit.face.update(t, dt, RIG.pointerX, RIG.pointerY, false);
      }
    });
  });

  return <group ref={containerRef} />;
}

/**
 * Instanced 3D ingredient storm for Section 03 (Flavour) driven by RIG.burst, RIG.orbit & RIG.wind.
 */
function FlavourStormLayer() {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const stormCount = VIEW.isMobile ? 16 : 30;

  const items = useMemo(() => {
    const rand = mulberry32(3033);
    return Array.from({ length: stormCount }, (_, i) => {
      const isOrbit = i < (VIEW.isMobile ? 5 : 9);
      return {
        isOrbit,
        angle0: rand() * Math.PI * 2,
        speed: (0.45 + rand() * 0.75) * (rand() > 0.5 ? 1 : -1),
        radius: isOrbit ? 0.55 + rand() * 0.45 : 0.65 + rand() * 1.15,
        y0: (rand() - 0.5) * 6.5,
        rise: 0.42 + rand() * 0.85,
        size: (isOrbit ? 0.75 : 0.62) + rand() * 0.55,
        delay: rand() * 0.35,
        rotSpeed: new THREE.Vector3(
          (rand() - 0.5) * 1.8,
          (rand() - 0.5) * 1.8,
          (rand() - 0.5) * 1.4
        ),
        slotMod: i % 3,
      };
    });
  }, [stormCount]);

  // Pre-build 6 beer storm mesh pools so switching beers compiles nothing
  const beerMeshes = useMemo(() => {
    return BEERS.map((beer) => {
      const holder = new THREE.Group();
      holder.visible = false;
      const children: THREE.Group[] = [];
      for (let i = 0; i < stormCount; i++) {
        const ingType = beer.ingredients[i % 3];
        const m = buildIngredientMesh(ingType);
        holder.add(m);
        children.push(m);
      }
      return { holder, children };
    });
  }, [stormCount]);

  const windPhaseRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const activeIdx = useKilnhouseStore.getState().active;
    const openCard = useKilnhouseStore.getState().openCard;
    const burst = Math.max(RIG.burst, openCard !== null ? 0.75 : 0);

    if (!groupRef.current) return;
    groupRef.current.visible = burst > 0.005;
    if (!groupRef.current.visible) return;

    windPhaseRef.current += RIG.wind * dt * 0.85;
    const wp = windPhaseRef.current;

    const persp = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(persp.fov);
    const worldH = 2 * Math.tan(fovRad * 0.5) * persp.position.z;
    const worldW = worldH * (persp.aspect || 16 / 9);
    const canH = choosePoseSet().tasting.from.s * worldH;

    const targetBeer = openCard !== null ? openCard : activeIdx;
    const centerX = openCard !== null && RANGE_BOXES[openCard]?.ready ? RANGE_BOXES[openCard].x * worldW : 0;
    const centerY =
      openCard !== null && RANGE_BOXES[openCard]?.ready
        ? (RANGE_BOXES[openCard].y + (VIEW.y - RIG.rangeTop) / Math.max(1, VIEW.height)) * worldH
        : 0;

    beerMeshes.forEach((pool, bIdx) => {
      pool.holder.visible = bIdx === targetBeer;
      if (!pool.holder.visible) return;

      for (let i = 0; i < stormCount; i++) {
        const it = items[i];
        const child = pool.children[i];
        const appear = easeOutBack(clamp01(burst * 1.45 - it.delay));

        if (it.isOrbit || openCard !== null) {
          const angle = it.angle0 + RIG.orbit * it.speed * Math.PI * 1.4 + wp * it.speed;
          const r = (openCard !== null ? 0.42 : it.radius) * canH * (0.3 + 0.7 * appear);
          const y = (it.y0 * 0.18) * canH;
          dummy.position.set(centerX + Math.cos(angle) * r, centerY + y, Math.sin(angle) * r * 0.7);
          dummy.scale.setScalar(Math.max(0.001, it.size * 0.55 * appear));
        } else {
          const angle = it.angle0 + wp * 0.45 * it.speed;
          const r = 0.55 + worldW * 0.46 * it.radius;
          const span = worldH * 1.25;
          const rawY = ((it.y0 + wp * it.rise * 1.6) % span + span) % span - span * 0.5;
          const edgeFade = clamp01(1 - Math.abs(rawY) / (span * 0.48));
          dummy.position.set(Math.cos(angle) * r, rawY, clamp(Math.sin(angle) * 2.8, -3.2, 2.2));
          dummy.scale.setScalar(Math.max(0.001, it.size * 0.68 * appear * edgeFade));
        }

        child.position.copy(dummy.position);
        child.scale.copy(dummy.scale);
        child.rotation.set(
          state.clock.elapsedTime * it.rotSpeed.x + i,
          state.clock.elapsedTime * it.rotSpeed.y + i,
          state.clock.elapsedTime * it.rotSpeed.z
        );
      }
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      {beerMeshes.map((p, i) => (
        <primitive key={BEERS[i].id} object={p.holder} />
      ))}
    </group>
  );
}

/**
 * Software-WebGL demand pacing using gl.fenceSync + afterDraw so headless Chromium never stalls.
 */
function SoftwareGlPacer({ isSoft }: { isSoft: boolean }) {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    if (!isSoft) return;
    let alive = true;
    let timerId = 0;
    let busy = false;

    const scheduleAfterDraw = () => {
      if (!alive || busy) return;
      busy = true;
      invalidate();

      const ctx = gl.getContext() as WebGL2RenderingContext;
      const done = () => {
        if (!alive) return;
        busy = false;
        timerId = window.setTimeout(() => {
          if (alive) scheduleAfterDraw();
        }, 120);
      };

      if (ctx && typeof ctx.fenceSync === 'function') {
        const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        const poll = () => {
          if (!alive) {
            if (sync) ctx.deleteSync(sync);
            return;
          }
          const st = sync ? ctx.getSyncParameter(sync, ctx.SYNC_STATUS) : ctx.SIGNALED;
          if (st === ctx.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) ctx.deleteSync(sync);
            done();
          }
        };
        timerId = window.setTimeout(poll, 8);
      } else {
        timerId = window.setTimeout(done, 120);
      }
    };

    const unsub = subscribeRenderWakeup(() => {
      if (!busy) scheduleAfterDraw();
    });

    scheduleAfterDraw();
    return () => {
      alive = false;
      unsub();
      window.clearTimeout(timerId);
    };
  }, [isSoft, gl, invalidate]);

  return null;
}

function CoreSceneContent({ isSoft }: { isSoft: boolean }) {
  const { gl, camera, scene } = useThree();
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const rimLRef = useRef<THREE.SpotLight>(null);
  const rimRRef = useRef<THREE.SpotLight>(null);

  const geo = useMemo(() => getCanGeometryBundle(), []);
  const condense = useMemo(() => getCondensationMaps(), []);

  // Build all 6 beer cans once (never re-created on beer switch!)
  const cans = useMemo<SingleCanItem[]>(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    return BEERS.map((beer) => {
      const labelTex = paintCanLabelTexture(beer, maxAniso);
      const { material: labelMat, uniforms } = createPatchedLabelMaterial(
        labelTex,
        geo.brushedRoughnessMap,
        condense.normalMap,
        condense.dataMap
      );

      const dropletMat = new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        normalMap: condense.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.04,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const metalMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(beer.colors.lid),
        metalness: 0.9,
        roughness: 0.2,
        roughnessMap: geo.brushedRoughnessMap,
      });

      return {
        beer,
        groupRef: { current: null },
        labelMat,
        uniforms,
        dropletMat,
        metalMat,
        curPose: {
          x: 0,
          y: -1.1,
          z: 0,
          s: 0.5,
          rx: 0,
          ry: 0,
          rz: 0,
        },
        openTurn: 0,
      };
    });
  }, [geo, condense, gl]);

  // Signal 3D readiness as soon as labels & materials are mounted
  useEffect(() => {
    const timer = window.setTimeout(() => {
      useKilnhouseStore.getState().setReady(true);
    }, 180);
    return () => window.clearTimeout(timer);
  }, []);

  // Repaint labels once Google fonts (Big Shoulders Display / Instrument Serif) finish loading
  useEffect(() => {
    if (!document.fonts || !document.fonts.ready) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      const maxAniso = gl.capabilities.getMaxAnisotropy();
      cans.forEach((c) => {
        repaintCanLabelTexture(c.beer, maxAniso);
      });
      wakeRenderer();
    });
    return () => {
      cancelled = true;
    };
  }, [cans, gl]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;
    const store = useKilnhouseStore.getState();
    const activeIdx = store.active;
    const hoveredCard = store.hoveredCard;
    const openCard = store.openCard;

    // Sleep rendering past the line-up section when nothing in main 3D layer is visible
    const pastRange = VIEW.y > RIG.rangeEnd + VIEW.height * 0.25;

    // Dynamic lighting transitions for Section 02 (Read The Can)
    const s = RIG.spot;
    if (ambientRef.current) ambientRef.current.intensity = lerp(0.52, 0.08, s);
    if (keyRef.current) keyRef.current.intensity = lerp(1.65, 0.24, s);
    if (fillRef.current) fillRef.current.intensity = lerp(0.92, 0.14, s);
    if (rimLRef.current) rimLRef.current.intensity = 6.5 * s;
    if (rimRRef.current) rimRRef.current.intensity = 4.2 * s;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = lerp(1.0, 0.22, s);
    }

    const persp = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(persp.fov);
    const worldH = 2 * Math.tan(fovRad * 0.5) * persp.position.z;
    const worldW = worldH * (persp.aspect || 16 / 9);
    const poseSet = choosePoseSet();

    const litRow = computeReadLitRow(RIG.read, LABEL_ROWS[activeIdx]);

    cans.forEach((item, i) => {
      const grp = item.groupRef.current;
      if (!grp) return;

      if (pastRange) {
        grp.visible = false;
        return;
      }

      const isActive = i === activeIdx;
      const slideSlot = SLIDER_STATE.cans[i];
      const off = slideSlot.off;
      const side = slideSlot.side;

      // 1. Hero slider pose
      const heroIntroLift = (1 - easeOutCubic(clamp01(RIG.intro))) * -0.92;
      const heroX = poseSet.heroRest.x + side * off * 0.22;
      const heroY =
        poseSet.heroRest.y -
        off * 1.15 +
        Math.sin(t * 0.95 + i) * 0.012 +
        heroIntroLift;
      const heroZ = off * 0.75;
      const heroS = poseSet.heroRest.s;
      const heroRx = poseSet.heroRest.rx + off * 0.32;
      const heroRy = poseSet.heroRest.ry + side * off * Math.PI * 1.3 + Math.sin(t * 0.65 + i) * 0.22;
      const heroRz = poseSet.heroRest.rz + side * off * 0.85;

      // 2. Solo story pose (Dive -> Read -> Flavour -> Chill -> Pour)
      let storyX = isActive ? RIG.pose.x : heroX + side * 1.4;
      let storyY = isActive ? RIG.pose.y : heroY - 1.4;
      const storyZ = isActive ? 0 : -1.5;
      const storyS = isActive ? RIG.pose.s : heroS * 0.6;
      const storyRx = isActive ? RIG.pose.rx : heroRx;
      const storyRy = isActive ? RIG.pose.ry : heroRy;
      const storyRz = isActive ? RIG.pose.rz : heroRz;

      // Read-The-Can: keep lit row vertically anchored at RIG.readY
      if (isActive && RIG.spot > 0.01) {
        const wallOffset = (CAN_LABEL_BOTTOM + CAN_LABEL_HEIGHT * litRow) / CAN_TOTAL_HEIGHT;
        const targetReadY = RIG.readY - wallOffset * storyS;
        storyY = lerp(storyY, targetReadY, RIG.spot);
      }

      // Pour: lock can lip cleanly over pint glass rim with aspect-ratio correction
      if (isActive && RIG.lock > 0.01) {
        const aspect = persp.aspect || VIEW.width / Math.max(1, VIEW.height);
        const solved = solveLipOverRim(storyRz, storyS, RIG.gx, RIG.gy, RIG.gs, aspect);
        storyX = lerp(storyX, solved.x, RIG.lock);
        storyY = lerp(storyY, solved.y, RIG.lock);
        RIG.pourLipX = solved.lipX;
        RIG.pourLipY = solved.lipY;
      }

      // Blend Hero -> Story
      const storyT = easeOutCubic(clamp01(RIG.story));
      let tx = lerp(heroX, storyX, storyT);
      let ty = lerp(heroY, storyY, storyT);
      let tz = lerp(heroZ, storyZ, storyT);
      let ts = lerp(heroS, storyS, storyT);
      let trx = lerp(heroRx, storyRx, storyT);
      let try_ = lerp(heroRy, storyRy, storyT);
      let trz = lerp(heroRz, storyRz, storyT);

      // 3. Range Line-Up pose (cans land inside measured DOM card boxes)
      const box = RANGE_BOXES[i];
      const rangeLand = isActive
        ? easeOutCubic(clamp01(RIG.range))
        : easeOutCubic(clamp01(RIG.range * 1.55 - 0.22 - 0.06 * i));

      if (rangeLand > 0.002 && box.ready) {
        const scrollShiftY = (VIEW.y - RIG.rangeTop) / Math.max(1, VIEW.height);
        const cardX = box.x;
        let cardY = box.y + scrollShiftY;
        let cardS = box.s;
        let cardRy = Math.round(try_ / (Math.PI * 2)) * (Math.PI * 2);
        let cardRz = 0;

        if (hoveredCard === i) {
          cardY += 0.022;
          cardS *= 1.07;
          cardRy += Math.sin(t * 2.4) * 0.25;
          cardRz = Math.sin(t * 2.0) * 0.05;
        }
        const openTarget = openCard === i ? Math.PI * 2 : 0;
        item.openTurn = damp(item.openTurn, openTarget, 4.5, dt);
        cardRy += item.openTurn;

        tx = lerp(tx, cardX, rangeLand);
        ty = lerp(ty, cardY, rangeLand);
        tz = lerp(tz, 0, rangeLand);
        ts = lerp(ts, cardS, rangeLand);
        trx = lerp(trx, 0.04, rangeLand);
        try_ = lerp(try_, cardRy, rangeLand);
        trz = lerp(trz, cardRz, rangeLand);
      }

      // Scroll velocity lean + cursor parallax
      const lean =
        clamp(RIG.vel * 0.00028, -0.45, 0.45) *
        (1 - RIG.lock) *
        (1 - 0.8 * RIG.spot) *
        (1 - RIG.range);
      try_ += lean;
      trx += lean * 0.2;
      trz -= lean * 0.12;

      const parMask = (1 - 0.72 * RIG.story) * (1 - RIG.range) * (1 - RIG.lock);
      tx += RIG.pointerX * 0.022 * parMask;
      ty += RIG.pointerY * 0.016 * parMask;
      try_ += RIG.pointerX * 0.22 * parMask;
      trx -= RIG.pointerY * 0.08 * parMask;

      // Visibility check so inactive cans don't streak across screen
      const heroVis = isActive
        ? clamp01(1 - RIG.story * 2.5)
        : clamp01((1 - off) * 20) * (1 - clamp01(RIG.story * 2.5));
      const storyVis = isActive ? clamp01(RIG.story * 3) : 0;
      const rangeVis = rangeLand;
      const vis = Math.max(heroVis, storyVis, rangeVis);

      grp.visible = vis > 0.02;
      if (!grp.visible) {
        item.curPose = { x: tx, y: ty, z: tz, s: ts, rx: trx, ry: try_, rz: trz };
        return;
      }

      if (vis < 0.06 || isSoft) {
        item.curPose = { x: tx, y: ty, z: tz, s: ts, rx: trx, ry: try_, rz: trz };
      } else {
        item.curPose.x = damp(item.curPose.x, tx, 8.5, dt);
        item.curPose.y = damp(item.curPose.y, ty, 8.5, dt);
        item.curPose.z = damp(item.curPose.z, tz, 8.5, dt);
        item.curPose.s = damp(item.curPose.s, ts, 8.5, dt);
        item.curPose.rx = damp(item.curPose.rx, trx, 8.5, dt);
        item.curPose.ry = damp(item.curPose.ry, try_, 8.5, dt);
        item.curPose.rz = damp(item.curPose.rz, trz, 8.5, dt);
      }

      grp.position.set(
        item.curPose.x * worldW,
        item.curPose.y * worldH + 0.35,
        item.curPose.z
      );
      const worldScale = (item.curPose.s * worldH) / CAN_TOTAL_HEIGHT;
      grp.scale.setScalar(Math.max(0.001, worldScale));
      grp.rotation.set(item.curPose.rx, item.curPose.ry, item.curPose.rz);

      // Update per-can custom shader uniforms (Read-The-Can spotlight + Ice-Cold condensation)
      const frostAmt = isActive ? RIG.frost : 0;
      item.uniforms.uSpot.value = isActive ? RIG.spot : 0;
      item.uniforms.uLitRow.value = litRow;
      item.uniforms.uFrost.value = frostAmt;
      item.labelMat.normalScale.set(frostAmt * 0.44, frostAmt * 0.44);
      item.dropletMat.opacity = frostAmt * 0.26;
    });
  });

  return (
    <>
      <SoftwareGlPacer isSoft={isSoft} />

      {/* Studio 3-point + Read-The-Can rim lighting */}
      <ambientLight ref={ambientRef} intensity={0.52} color="#fff7ef" />
      <directionalLight ref={keyRef} position={[4, 6, 6]} intensity={1.65} color="#fff4e4" />
      <directionalLight ref={fillRef} position={[-6, 2, 3]} intensity={0.92} color="#d4e6ff" />
      <spotLight
        ref={rimLRef}
        position={[-4.5, 2.2, 4.5]}
        intensity={0}
        angle={0.55}
        penumbra={0.8}
        color="#ff7a2e"
      />
      <spotLight
        ref={rimRRef}
        position={[4.8, 0.5, 3.8]}
        intensity={0}
        angle={0.55}
        penumbra={0.8}
        color="#ff9944"
      />

      {/* Procedural studio softbox environment with balanced mid-tone surround + crisp vertical highlights for photorealistic brushed aluminium */}
      <Environment resolution={isSoft ? 128 : 256} frames={1}>
        <Lightformer form="rect" intensity={0.48} position={[0, 0, -14]} scale={[42, 42, 1]} color="#a39e96" />
        <Lightformer form="rect" intensity={0.44} position={[0, 0, 14]} scale={[42, 42, 1]} rotation={[0, Math.PI, 0]} color="#b0aba3" />
        <Lightformer form="rect" intensity={0.52} position={[-14, 0, 0]} scale={[42, 42, 1]} rotation={[0, Math.PI / 2, 0]} color="#9d9992" />
        <Lightformer form="rect" intensity={0.5} position={[14, 0, 0]} scale={[42, 42, 1]} rotation={[0, -Math.PI / 2, 0]} color="#9e9890" />
        <Lightformer form="rect" intensity={2.2} position={[0, 10, 2]} scale={[16, 12, 1]} rotation={[Math.PI / 2, 0, 0]} color="#fffcf7" />
        <Lightformer form="rect" intensity={3.0} position={[-7, 1, 5]} scale={[2.4, 13, 1]} rotation={[0, Math.PI / 3, 0]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.6} position={[7, 1, 5]} scale={[2.4, 13, 1]} rotation={[0, -Math.PI / 3, 0]} color="#fff3e4" />
        <Lightformer form="ring" intensity={1.4} position={[0, 2, 9]} scale={[5.5, 5.5, 1]} color="#fff7ee" />
        <Lightformer form="rect" intensity={0.75} position={[0, -9, 1]} scale={[22, 16, 1]} rotation={[-Math.PI / 2, 0, 0]} color="#cbb8a1" />
      </Environment>

      {/* Dive In liquid sheets & bubbles */}
      <DiveShaders />

      {/* All six 500 ml aluminium beer cans */}
      {cans.map((item) => (
        <group key={item.beer.id} ref={item.groupRef} visible={item.beer.index === 0}>
          {/* Printed label wall */}
          <mesh geometry={geo.labelWall} material={item.labelMat} renderOrder={10} />
          {/* Condensation droplet sheen shell */}
          <mesh geometry={geo.dropletShell} material={item.dropletMat} renderOrder={11} />
          {/* Tapered aluminium shoulder & rolled top rim */}
          <mesh geometry={geo.shoulderAndRim} material={item.metalMat} renderOrder={10} />
          {/* Stepped bottom chine & recessed dome */}
          <mesh geometry={geo.bottomChine} material={item.metalMat} renderOrder={10} />
          {/* Countersunk lid plate, pull-tab & rivet */}
          <mesh geometry={geo.lidPlate} material={item.metalMat} renderOrder={10} />
          <mesh geometry={geo.pullTab} material={item.metalMat} renderOrder={10} />
          <mesh geometry={geo.rivet} material={item.metalMat} renderOrder={10} />
          {/* Soft contact shadow plane underneath */}
          <mesh
            geometry={geo.shadowPlane}
            position={[0, -1.55, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={4}
          >
            <meshBasicMaterial
              map={geo.contactShadowMap}
              transparent
              depthWrite={false}
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}

      {/* Hero garnish ingredients & googly-eyed character face */}
      <HeroGarnishLayer />

      {/* Section 03 Flavour exploding ingredient orbit & storm */}
      <FlavourStormLayer />

      {/* Section 05 Perfect Pour pint glass & ballistic stream */}
      <PourScene />
    </>
  );
}

export function KilnhouseScene() {
  const [isSoft] = useState(() => detectSoftwareGl());
  const dpr: [number, number] = isSoft ? [1, 1] : VIEW.isMobile ? [1.2, 1.6] : [1.25, 2];

  return (
    <div
      data-testid="kilnhouse-webgl-layer"
      className="fixed inset-0 z-20 pointer-events-none [&_canvas]:!pointer-events-none select-none"
      aria-hidden="true"
    >
      <Canvas
        frameloop={isSoft ? 'demand' : 'always'}
        dpr={dpr}
        style={{ pointerEvents: 'none' }}
        camera={{ position: [0, 0.35, 10], fov: 30, near: 0.1, far: 100 }}
        gl={{
          alpha: true,
          antialias: !isSoft,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <CoreSceneContent isSoft={isSoft} />
      </Canvas>
    </div>
  );
}
