import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { screenBridge } from './bridge';

/**
 * Publishes the live camera + canvas size to a module-level bridge so the
 * plain-DOM overlay (which lives outside the <Canvas>) can project world
 * positions to screen coordinates.
 */
export function ScreenBridge() {
  const { camera, size } = useThree();
  useFrame(() => {
    screenBridge.camera = camera;
    screenBridge.size = { width: size.width, height: size.height };
    screenBridge.ready = true;
  });
  useEffect(() => () => { screenBridge.ready = false; }, []);
  return null;
}

interface TagNode {
  el: HTMLDivElement;
  name: HTMLDivElement;
  nameText: HTMLElement;
  status: HTMLDivElement;
  bubble: HTMLDivElement;
  bubbleText: HTMLSpanElement;
}

const STATUS_LABEL: Record<string, string> = {
  CONVERSING: '💬 Talking',
  GREETING: '👋 Greeting',
  APPROACHING: '🤝 Making friends',
  EVALUATING: '💭 Thinking',
  REPORTING: '📮 Reporting',
  CONNECTING: '💛 Connecting',
  IDLE: '💭 Thinking',
};

/**
 * A single plain-DOM overlay that renders every agent's name tag, status chip
 * and speech bubble.
 *
 * This deliberately avoids drei's <Html>: that component spins up a separate
 * React root and a CSS transform per instance and recomputes them every frame,
 * which is very costly when there are dozens of labels on screen. Here one
 * rAF loop projects all world positions once and writes plain CSS transforms.
 */
