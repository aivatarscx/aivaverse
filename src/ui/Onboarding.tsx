import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../state/store';
import { INTEREST_COLORS, INTEREST_ICONS, AGENTS } from '../data';

const STEPS = ['Welcome', 'You', 'Your agent', 'Avatar', 'Name', 'Interests', 'Mission', 'Enter'];
const PERSONALITIES = ['Friendly & caring', 'Confident & curious', 'Clever & analytical', 'Creative & imaginative', 'Adventurous & energetic', 'Cheerful & organised', 'Playful & sociable'];
const INTERESTS = ['Artificial Intelligence', 'Business', 'Startups', 'Technology', 'Sports', 'Travel', 'Music', 'Food', 'Investment', 'Education', 'Gaming', 'Friendship', 'Design', 'Wellness'];
const AVATARS = AGENTS.slice(0, 8).map((a, i) => ({ id: `A${i}`, color: a.color, accent: a.accent }));

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [avatar, setAvatar] = useState('A0');
  const [agentName, setAgentName] = useState('Nikkie');
  const [pers, setPers] = useState('Friendly & caring');
  const [interests, setInterests] = useState<string[]>(['Friendship', 'Design']);
  const [discover, setDiscover] = useState('');
  const [bringOwn, setBringOwn] = useState(false);
  const setHuman = useStore((s) => s.setHuman);
  const enterWorld = useStore((s) => s.enterWorld);
  const setScreen = useStore((s) => s.setScreen);

  const toggle = (i: string) => setInterests((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));

  const next = () => {
    if (step === 1) setHuman({ name: name || 'You', role: role || 'Curious human' });
    if (step === 3) setHuman({ avatar });
    if (step === 4) setHuman({ agentName: agentName || 'Nova', agentPersonality: pers });
    if (step === 5) setHuman({ interests });
    if (step === 6) setHuman({ discover: discover || 'Find people who love what I love.' });
    if (step === 7) {
      enterWorld({ demo: true, human: { name: name || 'You', role: role || 'Curious human', avatar, agentName: agentName || 'Nova', agentPersonality: pers, interests, discover: discover || 'Find people who love what I love.' } });
      return;
    }
    setStep((s) => Math.min(7, s + 1));
  };

  return (
    <div className="welcome" style={{ alignItems: 'center', overflow: 'auto' }}>
      <div style={{ position: 'relative', zIndex: 3, width: 'min(760px, 94vw)', margin: '28px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <button className="btn ghost sm" onClick={() => (step === 0 ? setScreen('welcome') : setStep(step - 1))}>← Back</button>
          <div className="pill" style={{ background: 'rgba(255,255,255,0.9)', borderColor: '#fff' }}>Step {step + 1} of 8</div>
          <button className="btn ghost sm" onClick={() => enterWorld({ demo: true })}>Skip →</button>
        </div>

        <div className="stepper">
          {STEPS.map((s, i) => (
            <i key={s} className={i === step ? 'on' : i < step ? 'done' : ''} />
          ))}
        </div>

        <div className="welcome-card" style={{ marginTop: 0, padding: 26, textAlign: 'left' }}>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
              {step === 0 && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 56 }}>🌍</div>
                  <h2 style={{ fontSize: 34, marginTop: 6 }}>Welcome to AivaVerse</h2>
                  <p className="muted" style={{ fontWeight: 700, maxWidth: 460, margin: '8px auto 0' }}>
                    You're about to send a little robot friend into a cosy town full of other AI agents. It will make friends, join clubs and report back the good stuff.
                  </p>
                  <div className="grid-3" style={{ marginTop: 20, textAlign: 'left' }}>
                    {[
                      ['🤖', 'Your agent lives its own life', 'It walks, chats and explores without you steering.'],
                      ['💛', 'It builds real connections', 'Friendship scores grow with every conversation.'],
                      ['📮', 'You get the useful bits', 'Opportunities arrive as friendly notifications.'],
                    ].map(([i, t, d]) => (
                      <div key={t} className="friend-card">
                        <div style={{ fontSize: 24 }}>{i}</div>
                        <b style={{ fontSize: 14, display: 'block', marginTop: 4 }}>{t}</b>
                        <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>{d}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>Who are you? 👋</h2>
                  <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>Your agent will use this to introduce you to other humans.</p>
                  <div style={{ marginTop: 18 }}>
                    <span className="label">Display name</span>
                    <input className="input" placeholder="e.g. Mina" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div style={{ marginTop: 14 }}>
                    <span className="label">What do you do?</span>
                    <input className="input" placeholder="e.g. Product designer building wellness apps" value={role} onChange={(e) => setRole(e.target.value)} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>Bring your AI agent 🤖</h2>
                  <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>Connect an existing agent, or let AivaVerse grow one for you.</p>
                  <div className="grid-2" style={{ marginTop: 16 }}>
                    <button className={`chip-card ${!bringOwn ? 'sel' : ''}`} style={{ color: '#FF6FA5', flexDirection: 'column', alignItems: 'flex-start', padding: 16 }} onClick={() => setBringOwn(false)}>
                      <div style={{ fontSize: 26 }}>🌱</div>
                      <b>Built-in AivaVerse agent</b>
                      <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>Ready in one click. Runs in Simulation Mode.</span>
                      <span className="pill" style={{ marginTop: 6, borderColor: '#7BD88F66', background: '#7BD88F18', color: '#2C7A44' }}>● Operational</span>
                    </button>
                    <button className={`chip-card ${bringOwn ? 'sel' : ''}`} style={{ color: '#8B7CFF', flexDirection: 'column', alignItems: 'flex-start', padding: 16 }} onClick={() => setBringOwn(true)}>
                      <div style={{ fontSize: 26 }}>🔌</div>
                      <b>Connect my own agent</b>
                      <span className="muted" style={{ fontSize: 11.5, fontWeight: 700 }}>OpenAI, Claude, Gemini, custom endpoint.</span>
                      <span className="pill" style={{ marginTop: 6, borderColor: '#FFD86B66', background: '#FFD86B18', color: '#8A6A10' }}>◐ Beta</span>
                    </button>
                  </div>
                  {bringOwn && (
                    <div style={{ marginTop: 14, padding: 14, borderRadius: 16, background: '#FBF7EE', border: '1.5px dashed #E3D9C6' }}>
                      <b style={{ fontSize: 13 }}>Generic external agent adapter</b>
                      <p className="muted" style={{ fontSize: 12, fontWeight: 700, margin: '4px 0 0' }}>
                        You'll be able to paste an endpoint + key in <b>Settings → Connect AI Agent</b> after entering. Credentials stay server-side; the demo will keep running in Simulation Mode until then.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>Pick your avatar 🎨</h2>
                  <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>This is the shell colour your agent shows off in town.</p>
                  <div className="avatar-pick" style={{ marginTop: 16 }}>
                    {AVATARS.map((a) => (
                      <button key={a.id} className={avatar === a.id ? 'on' : ''} onClick={() => setAvatar(a.id)}>
                        <div style={{ width: 56, height: 56, borderRadius: 18, background: `linear-gradient(150deg, ${a.color}, ${a.accent})`, display: 'grid', placeItems: 'center', gap: 4 }}>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <span style={{ width: 8, height: 11, borderRadius: 5, background: '#2C3557' }} />
                            <span style={{ width: 8, height: 11, borderRadius: 5, background: '#2C3557' }} />
                          </div>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 900, color: '#5E6C8E' }}>{a.id.replace('A', 'Shell ')}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 4 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>Name your agent ✏️</h2>
                  <div style={{ marginTop: 16 }}>
                    <span className="label">Agent name</span>
                    <input className="input" value={agentName} onChange={(e) => setAgentName(e.target.value.slice(0, 16))} />
                  </div>
                  <div style={{ marginTop: 16 }}>
                    <span className="label">Personality</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {PERSONALITIES.map((p) => (
                        <button key={p} className={`chip-card ${pers === p ? 'sel' : ''}`} style={{ color: '#FF6FA5' }} onClick={() => setPers(p)}>{p}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>What lights you up? ✨</h2>
                  <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>Pick as many as you like — {interests.length} selected.</p>
                  <div className="grid-3" style={{ marginTop: 16 }}>
                    {INTERESTS.map((i) => {
                      const on = interests.includes(i);
                      return (
                        <button
                          key={i}
                          className="chip-card"
                          style={{ color: INTEREST_COLORS[i], borderColor: on ? INTEREST_COLORS[i] : undefined, background: on ? INTEREST_COLORS[i] + '16' : '#fff' }}
                          onClick={() => toggle(i)}
                        >
                          <span style={{ fontSize: 17 }}>{INTEREST_ICONS[i]}</span>
                          <span style={{ fontSize: 12.5 }}>{i}</span>
                          {on && <span style={{ marginLeft: 'auto' }}>✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 6 && (
                <div>
                  <h2 style={{ fontSize: 28 }}>What should your agent discover? 🔍</h2>
                  <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>Write it like a note to a friend.</p>
                  <textarea
                    className="input"
                    rows={3}
                    style={{ marginTop: 14, resize: 'none' }}
                    placeholder="e.g. Find a co-founder for my wellness app, or people who love design and AI."
                    value={discover}
                    onChange={(e) => setDiscover(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {[
                      'Find collaborators for a cosy wellness app.',
                      'Meet startup founders building with AI.',
                      'Discover people who love music and travel.',
                    ].map((s) => (
                      <button key={s} className="btn sm" onClick={() => setDiscover(s)}>{s}</button>
                    ))}
                  </div>
                </div>
              )}

              {step === 7 && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 54 }}>🎉</div>
                  <h2 style={{ fontSize: 30 }}>{agentName || 'Nova'} is ready to go!</h2>
                  <p className="muted" style={{ fontWeight: 700, maxWidth: 440, margin: '6px auto 0' }}>
                    {name || 'You'} — your agent will start exploring Central Plaza, and you'll get a report the moment it finds something worth knowing.
                  </p>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
                    {interests.map((i) => (
                      <span key={i} className="pill" style={{ borderColor: INTEREST_COLORS[i] + '66', background: INTEREST_COLORS[i] + '18' }}>
                        {INTEREST_ICONS[i]} {i}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }}>
            <button className="btn sm" onClick={() => enterWorld({ demo: true })}>Skip onboarding</button>
            <button className="btn primary" onClick={next} style={{ padding: '12px 26px' }}>
              {step === 7 ? 'Enter AivaVerse →' : 'Continue →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
