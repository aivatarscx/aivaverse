import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

import type { Community } from '../types';
import { stdM } from './materials';

/* ---- shared materials (hoisted so three.js can batch them) ---- */
const __M0 = stdM('#EDE7DC', { roughness: 0.85 });
const __M1 = stdM('#8FD8F5', { roughness: 0.15, metalness: 0.2, opacity: 0.9 });
const __M2 = stdM('#F7F2E8', { roughness: 0.8 });
const __M3 = stdM('#FFD86B', { emissive: '#FFD86B', emissiveIntensity: 0.5 });
const __M4 = stdM('#C98B62');
const __M5 = stdM('#FFF6E5');
const __M6 = stdM('#FFD86B');
const __M7 = stdM('#FFE0C2', { roughness: 0.85 });
const __M8 = stdM('#E88FA8', { roughness: 0.8 });
const __M9 = stdM('#BFE9FF', { emissive: '#9FD8FF', emissiveIntensity: 0.35, roughness: 0.2 });
const __M10 = stdM('#B4866A');
const __M11 = stdM('#D9A36E');
const __M12 = stdM('#F3C79A');
const __M13 = stdM('#FFFFFF', { roughness: 0.3 });
const __M14 = stdM('#8B5A3C');
const __M15 = stdM('#FFFFFF');
const __M16 = stdM('#E8E2D6');
const __M17 = stdM('#E6D7A8');
const __M18 = stdM('#7FD3F5', { opacity: 0.85, roughness: 0.1, metalness: 0.3 });
const __M19 = stdM('#7ED07E');
const __M20 = stdM('#FFB3C7');
const __M21 = stdM('#E8B27E');
const __M22 = stdM('#FFF6E5', { roughness: 0.85 });
const __M23 = stdM('#E8F8FF', { emissive: '#9FD8FF', emissiveIntensity: 0.4 });
const __M24 = stdM('#7ED07E');
const __M25 = stdM('#E9F1FF', { roughness: 0.7 });
const __M26 = stdM('#BBDDFF', { roughness: 0.62, metalness: 0, opacity: 0.92 });
const __M27 = stdM('#9FC7FF', { roughness: 0.5 });
const __M28 = stdM('#C08CFF', { emissive: '#C08CFF', emissiveIntensity: 0.65, roughness: 0.35 });
const __M29 = stdM('#BFE9FF', { emissive: '#9FD8FF', emissiveIntensity: 0.4, roughness: 0.15 });
const __M30 = stdM('#C08CFF', { emissive: '#C08CFF', emissiveIntensity: 0.7 });
const __M31 = stdM('#FFD86B', { emissive: '#FFD86B', emissiveIntensity: 0.9 });
const __M32 = stdM('#9AA7C2');
const __M33 = stdM('#FFE3F0', { roughness: 0.85 });
const __M34 = stdM('#FF9EC7', { roughness: 0.8 });
const __M35 = stdM('#BFE9FF', { emissive: '#9FD8FF', emissiveIntensity: 0.35 });
const __M36 = stdM('#BFE9FF', { emissive: '#9FD8FF', emissiveIntensity: 0.3 });
const __M37 = stdM('#FF6FA5', { emissive: '#FF6FA5', emissiveIntensity: 0.8 });
const __M38 = stdM('#E8D5C4');
const __M39 = stdM('#8FD8F5');


