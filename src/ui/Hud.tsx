import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore, currentActivity } from '../state/store';
import { PLACES, MY_AGENT_ID, INTEREST_COLORS, INTEREST_ICONS } from '../data';
import { relLevel } from '../state/sim';
import { zoomApi } from '../world/camera';
import { InterestChip, FriendMeter } from './shared';
import type { PlaceKey } from '../data';

function ago(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export function TopBar({ onOpen }: { onOpen: (k: string) => void }) {
  const agents = useStore((s) => s.agents);
  const notifications = useStore((s) => s.notifications);
  const human = useStore((s) => s.human);
  const soundOn = useStore((s) => s.soundOn);
  const voiceOn = useStore((s) => s.voiceOn);
  const toggleSound = useStore((s) => s.toggleSound);
  const toggleVoice = useStore((s) => s.toggleVoice);
  const unread = notifications.filter((n) => !n.read).length;
  // Mirrors the welcome chip: music is the layer that starts silent, so it is
  // what the button reflects.
  const audioOn = soundOn;
  return (
    <div className="topbar">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="logo-card">
          <div className="logo-mark">🤖</div>
          <div>
            <h1>AivaVerse</h1>
            <div className="sub"><span className="live-dot" /> Miniature Town · {Object.keys(agents).length} agents online</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div className="logo-card" style={{ padding: '6px 14px 6px 6px', cursor: 'pointer' }} onClick={() => onOpen('profile')}>
          <div style={{ width: 32, height: 32, borderRadius: 11, background: 'linear-gradient(150deg,#FFD86B,#FF9F5A)', display: 'grid', placeItems: 'center', fontSize: 16 }}>🙂</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 900, lineHeight: 1.1 }}>{human.name}</div>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#8A97B4' }}>Human owner</div>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => {
            // One click turns the whole soundscape on; a second click silences
            // both layers. Keeps a live demo easy to recover if audio drops.
            const turnOn = !audioOn;
            if (soundOn !== turnOn) toggleSound();
            if (voiceOn !== turnOn) toggleVoice();
          }}
          title={audioOn ? 'Mute soundtrack and voices' : 'Turn on music and voices'}
        >
          {audioOn ? '🔊' : '🔈'}
        </button>
        <button className="icon-btn" onClick={() => onOpen('notifications')} title="Notifications">
          🔔 {unread > 0 && <span className="badge-dot">{unread}</span>}
        </button>
        <button className="icon-btn" onClick={() => onOpen('settings')} title="Settings">⚙️</button>
      </div>
    </div>
  );
}

