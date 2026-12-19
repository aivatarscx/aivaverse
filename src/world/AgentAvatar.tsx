import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AgentRuntime } from '../types';

interface Props {
  agent: AgentRuntime;
  selected?: boolean;
  onSelect?: (id: string) => void;
  scale?: number;
}

/**
 * Static facial details merged into a handful of geometries.
 *
 * Cheeks, ears, smile, ear pieces and eye highlights each used to be their
 * own mesh, which meant an agent cost ~22 draw calls and the whole cast of
 * eight cost well over a hundred. Merging them into a few buffers per avatar
 * cuts that dramatically without changing how the robot looks.
 *
 * Everything here lives in head-local space: the head group sits at y=1.5 and
 * the face plate is the dome in front of it, so the z offsets below are
 * measured against a visor surface that reaches z = 0.36.
 */
function buildMergedParts() {
  // --- eye highlights (unlit white) — sized for the 0.105 eye spheres ---
  const shineA = new THREE.SphereGeometry(0.032, 10, 8);
  shineA.translate(0.2, 0.04, 0.062);
  const shineB = new THREE.SphereGeometry(0.032, 10, 8);
  shineB.translate(-0.145, 0.04, 0.062);
  const shineGeom = mergeGeometries([shineA, shineB], false)!;
  shineA.dispose();
  shineB.dispose();

  // --- cheeks (unlit, translucent pink) — sit flush on the face plate ---
  const cheekA = new THREE.CircleGeometry(0.065, 14);
  cheekA.translate(0.27, -0.02, 0);
  const cheekB = new THREE.CircleGeometry(0.065, 14);
  cheekB.translate(-0.27, -0.02, 0);
  const cheekGeom = mergeGeometries([cheekA, cheekB], false)!;
  cheekA.dispose();
  cheekB.dispose();

  // --- smile (opaque dark arc) — needs its own material, so it can't be
  //     merged into the translucent cheek geometry ---
  const smile = new THREE.TorusGeometry(0.09, 0.019, 6, 16, Math.PI);
  smile.rotateZ(Math.PI);
  smile.translate(0, 0.02, 0);

  // --- ears (accent colour) ---
  const earA = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12);
  earA.rotateZ(Math.PI / 2);
  earA.translate(0.5, 0, 0);
  const earB = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12);
  earB.rotateZ(Math.PI / 2);
  earB.translate(-0.5, 0, 0);
  const earGeom = mergeGeometries([earA, earB], false)!;
  earA.dispose();
  earB.dispose();

  return { shineGeom, cheekGeom, smileGeom: smile, earGeom };
}

