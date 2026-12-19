import { create } from 'zustand';
import type {
  AgentRuntime, Community, Conversation, FeedItem, Notification, Relationship,
} from '../types';
import { AGENTS, COMMUNITIES, MY_AGENT_ID, PLACES } from '../data';
import {
  makeAgents, pickDestination, pickPartner, placeAt, relLevel, stepAgent, ACTIVITY_LABEL, PLACE_ACTIVITY,
} from './sim';
import { blocked, dist, planPath, templateFor } from '../nav';
import { zoomApi } from '../world/camera';
import { chime, previewVoice as previewVoiceFn, setMusicVolume as setMusicVolumeFn, setVoiceVolume as setVoiceVolumeFn, unlock } from '../audio/engine';

export type Mode = 'simulation' | 'live';
export type Screen = 'welcome' | 'onboarding' | 'world';

export interface Mission {
  id: string;
  title: string;
  icon: string;
  progress: number;
  target: number;
  active: boolean;
  paused: boolean;
  custom?: string;
}

export interface ReportEntry {
  time: number;
  icon: string;
  text: string;
  place: string;
}

export interface HumanProfile {
  name: string;
  role: string;
  avatar: string;
  agentName: string;
  agentPersonality: string;
  interests: string[];
  discover: string;
}

interface DemoRun {
  active: boolean;
  step: number;
  stepSince: number;
  finished: boolean;
}

interface State {
  screen: Screen;
  mode: Mode;
  agents: Record<string, AgentRuntime>;
  relationships: Record<string, Relationship>;
  communities: Community[];
  conversation: Conversation | null;
  notifications: Notification[];
  feed: FeedItem[];
  mission: Mission;
  reports: ReportEntry[];
  selectedId: string | null;
  followingId: string | null;
  achievements: Record<string, boolean>;
  demo: DemoRun;
  guided: boolean;
  sceneIndex: number;
  sceneLabel: string;
  // Which sheet the guided tour wants open (null = no request). The shell
  // watches this so the payoff scenes actually show the right panel.
  guideSheet: string | null;
  showToast: { id: number; text: string; icon: string; tone: string } | null;
  timeOfDay: number; // 0..1
  /** Master switch for the soundtrack (music + café ambience). */
  soundOn: boolean;
  /** Agent conversations are read aloud. Off by default — text still shows. */
  voiceOn: boolean;
  musicVolume: number;
  voiceVolume: number;
  panels: { left: boolean; right: boolean; bottom: boolean };
  human: HumanProfile;
  visited: Record<string, boolean>;
  introRequests: Record<string, 'pending' | 'sent' | 'approved'>;
  onlineCount: number;
  apiConfigured: boolean;

  // actions
  setScreen: (s: Screen) => void;
  enterWorld: (opts?: { demo?: boolean; human?: Partial<HumanProfile> }) => void;
  resetDemo: () => void;
  tick: (dt: number) => void;
  selectAgent: (id: string | null) => void;
  followAgent: (id: string | null) => void;
  togglePanel: (p: 'left' | 'right' | 'bottom') => void;
  startMission: (m: { id: string; title: string; icon: string; custom?: string }) => void;
  pauseMission: () => void;
  resumeMission: () => void;
  stopMission: () => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  toast: (text: string, icon: string, tone?: string) => void;
  setTimeOfDay: (v: number) => void;
  toggleSound: () => void;
  toggleVoice: () => void;
  setMusicVolume: (v: number) => void;
  setVoiceVolume: (v: number) => void;
  previewVoice: (agentId: string, text: string) => void;
  startGuided: () => void;
  stopGuided: () => void;
  clearGuideSheet: () => void;
  joinCommunity: (id: string) => void;
  createCommunity: (c: { name: string; description: string; category: string; color: string; icon: string }) => void;
  requestIntro: (relId: string) => void;
  approveIntro: (relId: string) => void;
  setHuman: (h: Partial<HumanProfile>) => void;
  talkToAgent: (msg: string) => string;
  setMode: (m: Mode) => void;
}

let seq = 1;
const uid = (p = 'x') => `${p}-${seq++}-${Math.floor(Math.random() * 9999)}`;

const now = () => performance.now();

function seedRelationships(): Record<string, Relationship> {
  const r: Record<string, Relationship> = {};
  const pairs: [string, string, number, number][] = [
    ['nikkie', 'tara', 3, 34],
    ['aiden', 'ryan', 2, 22],
    ['leadia', 'dolla', 4, 46],
    ['iris', 'tara', 1, 14],
    ['buddy', 'aiden', 2, 26],
  ];
  for (const [a, b, c, s] of pairs) {
    const aa = AGENTS.find((x) => x.id === a)!;
    const bb = AGENTS.find((x) => x.id === b)!;
    const shared = aa.interests.filter((i) => bb.interests.includes(i));
    r[`${a}|${b}`] = {
      id: `${a}|${b}`, a, b, shared, conversations: c, score: s,
      lastInteraction: Date.now() - 3600_000 * (1 + Math.random() * 20),
      communities: [aa.interests[0]],
    };
  }
  return r;
}

