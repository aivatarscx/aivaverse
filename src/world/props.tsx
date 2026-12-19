import { useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAT, leafFor, stdM } from './materials';

/**
 * Bush colours are shared across every bush in the town so they reuse one
 * material each instead of allocating a new one per instance.
 */
const bushMats = new Map<string, THREE.MeshStandardMaterial>();
function bushMat(color: string) {
  const hit = bushMats.get(color);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });
  bushMats.set(color, m);
  return m;
}

/**
 * Instanced trees.
 *
 * The town has ~60 trees and each one used to be four separate meshes with
 * its own geometry and material — roughly 240 draw calls for foliage alone.
 * Now every tree is drawn from four InstancedMeshes (trunk + three leaf
 * clumps) and the whole forest costs four draw calls.
 *
 * Sway is applied by rewriting the instance matrices once per frame from a
 * single shared driver, which is far cheaper than 60 separate useFrame
 * subscriptions.
 */
export interface TreeSpec {
  position: [number, number, number];
  scale: number;
  hue: number;
  seed: number;
}

interface TreeField {
  specs: TreeSpec[];
  trunks: THREE.InstancedMesh | null;
  leaves: THREE.InstancedMesh | null;
  leaf2: THREE.InstancedMesh | null;
  leaf3: THREE.InstancedMesh | null;
  leafMats: THREE.MeshStandardMaterial[];
}

const treeField: TreeField = {
  specs: [],
  trunks: null,
  leaves: null,
  leaf2: null,
  leaf3: null,
  leafMats: [],
};

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

function writeTreeMatrix(
  mesh: THREE.InstancedMesh,
  index: number,
  spec: TreeSpec,
  localY: number,
  localPos: [number, number, number],
  localScale: number,
  tilt: number
) {
  _e.set(tilt * 0.7, 0, tilt);
  _q.setFromEuler(_e);
  _p.set(
    spec.position[0] + localPos[0] * spec.scale,
    (localY + localPos[1]) * spec.scale,
    spec.position[2] + localPos[2] * spec.scale
  );
  _s.setScalar(localScale * spec.scale);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(index, _m);
}

export function TreeFieldInstanced({ specs }: { specs: TreeSpec[] }) {
  const trunks = useRef<THREE.InstancedMesh>(null!);
  const leaves = useRef<THREE.InstancedMesh>(null!);
  const leaf2 = useRef<THREE.InstancedMesh>(null!);
  const leaf3 = useRef<THREE.InstancedMesh>(null!);
  const n = specs.length;

  useLayoutEffect(() => {
    treeField.specs = specs;
    treeField.trunks = trunks.current;
    treeField.leaves = leaves.current;
    treeField.leaf2 = leaf2.current;
    treeField.leaf3 = leaf3.current;
    // collect the leaf materials actually used so we can tint per instance
    const mats: THREE.MeshStandardMaterial[] = [];
    for (const sp of specs) {
      const m = leafFor(sp.hue);
      if (!mats.includes(m)) mats.push(m);
    }
    treeField.leafMats = mats;

    const t0 = performance.now();
    // initial (unswayed) matrices
    specs.forEach((sp, i) => {
      writeTreeMatrix(trunks.current, i, sp, 0.7, [0, 0, 0], 1, 0);
      writeTreeMatrix(leaves.current, i, sp, 1.7, [0, 0.2, 0], 0.95, 0);
      writeTreeMatrix(leaf2.current, i, sp, 1.5, [0.5, -0.15, 0.25], 0.6, 0);
      writeTreeMatrix(leaf3.current, i, sp, 1.5, [-0.45, -0.05, -0.2], 0.55, 0);
    });
    trunks.current.instanceMatrix.needsUpdate = true;
    leaves.current.instanceMatrix.needsUpdate = true;
    leaf2.current.instanceMatrix.needsUpdate = true;
    leaf3.current.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line no-console
    console.info(`[aivaverse] ${n} trees instanced in ${(performance.now() - t0).toFixed(1)}ms`);
  }, [specs]);

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, n]} castShadow receiveShadow frustumCulled={false}>
        <cylinderGeometry args={[0.16, 0.24, 1.4, 8]} />
        <primitive object={MAT.trunk()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[0.95, 1]} />
        <primitive object={MAT.leafA()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={leaf2} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[0.6, 1]} />
        <primitive object={MAT.leafC()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={leaf3} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[0.55, 1]} />
        <primitive object={MAT.leafE()} attach="material" />
      </instancedMesh>
    </group>
  );
}

