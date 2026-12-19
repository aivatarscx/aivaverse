import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { AgentAvatar } from './AgentAvatar';
import {
  Fountain, WelcomeSign, Cafe, Pond, PicnicTable, Clubhouse, InnovationHub, MyHome,
} from './buildings';
import { Bush, Flowers, Cloud, CoffeeCup, House, TreeSwayDriver, CloudDriftDriver, TreeFieldInstanced, LampFieldInstanced, BenchFieldInstanced, type TreeSpec } from './props';
import { PLACES } from '../data';
import type { Community } from '../types';

/** Lamp posts scattered around the plaza, the ring road and the outer districts. */
const LAMPS: [number, number, number][] = [
  [-7.5, 0, 7.5],
  [7.5, 0, 7.5],
  [-7.5, 0, -7.5],
  [7.5, 0, -7.5],
  [0, 0, 11.5],
  [0, 0, -11.5],
  [-16, 0, 0],
  [16, 0, 0],
  [22.5, 0, -19],
  [29.5, 0, -13],
  [-19.5, 0, -11],
  [3, 0, 30.5],
  [30.5, 0, 12],
  [15.5, 0, 0.0],
  [13.4234, 0, 7.75],
  [7.75, 0, 13.4234],
  [0.0, 0, 15.5],
  [-7.75, 0, 13.4234],
  [-13.4234, 0, 7.75],
  [-15.5, 0, 0.0],
  [-13.4234, 0, -7.75],
  [-7.75, 0, -13.4234],
  [-0.0, 0, -15.5],
  [7.75, 0, -13.4234],
  [13.4234, 0, -7.75],
];

/** Benches around the plaza, the park, the cafe and the innovation hub. */
const BENCHES: { position: [number, number, number]; rotation: number }[] = [
  { position: [-5.6, 0, 4.2], rotation: 0.5 },
  { position: [5.6, 0, 4.2], rotation: -0.5 },
  { position: [-5.6, 0, -4.2], rotation: 2.6 },
  { position: [5.6, 0, -4.2], rotation: -2.6 },
  { position: [0, 0, 6.6], rotation: 3.141592653589793 },
  { position: [21.5, 0, -14.5], rotation: -0.9 },
  { position: [30.5, 0, -20], rotation: 2.2 },
  { position: [-21.5, 0, -9.5], rotation: -0.7 },
  { position: [-21.5, 0, -12.5], rotation: 0.7 },
  { position: [-3, 0, 29], rotation: 3.141592653589793 },
  { position: [22, 0, 13], rotation: 1.2 },
  { position: [30, 0, 20], rotation: -1.2 },
];