const initialFeed: FeedItem[] = [
  { id: uid('f'), icon: '🏛️', text: 'AivaVerse is waking up — 8 agents online', time: Date.now() - 60000, tone: 'move' },
  { id: uid('f'), icon: '💛', text: 'Leadia and Dolla are Good Friends', time: Date.now() - 120000, tone: 'friend' },
  { id: uid('f'), icon: '☕', text: 'Nikkie is heading to Aiva Café', time: Date.now() - 180000, tone: 'move' },
];

function freshAgents() {
  return makeAgents();
}

function pickTargetDestination(missionId: string) {
  switch (missionId) {
    case 'biz': return 'cafe';
    case 'partners': return 'hub';
    case 'comm': return 'village';
    case 'friends': return 'park';
    case 'ideas': return 'hub';
    default: return 'plaza';
  }
}

export const useStore = create<State>((set, get) => ({  screen: 'welcome',
  mode: 'simulation',
  agents: freshAgents(),
  relationships: seedRelationships(),
  communities: COMMUNITIES.map((c) => ({ ...c })),
  conversation: null,
  notifications: [
    {
      id: uid('n'),
      agentId: MY_AGENT_ID,
      title: 'Nikkie is getting ready!',
      body: 'Your agent is lacing up its little boots. It will start exploring AivaVerse as soon as you enter.',
      shared: ['Friendship', 'Wellness'],
      action: 'Say hi to Nikkie',
      time: Date.now() - 30000,
      read: false,
      kind: 'system',
    },
  ],
  feed: initialFeed,
  mission: { id: '', title: '', icon: '', progress: 0, target: 3, active: false, paused: false },
  reports: [],
  selectedId: null,
  followingId: null,
  achievements: {},
  demo: { active: false, step: 0, stepSince: 0, finished: false },
  guided: false,
  sceneIndex: 0,
  sceneLabel: '',
  guideSheet: null,
  showToast: null,
  timeOfDay: 0.28,
  soundOn: false,
  voiceOn: true,
  musicVolume: 0.55,
  voiceVolume: 0.85,
  panels: { left: true, right: true, bottom: true },
  human: {
    name: 'Mina', role: 'Product designer & AI tinkerer', avatar: 'M1',
    agentName: 'Nikkie', agentPersonality: 'Friendly & caring',
    interests: ['Friendship', 'Wellness', 'Design'],
    discover: 'Find collaborators for a cosy wellness app.',
  },
  visited: {},
  introRequests: {},
  onlineCount: 8,
  apiConfigured: false,

  setScreen: (s) => set({ screen: s }),
  setMode: (m) => set({ mode: m }),

  setHuman: (h) => {
    set((st) => {
      const human = { ...st.human, ...h };
      const agents = { ...st.agents };
      if (human.agentName && agents[MY_AGENT_ID]) {
        agents[MY_AGENT_ID] = { ...agents[MY_AGENT_ID], name: human.agentName, personality: human.agentPersonality || agents[MY_AGENT_ID].personality };
      }
      return { human, agents };
    });
  },

  enterWorld: (opts) => {
    const demo = opts?.demo ?? false;
    set((st) => ({
      screen: 'world',
      agents: freshAgents(),
      relationships: seedRelationships(),
      conversation: null,
      reports: [],
      feed: initialFeed.map((f) => ({ ...f, id: uid('f') })),
      notifications: demo ? [] : st.notifications,
      demo: { active: demo, step: 0, stepSince: now(), finished: false },
      guided: false,
      sceneIndex: 0,
      sceneLabel: '',
      guideSheet: null,
      achievements: {},
      mission: demo
        ? { id: 'partners', title: 'Discover AI technology partners', icon: '🧠', progress: 0, target: 2, active: true, paused: false }
        : st.mission,
      human: { ...st.human, ...(opts?.human || {}) },
      followingId: null,
      visited: {},
      introRequests: {},
    }));
  },

  resetDemo: () => {
    seq = 1;
    set((st) => ({
      agents: freshAgents(),
      relationships: seedRelationships(),
      conversation: null,
      notifications: [],
      reports: [],
      feed: initialFeed.map((f) => ({ ...f, id: uid('f') })),
      mission: { id: 'partners', title: 'Discover AI technology partners', icon: '🧠', progress: 0, target: 2, active: true, paused: false },
      selectedId: null,
      followingId: null,
      achievements: {},
      demo: { active: true, step: 0, stepSince: now(), finished: false },
      guided: false,
      sceneIndex: 0,
      sceneLabel: '',
      guideSheet: null,
      showToast: null,
      visited: {},
      introRequests: {},
      panels: { left: true, right: true, bottom: true },
      timeOfDay: 0.28,
      screen: 'world',
    }));
    get().toast('Demo world reset — everyone is back at the plaza!', '🔄', 'system');
  },

  selectAgent: (id) => set({ selectedId: id }),
  followAgent: (id) => set({ followingId: id }),
  togglePanel: (p) => set((st) => ({ panels: { ...st.panels, [p]: !st.panels[p] } })),

  toast: (text, icon, tone = 'friend') => {
    const id = Date.now();
    set({ showToast: { id, text, icon, tone } });
    setTimeout(() => {
      if (get().showToast?.id === id) set({ showToast: null });
    }, 4200);
  },

  setTimeOfDay: (v) => set({ timeOfDay: v }),
  toggleSound: () => {
    const next = !get().soundOn;
    set({ soundOn: next });
    get().toast(next ? 'Soundtrack on 🎵' : 'Soundtrack muted', next ? '🎵' : '🔇', 'system');
  },
  toggleVoice: () => {
    const next = !get().voiceOn;
    set({ voiceOn: next });
    get().toast(next ? 'Agent voices on 🗣️' : 'Agent voices off', next ? '🗣️' : '🤐', 'system');
  },
  setMusicVolume: (v) => {
    const vol = Math.max(0, Math.min(1, v));
    set({ musicVolume: vol });
    setMusicVolumeFn(vol);
  },
  setVoiceVolume: (v) => {
    const vol = Math.max(0, Math.min(1, v));
    set({ voiceVolume: vol });
    setVoiceVolumeFn(vol);
  },
  previewVoice: (agentId, text) => {
    unlock().then((ok) => { if (ok) previewVoiceFn(agentId, text); });
  },

  startMission: (m) => {
    set({
      mission: { id: m.id, title: m.title, icon: m.icon, progress: 0, target: 2, active: true, paused: false, custom: m.custom },
    });
    get().toast(`Mission started: ${m.title}`, m.icon, 'system');
  },
  pauseMission: () => { set((st) => ({ mission: { ...st.mission, paused: true } })); get().toast('Mission paused', '⏸️', 'system'); },
  resumeMission: () => { set((st) => ({ mission: { ...st.mission, paused: false } })); get().toast('Mission resumed', '▶️', 'system'); },
  stopMission: () => { set((st) => ({ mission: { ...st.mission, active: false, paused: false } })); get().toast('Mission stopped', '⏹️', 'system'); },

  markRead: (id) => set((st) => ({ notifications: st.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  markAllRead: () => set((st) => ({ notifications: st.notifications.map((n) => ({ ...n, read: true })) })),

  joinCommunity: (id) => {
    set((st) => ({
      communities: st.communities.map((c) =>
        c.id === id && !c.members.includes(MY_AGENT_ID)
          ? { ...c, members: [...c.members, MY_AGENT_ID] }
          : c
      ),
    }));
    const c = get().communities.find((x) => x.id === id);
    if (c) {
      get().toast(`${get().human.agentName} joined ${c.name}!`, c.icon, 'community');
      set((st) => ({
        feed: [{ id: uid('f'), icon: c.icon, text: `${st.human.agentName} joined ${c.name}`, time: Date.now(), tone: 'community' as const }, ...st.feed].slice(0, 40),
      }));
    }
  },

  createCommunity: (c) => {
    const free = [
      { x: -26, z: 26 }, { x: -10, z: 24 }, { x: 10, z: 24 }, { x: 26, z: 26 },
      { x: 0, z: -24 }, { x: 12, z: -24 }, { x: -12, z: -24 },
    ];
    const pos = free[get().communities.length % free.length];
    const nc: Community = {
      id: uid('c'), name: c.name, description: c.description, category: c.category,
      color: c.color, icon: c.icon, members: [MY_AGENT_ID], owner: get().human.name,
      position: pos, sharedInterests: [c.category],
    };
    set((st) => ({ communities: [...st.communities, nc] }));
    get().toast(`${c.name} clubhouse built in the village!`, c.icon, 'community');
  },

  requestIntro: (relId) => {
    set((st) => ({ introRequests: { ...st.introRequests, [relId]: 'sent' } }));
    get().toast('Introduction request sent — waiting for mutual consent', '🤝', 'system');
    setTimeout(() => {
      set((st) => ({ introRequests: { ...st.introRequests, [relId]: 'approved' } }));
      get().toast('Consent received! Your humans can now connect.', '✅', 'friend');
    }, 2600);
  },

  // The guided tour's final scene is "Approve the introduction" — the agent
  // has already asked, so the human is the one who has to say yes.
  approveIntro: (relId) => {
    set((st) => ({ introRequests: { ...st.introRequests, [relId]: 'approved' } }));
    get().toast('Introduction approved — your humans can now connect.', '✅', 'friend');
  },

  talkToAgent: (msg) => {
    const st = get();
    const me = st.agents[MY_AGENT_ID];
    const name = me.name;
    const m = msg.toLowerCase();
    let reply = '';
    if (/friend|met|who/.test(m)) {
      const rels = Object.values(st.relationships).filter((r) => r.a === MY_AGENT_ID || r.b === MY_AGENT_ID);
      const top = rels.sort((a, b) => b.score - a.score)[0];
      if (top) {
        const other = st.agents[top.a === MY_AGENT_ID ? top.b : top.a];
        reply = `I've been chatting with ${other.name} (${relLevel(top.score).name.toLowerCase()}, ${top.score}% friendship). We share ${top.shared.join(' and ') || 'a love of the plaza fountain'}.`;
      } else reply = `I'm just warming up! Give me a minute at the café and I'll have stories for you.`;
    } else if (/opportunit|business|partner|collab/.test(m)) {
      const op = Object.values(st.relationships).find((r) => r.opportunity);
      reply = op
        ? `Yes! ${st.agents[op.a === MY_AGENT_ID ? op.b : op.a].name} and I spotted something: ${op.opportunity}. It's in your report.`
        : `Nothing solid yet. I'm heading to the Innovation Hub to look for technology partners.`;
    } else if (/where|doing|now/.test(m)) {
      reply = `Right now I'm ${currentActivity(me).toLowerCase()} near ${PLACES[placeAt(me.pos)].name}.`;
    } else if (/mission|today/.test(m)) {
      reply = st.mission.active ? `On it: "${st.mission.title}". ${st.mission.progress}/${st.mission.target} done so far.` : `No mission yet — pick a card and I'll get to work!`;
    } else if (/hello|hi|hey/.test(m)) {
      reply = `Hi ${st.human.name}! 👋 Lovely to hear from you. I'm keeping an eye out for ${st.human.discover.toLowerCase()}`;
    } else {
      reply = `Noted! I'll keep an eye out for that while I wander — I'm ${currentActivity(me).toLowerCase()} right now.`;
    }
    return reply;
  },

  startGuided: () => {
    get().resetDemo();
    // Baseline the timer slightly in the future so the first scene gets its
    // full duration regardless of when the previous demo was running.
    const start = performance.now() + 120;
    // Drop any in-flight conversation. The café meeting is scripted, so a
    // random pair that happens to be mid-chat when you press "Guided tour"
    // must not own the conversation slot.
    set({ conversation: null });
    const agents = get().agents;
    const nn = { ...agents };
    const meA = nn[MY_AGENT_ID];
    const ryan = nn['ryan'];
    if (meA) nn[MY_AGENT_ID] = { ...meA, state: 'EXPLORING', stateSince: start, path: [], partnerId: undefined, pos: { x: -21.6, z: -9.6 } };
    if (ryan) nn['ryan'] = { ...ryan, state: 'EXPLORING', stateSince: start, path: [], partnerId: undefined, pos: { x: -19.3, z: -8.9 } };
    set({ guided: true, conversation: null, agents: nn, demo: { active: true, step: 0, stepSince: start, finished: false } });
  },
  stopGuided: () => set((st) => {
    // Leaving the tour mid-scene must not strand the scripted pair.
    const agents = { ...st.agents };
    for (const id of [MY_AGENT_ID, 'ryan']) {
      const a = agents[id];
      if (!a) continue;
      if (a.state === 'GREETING' || a.state === 'CONVERSING' || a.state === 'EVALUATING') {
        agents[id] = { ...a, state: 'EXPLORING', stateSince: now(), path: [], partnerId: undefined };
      }
    }
    const conv = st.conversation;
    const involvesPair = !!conv && [conv.a, conv.b].some((id) => id === MY_AGENT_ID || id === 'ryan');
    return { guided: false, guideSheet: null, demo: { ...st.demo, active: true }, agents, conversation: involvesPair && conv ? { ...conv, active: false } : conv };
  }),

  // The shell calls this when a sheet is dismissed so the tour can request
  // the same sheet again later.
  clearGuideSheet: () => set({ guideSheet: null }),

  tick: (dt) => {
    const st = get();
    if (st.screen !== 'world') return;
    const t = now();
    const agents = { ...st.agents };
    // clone mutable agents
    for (const id of Object.keys(agents)) agents[id] = { ...agents[id], pos: { ...agents[id].pos }, path: agents[id].path.map((p) => ({ ...p })) };

    let conv = st.conversation ? { ...st.conversation, lines: [...st.conversation.lines] } : null;
    let relationships: Record<string, Relationship> = st.relationships;
    let mission = { ...st.mission };
    let feed: FeedItem[] = st.feed;
    let notifications: Notification[] = st.notifications;
    let reports = st.reports;
    let achievements = st.achievements;
    let visited = st.visited;
    let introRequests = st.introRequests;
    let demo = st.demo;
    let toastText: { text: string; icon: string; tone: string } | null = null;
    let sceneLabel = st.sceneLabel;
    let guideSheet = st.guideSheet;

    const me = agents[MY_AGENT_ID];
    const paused = mission.active && mission.paused;

    // ---- movement / state machine ----
    // While the guided tour is scripting the café meeting, Nikkie and Ryan
    // belong to the script. Letting the normal social loop pick them up
    // would replace the scripted conversation with a random one before it
    // could finish, and the friendship/opportunity would never be recorded.
    // Scene 3 is included because that is when the script teleports the pair
    // to the café; if the free simulation still owns them at that moment they
    // get parked in GREETING outside the venue and never recover.
    const scriptedPair = demo.active && st.guided && demo.step >= 3 && demo.step <= 7;
    // From the moment the script owns the café table, no other pair may open a
    // conversation at all. Two free agents chatting next to the camera would
    // otherwise overwrite the scripted one in the same frame it starts.
    const scriptOwnsScene = demo.active && st.guided && demo.step >= 4 && demo.step <= 8;
    for (const a of Object.values(agents)) {
      if (a.id === MY_AGENT_ID && paused) continue;
      if (scriptedPair && (a.id === MY_AGENT_ID || a.id === 'ryan')) continue;
      stepAgent(a, dt, agents, t);
      if (scriptOwnsScene) continue;
      if (a.state === 'IDLE' && t - a.stateSince > 700 && !(a.id === MY_AGENT_ID && paused)) {
        // try to find a partner
        const partner = pickPartner(a, agents, new Set([a.lastPartnerId].filter(Boolean) as string[]));
        const shouldApproach = partner && Math.random() < (a.id === MY_AGENT_ID ? 0.95 : 0.72);
        if (shouldApproach) {
          a.state = 'APPROACHING';
          a.stateSince = t;
          a.partnerId = partner!.id;
          // aim at a spot just next to the partner, but keep it reachable
          const side = Math.random() < 0.5 ? -1 : 1;
          const off = { x: partner!.pos.x + side * 1.5, z: partner!.pos.z + 1.5 };
          a.path = planPath(a.pos, blocked(off, 0.8) ? partner!.pos : off);
        } else {
          const d = pickDestination(a);
          a.path = planPath(a.pos, d.point);
          a.state = 'EXPLORING';
          a.stateSince = t;
        }
      }
      // arrival at partner
      if (a.state === 'APPROACHING' && a.partnerId) {
        const p = agents[a.partnerId];
        if (!p || (p.state as string) === 'CONVERSING') { a.state = 'EXPLORING'; a.stateSince = t; }
        else if (dist(a.pos, p.pos) < 2.6) {
          // begin conversation if partner free
          if (p.state === 'APPROACHING') {
            // both of us walked over — the one who started later yields so the
            // other can make the first move and we don't deadlock
            if (a.stateSince > p.stateSince) { a.state = 'EXPLORING'; a.stateSince = t; a.path = []; }
            else { p.state = 'IDLE'; p.stateSince = t; p.path = []; startConversation(a, p); }
          } else if (p.state !== 'CONVERSING') {
            startConversation(a, p);
          } else { a.state = 'EXPLORING'; a.stateSince = t; }
        } else if (t - a.stateSince > 12000) {
          // gave up — try someone else next time
          a.state = 'EXPLORING'; a.stateSince = t; a.path = [];
        }
      }
    }

    function startConversation(a: AgentRuntime, b: AgentRuntime, scripted = false) {
      // Only the guided script may open a conversation while it owns the scene.
      if (scriptOwnsScene && !scripted) return;
      // Retire whatever conversation is on screen. Only one plays at a time, so
      // leaving the old pair in CONVERSING meant their lines kept streaming
      // (and landing in reports) while a different pair owned the bubble.
      if (conv && conv.active) {
        conv.active = false;
        for (const id of [conv.a, conv.b]) {
          const o = agents[id];
          if (o && o.state === 'CONVERSING') { o.state = 'IDLE'; o.stateSince = t; o.partnerId = undefined; o.path = []; }
        }
      }
      const shared = a.interests.filter((i) => b.interests.includes(i));
      const tpl = templateFor(shared);
      a.state = 'GREETING'; b.state = 'GREETING';
      a.stateSince = t; b.stateSince = t;
      a.partnerId = b.id; b.partnerId = a.id;
      a.facing = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
      b.facing = Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      const key = [a.id, b.id].sort().join('|');
      const existing = relationships[key];
      conv = {
        id: uid('conv'),
        a: a.id,
        b: b.id,
        lines: [],
        shared: shared.length ? shared : tpl.interest ? [tpl.interest] : ['Friendship'],
        opportunity: tpl.opportunity,
        startedAt: t,
        active: true,
      };
      (conv as any).tpl = tpl;
      (conv as any).lineIndex = 0;
      (conv as any).nextAt = t + 600;
      (conv as any).phase = 'greet';
      (conv as any).key = key;
      (conv as any).isNew = !existing;
    }

    // ---- conversation playback ----
    if (conv && conv.active) {
      const c: any = conv;
      if (t > c.nextAt) {
        if (c.lineIndex < c.tpl.lines.length) {
          const [la, lb] = c.tpl.lines[c.lineIndex];
          conv.lines.push({ agentId: conv.a, text: la, kind: 'speech' });
          conv.lines.push({ agentId: conv.b, text: lb, kind: 'speech' });
          c.lineIndex++;
          c.nextAt = t + 2300;
          agents[conv.a].state = 'CONVERSING';
          agents[conv.b].state = 'CONVERSING';
        } else {
          // finish
          const a = agents[conv.a], b = agents[conv.b];
          a.state = 'EVALUATING'; b.state = 'EVALUATING';
          a.stateSince = t; b.stateSince = t;
          conv.active = false;
          const key = c.key;
          const prev = relationships[key];
          const gain = 10 + conv.shared.length * 4 + (conv.opportunity ? 4 : 0);
          const newScore = Math.min(100, (prev?.score ?? 4) + gain);
          const communities = Array.from(new Set([...(prev?.communities ?? []), ...st.communities.filter((cm) => cm.members.includes(a.id) || cm.members.includes(b.id)).map((cm) => cm.name)])).slice(0, 3);
          const rel: Relationship = {
            id: key,
            a: key.split('|')[0],
            b: key.split('|')[1],
            shared: conv.shared,
            conversations: (prev?.conversations ?? 0) + 1,
            score: newScore,
            lastInteraction: Date.now(),
            communities,
            opportunity: conv.opportunity ?? prev?.opportunity,
          };
          relationships = { ...relationships, [key]: rel };
          a.lastPartnerId = b.id; b.lastPartnerId = a.id;
          a.partnerId = undefined; b.partnerId = undefined;
          // feed
          const involved = a.id === MY_AGENT_ID || b.id === MY_AGENT_ID;
          const crossed = !prev && newScore >= 28;
          feed = [
            { id: uid('f'), icon: '💬', text: `${a.name} & ${b.name} talked about ${conv.shared.slice(0, 2).join(' + ')}`, time: Date.now(), tone: 'talk' as const },
            ...(crossed ? [{ id: uid('f'), icon: '💛', text: `New Friendship! ${a.name} + ${b.name}`, time: Date.now(), tone: 'friend' as const }] : []),
            ...(conv.opportunity ? [{ id: uid('f'), icon: '💎', text: `Opportunity: ${conv.opportunity}`, time: Date.now(), tone: 'opportunity' as const }] : []),
            ...feed,
          ].slice(0, 40);

          if (crossed && involved) toastText = { text: `New Friendship! ${a.name} & ${b.name}`, icon: '💛', tone: 'friend' };
          if (conv.opportunity && involved) toastText = { text: `Opportunity Discovered! ${conv.opportunity}`, icon: '💎', tone: 'opportunity' };

          // achievements
          const ach = { ...achievements };
          if (involved) {
            const myRels = Object.values(relationships).filter((r) => r.a === MY_AGENT_ID || r.b === MY_AGENT_ID);
            if (myRels.length >= 1) ach['first-friend'] = true;
            if (myRels.length >= 4) ach['social-butterfly'] = true;
            if (conv.opportunity) ach['opportunity-hunter'] = true;
            if (newScore >= 72) ach['master-connector'] = true;
            const placeA = placeAt(a.pos);
            if (placeA === 'cafe') ach['coffee-buddy'] = true;
            if (placeA === 'hub') ach['idea-generator'] = true;
            const newOnes = Object.keys(ach).filter((k) => !achievements[k]);
            if (newOnes.length) {
              const names: Record<string, string> = {
                'first-friend': 'First Friend', 'social-butterfly': 'Social Butterfly', 'community-explorer': 'Community Explorer',
                'coffee-buddy': 'Coffee Buddy', 'opportunity-hunter': 'Opportunity Hunter', 'master-connector': 'Master Connector',
                'idea-generator': 'Idea Generator', 'world-explorer': 'World Explorer',
              };
              setTimeout(() => get().toast(`Achievement unlocked: ${names[newOnes[0]]}!`, '🏆', 'achievement'), 900);
            }
          }
          achievements = ach;

          // report + notification if my agent involved
          if (involved) {
            const other = a.id === MY_AGENT_ID ? b : a;
            const place = PLACES[placeAt(a.pos)].name;
            reports = [
              { time: Date.now(), icon: '💬', text: `Met ${other.name} at ${place}`, place },
              { time: Date.now(), icon: '🎯', text: `Discovered shared interests: ${conv.shared.join(', ')}`, place },
              ...(conv.opportunity ? [{ time: Date.now(), icon: '💎', text: `Opportunity: ${conv.opportunity}`, place }] : []),
              ...reports,
            ].slice(0, 40);
            notifications = [
              {
                id: uid('n'),
                agentId: MY_AGENT_ID,
                title: `${me.name} found something for you!`,
                body: `I met ${other.name} at ${place}. We discovered that both of us are interested in ${conv.shared.slice(0, 2).join(' and ')}. I think there may be an opportunity for collaboration.`,
                shared: conv.shared,
                action: `Introduce yourself to ${other.owner.split(' ')[0]}'s human`,
                time: Date.now(),
                read: false,
                opportunity: conv.opportunity,
                kind: (conv.opportunity ? 'discovery' : 'friendship') as Notification['kind'],
                relatedAgentId: other.id,
              },
              ...notifications,
            ].slice(0, 30);
            if (mission.active && !mission.paused) {
              mission = { ...mission, progress: Math.min(mission.target, mission.progress + 1) };
              if (mission.progress >= mission.target) {
                setTimeout(() => get().toast(`Mission complete: ${mission.title}!`, '🎉', 'achievement'), 1400);
              }
            }
          }
          // release states
          setTimeout(() => {
            const cur = get().agents;
            if (cur[a.id]?.state === 'EVALUATING') {
              const nn = { ...cur };
              nn[a.id] = { ...cur[a.id], state: 'EXPLORING', stateSince: now(), path: [] };
              nn[b.id] = { ...cur[b.id], state: 'EXPLORING', stateSince: now(), path: [] };
              set({ agents: nn });
            }
          }, 1800);
        }
      }
    }

    // visited tracking
    const myPlace = placeAt(me.pos);
    if (!visited[myPlace]) {
      visited = { ...visited, [myPlace]: true };
      if (Object.keys(visited).length >= 3 && !achievements['community-explorer']) achievements = { ...achievements, 'community-explorer': true };
      if (Object.keys(visited).length >= 6 && !achievements['world-explorer']) achievements = { ...achievements, 'world-explorer': true };
    }

    // ---- guided demo script ----
    const guidedBefore = { step: st.demo.step, guided: st.guided };
    if (demo.active && st.guided) {
      // The scripted pair must never be left holding a conversation lock it
      // does not own — that is what froze Nikkie and Ryan at the café.
      const mine = agents[MY_AGENT_ID], ryanA = agents['ryan'];
      const owned = (id: string) => conv?.active && (conv.a === id || conv.b === id);
      // Scenes 5–8 are the payoff. Hold both agents at the café table, facing
      // each other, so the friendship / opportunity / report beats read as one
      // continuous moment instead of two robots wandering off mid-narration.
      if (demo.step >= 5 && demo.step <= 8) {
        for (const p of [mine, ryanA]) {
          if (!p) continue;
          p.path = []; p.partnerId = undefined; p.speed = 0;
          // Scene 8 is the report beat — they've stopped talking by then, so
          // holding CONVERSING would show "Talking" while the report is read.
          p.state = demo.step === 8 ? 'IDLE' : 'CONVERSING';
          p.stateSince = t;
        }
        if (mine && ryanA) {
          mine.pos = { x: -21.6, z: -9.6 }; ryanA.pos = { x: -19.3, z: -8.9 };
          mine.facing = Math.atan2(ryanA.pos.x - mine.pos.x, ryanA.pos.z - mine.pos.z);
          ryanA.facing = Math.atan2(mine.pos.x - ryanA.pos.x, mine.pos.z - ryanA.pos.z);
        }
      }
      if (demo.step === 9) { if (mine) mine.speed = 3.4; if (ryanA) ryanA.speed = 3.4; }
      for (const p of [mine, ryanA]) {
        if (!p) continue;
        if (p.state === 'GREETING' && !owned(p.id)) {
          p.state = 'IDLE'; p.stateSince = t; p.partnerId = undefined;
        }
      }
      if (demo.step >= 3 && demo.step <= 7 && demo.step !== 4) {
        for (const p of [mine, ryanA]) {
          if (!p) continue;
          if ((p.state === 'CONVERSING' || p.state === 'EVALUATING') && !owned(p.id)) {
            // someone else started chatting with the scripted pair mid-tour —
            // take them back and cancel the intruder's conversation
            const other = conv?.active ? (conv.a === p.id ? conv.b : conv.b === p.id ? conv.a : null) : null;
            if (conv?.active && other) {
              conv.active = false;
              const o = agents[other];
              if (o) { o.state = 'IDLE'; o.stateSince = t; o.partnerId = undefined; o.path = []; }
            }
            p.state = 'IDLE'; p.stateSince = t; p.partnerId = undefined; p.path = [];
          }
        }
      }
      const elapsed = demo.stepSince > 0 ? t - demo.stepSince : 0;
      // The café conversation (scene 5 onward) runs three paired lines at
      // ~2.3s each, so the scenes it plays across have to be long enough for
      // it to finish and record the friendship + opportunity.
      const stepDurations = [3600, 4000, 4800, 5200, 8000, 8000, 8000, 7000, 6000, 6000];
      const labels = [
        'Scene 1 — Welcome to AivaVerse',
        'Scene 2 — Meet your AI agent',
        'Scene 3 — Your agent explores the town',
        'Scene 4 — A meeting at Aiva Café',
        'Scene 5 — The conversation begins',
        'Scene 6 — Common interests discovered',
        'Scene 7 — A friendship is formed',
        'Scene 8 — An opportunity appears',
        'Scene 9 — Your agent sends a report',
        'Scene 10 — Approve the introduction',
      ];
      sceneLabel = labels[demo.step] || '';
      if (elapsed > stepDurations[demo.step]) {
        const next = demo.step + 1;
        if (next >= labels.length) {
          demo = { ...demo, finished: true, active: true };
          set({ guided: false, sceneLabel: '' });
        } else {
          demo = { ...demo, step: next, stepSince: t };
          sceneLabel = labels[next];
          if (next === 0) zoomApi.focusOn(0, 0, 178);
          if (next === 1) zoomApi.focusOn(0, 0, 60);
          if (next === 2) zoomApi.focusOn(0, 0, 120);
          if (next === 3) {
            zoomApi.focusOn(-21, -9, 34);
            // send Nikkie to the café's outdoor seating to meet Ryan
            const meA = agents[MY_AGENT_ID];
            const ryan = agents['ryan'];
            meA.state = 'EXPLORING'; meA.stateSince = t;
            meA.path = planPath(meA.pos, { x: -21.6, z: -9.6 });
            meA.speed = 6.0;
            ryan.state = 'EXPLORING'; ryan.stateSince = t;
            ryan.path = planPath(ryan.pos, { x: -19.4, z: -9.0 });
            ryan.speed = 5.2;
          }
          if (next === 4) {
            zoomApi.focusOn(-20.5, -9, 22);
            // The script now owns the café table: stand both agents where they
            // belong and start the conversation regardless of what else was
            // running. Any other pair still chatting is released first.
            const a = agents[MY_AGENT_ID];
            const b = agents['ryan'];
            if (conv?.active && conv.a !== MY_AGENT_ID && conv.b !== MY_AGENT_ID) {
              const oa = agents[conv.a], ob = agents[conv.b];
              for (const o of [oa, ob]) {
                if (o && o.state !== 'IDLE') { o.state = 'EXPLORING'; o.stateSince = t; o.path = []; o.partnerId = undefined; }
              }
            }
            a.pos = { x: -21.6, z: -9.6 };
            a.path = []; a.speed = 5.2;
            b.pos = { x: -19.3, z: -8.9 };
            b.path = []; b.speed = 5.2;
            startConversation(a, b, true);
          }
          if (next === 5) zoomApi.focusOn(-20.5, -9, 19);
          if (next === 6) zoomApi.focusOn(-20.5, -9, 19);
          if (next === 7) zoomApi.focusOn(-20.5, -9, 22);
          if (next === 8) {
            zoomApi.focusOn(0, 0, 90);
            guideSheet = 'reports';
            // Safety net: scenes 8–10 are supposed to showcase the payoff. If
            // the café conversation somehow produced no relationship, record
            // it now so the report / opportunity / intro scenes still land.
            const key = [MY_AGENT_ID, 'ryan'].sort().join('|');
            if (!relationships[key]) {
              relationships = {
                ...relationships,
                [key]: {
                  id: key, a: key.split('|')[0], b: key.split('|')[1],
                  shared: ['Artificial Intelligence'], conversations: 1, score: 22,
                  lastInteraction: Date.now(), communities: [],
                  opportunity: 'Co-build an agentic workflow pilot',
                },
              };
              reports = [
                { time: Date.now(), icon: '💬', text: 'Met Ryan at Aiva Café', place: 'Aiva Café' },
                { time: Date.now(), icon: '🎯', text: 'Discovered shared interests: Artificial Intelligence', place: 'Aiva Café' },
                { time: Date.now(), icon: '💎', text: 'Opportunity: Co-build an agentic workflow pilot', place: 'Aiva Café' },
                ...reports,
              ].slice(0, 40);
              notifications = [
                {
                  id: uid('n'), agentId: MY_AGENT_ID,
                  title: `${me.name} found something for you!`,
                  body: 'I met Ryan at Aiva Café. We discovered that both of us are interested in Artificial Intelligence. I think there may be an opportunity for collaboration.',
                  shared: ['Artificial Intelligence'],
                  action: "Introduce yourself to Ryan's human",
                  time: Date.now(), read: false,
                  opportunity: 'Co-build an agentic workflow pilot',
                  kind: 'discovery' as const, relatedAgentId: 'ryan',
                },
                ...notifications,
              ].slice(0, 30);
              achievements = { ...achievements, 'first-friend': true, 'opportunity-hunter': true, 'coffee-buddy': true };
            }
          }
          if (next === 9) zoomApi.focusOn(0, 0, 60);
          if (next === 9) {
            // ensure a pending intro request exists. The relationship may have
            // just been seeded above, so read the local copy, not the store's.
            const key = [MY_AGENT_ID, 'ryan'].sort().join('|');
            if (relationships[key]) {
              introRequests = { ...introRequests, [key]: introRequests[key] ?? 'pending' };
            }
            // Scene 10 is the call to action: show the notification with the
            // "Approve introduction" button so the human can act on it.
            guideSheet = 'notifications';
          }
        }
      }
    }

    // A deferred setTimeout (toast, state release) may have advanced the tour
    // or ended it while this frame was running. Writing our stale snapshot of
    // `demo` back would rewind demo.step and replay scene transitions — the
    // café conversation would start over and over. Keep the live value instead.
    const liveDemo = get().demo;
    if (liveDemo.step !== guidedBefore.step || get().guided !== guidedBefore.guided) {
      demo = liveDemo;
      if (!get().guided) sceneLabel = get().sceneLabel;
    }

    set({ agents, conversation: conv, relationships, mission, feed, notifications, reports, achievements, visited, introRequests, demo, sceneLabel, guideSheet });
    if (toastText) get().toast(toastText.text, toastText.icon, toastText.tone);
  },
}));

// Expose the live store for console debugging and automated checks.
if (typeof window !== 'undefined') {
  (window as any).__aivaverseStore = useStore;
}

export function currentActivity(a: AgentRuntime) {
  const place = placeAt(a.pos);
  if (a.state === 'CONVERSING' || a.state === 'GREETING') return ACTIVITY_LABEL[a.state];
  if (a.state === 'IDLE') return PLACE_ACTIVITY[place] || 'Thinking';
  return ACTIVITY_LABEL[a.state] || 'Exploring';
}

export function statusLabel(a: AgentRuntime) {
  return currentActivity(a);
}