export function BubbleOverlay() {
  const host = useRef<HTMLDivElement | null>(null);
  const nodes = useRef<Map<string, TagNode>>(new Map());

  useEffect(() => {
    const map = nodes.current;
    return () => {
      for (const n of map.values()) n.el.remove();
      map.clear();
    };
  }, []);

  useFrameOutside(() => {
    const hostEl = host.current;
    const { camera, size, ready } = screenBridge;
    if (!hostEl || !ready || !camera) return;

    const { agents, conversation } = useStore.getState();
    const live = conversation && conversation.active ? conversation : null;

    // newest line per speaker, so each agent shows what they last said
    const latest = new Map<string, string>();
    if (live) for (const l of live.lines) latest.set(l.agentId, l.text);

    // ---- pass 1: project every agent's anchor point ----
    // The anchor is at head height (y = 2.55) so a speech bubble drawn above
    // it lines up with the agent's head rather than their body.
    const anchors: { id: string; x: number; y: number; visible: boolean; scale: number }[] = [];
    for (const a of Object.values(agents)) {
      const p = project(a.pos.x, 2.15, a.pos.z, camera, size);
      anchors.push({ id: a.id, x: p.x, y: p.y, visible: p.visible, scale: p.scale });
    }

    // ---- pass 2: push overlapping speech bubbles apart ----
    const bubbleOffsets = new Map<string, number>();
    if (live) {
      const pair = [live.a, live.b]
        .map((id) => anchors.find((an) => an.id === id))
        .filter((x): x is (typeof anchors)[number] => !!x);
      if (pair.length === 2) {
        const [b0, b1] = pair;
        const dx = Math.abs(b0.x - b1.x);
        const dy = Math.abs(b0.y - b1.y);
        if (dx < 210 && dy < 90) {
          // stagger the two bubbles: one stays at head height, the other is
          // lifted so they read as a clear left/right exchange
          const lower = b0.y >= b1.y ? b0 : b1;
          const upper = lower === b0 ? b1 : b0;
          bubbleOffsets.set(lower.id, 12);
          bubbleOffsets.set(upper.id, -58);
        }
      }
    }

    const seen = new Set<string>();

    for (const an of anchors) {
      const a = agents[an.id];
      if (!a) continue;
      seen.add(an.id);

      const node = ensureNode(an.id);
      if (!node) continue;

      const s = an.scale.toFixed(3);
      const speaking = !!latest.get(an.id);

      // Speech bubble sits just above the agent's head, with its tail pointing
      // down at the speaker. While an agent is talking we hide its name tag and
      // status chip — the bubble already says who is speaking, and showing all
      // three at once made them overlap.
      const text = latest.get(an.id);
      if (text) {
        if (node.bubbleText.textContent !== text) node.bubbleText.textContent = text;
        const off = bubbleOffsets.get(an.id) ?? 0;
        node.bubble.style.display = an.visible ? 'block' : 'none';
        node.bubble.style.transform =
          `translate3d(${Math.round(an.x)}px, ${Math.round(an.y + off)}px, 0) translate(-50%, -100%) scale(${s})`;
      } else {
        node.bubble.style.display = 'none';
      }

      // name tag sits above the head
      const tagY = an.y - 46 * an.scale;
      node.name.style.transform =
        `translate3d(${Math.round(an.x)}px, ${Math.round(tagY)}px, 0) translate(-50%, -100%) scale(${s})`;
      node.name.style.opacity = an.visible && !speaking ? '1' : '0';
      if (node.nameText.textContent !== a.name) node.nameText.textContent = a.name;
      const border = a.color;
      if (node.name.dataset.c !== border) {
        node.name.dataset.c = border;
        node.name.style.borderColor = border;
      }

      // status chip above the name tag
      const statusY = tagY - 26 * an.scale;
      node.status.style.transform =
        `translate3d(${Math.round(an.x)}px, ${Math.round(statusY)}px, 0) translate(-50%, -100%) scale(${s})`;
      node.status.style.opacity = an.visible && !speaking ? '1' : '0';

      const st = STATUS_LABEL[a.state] || '🔎 Exploring';
      if (node.status.textContent !== st) node.status.textContent = st;
      const talking = a.state === 'CONVERSING' || a.state === 'GREETING';
      if (node.status.dataset.tone !== a.state) {
        node.status.dataset.tone = a.state;
        node.status.classList.toggle('talking', talking);
      }
    }

    for (const [id, node] of nodes.current) {
      if (!seen.has(id)) {
        node.el.remove();
        nodes.current.delete(id);
      }
    }
  });

  function ensureNode(agentId: string): TagNode | null {
    const hostEl = host.current;
    if (!hostEl) return null;
    let node = nodes.current.get(agentId);
    if (!node) {
      const el = document.createElement('div');
      el.className = 'agent-overlay';

      const bubble = document.createElement('div');
      bubble.className = 'bubble3d bubble3d-overlay';
      const bubbleText = document.createElement('span');
      bubble.appendChild(bubbleText);
      const tail = document.createElement('i');
      tail.className = 'tail';
      bubble.appendChild(tail);

      const name = document.createElement('div');
      name.className = 'nametag';
      const nameText = document.createElement('b');
      name.appendChild(nameText);

      const status = document.createElement('div');
      status.className = 'status3d';

      el.appendChild(bubble);
      el.appendChild(name);
      el.appendChild(status);
      hostEl.appendChild(el);

      node = { el, name, nameText, status, bubble, bubbleText };
      nodes.current.set(agentId, node);
    }
    return node;
  }

  return <div ref={host} className="agent-overlay-host" />;
}

const _v = new THREE.Vector3();
const _cam = new THREE.Vector3();
function project(
  x: number,
  y: number,
  z: number,
  camera: THREE.Camera,
  size: { width: number; height: number }
) {
  _v.set(x, y, z).project(camera);
  // distance from camera to the point, used to scale labels with distance
  _cam.set(x, y, z);
  const dist = camera.position.distanceTo(_cam);
  const scale = Math.max(0.55, Math.min(1.2, 46 / Math.max(14, dist)));
  return {
    x: (_v.x * 0.5 + 0.5) * size.width,
    y: (-_v.y * 0.5 + 0.5) * size.height,
    visible: _v.z < 1,
    scale,
  };
}

/** requestAnimationFrame loop that mirrors R3F's frame cadence. */
function useFrameOutside(cb: () => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      ref.current();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}