function Ground() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[62, 64]} />
        <meshStandardMaterial color="#93DC8A" roughness={0.98} />
      </mesh>
      {/* town plaza stone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[11, 48]} />
        <meshStandardMaterial color="#EFE0C6" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[9.4, 10.4, 48]} />
        <meshStandardMaterial color="#FFD86B" roughness={0.8} />
      </mesh>
    </>
  );
}

function Paths() {
  const paths: { to: [number, number]; w: number; color: string }[] = [
    { to: [-24, -11], w: 2.2, color: '#F6D9BE' },
    { to: [24, -12], w: 2.2, color: '#F6D9BE' },
    { to: [-24, 15], w: 2.2, color: '#F6D9BE' },
    { to: [24, 14], w: 2.2, color: '#F6D9BE' },
    { to: [0, 25], w: 2.4, color: '#F6D9BE' },
  ];
  return (
    <>
      {paths.map((p, i) => {
        const len = Math.hypot(p.to[0], p.to[1]);
        const ang = Math.atan2(p.to[0], p.to[1]);
        return (
          <mesh key={i} rotation={[-Math.PI / 2, 0, -ang]} position={[p.to[0] / 2, 0.012, p.to[1] / 2]} receiveShadow>
            <planeGeometry args={[p.w, len]} />
            <meshStandardMaterial color={p.color} roughness={0.9} />
          </mesh>
        );
      })}
    </>
  );
}

function Decor() {
  const trees = useMemo(() => {
    const out: TreeSpec[] = [];
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 30 + Math.random() * 24;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      out.push({
        position: [x, 0, z],
        scale: 0.85 + Math.random() * 0.7,
        hue: i,
        seed: Math.random() * 10,
      });
    }
    const inner: [number, number][] = [
      [-10, -14], [10, -15], [-13, 8], [13, 7], [-8, 22], [8, 22], [0, -20],
      [-19, -6], [19, -6], [-20, 4], [20, 4], [-12, 26], [12, 26], [-2, 12], [2, -11],
    ];
    inner.forEach(([x, z], i) =>
      out.push({
        position: [x, 0, z],
        scale: 0.8 + Math.random() * 0.35,
        hue: i + 7,
        seed: Math.random() * 10,
      })
    );
    // hand-placed dressing trees around the park, cafe, home and hub
    const dressing: [number, number, number, number][] = [
      [19.5, -22, 1.1, 2], [32.5, -16, 0.95, 5],
      [-33, -10, 1.15, 3], [-19, -17, 0.9, 1],
      [-7.5, 30.5, 1, 4], [7.5, 30.5, 1.05, 6],
      [33, 19, 1.1, 2], [20, 11, 0.95, 5],
      [-30, 4, 1, 3], [-22, 12, 1.05, 6],
      [-14, 24, 0.9, 1], [30, 16, 1, 4],
    ];
    dressing.forEach(([x, z, sc, h], i) =>
      out.push({ position: [x, 0, z], scale: sc, hue: h, seed: Math.random() * 10 + i })
    );
    return out;
  }, []);
  const clouds = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => ({
        p: [(Math.random() - 0.5) * 190, 46 + Math.random() * 22, (Math.random() - 0.5) * 190] as [number, number, number],
        s: 2.2 + Math.random() * 2.4,
        sp: 0.4 + Math.random() * 0.8,
      })),
    []
  );
  return (
    <>
      <TreeFieldInstanced specs={trees} />
      {clouds.map((c, i) => <Cloud key={i} position={c.p} scale={c.s} speed={c.sp} />)}
      <LampFieldInstanced positions={LAMPS} />
      <BenchFieldInstanced placements={BENCHES} />
      {[[-9, 0, 3], [9, 0, -3], [-3, 0, -9], [4, 0, 9], [-11, 0, -8], [11, 0, 8], [-14, 0, 12], [14, 0, 12]].map((p, i) => (
        <Flowers key={i} position={p as [number, number, number]} count={7} spread={1.8} />
      ))}
      {[[-12, 0, 0], [12, 0, 0], [-4, 0, 16], [4, 0, 16], [-20, 0, -2], [20, 0, -2]].map((p, i) => (
        <Bush key={i} position={p as [number, number, number]} color={i % 2 ? '#8EDC8E' : '#A5E8A5'} />
      ))}
      {/* little houses on the outer ring for cosiness */}
      {[[-40, -6, '#FFE3C2', '#E88FA8'], [-40, 4, '#DFF0FF', '#8FB8F0'], [40, -6, '#E6FBE9', '#7BD88F'], [40, 4, '#F3E4FF', '#C08CFF'], [-6, -38, '#FFF1D6', '#FFD86B'], [6, -38, '#FFE3F0', '#FF9EC7']].map((h, i) => (
        <House key={i} position={[h[0] as number, 0, h[1] as number]} color={h[2] as string} roof={h[3] as string} rotation={i * 0.7} scale={0.9} />
      ))}
    </>
  );
}

/**
 * Name tags and status chips are rendered by the plain-DOM overlay
 * (world/BubbleOverlay.tsx) rather than with drei's <Html>, which creates a
 * React root + CSS transform per instance and updates them every frame.
 */
function Agents() {
  const agents = useStore((s) => s.agents);
  const selectedId = useStore((s) => s.selectedId);
  const selectAgent = useStore((s) => s.selectAgent);
  return (
    <>
      {Object.values(agents).map((a) => {
        return (
          // AgentAvatar positions itself from `agent.pos` every frame, so this
          // wrapper must stay at the origin — placing it here too would double
          // the offset and strand every agent at twice its logical position.
          <group key={a.id}>
            <AgentAvatar agent={a} selected={selectedId === a.id} onSelect={selectAgent} />
          </group>
        );
      })}
    </>
  );
}

/**
 * Ground label for each place. Uses one shared canvas texture (built once,
 * cached by name) instead of drei's <Text>, which pulls in a font loader and
 * creates a texture + draw call per label on every scene rebuild.
 */
function useGroundLabelTexture(text: string) {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = '900 72px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(text, 256, 66);
    ctx.fillStyle = '#7A8BA8';
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [text]);
}

function PlaceLabel({ name, position }: { name: string; position: [number, number, number] }) {
  const tex = useGroundLabelTexture(name);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }),
    [tex]
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} material={mat} renderOrder={-10}>
      <planeGeometry args={[5.2, 1.3]} />
    </mesh>
  );
}

function PlaceLabels() {
  return (
    <>
      {Object.entries(PLACES).map(([k, p]) => {
        if (k === 'plaza') return null;
        const z =
          k === 'cafe' ? 8.4 : k === 'hub' ? 6.4 : k === 'home' ? 4.6 : 6.8;
        return <PlaceLabel key={k} name={p.name.toUpperCase()} position={[p.pos.x, 0.03, p.pos.z + z]} />;
      })}
    </>
  );
}

/** A large inverted sphere painted with a soft vertical gradient — cheaper and
 *  more reliable than drei's Sky mesh, which can occlude the scene. */
function GradientSky({ night }: { night: boolean }) {
  const mat = useMemo(() => {
    const top = night ? '#141C46' : '#54BCE8';
    const mid = night ? '#2E3A6B' : '#A8E2FA';
    const bot = night ? '#4A4478' : '#DCF3E4';
    const c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
  }, [night]);
  return (
    <mesh material={mat} renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[320, 32, 24]} />
    </mesh>
  );
}

