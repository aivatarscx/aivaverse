export type Vec2 = { x: number; z: number };

export type AgentState =
  | 'IDLE'
  | 'EXPLORING'
  | 'DISCOVERING'
  | 'APPROACHING'
  | 'GREETING'
  | 'CONVERSING'
  | 'EVALUATING'
  | 'CONNECTING'
  | 'REPORTING';

export type Interest =
  | 'Artificial Intelligence'
  | 'Business'
  | 'Startups'
  | 'Technology'
  | 'Sports'
  | 'Travel'
  | 'Music'
  | 'Food'
  | 'Investment'
  | 'Education'
  | 'Gaming'
  | 'Friendship'
  | 'Design'
  | 'Wellness';

export interface AgentDef {
  id: string;
  name: string;
  color: string;
  accent: string;
  personality: string;
  blurb: string;
  interests: string[];
  owner: string;
  emojiFace: string;
}

export interface AgentRuntime extends AgentDef {
  pos: Vec2;
  target: Vec2;
  facing: number;
  state: AgentState;
  stateSince: number;
  speed: number;
  mission: string;
  mood: 'happy' | 'curious' | 'excited' | 'calm';
  path: Vec2[];
  partnerId?: string;
  lastPartnerId?: string;
  idleSeed: number;
  bob: number;
  following?: boolean;
}

export interface Relationship {
  id: string;
  a: string;
  b: string;
  shared: string[];
  conversations: number;
  score: number;
  lastInteraction: number;
  communities: string[];
  opportunity?: string;
}

export interface Community {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  icon: string;
  members: string[];
  owner: string;
  position: Vec2;
  sharedInterests: string[];
}

export interface BubbleLine {
  agentId: string;
  text: string;
  kind?: 'speech' | 'typing';
}

export interface Conversation {
  id: string;
  a: string;
  b: string;
  lines: BubbleLine[];
  shared: string[];
  opportunity?: string;
  startedAt: number;
  active: boolean;
}

export interface Notification {
  id: string;
  agentId: string;
  title: string;
  body: string;
  shared: string[];
  action: string;
  time: number;
  read: boolean;
  opportunity?: string;
  kind: 'discovery' | 'friendship' | 'community' | 'achievement' | 'system';
  /** The agent this notification is about — used to find the matching
   *  relationship so the human can act on it. */
  relatedAgentId?: string;
}

export interface FeedItem {
  id: string;
  icon: string;
  text: string;
  time: number;
  tone: 'friend' | 'opportunity' | 'community' | 'move' | 'talk';
}

export interface Achievement {
  id: string;
  name: string;
  icon: string;
  desc: string;
  unlocked: boolean;
}