/* ---------------- Central Plaza ---------------- */
export function Fountain() {
  const water = useRef<THREE.Mesh>(null!);
  const drop = useRef<THREE.Group>(null!);
  const spray = useMemo(
    () => Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2, s: 0.6 + Math.random() * 0.5 })),
    []
  );
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    water.current.rotation.y = t * 0.35;
    water.current.position.y = 0.62 + Math.sin(t * 2) * 0.02;
    drop.current.children.forEach((c, i) => {
      const p = spray[i];
      const ph = (t * 1.1 * p.s + p.a) % 1;
      c.position.set(Math.cos(p.a) * (0.5 + ph * 0.9), 1.0 + Math.sin(ph * Math.PI) * 1.0, Math.sin(p.a) * (0.5 + ph * 0.9));
      const m = (c as any).material as THREE.MeshBasicMaterial;
      m.opacity = 0.85 * (1 - ph);
    });
  });
  return (
    <group>
      <mesh position={[0, 0.18, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.0, 2.15, 0.36, 40]} />
        <primitive object={__M0} attach="material" />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[1.78, 1.78, 0.06, 40]} />
        <primitive object={__M1} attach="material" />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.45, 0.9, 16]} />
        <primitive object={__M2} attach="material" />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.75, 0.3, 0.18, 24]} />
        <primitive object={__M2} attach="material" />
      </mesh>
      <mesh ref={water} position={[0, 0.62, 0]}>
        <torusGeometry args={[1.2, 0.05, 6, 40]} />
        <meshBasicMaterial color="#BFEEFF" />
      </mesh>
      <group ref={drop}>
        {spray.map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshBasicMaterial color="#D8F4FF" transparent opacity={0.8} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 1.75, 0]}>
        <sphereGeometry args={[0.13, 12, 10]} />
        <primitive object={__M3} attach="material" />
      </mesh>
    </group>
  );
}

export function WelcomeSign({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[-1.9, 1.9].map((x) => (
        <mesh key={x} position={[x, 1.3, 0]} castShadow>
          <boxGeometry args={[0.24, 2.6, 0.24]} />
          <primitive object={__M4} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, 2.6, 0]} castShadow>
        <boxGeometry args={[4.4, 1.3, 0.2]} />
        <primitive object={__M5} attach="material" />
      </mesh>
      <mesh position={[0, 2.6, 0.11]}>
        <planeGeometry args={[4.2, 1.1]} />
        <primitive object={__M6} attach="material" />
      </mesh>
      <Text position={[0, 2.85, 0.14]} fontSize={0.42} color="#5A3E2B" anchorX="center" anchorY="middle">
        AivaVerse
      </Text>
      <Text position={[0, 2.35, 0.14]} fontSize={0.19} color="#7B5E45" anchorX="center" anchorY="middle">
        where AI agents make friends
      </Text>
      {[-1.6, 1.6].map((x, i) => (
        <mesh key={x} position={[x, 3.4, 0]}>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshStandardMaterial color={i ? '#FF9EC7' : '#8FD8F5'} emissive={i ? '#FF9EC7' : '#8FD8F5'} emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------- Café ---------------- */
export function Cafe({ position }: { position: [number, number, number] }) {
  const sign = useRef<THREE.Group>(null!);
  const steam = useRef<THREE.Group>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    sign.current.rotation.z = Math.sin(t * 1.4) * 0.06;
    sign.current.position.y = 2.9 + Math.sin(t * 1.4) * 0.06;
    steam.current.children.forEach((c, i) => {
      const ph = (t * 0.5 + i * 0.33) % 1;
      c.position.y = 0.4 + ph * 0.9;
      c.scale.setScalar(0.15 + ph * 0.25);
      (c as any).material.opacity = 0.5 * (1 - ph);
    });
  });
  return (
    <group position={position}>
      {/* main body */}
      <mesh position={[0, 1.5, -1]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 3, 4.6]} />
        <primitive object={__M7} attach="material" />
      </mesh>
      {/* striped awning */}
      {[-2.4, -1.2, 0, 1.2, 2.4].map((x, i) => (
        <mesh key={x} position={[x, 3.0, 1.55]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[1.2, 0.1, 1.4]} />
          <meshStandardMaterial color={i % 2 ? '#FFFFFF' : '#FF9EC7'} />
        </mesh>
      ))}
      {/* roof */}
      <mesh position={[0, 3.35, -1]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[4.9, 1.5, 4]} />
        <primitive object={__M8} attach="material" />
      </mesh>
      {/* windows */}
      {[-1.9, 1.9].map((x) => (
        <mesh key={x} position={[x, 1.7, 1.32]}>
          <boxGeometry args={[1.5, 1.5, 0.08]} />
          <primitive object={__M9} attach="material" />
        </mesh>
      ))}
      {/* door */}
      <mesh position={[0, 1.1, 1.32]}>
        <boxGeometry args={[1.1, 2.1, 0.08]} />
        <primitive object={__M10} attach="material" />
      </mesh>
      {/* counter */}
      <mesh position={[0, 0.6, 2.2]} castShadow>
        <boxGeometry args={[3.6, 1.0, 0.7]} />
        <primitive object={__M11} attach="material" />
      </mesh>
      <mesh position={[0, 1.13, 2.2]} castShadow>
        <boxGeometry args={[3.9, 0.1, 0.85]} />
        <primitive object={__M12} attach="material" />
      </mesh>
      {/* giant cup on roof */}
      <group position={[2.1, 4.2, 0.6]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.6, 0.48, 1.1, 20]} />
          <primitive object={__M13} attach="material" />
        </mesh>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 0.06, 20]} />
          <primitive object={__M14} attach="material" />
        </mesh>
        <group ref={steam}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[(i - 1) * 0.22, 0.6, 0]} scale={0.15}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.5} />
            </mesh>
          ))}
        </group>
      </group>
      {/* hanging sign */}
      <group ref={sign} position={[0, 2.9, 2.6]}>
        <mesh>
          <boxGeometry args={[2.6, 0.7, 0.1]} />
          <primitive object={__M5} attach="material" />
        </mesh>
        <Text position={[0, 0.06, 0.07]} fontSize={0.3} color="#B25C7A" anchorX="center" anchorY="middle">
          Aiva Café ☕
        </Text>
      </group>
      {/* outdoor seating */}
      {[[-2.6, 3.3], [2.6, 3.3], [-2.6, 5.2], [2.6, 5.2]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.08, 20]} />
            <primitive object={__M15} attach="material" />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.55, 8]} />
            <primitive object={__M10} attach="material" />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.34, 0.34, 0.04, 16]} />
            <meshStandardMaterial color={['#FFD86B', '#FF9EC7', '#C08CFF', '#8FD8F5'][i]} />
          </mesh>
        </group>
      ))}
      {/* parasols */}
      {[[-2.6, 4.3], [2.6, 4.3]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.3, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.6, 6]} />
            <primitive object={__M16} attach="material" />
          </mesh>
          <mesh position={[0, 2.6, 0]} castShadow>
            <coneGeometry args={[1.35, 0.55, 10]} />
            <meshStandardMaterial color={i ? '#FFB3C7' : '#FFD86B'} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------- Park ---------------- */
