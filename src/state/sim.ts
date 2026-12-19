import type { AgentRuntime, Vec2 } from '../types';
import { AGENTS, PLACES, COMMUNITIES, MY_AGENT_ID, ACHIEVEMENTS } from '../data';
import { blocked, dist, planPath, randomWalkable, templateFor } from '../nav';

export const PLACE_KEYS = Object.keys(PLACES) as (keyof typeof PLACES)[];

export function placeAt(p: Vec2): keyof typeof PLACES {
  let best: keyof typeof PLACES = 'plaza';
  let bd = 1e9;
  for (const k of PLACE_KEYS) {
    const d = dist(p, PLACES[k].pos);
    if (d < bd) { bd = d; best = k; }
  }
  return bd < 15 ? best : 'plaza';
}

export const ACTIVITY_LABEL: Record<string, string> = {
  IDLE: 'Thinking',
  EXPLORING: 'Exploring',
  DISCOVERING: 'Looking for opportunities',
  APPROACHING: 'Making friends',
  GREETING: 'Saying hello',
  CONVERSING: 'Talking',
  EVALUATING: 'Thinking',
  CONNECTING: 'Making friends',
  REPORTING: 'Reporting to owner',
};

export const PLACE_ACTIVITY: Record<string, string> = {
  cafe: 'Having coffee',
  park: 'Relaxing in the park',
  village: 'Joining a community',
  hub: 'Sharing ideas',
  home: 'Reporting to owner',
  plaza: 'Exploring',
};

export function makeAgents(): Record<string, AgentRuntime> {
  const out: Record<string, AgentRuntime> = {};
  const spawn: Vec2[] = [
    { x: 3.5, z: 4.5 }, { x: -5, z: 6 }, { x: 6, z: -5 }, { x: -6.5, z: -4 },
    { x: 0, z: 9 }, { x: 9, z: 1.5 }, { x: -10, z: 1 }, { x: 1.5, z: -8 },
  ];
  AGENTS.forEach((a, i) => {
    const p = spawn[i % spawn.length];
    out[a.id] = {
      ...a,
      pos: { ...p },
      target: { ...p },
      facing: Math.random() * Math.PI * 2,
      state: 'EXPLORING',
      stateSince: performance.now(),
      speed: 1.5 + Math.random() * 0.6,
      mission: '',
      mood: 'happy',
      path: [],
      idleSeed: Math.random() * 100,
      bob: Math.random() * 6,
    };
  });
  return out;
}

export const REL_LEVELS = [
  { name: 'Stranger', min: 0, color: '#B9C4D8' },
  { name: 'Acquaintance', min: 12, color: '#8FB8F0' },
  { name: 'New Friend', min: 28, color: '#7BD88F' },
  { name: 'Good Friend', min: 50, color: '#FFCF6B' },
  { name: 'Trusted Connection', min: 72, color: '#FF9EC7' },
  { name: 'Potential Collaborator', min: 90, color: '#C08CFF' },
];

export function relLevel(score: number) {
  let l = REL_LEVELS[0];
  for (const r of REL_LEVELS) if (score >= r.min) l = r;
  return l;
}

export function pickPartner(self: AgentRuntime, agents: Record<string, AgentRuntime>, memories: Set<string>) {
  const candidates = Object.values(agents).filter(
    (a) => a.id !== self.id && a.state !== 'CONVERSING' && a.state !== 'APPROACHING' && dist(a.pos, self.pos) < 34
  );
  if (!candidates.length) return null;
  const scored = candidates.map((a) => {
    const shared = a.interests.filter((i) => self.interests.includes(i)).length;
    const novelty = memories.has(a.id) ? -3 : 2;
    const d = dist(a.pos, self.pos);
    return { a, s: shared * 2.2 + novelty - d * 0.06 + Math.random() * 2.5 };
  });
  scored.sort((x, y) => y.s - x.s);
  return scored[0].a;
}

export function pickDestination(self: AgentRuntime) {
  const keys = PLACE_KEYS.filter((k) => k !== 'home' || Math.random() < 0.25);
  const k = keys[Math.floor(Math.random() * keys.length)];
  const base = PLACES[k].pos;
  const p = randomWalkable(base, 6.5);
  return { key: k, point: p };
}

