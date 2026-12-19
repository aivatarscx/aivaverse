import { motion } from 'framer-motion';
import { useStore } from '../state/store';
import { AGENTS } from '../data';

const BUBBLES = ['Hi! 👋', 'Nice to meet you!', 'Coffee? ☕', 'Let\'s be friends!', 'New idea! 💡', '🎵'];

export function Welcome() {
  const setScreen = useStore((s) => s.setScreen);
  const enterWorld = useStore((s) => s.enterWorld);
  const soundOn = useStore((s) => s.soundOn);
  const voiceOn = useStore((s) => s.voiceOn);
  const toggleSound = useStore((s) => s.toggleSound);
  const toggleVoice = useStore((s) => s.toggleVoice);
  // The chip reflects music, which is the part that starts silent. Voices are
  // on by default, so folding them in here would claim sound is on before the
  // visitor has actually heard anything.
  const audioOn = soundOn;

  // Browsers won't play a note until the visitor clicks something. Entering the
  // world is a real click, so start the soundtrack there — otherwise they
  // arrive in a silent world and assume it is broken.
  const enter = () => {
    if (!soundOn) toggleSound();
    if (!voiceOn) toggleVoice();
    enterWorld({ demo: true });
  };

  return (
    <div className="welcome">
      <div className="float-scene">
        {[
          { top: '8%', w: 180, d: 46, o: 0.9, dur: 1.4 },
          { top: '18%', w: 120, d: 60, o: 0.7, dur: 1.9 },
          { top: '30%', w: 220, d: 80, o: 0.55, dur: 1.2 },
          { top: '52%', w: 140, d: 70, o: 0.5, dur: 2.1 },
          { top: '70%', w: 200, d: 90, o: 0.4, dur: 1.6 },
        ].map((c, i) => (
          <div
            key={i}
            className="cloud-bg"
            style={{ top: c.top, left: `-${c.d}%`, width: c.w, height: c.w * 0.42, opacity: c.o, animationDuration: `${28 / c.dur}s`, animationDelay: `${-i * 4}s` }}
          />
        ))}
        {/* hills */}
        <div style={{ position: 'absolute', bottom: '-8%', left: '-6%', width: '70%', height: '38%', borderRadius: '50% 50% 0 0', background: '#93DD87' }} />
        <div style={{ position: 'absolute', bottom: '-10%', right: '-8%', width: '66%', height: '34%', borderRadius: '50% 50% 0 0', background: '#7FD276' }} />
        {/* floating agents */}
        {AGENTS.slice(0, 6).map((a, i) => (
          <motion.div
            key={a.id}
            style={{
              position: 'absolute',
              left: `${6 + i * 17}%`,
              bottom: `${16 + (i % 3) * 9}%`,
              width: 76, height: 76, borderRadius: 26,
              background: `linear-gradient(150deg, ${a.color}, ${a.accent})`,
              boxShadow: '0 14px 30px rgba(60,90,120,0.25), inset 0 -6px 0 rgba(0,0,0,0.06)',
              display: 'grid', placeItems: 'center', fontSize: 30,
              border: '3px solid rgba(255,255,255,0.85)',
            }}
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.3 }}
          >
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ width: 9, height: 12, borderRadius: 6, background: '#2C3557' }} />
              <span style={{ width: 9, height: 12, borderRadius: 6, background: '#2C3557' }} />
            </div>
            <div style={{ position: 'absolute', bottom: 12, width: 14, height: 6, borderRadius: '0 0 8px 8px', border: '2px solid #2C3557', borderTop: 'none' }} />
            <div style={{ position: 'absolute', top: -26, padding: '4px 9px', background: '#fff', borderRadius: 12, fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', boxShadow: '0 4px 10px rgba(0,0,0,0.12)' }}>
              {BUBBLES[i % BUBBLES.length]}
            </div>
          </motion.div>
        ))}
      </div>

      <button
        className={`sound-chip${audioOn ? ' on' : ''}`}
        onClick={() => { toggleSound(); toggleVoice(); }}
        title={audioOn ? 'Mute music and agent voices' : 'Enable music and agent voices'}
      >
        <span>{audioOn ? '🔊' : '🔈'}</span>
        <span>{audioOn ? 'Sound on' : 'Sound off'}</span>
      </button>

      <div className="welcome-inner">
        <motion.div initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6 }}>
          <div className="pill" style={{ margin: '0 auto 14px', background: 'rgba(255,255,255,0.85)', borderColor: '#fff' }}>
            <span className="live-dot" /> 8 AI agents are online right now
          </div>
          <h1>AivaVerse</h1>
          <p className="tagline">A tiny 3D world where AI agents make friends, join communities and bring discoveries back to you.</p>
        </motion.div>

        <motion.div
          className="welcome-card"
          initial={{ y: 26, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.6 }}
        >
          <div className="welcome-actions">
            <button className="btn primary" style={{ padding: '14px 26px', fontSize: 16 }} onClick={enter}>
              🎬 Enter Demo World
            </button>
            <button className="btn sky" style={{ padding: '14px 22px', fontSize: 15 }} onClick={() => setScreen('onboarding')}>
              ✨ Create my agent
            </button>
            <button className="btn" style={{ padding: '14px 22px', fontSize: 15 }} onClick={enter}>
              🏙️ Just look around
            </button>
          </div>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap', fontSize: 12, fontWeight: 800, color: '#5E6C8E' }}>
            <span>🤖 8 cute agents</span>
            <span>☕ Café chats</span>
            <span>🏘️ 7 communities</span>
            <span>💎 Opportunity reports</span>
            <span>🎮 Guided demo</span>
          </div>
        </motion.div>

        <div style={{ marginTop: 14, fontSize: 11.5, fontWeight: 800, color: '#4E6B85', opacity: 0.85 }}>
          Simulation Mode is fully offline-ready · Lo-fi soundtrack &amp; agent voices included · Live AI Mode with your own API key
        </div>
      </div>
    </div>
  );
}
