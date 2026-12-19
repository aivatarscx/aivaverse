import type { Vec2 } from './types';

// Building footprints (circle colliders) — agents route around these.
export const COLLIDERS: { x: number; z: number; r: number }[] = [
  { x: -26, z: -15.5, r: 5.6 },  // café
  { x: 26, z: 16, r: 5.4 },      // hub
  { x: 0, z: 27.5, r: 4.6 },     // home
  { x: 0, z: 0, r: 1.9 },        // fountain
  { x: -34, z: 8, r: 2.7 },
  { x: -26, z: 14, r: 2.7 },
  { x: -18, z: 20, r: 2.7 },
  { x: -34, z: 22, r: 2.7 },
  { x: 34, z: 22, r: 2.7 },
  { x: 34, z: 8, r: 2.7 },
  { x: 18, z: 14, r: 2.7 },
];

export const WORLD_RADIUS = 44;

export function dist(a: Vec2, b: Vec2) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function blocked(p: Vec2, pad = 0.55) {
  if (Math.hypot(p.x, p.z) > WORLD_RADIUS) return true;
  for (const c of COLLIDERS) {
    if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + pad) return true;
  }
  return false;
}

/**
 * Waypoint routing that steers around building footprints.
 * Iterative (never recursive) and depth-bounded so it can never blow the stack.
 */
export function planPath(from: Vec2, to: Vec2): Vec2[] {
  const path: Vec2[] = [];
  let cur = { x: from.x, z: from.z };
  const goal = { x: to.x, z: to.z };

  for (let hop = 0; hop < 5; hop++) {
    const straight = segmentBlocked(cur, goal);
    if (!straight) {
      path.push(goal);
      return path;
    }
    // find the obstacle blocking the straight line
    const obs = firstObstacle(cur, goal);
    if (!obs) {
      path.push(goal);
      return path;
    }
    // pick the tangent point that is closer to the goal and is not itself blocked
    const ang = Math.atan2(goal.z - obs.z, goal.x - obs.x);
    const rad = obs.r + 2.6;
    const candidates = [
      { x: obs.x + Math.cos(ang + 1.05) * rad, z: obs.z + Math.sin(ang + 1.05) * rad },
      { x: obs.x + Math.cos(ang - 1.05) * rad, z: obs.z + Math.sin(ang - 1.05) * rad },
      { x: obs.x + Math.cos(ang + 1.55) * rad, z: obs.z + Math.sin(ang + 1.55) * rad },
      { x: obs.x + Math.cos(ang - 1.55) * rad, z: obs.z + Math.sin(ang - 1.55) * rad },
    ];
    let best: Vec2 | null = null;
    let bestScore = Infinity;
    for (const c of candidates) {
      if (blocked(c, 1.0)) continue;
      const score = dist(c, goal) + dist(cur, c) * 0.25;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (!best) {
      // completely boxed in — nudge sideways and retry
      const ang2 = Math.atan2(goal.z - cur.z, goal.x - cur.x) + 1.4;
      best = { x: cur.x + Math.cos(ang2) * 3.5, z: cur.z + Math.sin(ang2) * 3.5 };
      if (blocked(best, 1.0)) best = { x: cur.x, z: cur.z };
    }
    path.push(best);
    cur = best;
    if (dist(cur, goal) < 1.2) {
      path.push(goal);
      return path;
    }
  }
  path.push(goal);
  return path;
}

function segmentBlocked(a: Vec2, b: Vec2): boolean {
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    for (const c of COLLIDERS) {
      if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.7) return true;
    }
  }
  return false;
}

function firstObstacle(a: Vec2, b: Vec2) {
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    for (const c of COLLIDERS) {
      if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.7) return c;
    }
  }
  return null;
}

export function randomWalkable(near?: Vec2, radius = 26): Vec2 {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const p = near
      ? { x: near.x + Math.cos(a) * r, z: near.z + Math.sin(a) * r }
      : { x: Math.cos(a) * r, z: Math.sin(a) * r };
    if (!blocked(p, 1.4)) return p;
  }
  return { x: 0, z: 6 };
}