export function LeftPanel({ onOpen }: { onOpen: (k: string) => void }) {
  const agents = useStore((s) => s.agents);
  const me = agents[MY_AGENT_ID];
  const mission = useStore((s) => s.mission);
  const panels = useStore((s) => s.panels);
  const togglePanel = useStore((s) => s.togglePanel);
  const pauseMission = useStore((s) => s.pauseMission);
  const resumeMission = useStore((s) => s.resumeMission);
  const stopMission = useStore((s) => s.stopMission);
  const followAgent = useStore((s) => s.followAgent);
  const followingId = useStore((s) => s.followingId);
  const human = useStore((s) => s.human);
  if (!panels.left) return null;
  const pct = mission.target ? Math.min(100, (mission.progress / mission.target) * 100) : 0;
  return (
    <div className="side left">
      <motion.div className="panel" initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
        <div className="agent-hero">
          <div className="row">
            <div className="agent-orb" style={{ background: `linear-gradient(150deg, ${me.color}, ${me.accent})` }}>
              <div style={{ display: 'flex', gap: 5 }}>
                <span style={{ width: 9, height: 12, borderRadius: 6, background: '#2C3557' }} />
                <span style={{ width: 9, height: 12, borderRadius: 6, background: '#2C3557' }} />
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="eyebrow">My AI agent</div>
              <h2>{me.name}</h2>
              <div className="pers">{me.personality}</div>
            </div>
            <button className="icon-btn" style={{ marginLeft: 'auto', width: 32, height: 32, fontSize: 13 }} onClick={() => togglePanel('left')}>◀</button>
          </div>
          <div className="status-chip"><span className="dot" /> {currentActivity(me)} · {PLACES[placeOf(me.pos)]?.name}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            <button className="btn sm sky" style={{ flex: 1 }} onClick={() => { followAgent(followingId ? null : MY_AGENT_ID); onOpen('focus'); }}>
              {followingId === MY_AGENT_ID ? '⏹ Stop following' : '👀 Follow my agent'}
            </button>
            <button className="btn sm primary" style={{ flex: 1 }} onClick={() => onOpen('talk')}>🎙 Voice call</button>
          </div>
        </div>
        <div className="panel-body" style={{ paddingTop: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {me.interests.slice(0, 4).map((i) => <InterestChip key={i} name={i} small />)}
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="eyebrow">Mission progress</span>
            <span style={{ fontSize: 11, fontWeight: 900, color: '#FF6FA5' }}>{mission.progress}/{mission.target}</span>
          </div>
          <div style={{ fontSize: 13, fontWeight: 900, margin: '3px 0 7px' }}>
            {mission.active ? `${mission.icon} ${mission.title}` : 'No active mission'}
          </div>
          <div className="meter"><motion.i animate={{ width: `${pct}%` }} style={{ background: 'linear-gradient(90deg,#FFB3C7,#FF6FA5)' }} /></div>
          {mission.active && (
            <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
              <button className="btn sm" style={{ flex: 1 }} onClick={mission.paused ? resumeMission : pauseMission}>
                {mission.paused ? '▶ Resume' : '⏸ Pause'}
              </button>
              <button className="btn sm" style={{ flex: 1 }} onClick={stopMission}>⏹ Stop</button>
            </div>
          )}
          {!mission.active && (
            <button className="btn sm primary" style={{ width: '100%', marginTop: 9 }} onClick={() => onOpen('missions')}>🎯 Give a mission</button>
          )}
          <div style={{ marginTop: 12, padding: '9px 11px', borderRadius: 13, background: '#F7F3E9', fontSize: 11.5, fontWeight: 700, color: '#6A7794' }}>
            <b style={{ color: '#2C3557' }}>Looking for:</b> {human.discover}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function placeOf(p: { x: number; z: number }): PlaceKey {
  let best: PlaceKey = 'plaza';
  let bd = 1e9;
  (Object.keys(PLACES) as PlaceKey[]).forEach((k) => {
    const d = Math.hypot(p.x - PLACES[k].pos.x, p.z - PLACES[k].pos.z);
    if (d < bd) { bd = d; best = k; }
  });
  return bd < 15 ? best : 'plaza';
}

export function RightPanel({ onOpen }: { onOpen: (k: string) => void }) {
  const feed = useStore((s) => s.feed);
  const panels = useStore((s) => s.panels);
  const togglePanel = useStore((s) => s.togglePanel);
  const relationships = useStore((s) => s.relationships);
  const agents = useStore((s) => s.agents);
  const conv = useStore((s) => s.conversation);
  const [tab, setTab] = useState<'feed' | 'friends'>('feed');
  if (!panels.right) return (
    <div className="side right" style={{ alignItems: 'flex-end' }}>
      <button className="icon-btn" onClick={() => togglePanel('right')}>▶</button>
    </div>
  );
  const rels = Object.values(relationships)
    .filter((r) => r.a === MY_AGENT_ID || r.b === MY_AGENT_ID)
    .sort((a, b) => b.score - a.score);
  const toneColor: Record<string, string> = { friend: '#FF9EC7', opportunity: '#FFD86B', community: '#8FD8F5', move: '#B9C4D8', talk: '#7BD88F' };
  return (
    <div className="side right">
      <motion.div className="panel" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} style={{ maxHeight: '100%' }}>
        <div className="panel-head">
          <h3>📡 Live activity</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="close-x" style={{ width: 26, height: 26, fontSize: 12 }} onClick={() => togglePanel('right')}>▶</button>
          </div>
        </div>
        <div style={{ padding: '8px 12px 0' }}>
          <div className="tabbar">
            <button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>Feed</button>
            <button className={tab === 'friends' ? 'on' : ''} onClick={() => setTab('friends')}>Connections {rels.length}</button>
          </div>
        </div>
        {conv && conv.active && tab === 'feed' && (
          <div style={{ margin: '10px 12px 0', padding: 10, borderRadius: 14, background: 'linear-gradient(150deg,#F3EEFF,#EAF7FF)', border: '1.5px solid #E6DDFF' }}>
            <div className="eyebrow" style={{ fontSize: 9.5, color: '#8B7CFF' }}>● Conversation in progress</div>
            <div style={{ fontSize: 12, fontWeight: 900, marginTop: 2 }}>
              {agents[conv.a].name} & {agents[conv.b].name}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#5E6C8E', marginTop: 3, fontStyle: 'italic' }}>
              “{conv.lines[conv.lines.length - 1]?.text.slice(0, 74)}…”
            </div>
          </div>
        )}
        <div className="panel-body" style={{ paddingTop: 6 }}>
          {tab === 'feed' && feed.map((f) => (
            <div className="feed-item" key={f.id}>
              <span className="ic" style={{ filter: `drop-shadow(0 2px 4px ${toneColor[f.tone]}55)` }}>{f.icon}</span>
              <div>
                <div>{f.text}</div>
                <div className="t">{ago(f.time)}</div>
              </div>
            </div>
          ))}
          {tab === 'friends' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rels.length === 0 && <div className="muted" style={{ fontSize: 12, fontWeight: 700, padding: 8 }}>No connections yet — your agent is on its way.</div>}
              {rels.map((r) => {
                const other = agents[r.a === MY_AGENT_ID ? r.b : r.a];
                const lvl = relLevel(r.score);
                return (
                  <div key={r.id} style={{ padding: 9, borderRadius: 14, background: '#fff', border: '1.5px solid #EFE9DC', cursor: 'pointer' }} onClick={() => onOpen('friends')}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 26, height: 26, borderRadius: 9, background: `linear-gradient(150deg,${other.color},${other.accent})` }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 900 }}>{other.name}</div>
                        <div style={{ fontSize: 10, fontWeight: 800, color: lvl.color }}>{lvl.name}</div>
                      </div>
                      <b style={{ fontSize: 12, color: lvl.color }}>{r.score}%</b>
                    </div>
                    <div style={{ marginTop: 5 }}><FriendMeter score={r.score} height={6} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function Dock({ onOpen }: { onOpen: (k: string) => void }) {
  const [active, setActive] = useState('explore');
  const notifications = useStore((s) => s.notifications);
  const unread = notifications.filter((n) => !n.read).length;
  const items = [
    { id: 'explore', icon: '🗺️', label: 'Explore', act: () => { useStore.getState().followAgent(null); setActive('explore'); } },
    { id: 'agent', icon: '🤖', label: 'My Agent', act: () => onOpen('agent') },
    { id: 'friends', icon: '💛', label: 'Friends', act: () => onOpen('friends') },
    { id: 'communities', icon: '🏘️', label: 'Communities', act: () => onOpen('communities') },
    { id: 'missions', icon: '🎯', label: 'Missions', act: () => onOpen('missions') },
    { id: 'reports', icon: '📮', label: 'Reports', act: () => onOpen('reports'), badge: unread },
  ];
  return (
    <div className="dock">
      {items.map((i) => (
        <button key={i.id} className={active === i.id ? 'active' : ''} onClick={() => { setActive(i.id); i.act(); }}>
          <span className="ic">{i.icon}</span>
          {i.label}
          {!!i.badge && <span className="badge-dot" style={{ top: -2, right: 2 }}>{i.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function Minimap({ onOpen }: { onOpen: (k: string) => void }) {
  const agents = useStore((s) => s.agents);
  const followingId = useStore((s) => s.followingId);
  const followAgent = useStore((s) => s.followAgent);
  const communities = useStore((s) => s.communities);
  const scale = 172 / 100;
  const px = (v: number) => 86 + v * scale;
  return (
    <div className="mini-wrap">
      <div className="minimap">
        <svg viewBox="0 0 172 172">
          <circle cx="86" cy="86" r="80" fill="#CDEFB6" />
          <circle cx="86" cy="86" r="60" fill="#C4E9AC" />
          {[
            [-26, -15.5, '#FFD9C2'], [26, 16, '#D6E4FF'], [0, 27.5, '#FFD6E8'],
          ].map(([x, z, c], i) => (
            <circle key={i} cx={px(x as number)} cy={px(z as number)} r={6} fill={c as string} stroke="#fff" strokeWidth="1.5" />
          ))}
          {communities.map((c) => (
            <rect key={c.id} x={px(c.position.x) - 4} y={px(c.position.z) - 4} width="8" height="8" rx="2.5" fill={c.color} stroke="#fff" strokeWidth="1.2" />
          ))}
          <circle cx={px(0)} cy={px(0)} r="4" fill="#8FD8F5" stroke="#fff" strokeWidth="1.5" />
          {Object.values(agents).map((a) => (
            <g key={a.id} onClick={() => followAgent(a.id)} style={{ cursor: 'pointer' }}>
              <circle cx={px(a.pos.x)} cy={px(a.pos.z)} r={followingId === a.id ? 6 : 4.4} fill={a.color} stroke={followingId === a.id ? '#FFD86B' : '#fff'} strokeWidth="2" />
            </g>
          ))}
          <text x="86" y="12" textAnchor="middle" fontSize="7" fontWeight="800" fill="#6E7C99">AIVAVERSE</text>
        </svg>
      </div>
      <div className="jump-row">
        {(Object.keys(PLACES) as PlaceKey[]).map((k) => (
          <button key={k} className="jump-chip" onClick={() => zoomApi.focusOn(PLACES[k].pos.x, PLACES[k].pos.z, k === 'plaza' ? 178 : 42)}>
            {PLACES[k].name.replace('Central ', '').replace('Community ', '')}
          </button>
        ))}
      </div>
      <div className="zoom-row">
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 14 }} onClick={zoomApi.zoomOut} title="Zoom out">➖</button>
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 14 }} onClick={zoomApi.zoomIn} title="Zoom in">➕</button>
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 13 }} onClick={() => { zoomApi.reset(); zoomApi.resetView(); onOpen('focus'); }} title="Recentre">🎯</button>
        <button
          className="icon-btn"
          style={{ width: 34, height: 34, fontSize: 14, background: followingId ? '#FFE9F2' : undefined }}
          onClick={() => followAgent(followingId ? null : MY_AGENT_ID)}
          title="Follow my agent"
        >👁️</button>
      </div>
    </div>
  );
}

export function GuidedBanner() {
  const sceneLabel = useStore((s) => s.sceneLabel);
  const guided = useStore((s) => s.guided);
  const demo = useStore((s) => s.demo);
  const stopGuided = useStore((s) => s.stopGuided);
  if (!guided || !sceneLabel) return null;
  // The final scene is a call to action, so say what to press.
  const cta = demo.step === 9 ? '→ tap “Approve introduction” in the notification'
    : demo.step === 8 ? '→ opening your agent’s report'
      : '';
  return (
    <div style={{ position: 'absolute', top: 78, left: '50%', transform: 'translateX(-50%)', zIndex: 30 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px 9px 16px', borderRadius: 999, background: 'rgba(44,53,87,0.92)', color: '#fff', boxShadow: '0 12px 30px rgba(30,40,70,0.3)' }}>
        <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.1em', opacity: 0.7 }}>GUIDED DEMO</span>
        <b style={{ fontSize: 13 }}>{sceneLabel}</b>
        <div style={{ display: 'flex', gap: 3 }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <i key={i} style={{ width: 6, height: 6, borderRadius: 9, background: i <= demo.step ? '#FFD86B' : 'rgba(255,255,255,0.25)' }} />
          ))}
        </div>
        <button className="btn sm" style={{ padding: '4px 10px', fontSize: 11 }} onClick={stopGuided}>Exit tour</button>
      </div>
      {cta && (
        <div style={{ marginTop: 8, textAlign: 'center', fontSize: 12, fontWeight: 800, color: '#FFE9F2', background: 'rgba(255,111,165,0.92)', padding: '6px 14px', borderRadius: 999, display: 'inline-block', boxShadow: '0 8px 20px rgba(30,40,70,0.25)' }}>
          {cta}
        </div>
      )}
    </div>
  );
}
