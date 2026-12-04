import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { FavoritePrint, HoverHint } from '../types';

interface HangingPhotoWallProps {
  favorites: FavoritePrint[];
  activePrintIndex: number | null;
  interactive: boolean;
  onSelectPrint: (index: number) => void;
  onHoverHint: (hint: HoverHint | null) => void;
}

interface PrintLayout {
  index: number;
  colIndex: number;
  x: number;
  y: number;
  pivotY: number;
  z: number;
  width: number;
  height: number;
  restTiltZ: number;
  data: FavoritePrint;
}

interface StringLayout {
  colIndex: number;
  x: number;
  yTop: number;
  yBot: number;
  length: number;
}

// Deterministic pseudo-random generator so wall layout matches Blender checkpoint
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const HangingPhotoWall: React.FC<HangingPhotoWallProps> = ({
  favorites,
  activePrintIndex,
  interactive,
  onSelectPrint,
  onHoverHint,
}) => {
  // Build layout strictly inside the plaster wall breathing room:
  // Blender X in [-0.84, +0.84], Blender Z (Three Y) in [1.11, 1.76], Three Z = 0.022 in front of wall
  const { topTwineGeo, strings, prints } = useMemo(() => {
    const rng = mulberry32(42);
    const numCols = 9;

    // Top catenary twine spanning X in [-1.16, +1.16]
    const catPoints: THREE.Vector3[] = [];
    const nPts = 32;
    for (let i = 0; i < nPts; i++) {
      const t = i / (nPts - 1);
      const x = -1.16 + t * 2.32;
      const sag = 0.045 * (1 - Math.pow(2 * t - 1, 2));
      const y = 1.81 - sag;
      catPoints.push(new THREE.Vector3(x, y, 0.014));
    }
    const catCurve = new THREE.CatmullRomCurve3(catPoints);
    const topGeo = new THREE.TubeGeometry(catCurve, 64, 0.0024, 8, false);

    const strLayouts: StringLayout[] = [];
    const printLayouts: PrintLayout[] = [];
    let pCounter = 0;

    for (let c = 0; c < numCols; c++) {
      const t = c / (numCols - 1);
      const cx = -0.60 + t * 1.20;
      const tCat = (cx + 1.16) / 2.32;
      const sag = 0.045 * (1 - Math.pow(2 * tCat - 1, 2));
      const yTop = 1.81 - sag;
      const yBot = 1.10 + rng() * 0.12;
      const len = yTop - yBot;

      strLayouts.push({ colIndex: c, x: cx, yTop, yBot, length: len });

      const nPrints = c === 4 ? 3 : 4;
      const span = yTop - 0.07 - (yBot + 0.04);

      for (let p = 0; p < nPrints; p++) {
        if (pCounter >= favorites.length) break;
        const fav = favorites[pCounter];
        const frac = nPrints > 1 ? p / (nPrints - 1) : 0;
        const py = Math.max(1.11, yTop - 0.09 - frac * Math.max(span, 0.25) + (rng() - 0.5) * 0.028);
        const isLandscape = fav.orientation === 'landscape';
        const w = isLandscape ? 0.126 : 0.094;
        const h = isLandscape ? 0.094 : 0.124;
        const restTiltZ = ((rng() - 0.5) * 12 * Math.PI) / 180;

        printLayouts.push({
          index: pCounter,
          colIndex: c,
          x: cx,
          y: py,
          pivotY: py + h / 2,
          z: 0.026,
          width: w,
          height: h,
          restTiltZ,
          data: fav,
        });
        pCounter++;
      }
    }

    return { topTwineGeo: topGeo, strings: strLayouts, prints: printLayouts };
  }, [favorites]);

  // Physics state refs (zero React re-renders per frame!)
  const cursorRef = useRef({
    active: false,
    x: 0,
    y: 1.45,
    vx: 0,
    vy: 0,
    lastTime: 0,
  });

  const stringPhysics = useRef(
    strings.map(() => ({
      angleZ: 0,
      velZ: 0,
    }))
  );

  const printPhysics = useRef(
    prints.map((p) => ({
      rotX: 0,
      rotY: 0,
      rotZ: p.restTiltZ,
      velX: 0,
      velY: 0,
      velZ: 0,
    }))
  );

  const stringGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const printGroupRefs = useRef<(THREE.Group | null)[]>([]);

  // Materials (with procedural braided jute rope texture for the top catenary thread)
  const materials = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#7c6244';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = -128; i < 256; i += 14) {
        ctx.strokeStyle = '#a88c66';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
        ctx.strokeStyle = '#57422c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(i + 6, 0);
        ctx.lineTo(i + 134, 128);
        ctx.stroke();
      }
    }
    const twineTex = new THREE.CanvasTexture(c);
    twineTex.wrapS = twineTex.wrapT = THREE.RepeatWrapping;
    twineTex.colorSpace = THREE.SRGBColorSpace;
    twineTex.repeat.set(42, 2);

    const twineTop = new THREE.MeshStandardMaterial({
      map: twineTex,
      bumpMap: twineTex,
      bumpScale: 0.003,
      roughness: 0.94,
      metalness: 0.0,
    });
    const twine = new THREE.MeshStandardMaterial({
      color: '#8a6f4e',
      roughness: 0.94,
      metalness: 0.0,
    });
    const clothespin = new THREE.MeshStandardMaterial({
      color: '#b59064',
      roughness: 0.78,
      metalness: 0.0,
    });
    const cottonPaper = new THREE.MeshStandardMaterial({
      color: '#eee7da',
      roughness: 0.86,
      metalness: 0.0,
    });
    const blankInner = new THREE.MeshStandardMaterial({
      color: '#dad0be',
      roughness: 0.76,
      metalness: 0.0,
    });
    return { twineTop, twine, clothespin, cottonPaper, blankInner };
  }, []);

  // Load any optional user photo textures configured in gallery.json
  const photoTextures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    return prints.map((p) => {
      if (!p.data.image) return null;
      const tex = loader.load(p.data.image);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }, [prints]);

  // Real spring-pendulum physics loop (60–120fps)
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.033);
    const t = state.clock.elapsedTime;
    const cur = cursorRef.current;

    // Decay cursor velocity gently when mouse stops moving
    cur.vx *= Math.exp(-8.5 * dt);
    cur.vy *= Math.exp(-8.5 * dt);
    const speed = Math.hypot(cur.vx, cur.vy);

    // 1. Update vertical twine string coupled pendulum sway
    for (let i = 0; i < strings.length; i++) {
      const s = strings[i];
      const sp = stringPhysics.current[i];

      // Subtle ambient studio air draft
      const breeze = Math.sin(t * 0.72 + i * 0.85) * 0.005;

      if (cur.active && interactive && speed > 0.025) {
        const dx = s.x - cur.x;
        const dy = (s.yTop + s.yBot) * 0.5 - cur.y;
        const distSq = dx * dx + dy * dy * 0.3;
        if (distSq < 0.14) {
          const influence = Math.exp(-distSq / 0.036);
          sp.velZ += cur.vx * influence * 1.85 * dt;
        }
      }

      const k = 9.5;
      const damping = 2.0;
      const acc = -k * (sp.angleZ - breeze) - damping * sp.velZ;
      sp.velZ += acc * dt;
      sp.angleZ += sp.velZ * dt;
      sp.angleZ = THREE.MathUtils.clamp(sp.angleZ, -0.18, 0.18);

      const grp = stringGroupRefs.current[i];
      if (grp) {
        grp.rotation.z = sp.angleZ;
      }
    }

    // 2. Update each hanging print's top-clip-pivoted spring-pendulum flutter & coupled sway
    for (let i = 0; i < prints.length; i++) {
      const p = prints[i];
      const pp = printPhysics.current[i];
      const sp = stringPhysics.current[p.colIndex];
      const grp = printGroupRefs.current[i];
      if (!grp) continue;

      // Hide smoothly while unclipped in centered viewer
      const isUnclipped = activePrintIndex === i;
      grp.visible = !isUnclipped;
      if (isUnclipped) continue;

      const microBreezeX = Math.sin(t * 0.95 + i * 0.7) * 0.016;
      const microBreezeY = Math.cos(t * 0.78 + i * 1.1) * 0.014;

      if (cur.active && interactive && speed > 0.02) {
        const dx = p.x - cur.x;
        const dy = p.y - cur.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 0.12) {
          const falloff = Math.exp(-distSq / 0.028);
          // Directional wake: sweeping sideways twists Y & swings Z; vertical sweep lifts X
          pp.velY += cur.vx * falloff * 5.6 * dt;
          pp.velZ += cur.vx * falloff * 2.8 * dt;
          pp.velX += (-cur.vy * 2.6 + Math.abs(cur.vx) * 2.2) * falloff * dt;
        }
      }

      // Couple with parent string motion
      const targetZ = p.restTiltZ + sp.angleZ * 1.4;

      const kX = 11.5, dX = 2.2;
      const kY = 10.0, dY = 2.0;
      const kZ = 9.5, dZ = 2.1;

      pp.velX += (-kX * (pp.rotX - microBreezeX) - dX * pp.velX) * dt;
      pp.velY += (-kY * (pp.rotY - microBreezeY) - dY * pp.velY) * dt;
      pp.velZ += (-kZ * (pp.rotZ - targetZ) - dZ * pp.velZ) * dt;

      pp.rotX = THREE.MathUtils.clamp(pp.rotX + pp.velX * dt, -0.14, 0.48);
      pp.rotY = THREE.MathUtils.clamp(pp.rotY + pp.velY * dt, -0.46, 0.46);
      pp.rotZ = THREE.MathUtils.clamp(pp.rotZ + pp.velZ * dt, p.restTiltZ - 0.32, p.restTiltZ + 0.32);

      // Horizontal displacement + dynamic Z clearance so the vertical thread never clips in front of cards
      const drop = strings[p.colIndex].yTop - p.pivotY;
      const clearanceZ =
        Math.abs(Math.sin(pp.rotY)) * (p.width * 0.52) +
        Math.max(0, -Math.sin(pp.rotX)) * (p.height * 0.52) +
        Math.max(0, pp.rotX) * 0.012;
      grp.position.x = p.x + Math.sin(sp.angleZ) * drop;
      grp.position.y = p.pivotY;
      grp.position.z = p.z + clearanceZ;

      grp.rotation.set(pp.rotX, pp.rotY, pp.rotZ);
    }
  });

  const handleWallPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    const now = performance.now() / 1000;
    const cur = cursorRef.current;
    const dt = Math.max(now - cur.lastTime, 0.008);
    if (cur.active && dt < 0.25) {
      const nx = (e.point.x - cur.x) / dt;
      const ny = (e.point.y - cur.y) / dt;
      cur.vx = THREE.MathUtils.clamp(THREE.MathUtils.lerp(cur.vx, nx, 0.45), -4.5, 4.5);
      cur.vy = THREE.MathUtils.clamp(THREE.MathUtils.lerp(cur.vy, ny, 0.45), -4.5, 4.5);
    }
    cur.x = e.point.x;
    cur.y = e.point.y;
    cur.active = true;
    cur.lastTime = now;
  };

  const handleWallPointerOut = () => {
    cursorRef.current.active = false;
  };

  return (
    <group name="Dynamic_PhotoWall">
      {/* Invisible cursor-wake sensing plane over the hanging wall */}
      <mesh
        position={[0, 1.44, 0.032]}
        onPointerMove={handleWallPointerMove}
        onPointerOut={handleWallPointerOut}
      >
        <planeGeometry args={[2.0, 0.85]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Top catenary braided twine */}
      <mesh geometry={topTwineGeo} material={materials.twineTop} castShadow />

      {/* 12 vertical twine strings pivoting from top catenary */}
      {strings.map((s, idx) => (
        <group
          key={s.colIndex}
          ref={(el) => {
            stringGroupRefs.current[idx] = el;
          }}
          position={[s.x, s.yTop, 0.014]}
        >
          <mesh position={[0, -s.length / 2, 0]} material={materials.twine} castShadow>
            <cylinderGeometry args={[0.0009, 0.0009, s.length, 6]} />
          </mesh>
        </group>
      ))}

      {/* ~40 cotton-paper prints with 3D wooden clothespins */}
      {prints.map((p, idx) => {
        const tex = photoTextures[idx];
        return (
          <group
            key={p.data.id}
            ref={(el) => {
              printGroupRefs.current[idx] = el;
            }}
            position={[p.x, p.pivotY, p.z]}
            rotation={[0, 0, p.restTiltZ]}
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onHoverHint(null);
              onSelectPrint(idx);
            }}
            onPointerOver={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default';
            }}
          >
            {/* Outer white cotton-paper border hanging below top clothespin pivot */}
            <mesh position={[0, -p.height / 2, 0]} material={materials.cottonPaper} castShadow receiveShadow>
              <boxGeometry args={[p.width, p.height, 0.0014]} />
            </mesh>

            {/* Inner blank placeholder or user photo slot */}
            <mesh position={[0, -p.height / 2 + 0.001, 0.0009]}>
              <planeGeometry args={[p.width - 0.012, p.height - 0.015]} />
              {tex ? (
                <meshStandardMaterial map={tex} roughness={0.62} />
              ) : (
                <primitive object={materials.blankInner} attach="material" />
              )}
            </mesh>

            {/* 3D wooden clothespin at pivot */}
            <mesh
              position={[0, 0.005, 0.002]}
              material={materials.clothespin}
              castShadow
            >
              <boxGeometry args={[0.008, 0.026, 0.009]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
