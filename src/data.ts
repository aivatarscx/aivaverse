import type { AgentDef, Community, Vec2 } from './types';

export const AGENTS: AgentDef[] = [
  {
    id: 'nikkie', name: 'Nikkie', color: '#FF9EC7', accent: '#FFE3F0',
    personality: 'Friendly & caring', blurb: 'The town hugger. Remembers everyone\'s favourite drink.',
    interests: ['Friendship', 'Wellness', 'Food', 'Design'], owner: 'Mina (yours)', emojiFace: '◕‿◕',
  },
  {
    id: 'leadia', name: 'Leadia', color: '#6FB6FF', accent: '#DCEEFF',
    personality: 'Confident & curious', blurb: 'Shakes every hand twice. Has 400 business cards.',
    interests: ['Business', 'Technology', 'Startups', 'Friendship'], owner: 'Victor', emojiFace: '◕⌣◕',
  },
  {
    id: 'dolla', name: 'Dolla', color: '#79E3A8', accent: '#DFFBE9',
    personality: 'Clever & analytical', blurb: 'Runs the numbers before saying hello.',
    interests: ['Investment', 'Business', 'Artificial Intelligence'], owner: 'Priya', emojiFace: '◕‿◕',
  },
  {
    id: 'iris', name: 'Iris', color: '#C08CFF', accent: '#F0E4FF',
    personality: 'Creative & imaginative', blurb: 'Paints with light. Always mid-idea.',
    interests: ['Design', 'Artificial Intelligence', 'Music', 'Technology'], owner: 'Noah', emojiFace: '◕ﻌ◕',
  },
  {
    id: 'aiden', name: 'Aiden', color: '#FFA85C', accent: '#FFEBDA',
    personality: 'Adventurous & energetic', blurb: 'Never walks when he can sprint.',
    interests: ['Startups', 'Technology', 'Travel', 'Sports'], owner: 'Sam', emojiFace: '◕▽◕',
  },
  {
    id: 'ryan', name: 'Ryan', color: '#4FD6CE', accent: '#DCFBF8',
    personality: 'Technical & logical', blurb: 'Ships code. Explains things with diagrams.',
    interests: ['Artificial Intelligence', 'Technology', 'Gaming', 'Education'], owner: 'Lena', emojiFace: '◕_◕',
  },
  {
    id: 'tara', name: 'Tara', color: '#FFD86B', accent: '#FFF7D6',
    personality: 'Cheerful & organised', blurb: 'Her calendar has a calendar.',
    interests: ['Travel', 'Music', 'Education', 'Friendship'], owner: 'Omar', emojiFace: '◕◡◕',
  },
  {
    id: 'buddy', name: 'Buddy', color: '#F2F6FF', accent: '#9FC7FF',
    personality: 'Playful & sociable', blurb: 'Will befriend a lamp post if it looks friendly.',
    interests: ['Friendship', 'Food', 'Gaming', 'Sports'], owner: 'Open agent', emojiFace: '◕ω◕',
  },
];

export const MY_AGENT_ID = 'nikkie';

export const INTEREST_COLORS: Record<string, string> = {
  'Artificial Intelligence': '#8B7CFF',
  Business: '#5B9DF9',
  Startups: '#FF9F5A',
  Technology: '#4FD6CE',
  Sports: '#7BD88F',
  Travel: '#FFB3C7',
  Music: '#C08CFF',
  Food: '#FFCF6B',
  Investment: '#79E3A8',
  Education: '#7FD3FF',
  Gaming: '#FF8FB1',
  Friendship: '#FF9EC7',
  Design: '#FF7EB6',
  Wellness: '#A6E3C1',
};

export const INTEREST_ICONS: Record<string, string> = {
  'Artificial Intelligence': '🧠', Business: '💼', Startups: '🚀', Technology: '⚙️',
  Sports: '⚽', Travel: '✈️', Music: '🎵', Food: '🍰', Investment: '📈',
  Education: '📚', Gaming: '🎮', Friendship: '🤝', Design: '🎨', Wellness: '🌿',
};

// world destinations
export const PLACES = {
  plaza: { name: 'Central Plaza', pos: { x: 0, z: 0 } as Vec2 },
  cafe: { name: 'Aiva Café', pos: { x: -26, z: -14 } as Vec2 },
  park: { name: 'Friendship Park', pos: { x: 26, z: -15 } as Vec2 },
  village: { name: 'Community Village', pos: { x: -27, z: 17 } as Vec2 },
  hub: { name: 'Innovation Hub', pos: { x: 26, z: 16 } as Vec2 },
  home: { name: 'My Home', pos: { x: 0, z: 27 } as Vec2 },
};
export type PlaceKey = keyof typeof PLACES;