/** A chibi robot built from procedural rounded geometry. */
export function AgentAvatar({ agent, selected, onSelect, scale = 1 }: Props) {
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const legL = useRef<THREE.Group>(null!);
  const legR = useRef<THREE.Group>(null!);
  const blinkL = useRef<THREE.Mesh>(null!);
  const blinkR = useRef<THREE.Mesh>(null!);
  const ant = useRef<THREE.Group>(null!);

  const isTalking = agent.state === 'CONVERSING' || agent.state === 'GREETING';
  const isWalking = agent.state === 'EXPLORING' || agent.state === 'APPROACHING';

  const eyeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1F2540', roughness: 0.25, metalness: 0.1 }), []);
  const shineMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []);
  const cheekMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#FF9EC7', transparent: true, opacity: 0.55 }),
    []
  );
  const earMat = useMemo(() => new THREE.MeshStandardMaterial({ color: agent.accent }), [agent.accent]);
  const smileMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#3A2E4F' }), []);
  const { shineGeom, cheekGeom, smileGeom, earGeom } = useMemo(() => buildMergedParts(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime + agent.idleSeed;
    if (!root.current) return;
    root.current.position.set(agent.pos.x, 0, agent.pos.z);
    // smooth turn
    const targetRot = agent.facing;
    let cur = root.current.rotation.y;
    let diff = ((targetRot - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    root.current.rotation.y = cur + diff * 0.18;

    // bobbing / squash
    const walkBob = isWalking ? Math.abs(Math.sin(agent.bob)) * 0.11 : Math.sin(t * 1.6) * 0.035;
    const hop = agent.state === 'CONNECTING' ? Math.abs(Math.sin(t * 8)) * 0.35 : 0;
    body.current.position.y = walkBob + hop;
    body.current.rotation.z = isWalking ? Math.sin(agent.bob) * 0.06 : Math.sin(t * 1.2) * 0.02;

    // head tilt + talk nod
    head.current.rotation.z = Math.sin(t * 0.9) * 0.05 + (isTalking ? Math.sin(t * 7) * 0.03 : 0);
    head.current.rotation.x = isTalking ? Math.sin(t * 6) * 0.06 : 0;

    // arms
    if (isTalking) {
      armL.current.rotation.x = -0.6 + Math.sin(t * 5) * 0.35;
      armR.current.rotation.x = -0.5 + Math.cos(t * 4.4) * 0.35;
    } else if (isWalking) {
      armL.current.rotation.x = Math.sin(agent.bob) * 0.7;
      armR.current.rotation.x = -Math.sin(agent.bob) * 0.7;
    } else {
      armL.current.rotation.x = Math.sin(t * 1.3) * 0.12;
      armR.current.rotation.x = -Math.sin(t * 1.3) * 0.12;
    }
    armL.current.rotation.z = 0.25 + Math.sin(t * 1.5) * 0.05;
    armR.current.rotation.z = -0.25 - Math.sin(t * 1.5) * 0.05;

    // legs
    if (isWalking) {
      legL.current.rotation.x = -Math.sin(agent.bob) * 0.8;
      legR.current.rotation.x = Math.sin(agent.bob) * 0.8;
    } else {
      legL.current.rotation.x = 0;
      legR.current.rotation.x = 0;
    }

    // blink
    const blink = (t % 3.7) > 3.55 ? 0.12 : 1;
    blinkL.current.scale.y = blink;
    blinkR.current.scale.y = blink;

    // antenna
    ant.current.rotation.z = Math.sin(t * 2.2) * 0.22;
  });

  const c = agent.color;
  const acc = agent.accent;

  return (
    <group
      ref={root}
      scale={scale}
      name={`agent-${agent.id}`}
      userData={{ agentId: agent.id }}
      onClick={(e) => { e.stopPropagation(); onSelect?.(agent.id); }}
    >
      {/* selection ring */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.78, 0.95, 32]} />
          <meshBasicMaterial color="#FFD86B" transparent opacity={0.9} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.62, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.13} />
      </mesh>

      <group ref={body}>
        {/* legs */}
        <group ref={legL} position={[0.22, 0.42, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.13, 0.2, 6, 12]} />
            <meshStandardMaterial color={acc} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.38, 0.05]} castShadow>
            <sphereGeometry args={[0.15, 14, 12]} />
            <meshStandardMaterial color={c} roughness={0.5} />
          </mesh>
        </group>
        <group ref={legR} position={[-0.22, 0.42, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.13, 0.2, 6, 12]} />
            <meshStandardMaterial color={acc} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.38, 0.05]} castShadow>
            <sphereGeometry args={[0.15, 14, 12]} />
            <meshStandardMaterial color={c} roughness={0.5} />
          </mesh>
        </group>

        {/* torso */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <capsuleGeometry args={[0.42, 0.26, 8, 20]} />
          <meshStandardMaterial color={c} roughness={0.45} metalness={0.05} />
        </mesh>
        {/* belly plate */}
        <mesh position={[0, 0.76, 0.33]} rotation={[0.1, 0, 0]}>
          <circleGeometry args={[0.19, 24]} />
          <meshStandardMaterial color={acc} roughness={0.35} />
        </mesh>
        {/* chest light */}
        <mesh position={[0, 0.84, 0.36]}>
          <circleGeometry args={[0.06, 16]} />
          <meshBasicMaterial color={agent.state === 'REPORTING' ? '#FFD86B' : '#7CE7FF'} />
        </mesh>

        {/* arms */}
        <group ref={armL} position={[0.46, 0.92, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.24, 6, 12]} />
            <meshStandardMaterial color={c} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.4, 0]}>
            <sphereGeometry args={[0.12, 14, 12]} />
            <meshStandardMaterial color={acc} roughness={0.4} />
          </mesh>
        </group>
        <group ref={armR} position={[-0.46, 0.92, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.24, 6, 12]} />
            <meshStandardMaterial color={c} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.4, 0]}>
            <sphereGeometry args={[0.12, 14, 12]} />
            <meshStandardMaterial color={acc} roughness={0.4} />
          </mesh>
        </group>

        {/* head — flattened on Z so the face reads as a gentle curved plate
            rather than a ball, which is what lets the eyes sit proud */}
        <group ref={head} position={[0, 1.5, 0]}>
          <mesh castShadow scale={[1, 1, 0.76]}>
            <sphereGeometry args={[0.52, 28, 24]} />
            <meshStandardMaterial color={c} roughness={0.4} metalness={0.04} />
          </mesh>
          {/* face plate — a flattened dome pressed onto the front of the head,
              so nothing bulges in front of the eyes and the face stays readable */}
          <mesh position={[0, -0.03, 0.25]} scale={[1, 0.95, 0.42]}>
            <sphereGeometry args={[0.42, 28, 22]} />
            <meshStandardMaterial color={acc} roughness={0.32} />
          </mesh>
          {/* eyes — kept as separate meshes so they can blink */}
          <group position={[0, 0.05, 0.44]}>
            <mesh ref={blinkL} position={[0.17, 0, 0]}>
              <sphereGeometry args={[0.105, 16, 14]} />
              <primitive object={eyeMat} attach="material" />
            </mesh>
            <mesh ref={blinkR} position={[-0.17, 0, 0]}>
              <sphereGeometry args={[0.105, 16, 14]} />
              <primitive object={eyeMat} attach="material" />
            </mesh>
            {/* eye highlights — merged into one geometry */}
            <mesh geometry={shineGeom} position={[0, 0, 0]}>
              <primitive object={shineMat} attach="material" />
            </mesh>
          </group>
          {/* cheeks — merged into one unlit geometry, sitting on the face plate */}
          <mesh geometry={cheekGeom} position={[0, -0.13, 0.45]}>
            <primitive object={cheekMat} attach="material" />
          </mesh>
          {/* smile — separate opaque arc, clearly proud of the cheeks */}
          <mesh geometry={smileGeom} position={[0, -0.1, 0.465]}>
            <primitive object={smileMat} attach="material" />
          </mesh>
          {/* ears — merged into one geometry */}
          <mesh geometry={earGeom} position={[0, 0, 0]}>
            <primitive object={earMat} attach="material" />
          </mesh>
          {/* antenna */}
          <group ref={ant} position={[0, 0.5, 0]}>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.26, 8]} />
              <meshStandardMaterial color="#9AA7C2" />
            </mesh>
            <mesh position={[0, 0.29, 0]}>
              <sphereGeometry args={[0.075, 14, 12]} />
              <meshStandardMaterial color={acc} emissive={c} emissiveIntensity={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