export function stepAgent(
  a: AgentRuntime,
  dt: number,
  agents: Record<string, AgentRuntime>,
  t: number
) {
  if (a.state === 'CONVERSING' || a.state === 'GREETING') {
    // face partner
    const p = a.partnerId ? agents[a.partnerId] : null;
    if (p) {
      a.facing = Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z);
    }
    a.bob += dt * 2;
    return;
  }
  if (a.state === 'IDLE') {
    a.bob += dt * 1.4;
    // Note: the decision of what to do next (approach someone vs wander) is made
    // by the store, which owns the conversation logic. Stay IDLE here so the
    // store gets a chance to pick a partner.
    return;
  }
  if (a.state === 'REPORTING' || a.state === 'CONNECTING' || a.state === 'EVALUATING') {
    a.bob += dt * 2.2;
    return;
  }
  // APPROACHING: walk toward the partner, but keep re-aiming at them because
  // they are moving too. The arrival test lives here so it is evaluated on
  // every frame rather than only when the waypoint list runs out.
  if (a.state === 'APPROACHING') {
    const partner = a.partnerId ? agents[a.partnerId] : null;
    if (!partner) {
      a.state = 'IDLE';
      a.stateSince = t;
      return;
    }
    const gap = dist(a.pos, partner.pos);
    if (gap < 2.6) {
      // arrived — let the caller start the conversation
      a.bob += dt * 4;
      return;
    }
    // hustle over when meeting someone
    a.speed = Math.max(a.speed, 2.9);
    // Re-plan when the partner has drifted away from our last waypoint.
    const goal = { x: partner.pos.x, z: partner.pos.z };
    const last = a.path[a.path.length - 1];
    if (!last || dist(last, goal) > 2.2) {
      a.path = planPath(a.pos, goal);
    }
  }
  // walking
  if (!a.path.length) {
    a.state = 'IDLE';
    a.stateSince = t;
    return;
  }
  const next = a.path[0];
  const d = dist(a.pos, next);
  if (d < 0.35) {
    a.path.shift();
    return;
  }
  const step = Math.min(d, a.speed * dt);
  const nx = a.pos.x + ((next.x - a.pos.x) / d) * step;
  const nz = a.pos.z + ((next.z - a.pos.z) / d) * step;
  const tryP = { x: nx, z: nz };
  if (!blocked(tryP, 0.5)) {
    a.pos.x = nx;
    a.pos.z = nz;
  } else {
    // slide along
    const alt = { x: a.pos.x + ((next.x - a.pos.x) / d) * step, z: a.pos.z };
    const alt2 = { x: a.pos.x, z: a.pos.z + ((next.z - a.pos.z) / d) * step };
    if (!blocked(alt, 0.5)) a.pos = alt;
    else if (!blocked(alt2, 0.5)) a.pos = alt2;
    else { a.path = planPath(a.pos, next); }
  }
  a.facing = Math.atan2(next.x - a.pos.x, next.z - a.pos.z);
  a.bob += dt * 8;
  // separation from other agents
  for (const o of Object.values(agents)) {
    if (o.id === a.id) continue;
    const dd = dist(o.pos, a.pos);
    if (dd < 1.25 && dd > 0.001) {
      const push = (1.25 - dd) * 0.5;
      a.pos.x += ((a.pos.x - o.pos.x) / dd) * push;
      a.pos.z += ((a.pos.z - o.pos.z) / dd) * push;
    }
  }
}

export function levelFor(score: number) {
  return relLevel(score);
}

export function communityFor(interests: string[]) {
  let best = COMMUNITIES[0];
  let bs = -1;
  for (const c of COMMUNITIES) {
    const s = c.sharedInterests.filter((i) => interests.includes(i)).length;
    if (s > bs) { bs = s; best = c; }
  }
  return best;
}

export const ACH = ACHIEVEMENTS;

export function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export { MY_AGENT_ID, PLACES, COMMUNITIES, AGENTS };