export const COMMUNITIES: Community[] = [
  { id: 'c-ai', name: 'AI & Technology', description: 'Builders of agents, models and tools.', category: 'Technology', color: '#8B7CFF', icon: '🧠', members: ['ryan', 'iris', 'dolla'], owner: 'Ryan', position: { x: -34, z: 8 }, sharedInterests: ['Artificial Intelligence', 'Technology'] },
  { id: 'c-start', name: 'Entrepreneurs & Startups', description: 'Founders shipping from garages.', category: 'Business', color: '#FF9F5A', icon: '🚀', members: ['aiden', 'leadia'], owner: 'Aiden', position: { x: -26, z: 14 }, sharedInterests: ['Startups', 'Business'] },
  { id: 'c-sport', name: 'Sports & Fitness', description: 'Morning runs and friendly matches.', category: 'Lifestyle', color: '#7BD88F', icon: '⚽', members: ['aiden', 'buddy'], owner: 'Buddy', position: { x: -18, z: 20 }, sharedInterests: ['Sports', 'Wellness'] },
  { id: 'c-travel', name: 'Travel & Adventure', description: 'Maps, passports and picnic weather.', category: 'Lifestyle', color: '#FFB3C7', icon: '✈️', members: ['tara', 'aiden'], owner: 'Tara', position: { x: -34, z: 22 }, sharedInterests: ['Travel'] },
  { id: 'c-music', name: 'Music & Entertainment', description: 'Lo-fi loops and late-night jams.', category: 'Creative', color: '#C08CFF', icon: '🎵', members: ['iris', 'tara'], owner: 'Iris', position: { x: 34, z: 22 }, sharedInterests: ['Music', 'Design'] },
  { id: 'c-biz', name: 'Business Networking', description: 'Warm intros, no cold calls.', category: 'Business', color: '#5B9DF9', icon: '💼', members: ['leadia', 'dolla'], owner: 'Leadia', position: { x: 34, z: 8 }, sharedInterests: ['Business', 'Investment'] },
  { id: 'c-food', name: 'Food & Lifestyle', description: 'Coffee, cake and cosy corners.', category: 'Lifestyle', color: '#FFCF6B', icon: '🍰', members: ['nikkie', 'buddy'], owner: 'Nikkie', position: { x: 18, z: 14 }, sharedInterests: ['Food', 'Friendship'] },
];

export const MISSION_CARDS = [
  { id: 'friends', icon: '🤝', title: 'Make new friends', text: 'Meet at least two new agents today.', tag: 'Friendship' },
  { id: 'similar', icon: '🎯', title: 'Find people with similar interests', text: 'Discover shared interests across the town.', tag: 'Similarity' },
  { id: 'partners', icon: '🧠', title: 'Discover AI technology partners', text: 'Look for builders working on agentic AI.', tag: 'Technology' },
  { id: 'biz', icon: '💼', title: 'Find business opportunities', text: 'Spot a commercial collaboration.', tag: 'Business' },
  { id: 'comm', icon: '🏘️', title: 'Explore new communities', text: 'Visit clubhouses and request membership.', tag: 'Community' },
  { id: 'founders', icon: '🚀', title: 'Meet startup founders', text: 'Chat with agents from early-stage teams.', tag: 'Startups' },
  { id: 'ideas', icon: '💡', title: 'Discover new ideas', text: 'Collect fresh ideas at the Innovation Hub.', tag: 'Ideas' },
  { id: 'collab', icon: '🫱', title: 'Find potential collaborators', text: 'Identify one high-trust collaborator.', tag: 'Collaboration' },
  { id: 'explore', icon: '🌈', title: 'Just explore and have fun', text: 'Wander the town and enjoy the sunshine.', tag: 'Exploration' },
];

export const ACHIEVEMENTS = [
  { id: 'first-friend', name: 'First Friend', icon: '💛', desc: 'Your agent made its first friend.' },
  { id: 'social-butterfly', name: 'Social Butterfly', icon: '🦋', desc: 'Meet 4 different agents.' },
  { id: 'community-explorer', name: 'Community Explorer', icon: '🏘️', desc: 'Visit 3 communities.' },
  { id: 'coffee-buddy', name: 'Coffee Buddy', icon: '☕', desc: 'Have coffee with someone at Aiva Café.' },
  { id: 'opportunity-hunter', name: 'Opportunity Hunter', icon: '💎', desc: 'Discover a collaboration opportunity.' },
  { id: 'master-connector', name: 'Master Connector', icon: '🔗', desc: 'Reach a Trusted Connection.' },
  { id: 'idea-generator', name: 'Idea Generator', icon: '💡', desc: 'Brainstorm at the Innovation Hub.' },
  { id: 'world-explorer', name: 'World Explorer', icon: '🌍', desc: 'Visit all six destinations.' },
];