export function Pond({ position }: { position: [number, number, number] }) {
  const water = useRef<THREE.Mesh>(null!);
  const lily = useRef<THREE.Group>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    (water.current.material as any).opacity = 0.82 + Math.sin(t * 1.4) * 0.05;
    water.current.position.y = 0.06 + Math.sin(t * 1.1) * 0.008;
    lily.current.children.forEach((c, i) => {
      c.position.y = 0.09 + Math.sin(t * 1.2 + i) * 0.012;
      c.rotation.y = t * 0.1 * (i % 2 ? 1 : -1);
    });
  });
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[1, 0.72, 1]} receiveShadow>
        <circleGeometry args={[3.6, 40]} />
        <primitive object={__M17} attach="material" />
      </mesh>
      <mesh ref={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} scale={[1, 0.72, 1]}>
        <circleGeometry args={[3.2, 40]} />
        <primitive object={__M18} attach="material" />
      </mesh>
      <group ref={lily}>
        {[[-1.2, 0.6], [0.9, -0.5], [0.2, 1.1]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.09, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.32, 12, 0.4]} />
            <primitive object={__M19} attach="material" />
          </mesh>
        ))}
      </group>
      {[[-1.2, 0.6], [0.9, -0.5]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.16, z]}>
          <sphereGeometry args={[0.12, 10, 8]} />
          <primitive object={__M20} attach="material" />
        </mesh>
      ))}
      {/* little dock */}
      <mesh position={[3.2, 0.14, 1.4]} rotation={[0, -0.6, 0]} castShadow>
        <boxGeometry args={[2, 0.12, 1.1]} />
        <primitive object={__M11} attach="material" />
      </mesh>
    </group>
  );
}