/** Single driver that sways the whole instanced forest each frame. */
export function TreeSwayDriver() {
  useFrame((s) => {
    const f = treeField;
    if (!f.trunks || !f.leaves || !f.leaf2 || !f.leaf3) return;
    const t = s.clock.elapsedTime;
    const specs = f.specs;
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const tilt = Math.sin(t * 0.9 + sp.seed) * 0.035;
      writeTreeMatrix(f.trunks, i, sp, 0.7, [0, 0, 0], 1, tilt * 0.5);
      writeTreeMatrix(f.leaves, i, sp, 1.7, [0, 0.2, 0], 0.95, tilt);
      writeTreeMatrix(f.leaf2, i, sp, 1.5, [0.5, -0.15, 0.25], 0.6, tilt);
      writeTreeMatrix(f.leaf3, i, sp, 1.5, [-0.45, -0.05, -0.2], 0.55, tilt);
    }
    f.trunks.instanceMatrix.needsUpdate = true;
    f.leaves.instanceMatrix.needsUpdate = true;
    f.leaf2.instanceMatrix.needsUpdate = true;
    f.leaf3.instanceMatrix.needsUpdate = true;
  });
  return null;
}

export function Bush({ position, color = '#8EDC8E' }: { position: [number, number, number]; color?: string }) {
  return (
    <mesh position={position} castShadow>
      <icosahedronGeometry args={[0.55, 1]} />
      <primitive object={bushMat(color)} attach="material" />
    </mesh>
  );
}

/**
 * A bed of flowers.
 *
 * Each flower used to be two meshes (stem + bloom) with its own geometry and
 * material instance, which meant ~200 extra draw calls across the town. Now
 * the whole bed is drawn with two InstancedMeshes (one for stems, one for
 * blooms), so a bed costs two draw calls regardless of flower count.
 */
export function Flowers({ position, count = 8, spread = 1.6 }: { position: [number, number, number]; count?: number; spread?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * spread,
        z: (Math.random() - 0.5) * spread,
        c: ['#FF9EC7', '#FFD86B', '#C08CFF', '#FF8FB1', '#FFFFFF'][Math.floor(Math.random() * 5)],
        h: 0.18 + Math.random() * 0.16,
      })),
    [count, spread]
  );

  const stems = useRef<THREE.InstancedMesh>(null!);
  const blooms = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const col = new THREE.Color();

    items.forEach((f, i) => {
      // stem
      p.set(f.x, f.h / 2, f.z);
      s.set(1, f.h / 0.18, 1);
      m.compose(p, q, s);
      stems.current.setMatrixAt(i, m);

      // bloom
      p.set(f.x, f.h, f.z);
      s.set(1, 1, 1);
      m.compose(p, q, s);
      blooms.current.setMatrixAt(i, m);
      blooms.current.setColorAt(i, col.set(f.c));
    });

    stems.current.instanceMatrix.needsUpdate = true;
    if (blooms.current.instanceColor) blooms.current.instanceColor.needsUpdate = true;
  }, [items]);

  return (
    <group position={position}>
      <instancedMesh ref={stems} args={[undefined, undefined, count]} frustumCulled>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 4]} />
        <primitive object={MAT.stem()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={blooms} args={[undefined, undefined, count]} frustumCulled>
        <sphereGeometry args={[0.075, 8, 6]} />
        <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.12} />
      </instancedMesh>
    </group>
  );
}

/** Shared drift driver for the clouds — one callback for all of them. */
const driftingClouds: { group: THREE.Group | null; base: [number, number, number]; speed: number }[] = [];

export function CloudDriftDriver() {
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    for (let i = 0; i < driftingClouds.length; i++) {
      const c = driftingClouds[i];
      if (!c.group) continue;
      c.group.position.x = c.base[0] + Math.sin(t * 0.06 * c.speed) * 14;
      c.group.position.y = c.base[1] + Math.sin(t * 0.4 + c.base[0]) * 0.35;
    }
  });
  return null;
}

export function Cloud({ position, scale = 1, speed = 0.35 }: { position: [number, number, number]; scale?: number; speed?: number }) {
  const g = useRef<THREE.Group>(null!);
  useLayoutEffect(() => {
    const entry = { group: g.current, base: position, speed };
    driftingClouds.push(entry);
    return () => {
      const i = driftingClouds.indexOf(entry);
      if (i >= 0) driftingClouds.splice(i, 1);
    };
  }, [position, speed]);
  return (
    <group ref={g} position={position} scale={scale} renderOrder={-1}>
      {[
        [0, 0, 0, 1.3],
        [1.2, -0.15, 0.2, 0.95],
        [-1.2, -0.2, -0.1, 1.0],
        [0.5, 0.45, -0.2, 0.85],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 14, 12]} />
          <primitive object={MAT.cloud()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

export function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.7, 0.12, 0.6]} />
        <primitive object={MAT.wood()} attach="material" />
      </mesh>
      <mesh position={[0, 0.75, -0.26]} castShadow>
        <boxGeometry args={[1.7, 0.42, 0.1]} />
        <primitive object={MAT.wood()} attach="material" />
      </mesh>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]} castShadow>
          <boxGeometry args={[0.1, 0.44, 0.5]} />
          <primitive object={MAT.metal()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Instanced lamp posts. There are ~24 of them around the ring road and the
 * park; drawing them as instances costs two draw calls instead of ~48.
 */
export function LampFieldInstanced({ positions }: { positions: [number, number, number][] }) {
  const posts = useRef<THREE.InstancedMesh>(null!);
  const bulbs = useRef<THREE.InstancedMesh>(null!);
  const n = positions.length;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    positions.forEach((p, i) => {
      m.compose(new THREE.Vector3(p[0], 1.4, p[2]), q, s);
      posts.current.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p[0], 2.9, p[2]), q, s);
      bulbs.current.setMatrixAt(i, m);
    });
    posts.current.instanceMatrix.needsUpdate = true;
    bulbs.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <group>
      <instancedMesh ref={posts} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.06, 0.09, 2.8, 8]} />
        <primitive object={stdM('#5C6B87')} attach="material" />
      </instancedMesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, n]} frustumCulled={false}>
        <sphereGeometry args={[0.22, 16, 12]} />
        <primitive
          object={stdM('#FFF3C4', { emissive: '#FFD86B', emissiveIntensity: 1.6 })}
          attach="material"
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced benches. Each bench is four boxes; as instances the whole town's
 * seating costs three draw calls instead of one per box.
 */