function TimeOfDay() {
  const timeOfDay = useStore((s) => s.timeOfDay);
  const { scene } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null!);
  useFrame(() => {
    const t = timeOfDay;
    // day: warm bright, night: cool dim
    const night = Math.max(0, Math.min(1, (t - 0.6) / 0.25));
    const amb = scene.getObjectByName('ambient') as THREE.AmbientLight;
    if (amb) amb.intensity = 0.75 - night * 0.35;
    if (sun.current) {
      sun.current.intensity = 1.35 - night * 1.0;
      sun.current.color.set(night > 0.4 ? '#9FB8FF' : '#FFF3D6');
    }
  });
  return null;
}

export function World() {
  const communities = useStore((s) => s.communities);
  const timeOfDay = useStore((s) => s.timeOfDay);
  const night = Math.max(0, Math.min(1, (timeOfDay - 0.6) / 0.25));
  const sunPos: [number, number, number] = [
    Math.cos(timeOfDay * Math.PI * 2 - Math.PI / 2) * 60,
    34 + Math.sin(timeOfDay * Math.PI) * 30,
    30,
  ];
  return (
    <>
      <color attach="background" args={[night > 0.5 ? '#28305C' : '#8FD8F5']} />
      <fog attach="fog" args={[night > 0.5 ? '#2B3363' : '#C8EEFF', 120, 330]} />
      <ambientLight name="ambient" intensity={0.42} color="#FFF6E5" />
      <hemisphereLight args={['#BFE4FF', '#8FD08A', 0.28]} />
      <directionalLight
        position={sunPos}
        intensity={1.75}
        color="#FFF3D6"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0008}
      />
      <GradientSky night={night > 0.4} />
      <TimeOfDay />
      <TreeSwayDriver />
      <CloudDriftDriver />

      <Ground />
      <Paths />
      <Decor />
      <Fountain />
      <WelcomeSign position={[0, 0, -3.2]} />
      <Cafe position={[-26, 0, -15.5]} />
      <Pond position={[26, 0, -19]} />
      <PicnicTable position={[24, 0, -12]} rotation={0.3} />
      <PicnicTable position={[29, 0, -13]} rotation={-0.6} />
      <PicnicTable position={[26, 0, -8]} rotation={1.2} />
      <InnovationHub position={[26, 0, 16]} />
      <MyHome position={[0, 0, 27.5]} />
      {communities.map((c: Community, i: number) => (
        <Clubhouse key={c.id} community={c} index={i} />
      ))}
      {/* café cups on tables */}
      <CoffeeCup position={[-28.6, 0.58, -12.2]} scale={1.1} />
      <CoffeeCup position={[28.6, 0.58, -12.2]} scale={1.1} color="#FFE3F0" />
      <CoffeeCup position={[24, 0.78, -12]} scale={1.2} color="#FFF1D6" />

      {/* extra town dressing — lamp posts along the ring road */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r = 15.5;
      })}

      {/* flower beds ringing the plaza */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const r = 12.4;
        return <Flowers key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} count={5} spread={1.2} />;
      })}

      {/* pond-side dressing in the park */}
      <Bush position={[22, 0, -21]} color="#8EDC8E" />
      <Bush position={[31, 0, -17]} color="#A5E8A5" />
      <Bush position={[24, 0, -24]} color="#7ED07E" />
      <Flowers position={[20, 0, -16]} count={6} spread={1.6} />
      <Flowers position={[32, 0, -22]} count={6} spread={1.6} />

      {/* café street dressing */}
      <Flowers position={[-19, 0, -18]} count={7} spread={1.8} />
      <Bush position={[-18, 0, -7]} color="#9BE39B" />
      <Bush position={[-32, 0, -17]} color="#8EDC8E" />

      {/* home garden */}
      <Flowers position={[-4.5, 0, 30]} count={8} spread={2} />
      <Flowers position={[4.5, 0, 30]} count={8} spread={2} />
      <Bush position={[-6, 0, 25]} color="#8EDC8E" />
      <Bush position={[6, 0, 25]} color="#A5E8A5" />

      {/* innovation hub plaza */}
      <Flowers position={[31, 0, 12]} count={7} spread={1.8} />
      <Flowers position={[21, 0, 20]} count={7} spread={1.8} />

      {/* village greenery */}
      <Bush position={[-38, 0, 15]} color="#9BE39B" />
      <Bush position={[-16, 0, 18]} color="#8EDC8E" />
      <Flowers position={[-38, 0, 25]} count={6} spread={1.6} />
      <Flowers position={[38, 0, 25]} count={6} spread={1.6} />

      <Agents />
      <PlaceLabels />

      {/* Soft grounding shadow under the agents is drawn by each avatar as a
          cheap transparent disc — drei's <ContactShadows> re-renders the
          whole scene into a depth buffer every frame, which is far too
          expensive for this many objects. */}
    </>
  );
}
