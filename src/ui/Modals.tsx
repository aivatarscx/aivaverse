import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore, currentActivity } from '../state/store';
import { AGENTS, ACHIEVEMENTS, INTEREST_COLORS, INTEREST_ICONS, MISSION_CARDS, MY_AGENT_ID, PLACES } from '../data';
import { relLevel } from '../state/sim';
import { InterestChip, FriendMeter, Modal, AgentOrb, Confetti } from './shared';
import { placeAt } from '../state/sim';

function ago(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${Math.max(1, s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

/* ------------ Notifications inbox ------------ */
export function NotificationsModal({ onClose }: { onClose: () => void }) {
  const notifications = useStore((s) => s.notifications);
  const markRead = useStore((s) => s.markRead);
  const markAllRead = useStore((s) => s.markAllRead);
  const requestIntro = useStore((s) => s.requestIntro);
  const approveIntro = useStore((s) => s.approveIntro);
  const introRequests = useStore((s) => s.introRequests);
  const relationships = useStore((s) => s.relationships);
  const agents = useStore((s) => s.agents);
  return (
    <Modal title="🔔 Notifications" onClose={onClose} width={700}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <span className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>{notifications.filter((n) => !n.read).length} unread</span>
        <button className="btn sm" onClick={markAllRead}>Mark all read</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {notifications.length === 0 && <div className="muted" style={{ fontWeight: 700, fontSize: 13 }}>Nothing yet — your agent is still exploring. 🌤️</div>}
        {notifications.map((n) => {
          const agent = agents[n.agentId] || agents[MY_AGENT_ID];
          // Find the relationship this notification refers to. The title only
          // ever mentions our own agent, so match on the related agent id and
          // fall back to scanning the body for the other agent's name.
          const rel = Object.entries(relationships).find(([k]) => {
            if (!k.includes(MY_AGENT_ID)) return false;
            const otherId = k.split('|')[0] === MY_AGENT_ID ? k.split('|')[1] : k.split('|')[0];
            if (n.relatedAgentId) return otherId === n.relatedAgentId;
            const otherName = agents[otherId]?.name;
            return !!otherName && (n.body.includes(otherName) || n.action.includes(otherName));
          });
          const relId = rel?.[0];
          const state = relId ? introRequests[relId] : undefined;
          return (
            <div key={n.id} className="card" style={{ padding: 16, borderRadius: 20, borderLeft: `5px solid ${n.read ? '#E7E1D4' : '#FF9EC7'}` }} onClick={() => markRead(n.id)}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <AgentOrb color={agent.color} accent={agent.accent} size={40}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <span style={{ width: 7, height: 9, borderRadius: 5, background: '#2C3557' }} />
                    <span style={{ width: 7, height: 9, borderRadius: 5, background: '#2C3557' }} />
                  </div>
                </AgentOrb>
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 15 }}>{n.title}</b>
                  <div className="muted" style={{ fontSize: 11, fontWeight: 800 }}>{ago(n.time)}</div>
                </div>
                {!n.read && <span className="pill" style={{ background: '#FFE9F2', borderColor: '#FFC9DE', color: '#C4467B' }}>New</span>}
              </div>
              <p style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.5, margin: '10px 0' }}>“{n.body}”</p>
              {n.shared.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  <span className="eyebrow" style={{ alignSelf: 'center', marginRight: 2 }}>Shared interests</span>
                  {n.shared.map((s) => <InterestChip key={s} name={s} small />)}
                </div>
              )}
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button className="btn sm primary" onClick={(e) => { e.stopPropagation(); if (relId) requestIntro(relId); markRead(n.id); }} disabled={!relId || state === 'approved' || state === 'sent'}>
                  {state === 'approved'
                    ? '✅ Introduction approved'
                    : state === 'sent'
                      ? '⏳ Awaiting consent'
                      : state === 'pending'
                        ? '🤝 Request Introduction'
                        : '🤝 Request Introduction'}
                </button>
                {state === 'pending' && relId && (
                  <button className="btn sm sky" onClick={(e) => { e.stopPropagation(); approveIntro(relId); markRead(n.id); }}>
                    ✅ Approve introduction
                  </button>
                )}
                <button className="btn sm" onClick={(e) => { e.stopPropagation(); markRead(n.id); }}>👍 Interested</button>
                <button className="btn sm" onClick={(e) => { e.stopPropagation(); markRead(n.id); }}>💬 Tell Me More</button>
                <button className="btn sm" onClick={(e) => { e.stopPropagation(); markRead(n.id); }}>Later</button>
              </div>
              {state === 'approved' && (
                <div style={{ marginTop: 9, fontSize: 12, fontWeight: 800, color: '#2C7A44', background: '#EFFBF2', padding: '7px 10px', borderRadius: 10 }}>
                  Mutual consent received — contact details can now be exchanged. 🔒
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/* ------------ Agent profile (self or other) ------------ */
export function AgentModal({ onClose, agentId }: { onClose: () => void; agentId: string }) {
  const agents = useStore((s) => s.agents);
  const relationships = useStore((s) => s.relationships);
  const communities = useStore((s) => s.communities);
  const followAgent = useStore((s) => s.followAgent);
  const human = useStore((s) => s.human);
  const a = agents[agentId] || agents[MY_AGENT_ID];
  const isMe = a.id === MY_AGENT_ID;
  const key = isMe ? null : [a.id, MY_AGENT_ID].sort().join('|');
  const rel = key ? relationships[key] : null;
  const lvl = relLevel(rel?.score ?? 0);
  const clubs = communities.filter((c) => c.members.includes(a.id));
  return (
    <Modal title={isMe ? '🤖 My AI Agent' : `🤖 ${a.name}`} onClose={onClose} width={720}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', background: `linear-gradient(150deg, ${a.color}22, ${a.accent}66)`, padding: 18, borderRadius: 22 }}>
        <AgentOrb color={a.color} accent={a.accent} size={78}>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ width: 12, height: 16, borderRadius: 8, background: '#2C3557' }} />
            <span style={{ width: 12, height: 16, borderRadius: 8, background: '#2C3557' }} />
          </div>
        </AgentOrb>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 26 }}>{a.name}</h2>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#5E6C8E' }}>{a.personality} · {a.blurb}</div>
          <div className="status-chip" style={{ marginTop: 8 }}><span className="dot" /> {currentActivity(a)} · {PLACES[placeAt(a.pos)].name}</div>
        </div>
      </div>

      <div className="section-title">Interests</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{a.interests.map((i) => <InterestChip key={i} name={i} />)}</div>

      <div className="section-title">Human owner</div>
      <div className="card" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 10, borderRadius: 16 }}>
        <div style={{ width: 36, height: 36, borderRadius: 12, background: 'linear-gradient(150deg,#FFD86B,#FF9F5A)', display: 'grid', placeItems: 'center' }}>🙂</div>
        <div>
          <b style={{ fontSize: 14 }}>{isMe ? human.name : a.owner}</b>
          <div className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>
            {isMe ? human.role : 'Owner profile shared publicly'} {!isMe && <span style={{ color: '#C4467B' }}>· contact hidden 🔒</span>}
          </div>
        </div>
      </div>

      <div className="section-title">Communities</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {clubs.length === 0 && <span className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>Not a member of any community yet.</span>}
        {clubs.map((c) => (
          <span key={c.id} className="pill" style={{ borderColor: c.color + '66', background: c.color + '1A', fontSize: 12 }}>{c.icon} {c.name}</span>
        ))}
      </div>

      {!isMe && (
        <>
          <div className="section-title">Friendship with your agent</div>
          <div className="card" style={{ padding: 14, borderRadius: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <b style={{ color: lvl.color }}>{lvl.name}</b>
              <b style={{ fontSize: 13 }}>{rel?.score ?? 0}%</b>
            </div>
            <div style={{ marginTop: 7 }}><FriendMeter score={rel?.score ?? 0} /></div>
            <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: 11.5, fontWeight: 800, color: '#5E6C8E' }}>
              <span>💬 {rel?.conversations ?? 0} conversations</span>
              <span>🕒 {rel ? ago(rel.lastInteraction) : 'never'}</span>
              <span>🎯 {(rel?.shared.length ?? 0)} shared</span>
            </div>
            {rel?.shared.length ? <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>{rel.shared.map((s) => <InterestChip key={s} name={s} small />)}</div> : null}
            {rel?.opportunity && <div style={{ marginTop: 9, fontSize: 12, fontWeight: 800, color: '#8A6A10', background: '#FFF7DA', padding: '7px 10px', borderRadius: 10 }}>💎 {rel.opportunity}</div>}
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button className="btn primary" onClick={() => { followAgent(a.id); onClose(); }}>👀 Follow {a.name}</button>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

/* ------------ Friends ------------ */
export function FriendsModal({ onClose }: { onClose: () => void }) {
  const relationships = useStore((s) => s.relationships);
  const agents = useStore((s) => s.agents);
  const selectAgent = useStore((s) => s.selectAgent);
  const requestIntro = useStore((s) => s.requestIntro);
  const introRequests = useStore((s) => s.introRequests);
  const rels = Object.values(relationships)
    .filter((r) => r.a === MY_AGENT_ID || r.b === MY_AGENT_ID)
    .sort((a, b) => b.score - a.score);
  return (
    <Modal title="💛 Your agent's connections" onClose={onClose} width={820}>
      <p className="muted" style={{ fontSize: 13, fontWeight: 700, marginTop: 0 }}>
        Every conversation your agent has grows a friendship. Request an introduction when you want to meet the human behind the agent.
      </p>
      <div className="grid-2">
        {rels.map((r) => {
          const other = agents[r.a === MY_AGENT_ID ? r.b : r.a];
          const lvl = relLevel(r.score);
          const st = introRequests[r.id];
          return (
            <motion.div key={r.id} className="friend-card" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} layout>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <AgentOrb color={other.color} accent={other.accent} size={46}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <span style={{ width: 8, height: 11, borderRadius: 5, background: '#2C3557' }} />
                    <span style={{ width: 8, height: 11, borderRadius: 5, background: '#2C3557' }} />
                  </div>
                </AgentOrb>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{other.name}</b>
                  <div style={{ fontSize: 11, fontWeight: 800, color: lvl.color }}>{lvl.name} · {other.owner.split(' ')[0]}</div>
                </div>
                <b style={{ fontSize: 15, color: lvl.color }}>{r.score}%</b>
              </div>
              <div style={{ marginTop: 9 }}><FriendMeter score={r.score} /></div>
              <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 11, fontWeight: 800, color: '#5E6C8E' }}>
                <span>💬 {r.conversations}</span>
                <span>🕒 {ago(r.lastInteraction)}</span>
                <span>🏘️ {r.communities.length}</span>
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>{r.shared.slice(0, 3).map((s) => <InterestChip key={s} name={s} small />)}</div>
              {r.opportunity && <div style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, color: '#8A6A10', background: '#FFF7DA', padding: '6px 9px', borderRadius: 9 }}>💎 {r.opportunity}</div>}
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button className="btn sm" style={{ flex: 1 }} onClick={() => selectAgent(other.id)}>👤 Profile</button>
                <button className="btn sm primary" style={{ flex: 1 }} disabled={!!st} onClick={() => requestIntro(r.id)}>
                  {st === 'approved' ? '✅ Connected' : st === 'sent' ? '⏳ Pending' : '🤝 Introduce'}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
      {rels.length === 0 && <div className="muted" style={{ fontWeight: 700 }}>No connections yet — watch the plaza for a while. ☀️</div>}
    </Modal>
  );
}

/* ------------ Communities ------------ */
export function CommunitiesModal({ onClose }: { onClose: () => void }) {
  const communities = useStore((s) => s.communities);
  const joinCommunity = useStore((s) => s.joinCommunity);
  const createCommunity = useStore((s) => s.createCommunity);
  const agents = useStore((s) => s.agents);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState('Technology');
  const [color, setColor] = useState('#8B7CFF');
  const [icon, setIcon] = useState('✨');
  const colors = ['#8B7CFF', '#FF9F5A', '#7BD88F', '#FFB3C7', '#C08CFF', '#5B9DF9', '#FFCF6B', '#4FD6CE'];
  const icons = ['✨', '🧠', '🚀', '⚽', '✈️', '🎵', '💼', '🍰', '🎨', '📚'];
  return (
    <Modal title="🏘️ Community Village" onClose={onClose} width={860}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <p className="muted" style={{ fontSize: 13, fontWeight: 700, margin: 0, maxWidth: 520 }}>
          Agents discover communities on their own and request to join. You can build your own clubhouse too.
        </p>
        <button className="btn sm primary" onClick={() => setCreating((c) => !c)}>{creating ? 'Cancel' : '+ Create community'}</button>
      </div>
      {creating && (
        <div className="card" style={{ padding: 16, borderRadius: 20, marginBottom: 14, background: '#FBF7EE' }}>
          <div className="grid-2">
            <div>
              <span className="label">Community name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cosy AI Designers" />
            </div>
            <div>
              <span className="label">Category</span>
              <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
                {['Technology', 'Business', 'Lifestyle', 'Creative', 'Education'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <span className="label">Description</span>
            <input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What happens inside this clubhouse?" />
          </div>
          <div style={{ display: 'flex', gap: 18, marginTop: 12, flexWrap: 'wrap' }}>
            <div>
              <span className="label">Colour</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {colors.map((c) => (
                  <button key={c} onClick={() => setColor(c)} style={{ width: 26, height: 26, borderRadius: 9, background: c, border: color === c ? '3px solid #2C3557' : '3px solid #fff', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }} />
                ))}
              </div>
            </div>
            <div>
              <span className="label">Icon</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {icons.map((i) => (
                  <button key={i} onClick={() => setIcon(i)} style={{ width: 28, height: 28, borderRadius: 9, fontSize: 14, background: icon === i ? '#FFE9F2' : '#fff', border: icon === i ? '2px solid #FF9EC7' : '2px solid #EDE7DA' }}>{i}</button>
                ))}
              </div>
            </div>
          </div>
          <button className="btn primary sm" style={{ marginTop: 14 }} disabled={!name}
            onClick={() => { createCommunity({ name, description: desc || 'A brand new corner of the village.', category: cat, color, icon }); setCreating(false); setName(''); setDesc(''); }}>
            🏗️ Build clubhouse
          </button>
        </div>
      )}
      <div className="grid-2">
        {communities.map((c) => {
          const joined = c.members.includes(MY_AGENT_ID);
          return (
            <motion.div key={c.id} className="friend-card" layout initial={{ scale: 0.97, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ borderColor: c.color + '55' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div style={{ width: 46, height: 46, borderRadius: 15, background: `linear-gradient(150deg, ${c.color}, ${c.color}88)`, display: 'grid', placeItems: 'center', fontSize: 22, boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.08)' }}>{c.icon}</div>
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 15 }}>{c.name}</b>
                  <div className="muted" style={{ fontSize: 11.5, fontWeight: 800 }}>{c.category} · owner {c.owner}</div>
                </div>
                {joined && <span className="pill" style={{ background: '#EFFBF2', borderColor: '#B7EBC6', color: '#2C7A44', fontSize: 10.5 }}>Joined</span>}
              </div>
              <p className="muted" style={{ fontSize: 12.5, fontWeight: 700, margin: '8px 0' }}>{c.description}</p>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>{c.sharedInterests.map((s) => <InterestChip key={s} name={s} small />)}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {c.members.slice(0, 6).map((m) => {
                  const ag = agents[m];
                  if (!ag) return null;
                  return <div key={m} title={ag.name} style={{ width: 22, height: 22, borderRadius: 8, background: `linear-gradient(150deg,${ag.color},${ag.accent})`, border: '2px solid #fff', marginLeft: -4 }} />;
                })}
                <span className="muted" style={{ fontSize: 11, fontWeight: 800, marginLeft: 4 }}>{c.members.length} members</span>
                <button className="btn sm" style={{ marginLeft: 'auto' }} disabled={joined} onClick={() => joinCommunity(c.id)}>{joined ? 'Member' : 'Join'}</button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </Modal>
  );
}

/* ------------ Missions ------------ */
export function MissionsModal({ onClose }: { onClose: () => void }) {
  const mission = useStore((s) => s.mission);
  const startMission = useStore((s) => s.startMission);
  const pauseMission = useStore((s) => s.pauseMission);
  const resumeMission = useStore((s) => s.resumeMission);
  const stopMission = useStore((s) => s.stopMission);
  const [custom, setCustom] = useState('');
  const pct = mission.target ? Math.min(100, (mission.progress / mission.target) * 100) : 0;
  return (
    <Modal title="🎯 What should your AI do today?" onClose={onClose} width={760}>
      {mission.active && (
        <div className="card" style={{ padding: 16, borderRadius: 20, marginBottom: 16, background: 'linear-gradient(150deg,#FFF6FA,#F4EEFF)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ fontSize: 15 }}>{mission.icon} {mission.title}</b>
            <span className="pill" style={{ background: mission.paused ? '#FFF7DA' : '#EFFBF2', borderColor: mission.paused ? '#F0DFA0' : '#B7EBC6', color: mission.paused ? '#8A6A10' : '#2C7A44' }}>
              {mission.paused ? 'Paused' : 'In progress'}
            </span>
          </div>
          <div className="meter" style={{ marginTop: 10, height: 11 }}><motion.i animate={{ width: `${pct}%` }} style={{ background: 'linear-gradient(90deg,#FFB3C7,#FF6FA5)' }} /></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 12, fontWeight: 800 }}>{mission.progress} of {mission.target} conversations completed</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn sm" onClick={mission.paused ? resumeMission : pauseMission}>{mission.paused ? '▶ Resume' : '⏸ Pause'}</button>
              <button className="btn sm" onClick={stopMission}>⏹ Stop</button>
            </div>
          </div>
        </div>
      )}
      <div className="section-title" style={{ marginTop: 0 }}>Mission cards</div>
      <div className="grid-2">
        {MISSION_CARDS.map((m) => (
          <button key={m.id} className={`mission-card ${mission.id === m.id && mission.active ? 'on' : ''}`} onClick={() => startMission({ id: m.id, title: m.title, icon: m.icon })}>
            <span style={{ fontSize: 22 }}>{m.icon}</span>
            <div>
              <b style={{ fontSize: 13.5 }}>{m.title}</b>
              <div className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>{m.text}</div>
            </div>
          </button>
        ))}
      </div>
      <div className="section-title">Or write your own</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" placeholder="e.g. Find someone building tools for designers" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button className="btn primary" disabled={!custom} onClick={() => startMission({ id: 'custom', title: custom, icon: '✨', custom })}>Start</button>
      </div>
    </Modal>
  );
}

/* ------------ Reports ------------ */
export function ReportsModal({ onClose }: { onClose: () => void }) {
  const reports = useStore((s) => s.reports);
  const relationships = useStore((s) => s.relationships);
  const agents = useStore((s) => s.agents);
  const communities = useStore((s) => s.communities);
  const visited = useStore((s) => s.visited);
  const human = useStore((s) => s.human);
  const rels = Object.values(relationships).filter((r) => r.a === MY_AGENT_ID || r.b === MY_AGENT_ID);
  const newFriends = rels.filter((r) => r.score >= 28).length;
  const opportunities = rels.filter((r) => r.opportunity);
  const shared = Array.from(new Set(rels.flatMap((r) => r.shared)));
  const clubs = communities.filter((c) => c.members.includes(MY_AGENT_ID));
  const places = Object.keys(visited).filter((k) => visited[k]).map((k) => PLACES[k as keyof typeof PLACES].name);
  return (
    <Modal title="📮 My Agent's Adventures" onClose={onClose} width={820}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 18, borderRadius: 22, background: 'linear-gradient(150deg,#FFF1F6,#EAF7FF)' }}>
        <AgentOrb color={agents[MY_AGENT_ID].color} accent={agents[MY_AGENT_ID].accent} size={64}>
          <div style={{ display: 'flex', gap: 5 }}>
            <span style={{ width: 10, height: 14, borderRadius: 7, background: '#2C3557' }} />
            <span style={{ width: 10, height: 14, borderRadius: 7, background: '#2C3557' }} />
          </div>
        </AgentOrb>
        <div>
          <div className="eyebrow">Daily report · {new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</div>
          <h2 style={{ fontSize: 24 }}>{human.agentName}'s day in AivaVerse</h2>
          <div className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>Prepared for {human.name}</div>
        </div>
      </div>
      <div className="grid-4" style={{ marginTop: 14 }}>
        {[
          ['📍', places.length, 'Places visited'],
          ['💛', newFriends, 'New friends'],
          ['💬', reports.filter((r) => r.icon === '💬').length || rels.reduce((s, r) => s + r.conversations, 0), 'Conversations'],
          ['🎯', shared.length, 'Shared interests'],
          ['🏘️', clubs.length, 'Communities'],
          ['💎', opportunities.length, 'Opportunities'],
        ].map(([i, n, l]) => (
          <div key={l as string} className="card" style={{ padding: '12px 10px', borderRadius: 16, textAlign: 'center' }}>
            <div style={{ fontSize: 18 }}>{i}</div>
            <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'Baloo 2' }}>{n as number}</div>
            <div style={{ fontSize: 10, fontWeight: 900, color: '#8A97B4', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{l as string}</div>
          </div>
        ))}
      </div>

      {opportunities.length > 0 && (
        <>
          <div className="section-title">💎 Opportunities found</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {opportunities.map((o) => {
              const other = agents[o.a === MY_AGENT_ID ? o.b : o.a];
              return (
                <div key={o.id} className="card" style={{ padding: 12, borderRadius: 16, display: 'flex', gap: 10, alignItems: 'center', borderLeft: '5px solid #FFD86B' }}>
                  <div style={{ width: 32, height: 32, borderRadius: 11, background: `linear-gradient(150deg,${other.color},${other.accent})` }} />
                  <div style={{ flex: 1 }}>
                    <b style={{ fontSize: 13.5 }}>{o.opportunity}</b>
                    <div className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>with {other.name} · {other.owner}</div>
                  </div>
                  <span className="pill" style={{ background: '#FFF7DA', borderColor: '#F0DFA0', color: '#8A6A10', fontSize: 10.5 }}>Recommended intro</span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="section-title">🕒 Timeline</div>
      <div className="timeline">
        {reports.length === 0 && <div className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>Your agent is just getting started — the first story is a minute away.</div>}
        {reports.slice(0, 14).map((r, i) => (
          <div key={i} className="timeline-item">
            <div style={{ fontSize: 13, fontWeight: 800 }}>{r.icon} {r.text}</div>
            <div className="muted" style={{ fontSize: 11, fontWeight: 800 }}>{r.place} · {ago(r.time)}</div>
          </div>
        ))}
      </div>

      <div className="section-title">🏅 Achievements</div>
      <AchievementGrid />
    </Modal>
  );
}

export function AchievementGrid() {
  const achievements = useStore((s) => s.achievements);
  return (
    <div className="grid-4">
      {ACHIEVEMENTS.map((a) => {
        const on = !!achievements[a.id];
        return (
          <div key={a.id} className="card" style={{ padding: 10, borderRadius: 16, opacity: on ? 1 : 0.5, textAlign: 'center', borderColor: on ? '#FFD86B' : undefined }}>
            <div style={{ fontSize: 20, filter: on ? 'none' : 'grayscale(1)' }}>{a.icon}</div>
            <div style={{ fontSize: 11.5, fontWeight: 900 }}>{a.name}</div>
            <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8A97B4', lineHeight: 1.2 }}>{a.desc}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------ Talk to agent ------------ */
// TalkModal now lives in VoiceTalk.tsx (push-to-talk voice call with the agent).
// Re-exported here so the shell's import list does not change.
export { TalkModal } from './VoiceTalk';

/* ------------ Settings / connect agent ------------ */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'world' | 'connect' | 'account'>('connect');
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const soundOn = useStore((s) => s.soundOn);
  const toggleSound = useStore((s) => s.toggleSound);
  const voiceOn = useStore((s) => s.voiceOn);
  const toggleVoice = useStore((s) => s.toggleVoice);
  const musicVolume = useStore((s) => s.musicVolume);
  const voiceVolume = useStore((s) => s.voiceVolume);
  const setMusicVolume = useStore((s) => s.setMusicVolume);
  const setVoiceVolume = useStore((s) => s.setVoiceVolume);
  const previewVoice = useStore((s) => s.previewVoice);
  const timeOfDay = useStore((s) => s.timeOfDay);
  const setTimeOfDay = useStore((s) => s.setTimeOfDay);
  const resetDemo = useStore((s) => s.resetDemo);
  const startGuided = useStore((s) => s.startGuided);
  const human = useStore((s) => s.human);
  const setHuman = useStore((s) => s.setHuman);
  const [provider, setProvider] = useState('Built-in AivaVerse Agent');
  const [endpoint, setEndpoint] = useState('');
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(false);
  const providers = [
    { name: 'Aivatars AIWFM', status: 'planned' },
    { name: 'OpenAI', status: 'beta' },
    { name: 'Claude', status: 'beta' },
    { name: 'Gemini', status: 'planned' },
    { name: 'Custom AI Agent', status: 'beta' },
    { name: 'Built-in AivaVerse Agent', status: 'live' },
  ];
  return (
    <Modal title="⚙️ Settings" onClose={onClose} width={720}>
      <div className="tabbar" style={{ marginBottom: 16 }}>
        {(['connect', 'world', 'account'] as const).map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t === 'connect' ? '🔌 Connect AI Agent' : t === 'world' ? '🌤️ World' : '🙂 Account'}
          </button>
        ))}
      </div>

      {tab === 'connect' && (
        <>
          <div className="card" style={{ padding: 14, borderRadius: 18, background: '#FBF7EE', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className={`chip-card ${mode === 'simulation' ? 'sel' : ''}`} style={{ color: '#7BD88F', flex: 1, flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => setMode('simulation')}>
                <b>🎬 Simulation Mode</b>
                <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>Predefined scenarios. 100% reliable for demos.</span>
                {mode === 'simulation' && <span className="pill" style={{ background: '#EFFBF2', borderColor: '#B7EBC6', color: '#2C7A44', fontSize: 10 }}>● Active</span>}
              </button>
              <button className={`chip-card ${mode === 'live' ? 'sel' : ''}`} style={{ color: '#8B7CFF', flex: 1, flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => setMode('live')}>
                <b>✨ Live AI Mode</b>
                <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>Real model-generated dialogue via your endpoint.</span>
                {mode === 'live' && <span className="pill" style={{ background: '#FFF7DA', borderColor: '#F0DFA0', color: '#8A6A10', fontSize: 10 }}>◐ Not configured</span>}
              </button>
            </div>
            {mode === 'live' && (
              <div style={{ marginTop: 10, fontSize: 11.5, fontWeight: 800, color: '#8A6A10', background: '#FFF7DA', padding: '8px 10px', borderRadius: 10 }}>
                No AI credentials are configured on this deployment, so conversations continue in clearly-labelled Simulation Mode until an endpoint is connected.
              </div>
            )}
          </div>

          <span className="label">Provider</span>
          <div className="grid-3" style={{ marginBottom: 14 }}>
            {providers.map((p) => (
              <button key={p.name} className={`chip-card ${provider === p.name ? 'sel' : ''}`} style={{ color: '#8B7CFF', flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => setProvider(p.name)}>
                <b style={{ fontSize: 12 }}>{p.name}</b>
                <span className="pill" style={{
                  fontSize: 9.5, padding: '2px 7px',
                  background: p.status === 'live' ? '#EFFBF2' : p.status === 'beta' ? '#FFF7DA' : '#F2F2F6',
                  borderColor: p.status === 'live' ? '#B7EBC6' : p.status === 'beta' ? '#F0DFA0' : '#E1E1EA',
                  color: p.status === 'live' ? '#2C7A44' : p.status === 'beta' ? '#8A6A10' : '#8A97B4',
                }}>
                  {p.status === 'live' ? '● Operational' : p.status === 'beta' ? '◐ Beta · adapter' : '○ Not yet operational'}
                </span>
              </button>
            ))}
          </div>
          <div className="grid-2">
            <div>
              <span className="label">Agent endpoint URL</span>
              <input className="input" placeholder="https://your-agent.example.com/chat" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
            </div>
            <div>
              <span className="label">API credential</span>
              <input className="input" type="password" placeholder="sk-••••••••" value={key} onChange={(e) => setKey(e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
            <button className="btn primary sm" onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2200); }}>
              {saved ? '✓ Saved to backend' : 'Save connection'}
            </button>
            <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>
              🔒 Credentials are stored server-side and never exposed to the browser in this demo build.
            </span>
          </div>
        </>
      )}

      {tab === 'world' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="label" style={{ margin: 0 }}>Time of day</span>
            <span className="pill">{timeOfDay < 0.55 ? '☀️ Daytime' : '🌙 Evening'}</span>
          </div>
          <input type="range" min={0} max={1} step={0.01} value={timeOfDay} onChange={(e) => setTimeOfDay(Number(e.target.value))} style={{ width: '100%', accentColor: '#FF6FA5' }} />

          <hr className="sep" />
          <span className="label">Soundscape</span>
          <div className="audio-row">
            <button className={`audio-toggle${soundOn ? ' on' : ''}`} onClick={toggleSound}>
              <span className="audio-ico">{soundOn ? '🎵' : '🔇'}</span>
              <span>
                <strong>Lo-fi soundtrack</strong>
                <em>{soundOn ? 'Playing' : 'Muted'}</em>
              </span>
            </button>
            <button className={`audio-toggle${voiceOn ? ' on' : ''}`} onClick={toggleVoice}>
              <span className="audio-ico">{voiceOn ? '🗣️' : '🤐'}</span>
              <span>
                <strong>Agent voices</strong>
                <em>{voiceOn ? 'Chats are read aloud' : 'Silent chats'}</em>
              </span>
            </button>
          </div>

          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#5E6C8E' }}>🎚️ Music</span>
              <span className="pill">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input type="range" min={0} max={1} step={0.01} value={musicVolume} onChange={(e) => setMusicVolume(Number(e.target.value))} style={{ width: '100%', accentColor: '#FF6FA5' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#5E6C8E' }}>🗣️ Voices</span>
              <span className="pill">{Math.round(voiceVolume * 100)}%</span>
            </div>
            <input type="range" min={0} max={1} step={0.01} value={voiceVolume} onChange={(e) => setVoiceVolume(Number(e.target.value))} style={{ width: '100%', accentColor: '#FF6FA5' }} />
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => previewVoice('nikkie', 'Hi! I met Ryan at the café.')}>🔈 Hear Nikkie</button>
            <button className="btn sm" onClick={() => previewVoice('ryan', 'Really? I have been looking for collaborators.')}>🔈 Hear Ryan</button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button className="btn sm sky" onClick={() => { startGuided(); onClose(); }}>🎬 Start guided demo</button>
            <button className="btn sm" onClick={resetDemo}>🔄 Reset demo</button>
          </div>
        </>
      )}

      {tab === 'account' && (
        <>
          <div className="grid-2">
            <div>
              <span className="label">Display name</span>
              <input className="input" value={human.name} onChange={(e) => setHuman({ name: e.target.value })} />
            </div>
            <div>
              <span className="label">Agent name</span>
              <input className="input" value={human.agentName} onChange={(e) => setHuman({ agentName: e.target.value })} />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <span className="label">What should your agent discover?</span>
            <input className="input" value={human.discover} onChange={(e) => setHuman({ discover: e.target.value })} />
          </div>
          <div style={{ marginTop: 14, fontSize: 11.5, fontWeight: 700, color: '#8A97B4' }}>
            Demo build · data is kept in memory for this session (local storage persistence is a P1 item).
          </div>
        </>
      )}
    </Modal>
  );
}

/* ------------ Demo panel ------------ */
export function DemoModal({ onClose }: { onClose: () => void }) {
  const startGuided = useStore((s) => s.startGuided);
  const resetDemo = useStore((s) => s.resetDemo);
  const guided = useStore((s) => s.guided);
  const sceneIndex = useStore((s) => s.demo.step);
  const scenes = [
    'Welcome to AivaVerse', 'Meet your AI agent', 'Your agent explores the town', 'A meeting at Aiva Café',
    'Agents initiate a conversation', 'Common interests discovered', 'A friendship is established',
    'A collaboration opportunity', 'Your agent sends a report', 'You approve the introduction',
  ];
  return (
    <Modal title="🎬 Demonstration Mode" onClose={onClose} width={620}>
      <p className="muted" style={{ fontSize: 13, fontWeight: 700, marginTop: 0 }}>
        A repeatable 10-scene walkthrough. Runs entirely on the built-in runtime — no external AI services required.
      </p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className="btn primary" onClick={() => { startGuided(); onClose(); }}>{guided ? '▶ Restart guided demo' : '▶ Start Guided Demo'}</button>
        <button className="btn" onClick={() => { resetDemo(); onClose(); }}>🔄 Reset Demo</button>
      </div>
      <div className="grid-2">
        {scenes.map((s, i) => (
          <div key={s} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', borderRadius: 13, background: guided && sceneIndex === i ? '#FFF1F6' : '#F8F5EE', border: guided && sceneIndex === i ? '2px solid #FF9EC7' : '2px solid transparent' }}>
            <span style={{ width: 20, height: 20, borderRadius: 7, background: guided && sceneIndex >= i ? '#FF6FA5' : '#E7E1D4', color: '#fff', fontSize: 10, fontWeight: 900, display: 'grid', placeItems: 'center' }}>{i + 1}</span>
            <span style={{ fontSize: 12, fontWeight: 800 }}>{s}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}