export function BenchFieldInstanced({
  placements,
}: {
  placements: { position: [number, number, number]; rotation: number }[];
}) {
  const seats = useRef<THREE.InstancedMesh>(null!);
  const backs = useRef<THREE.InstancedMesh>(null!);
  const legs = useRef<THREE.InstancedMesh>(null!);
  const n = placements.length;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3(1, 1, 1);
    const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number) => {
      const p = placements[i];
      e.set(0, p.rotation, 0);
      q.setFromEuler(e);
      // rotate the local offset around the bench centre
      const c = Math.cos(p.rotation);
      const sn = Math.sin(p.rotation);
      const ox = x * c + z * sn;
      const oz = -x * sn + z * c;
      m.compose(new THREE.Vector3(p.position[0] + ox, y, p.position[2] + oz), q, s);
      mesh.setMatrixAt(i, m);
    };
    placements.forEach((_, i) => {
      put(seats.current, i, 0, 0.45, 0);
      put(backs.current, i, 0, 0.75, -0.26);
      put(legs.current, i, -0.7, 0.22, 0);
      put(legs.current, i, 0.7, 0.22, 0);
    });
    seats.current.instanceMatrix.needsUpdate = true;
    backs.current.instanceMatrix.needsUpdate = true;
    legs.current.instanceMatrix.needsUpdate = true;
  }, [placements]);

  return (
    <group>
      <instancedMesh ref={seats} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <boxGeometry args={[1.7, 0.12, 0.6]} />
        <primitive object={MAT.wood()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={backs} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <boxGeometry args={[1.7, 0.42, 0.1]} />
        <primitive object={MAT.wood()} attach="material" />
      </instancedMesh>
      <instancedMesh ref={legs} args={[undefined, undefined, n * 2]} castShadow frustumCulled={false}>
        <boxGeometry args={[0.1, 0.44, 0.5]} />
        <primitive object={MAT.metal()} attach="material" />
      </instancedMesh>
    </group>
  );
}

export function Lamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 2.8, 8]} />
        <meshStandardMaterial color="#5C6B87" />
      </mesh>
      <mesh position={[0, 2.9, 0]}>
        <sphereGeometry args={[0.22, 16, 12]} />
        <meshStandardMaterial color="#FFF3C4" emissive="#FFD86B" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

export function CoffeeCup({ position, scale = 1, color = '#FFFFFF' }: { position: [number, number, number]; scale?: number; color?: string }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.09, 0.24, 14]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.245, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.02, 14]} />
        <meshStandardMaterial color="#8B5A3C" roughness={0.5} />
      </mesh>
      <mesh position={[0.12, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.06, 0.018, 6, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

export function Sign({ position, text, color = '#FFF6E5', textColor = '#3B4A6B', rotation = 0, width = 3 }: { position: [number, number, number]; text: string; color?: string; textColor?: string; rotation?: number; width?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow position={[0, 0, -0.06]}>
        <boxGeometry args={[width, 0.72, 0.12]} />
        <meshStandardMaterial color="#C98B62" />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[width - 0.14, 0.6, 0.1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Text position={[0, 0.02, 0.07]} fontSize={0.3} color={textColor} anchorX="center" anchorY="middle" maxWidth={width - 0.3}>
        {text}
      </Text>
    </group>
  );
}

import { Text } from '@react-three/drei';

export function House({ position, color, roof, rotation = 0, scale = 1 }: { position: [number, number, number]; color: string; roof: string; rotation?: number; scale?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 1.8, 2]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.85, 1.1, 4]} />
        <meshStandardMaterial color={roof} roughness={0.75} flatShading />
      </mesh>
      <mesh position={[0, 0.6, 1.01]}>
        <boxGeometry args={[0.6, 1.0, 0.06]} />
        <meshStandardMaterial color="#8B5A3C" />
      </mesh>
      <mesh position={[0.7, 1.25, 1.01]}>
        <boxGeometry args={[0.42, 0.42, 0.06]} />
        <meshStandardMaterial color="#BFE9FF" emissive="#9FD8FF" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[-0.7, 1.25, 1.01]}>
        <boxGeometry args={[0.42, 0.42, 0.06]} />
        <meshStandardMaterial color="#BFE9FF" emissive="#9FD8FF" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}
