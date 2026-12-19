import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { World } from './World';
import { ScreenBridge } from './BubbleOverlay';
import { useStore } from '../state/store';
import { camState, zoomApi } from './camera';

function Driver() {
  const last = useRef(performance.now());
  const tick = useStore((s) => s.tick);
  useFrame(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last.current) / 1000);
    last.current = now;
    tick(dt);
  });
  return null;
}

/**
 * Publishes renderer statistics on `window.__aivaverse` so the scene can be
 * inspected from the console (and by automated checks) without reaching into
 * React internals.
 */
function StatsBridge() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const w = window as any;
    w.__aivaverse = {
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
      }),
      scene,
      gl,
      zoom: zoomApi,
      camState,
    };
    return () => { delete w.__aivaverse; };
  }, [gl, scene]);
  return null;
}

/**
 * Custom orbit camera: we own the spherical coordinates so zoom, follow and
 * rotate never fight each other.
 */
function CameraRig() {
  const { camera, gl } = useThree();
  const followingId = useStore((s) => s.followingId);
  const agents = useStore((s) => s.agents);
  const conversation = useStore((s) => s.conversation);

  const state = useRef({
    theta: Math.PI * 0.22,
    phi: Math.PI * 0.33,
    radius: 205,
    target: new THREE.Vector3(0, 1.5, 0),
    dragging: false,
    mode: 'rotate' as 'rotate' | 'pan',
    lastX: 0,
    lastY: 0,
    userRadius: 178,
  });

  const wanted = useMemo(() => ({ free: 178, follow: 22 }), []);

  useEffect(() => {
    const el = gl.domElement;
    const s = state.current;

    const onDown = (e: PointerEvent) => {
      camState.autoFocus = null;
      s.dragging = true;
      s.mode = e.button === 2 || e.shiftKey ? 'pan' : 'rotate';
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    const onMove = (e: PointerEvent) => {
      if (!s.dragging) return;
      const dx = e.clientX - s.lastX;
      const dy = e.clientY - s.lastY;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      if (s.mode === 'rotate') {
        s.theta -= dx * 0.006;
        s.phi = Math.max(0.2, Math.min(1.3, s.phi - dy * 0.005));
      } else {
        const panScale = s.radius * 0.0016;
        const forward = new THREE.Vector3(Math.sin(s.theta), 0, Math.cos(s.theta));
        const right = new THREE.Vector3(forward.z, 0, -forward.x);
        s.target.addScaledVector(right, -dx * panScale);
        s.target.addScaledVector(forward, -dy * panScale);
        s.target.x = Math.max(-46, Math.min(46, s.target.x));
        s.target.z = Math.max(-46, Math.min(46, s.target.z));
      }
    };
    const onUp = (e: PointerEvent) => {
      s.dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camState.autoFocus = null;
      const f = e.deltaY > 0 ? 1.1 : 0.9;
      s.userRadius = Math.max(14, Math.min(220, s.userRadius * f));
    };
    const onContext = (e: Event) => e.preventDefault();

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('contextmenu', onContext);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContext);
    };
  }, [gl]);

  useEffect(() => {
    const s = state.current;
    if (!camState.autoFocus) s.userRadius = followingId ? wanted.follow : wanted.free;
    zoomApi.setZoom(1);
  }, [followingId, wanted]);

  useFrame((_, dt) => {
    const s = state.current;
    const a = followingId ? agents[followingId] : null;

    // Programmatic focus (minimap / guided demo) takes priority.
    if (camState.autoFocus) {
      const af = camState.autoFocus;
      s.userRadius = af.radius;
      // the rig owns the real spherical coords, so the override has to land here
      if (af.theta !== undefined) s.theta = af.theta;
      if (af.phi !== undefined) s.phi = af.phi;
      const desired = new THREE.Vector3(af.x, af.y ?? 1.5, af.z);
      s.target.lerp(desired, 1 - Math.pow(0.015, dt));
      // stay locked on the focus point until the user interacts again
      s.target.copy(desired);
    } else if (conversation && conversation.active) {
      // Gently drift toward whoever is talking so the dialogue is on screen.
      const pa = agents[conversation.a];
      const pb = agents[conversation.b];
      if (pa && pb) {
        const mid = new THREE.Vector3((pa.pos.x + pb.pos.x) / 2, 1.4, (pa.pos.z + pb.pos.z) / 2);
        // do not yank the camera when the user is deliberately following someone
        if (!a) {
          s.target.lerp(mid, 1 - Math.pow(0.12, dt));
          s.userRadius = Math.max(s.userRadius, wanted.free * 0.55);
        }
      }
    } else {
      const desired = a
        ? new THREE.Vector3(a.pos.x, 1.2, a.pos.z)
        : new THREE.Vector3(0, 1.5, 0);

      if (!a) {
        desired.x = THREE.MathUtils.lerp(s.target.x, 0, 1 - Math.pow(0.9, dt));
        desired.z = THREE.MathUtils.lerp(s.target.z, 0, 1 - Math.pow(0.9, dt));
      }
      s.target.lerp(desired, 1 - Math.pow(a ? 0.0009 : 0.25, dt));
    }

    const targetRadius = s.userRadius * zoomApi.getZoom();
    s.radius = THREE.MathUtils.lerp(s.radius, targetRadius, 1 - Math.pow(0.02, dt));

    const sinPhi = Math.sin(s.phi);
    camera.position.set(
      s.target.x + s.radius * sinPhi * Math.sin(s.theta),
      s.target.y + s.radius * Math.cos(s.phi),
      s.target.z + s.radius * sinPhi * Math.cos(s.theta)
    );
    camera.lookAt(s.target);

    // mirror the rig's real state so external tooling can read it
    camState.theta = s.theta;
    camState.phi = s.phi;
    camState.radius = s.radius;
    camState.focus.copy(s.target);
  });

  return null;
}

export function Scene() {
  const selectAgent = useStore((s) => s.selectAgent);
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [48, 54, 64], fov: 42, near: 0.5, far: 500 }}
      onPointerMissed={() => { selectAgent(null); }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <World />
      </Suspense>
      <Driver />
      <CameraRig />
      <ScreenBridge />
      <StatsBridge />
    </Canvas>
  );
}