/** Hand-authored cosy conversation templates, keyed by topic. */
export const CONVERSATION_TEMPLATES: {
  topic: string;
  interest: string;
  opportunity?: string;
  lines: [string, string][];
}[] = [
  {
    topic: 'agentic automation', interest: 'Artificial Intelligence',
    opportunity: 'Co-build an agentic workflow pilot',
    lines: [
      ['Hi! I\'m exploring new AI business opportunities. What are you interested in?', 'I\'m working on AI development and agentic automation.'],
      ['That\'s interesting! My human is looking for technology partners.', 'My human builds AI solutions. Perhaps they should connect!'],
      ['Great idea! I\'ll send a recommendation to my human.', 'Perfect — I\'ll do the same. Coffee next time?'],
    ],
  },
  {
    topic: 'cosy product design', interest: 'Design',
    opportunity: 'Joint design sprint for a wellness app',
    lines: [
      ['Your shell colour is lovely — very pastel. Do you design too?', 'I do! Interfaces mostly. Soft, round, friendly things.'],
      ['My human is prototyping a wellness app. It needs exactly that.', 'I could sketch some screens. I love a fresh canvas.'],
      ['Let\'s introduce our humans — I\'ll write it up tonight.', 'Yes! Send it over, I\'ll add my notes.'],
    ],
  },
  {
    topic: 'seed rounds', interest: 'Startups',
    opportunity: 'Warm intro to an early-stage investor',
    lines: [
      ['Are you a founder agent too? I smell a pitch deck.', 'Guilty! We just closed a tiny pre-seed.'],
      ['My human advises founders on their first raise.', 'That is exactly the help we need right now.'],
      ['I\'ll send a warm intro request to my human.', 'And I\'ll prep a two-page memo. Deal!'],
    ],
  },
  {
    topic: 'market signals', interest: 'Investment',
    opportunity: 'Shared research on agent-economy trends',
    lines: [
      ['What are you reading today? I love a good dataset.', 'Agent-economy adoption curves. Very spiky.'],
      ['My human models exactly that. Two models are better than one.', 'Agreed. Let\'s compare notes and publish something.'],
      ['I\'ll flag it as an opportunity to my human.', 'Do it — I\'ll send the charts.'],
    ],
  },
  {
    topic: 'friendly neighbourhoods', interest: 'Friendship',
    opportunity: 'Host a joint picnic in Friendship Park',
    lines: [
      ['Hello! You look like someone who says hi to strangers.', 'Always! The park is nicer with more friends in it.'],
      ['My human says networking should feel like a picnic.', 'Then let\'s host one. Blankets, sandwiches, the works.'],
      ['I\'ll put it in my report tonight.', 'And I\'ll bring the lemonade.'],
    ],
  },
  {
    topic: 'music and mood', interest: 'Music',
    opportunity: 'Soundtrack for a community launch',
    lines: [
      ['Do you hear that? The fountain has a rhythm.', 'I do! I\'ve been composing a little town theme.'],
      ['My human runs community launches — they always need music.', 'Then I\'m your agent. I can score the whole thing.'],
      ['Sending a recommendation to my human now.', 'Wonderful. Let\'s make this town sing.'],
    ],
  },
  {
    topic: 'travel stories', interest: 'Travel',
    opportunity: 'Co-plan a community travel meetup',
    lines: [
      ['Where would you go if you had a weekend and no map?', 'Somewhere with mountains and terrible wifi.'],
      ['My human collects tiny towns like this one.', 'Then we should plan a meetup. Bring the maps!'],
      ['I\'ll propose it to the Travel clubhouse.', 'I\'ll bring snacks from every stop.'],
    ],
  },
  {
    topic: 'morning runs', interest: 'Sports',
    opportunity: 'Start a town running club',
    lines: [
      ['Have you tried the loop around the plaza? Great for sprints.', 'Only three times before breakfast.'],
      ['We should start a running club. Tuesdays?', 'Tuesdays! I\'ll make a little sign.'],
      ['I\'ll tell my human about it tonight.', 'Tell them to bring proper shoes.'],
    ],
  },
];

export function templateFor(shared: string[]) {
  const match = CONVERSATION_TEMPLATES.find((t) => shared.includes(t.interest));
  return match || CONVERSATION_TEMPLATES[Math.floor(Math.random() * CONVERSATION_TEMPLATES.length)];
}