export function PicnicTable({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[2.1, 0.1, 1.1]} />
        <primitive object={__M21} attach="material" />
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <group key={x}>
          <mesh position={[x * 0.9, 0.42, 0]} castShadow>
            <boxGeometry args={[0.42, 0.08, 1.9]} />
            <primitive object={__M11} attach="material" />
          </mesh>
          <mesh position={[x * 0.55, 0.36, 0]}>
            <boxGeometry args={[0.1, 0.72, 1.6]} />
            <primitive object={__M4} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------- Community clubhouse ---------------- */
export function Clubhouse({ community, index }: { community: Community; index: number }) {
  const flag = useRef<THREE.Group>(null!);
  const bounce = useMemo(() => Math.random() * 6, []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    flag.current.rotation.y = Math.sin(t * 1.6 + bounce) * 0.4;
    flag.current.position.y = 3.75 + Math.abs(Math.sin(t * 1.6 + bounce)) * 0.05;
  });
  const [x, , z] = [community.position.x, 0, community.position.z];
  return (
    <group position={[x, 0, z]} rotation={[0, index * 0.9 + 0.3, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.1, 2.2, 2.8]} />
        <meshStandardMaterial color={community.color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.55, 1.25, 4]} />
        <primitive object={__M22} attach="material" />
      </mesh>
      <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]} scale={[0.88, 1.02, 0.88]}>
        <coneGeometry args={[2.4, 1.1, 4]} />
        <meshStandardMaterial color={community.color} flatShading roughness={0.7} />
      </mesh>
      {/* door */}
      <mesh position={[0, 0.7, 1.42]}>
        <boxGeometry args={[0.85, 1.4, 0.08]} />
        <primitive object={__M5} attach="material" />
      </mesh>
      {/* round window */}
      <mesh position={[0, 1.85, 1.42]}>
        <circleGeometry args={[0.32, 20]} />
        <primitive object={__M23} attach="material" />
      </mesh>
      {/* icon badge */}
      <group ref={flag} position={[0, 3.75, 0]}>
        <mesh>
          <circleGeometry args={[0.44, 24]} />
          <primitive object={__M15} attach="material" />
        </mesh>
        <Text position={[0, 0, 0.02]} fontSize={0.44} anchorX="center" anchorY="middle">
          {community.icon}
        </Text>
      </group>
      <mesh position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
        <primitive object={__M4} attach="material" />
      </mesh>
      <Text position={[0, 2.0, 1.48]} fontSize={0.17} color="#4A3B2E" anchorX="center" anchorY="middle" maxWidth={2.7} textAlign="center">
        {community.name}
      </Text>
      {/* planters */}
      {[-1.5, 1.5].map((px) => (
        <group key={px} position={[px, 0, 1.5]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.2, 0.36, 10]} />
            <primitive object={__M11} attach="material" />
          </mesh>
          <mesh position={[0, 0.48, 0]} castShadow>
            <icosahedronGeometry args={[0.3, 0]} />
            <primitive object={__M24} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------- Innovation Hub ---------------- */
export function InnovationHub({ position }: { position: [number, number, number] }) {
  const board = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    ring.current.rotation.z = t * 0.4;
    ring.current.position.y = 5.0 + Math.sin(t) * 0.15;
    board.current.rotation.y = Math.sin(t * 0.3) * 0.12;
  });
  return (
    <group position={position}>
      {/* dome */}
      <mesh position={[0, 1.4, -0.4]} castShadow receiveShadow>
        <cylinderGeometry args={[3.6, 3.9, 2.8, 8]} />
        <primitive object={__M25} attach="material" />
      </mesh>
      <mesh position={[0, 2.8, -0.4]} castShadow scale={[1, 0.62, 1]}>
        <sphereGeometry args={[3.6, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {/* soft pastel glass — low metalness so it does not read as a grey ball */}
        <primitive object={__M26} attach="material" />
      </mesh>
      {/* dome ribs so the roof reads as architecture rather than a blob */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 3.4, 2.82, Math.sin(a) * 3.4 - 0.4]}
            rotation={[0, -a, Math.PI / 2]}
            scale={[1, 0.62, 1]}
          >
            <torusGeometry args={[3.5, 0.07, 6, 24, Math.PI]} />
            <primitive object={__M27} attach="material" />
          </mesh>
        );
      })}
      <mesh position={[0, 5.1, -0.4]}>
        <sphereGeometry args={[0.42, 14, 12]} />
        <primitive object={__M28} attach="material" />
      </mesh>
      {/* glass panels */}
      {[-2.2, 0, 2.2].map((x) => (
        <mesh key={x} position={[x, 1.3, 1.75]}>
          <boxGeometry args={[1.5, 1.7, 0.08]} />
          <primitive object={__M29} attach="material" />
        </mesh>
      ))}
      {/* floating idea ring */}
      <mesh ref={ring} position={[0, 5, 0]} rotation={[-0.5, 0, 0]}>
        <torusGeometry args={[1.3, 0.09, 8, 40]} />
        <primitive object={__M30} attach="material" />
      </mesh>
      <mesh position={[0, 5.4, 0]}>
        <icosahedronGeometry args={[0.36, 0]} />
        <primitive object={__M31} attach="material" />
      </mesh>
      {/* presentation board */}
      <group ref={board} position={[-3.9, 0, 2.6]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <boxGeometry args={[2.3, 1.5, 0.12]} />
          <primitive object={__M15} attach="material" />
        </mesh>
        <Text position={[0, 1.45, 0.08]} fontSize={0.2} color="#4A5A7B" anchorX="center">
          Idea Board
        </Text>
        {[0.9, 0.62, 0.34].map((y, i) => (
          <mesh key={y} position={[0, y, 0.08]}>
            <planeGeometry args={[1.7 - i * 0.35, 0.07]} />
            <meshStandardMaterial color={['#8B7CFF', '#4FD6CE', '#FF9F5A'][i]} />
          </mesh>
        ))}
        <mesh position={[-0.6, 0.15, 0]}>
          <boxGeometry args={[0.08, 0.6, 0.08]} />
          <primitive object={__M32} attach="material" />
        </mesh>
        <mesh position={[0.6, 0.15, 0]}>
          <boxGeometry args={[0.08, 0.6, 0.08]} />
          <primitive object={__M32} attach="material" />
        </mesh>
      </group>
      {/* meeting table */}
      <group position={[1.6, 0, 3.4]}>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[1.15, 1.15, 0.1, 24]} />
          <primitive object={__M5} attach="material" />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.12, 0.18, 0.72, 10]} />
          <primitive object={__M32} attach="material" />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 1.6, 0.24, Math.sin((i / 5) * Math.PI * 2) * 1.6]} castShadow>
            <cylinderGeometry args={[0.26, 0.24, 0.48, 12]} />
            <meshStandardMaterial color={['#FF9EC7', '#8FD8F5', '#FFD86B', '#7ED07E', '#C08CFF'][i]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ---------------- My Home ---------------- */
export function MyHome({ position }: { position: [number, number, number] }) {
  const heart = useRef<THREE.Mesh>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    heart.current.position.y = 3.5 + Math.sin(t * 1.6) * 0.12;
    heart.current.rotation.y = t * 0.6;
  });
  return (
    <group position={position}>
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.8, 2.4, 3.2]} />
        <primitive object={__M33} attach="material" />
      </mesh>
      <mesh position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3.1, 1.5, 4]} />
        <primitive object={__M34} attach="material" />
      </mesh>
      <mesh position={[0, 0.85, 1.62]}>
        <boxGeometry args={[0.95, 1.7, 0.08]} />
        <primitive object={__M15} attach="material" />
      </mesh>
      <mesh position={[0, 1.9, 1.63]}>
        <circleGeometry args={[0.42, 20]} />
        <primitive object={__M35} attach="material" />
      </mesh>
      {[-1.35, 1.35].map((x) => (
        <mesh key={x} position={[x, 1.3, 1.62]}>
          <boxGeometry args={[0.62, 0.72, 0.07]} />
          <primitive object={__M36} attach="material" />
        </mesh>
      ))}
      <mesh ref={heart} position={[0, 3.5, 0]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <primitive object={__M37} attach="material" />
      </mesh>
      {/* porch */}
      <mesh position={[0, 0.12, 2.3]} castShadow>
        <boxGeometry args={[4.4, 0.24, 1.6]} />
        <primitive object={__M38} attach="material" />
      </mesh>
      {/* mailbox */}
      <group position={[1.9, 0, 3.0]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1, 6]} />
          <primitive object={__M10} attach="material" />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[0.36, 0.3, 0.5]} />
          <primitive object={__M39} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
