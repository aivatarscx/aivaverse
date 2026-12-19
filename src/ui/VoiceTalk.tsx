import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../state/store';
import { MY_AGENT_ID } from '../data';
import { Modal } from './shared';
import { VoiceEngine, type Lang, type Turn, type VoiceConfig } from '../voice/engine';
import { VOICES, DEFAULT_VOICE_ID, voiceById, type VoiceOption } from '../voice/presets';
import { detectLang, detectIntent, speakReply, pickFallback } from '../voice/brain';

/* ------------------------------------------------------------------ */
/* Waveform — a fake-but-convincing level meter                       */
/* ------------------------------------------------------------------ */

function Bars({ active, color, count = 34 }: { active: boolean; color: string; count?: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 110);
    return () => clearInterval(id);
  }, [active]);
  // A flat centre line when idle, a rolling wave when the agent is talking.
  const wave = (i: number) => {
    const seed = Math.sin((i + tick * 0.9) * 0.42) * Math.cos((i * 0.55 + tick * 1.3) * 0.31);
    return 8 + Math.abs(seed) * 30;
  };
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 3, height: 44,
        // Idle: one thin rule. Active: a symmetric wave.
        background: active
          ? 'none'
          : 'linear-gradient(to right, transparent 0%, rgba(255,158,199,0.35) 12%, rgba(255,158,199,0.35) 88%, transparent 100%)',
        borderRadius: 3,
      }}
    >
      {Array.from({ length: count }).map((_, i) => {
        const h = active ? wave(i) : 3;
        return (
          <motion.span
            key={i}
            animate={{ height: h }}
            transition={{ duration: 0.16 }}
            style={{
              flex: 1,
              borderRadius: 3,
              background: color,
              opacity: active ? 0.5 + 0.5 * (1 - Math.abs(i - count / 2) / (count / 2)) : 0,
            }}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Voice picker — the thing the whole feature exists to show          */
/* ------------------------------------------------------------------ */

export function VoicePicker({
  value, onChange, onPreview, compact,
}: {
  value: string;
  onChange: (id: string) => void;
  onPreview: (v: VoiceOption) => void;
  compact?: boolean;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(190px, 1fr))', gap: 9 }}>
      {VOICES.map((v) => {
        const on = v.id === value;
        return (
          <button
            key={v.id}
            onClick={() => onChange(v.id)}
            className="card"
            style={{
              textAlign: 'left', padding: compact ? '10px 12px' : 13, borderRadius: 16, cursor: 'pointer',
              border: on ? `2px solid ${v.color}` : '1px solid var(--line)',
              background: on ? `${v.color}14` : 'var(--paper)',
              display: 'flex', flexDirection: 'column', gap: 4, position: 'relative',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ fontSize: 17 }}>{v.flag}</span>
              <b style={{ fontSize: 14 }}>{v.name}</b>
              <span className="pill" style={{ fontSize: 9.5, padding: '1px 7px', borderColor: v.color, color: v.color === '#FFA85C' ? '#C46A22' : undefined }}>
                {v.locale}
              </span>
              {on && (
                <span style={{ marginLeft: 'auto', width: 8, height: 8, borderRadius: 9, background: v.color }} />
              )}
            </div>
            <span className="muted" style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.4 }}>{v.tagline}</span>
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onPreview(v); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onPreview(v); } }}
              style={{ fontSize: 11, fontWeight: 900, color: 'var(--ink-soft)', marginTop: 2, textDecoration: 'underline', alignSelf: 'flex-start' }}
            >
              ▶ Hear sample
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Talk modal                                                         */
/* ------------------------------------------------------------------ */

export function TalkModal({ onClose }: { onClose: () => void }) {
  const talkToAgent = useStore((s) => s.talkToAgent);
  const human = useStore((s) => s.human);
  const agents = useStore((s) => s.agents);
  const me = agents[MY_AGENT_ID];

  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE_ID);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [partial, setPartial] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<VoiceConfig | null>(null);
  const [typed, setTyped] = useState('');
  const [steps, setSteps] = useState(0);

  const historyRef = useRef<Turn[]>([]);
  const langOverride = useRef<Lang | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // React StrictMode double-invokes effects in dev; greet only once.
  const greetedRef = useRef(false);

  const voice = voiceById(voiceId);
  const lang: Lang = langOverride.current || voice.lang;

  const push = useCallback((t: Turn) => {
    historyRef.current = [...historyRef.current, t];
    setTurns(historyRef.current);
    setSteps((n) => n + 1);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }));
  }, []);

  /* The engine is created once; its callbacks read live values via refs. */
  const engineRef = useRef<VoiceEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new VoiceEngine({
      localReply: (text) => {
        // The language of the *question* wins, then the voice's own language.
        const detected = detectLang(text);
        if (detected) langOverride.current = detected;
        const lang = detected || voiceById(voiceId).lang;
        const answer = talkToAgent(text);
        if (!answer) return pickFallback(lang);
        // The simulation answers in English; speak it back in the caller's
        // language, keeping the real names, places and interests it found.
        return speakReply(answer, lang, detectIntent(text));
      },
      getLang: () => langOverride.current || voiceById(voiceId).lang,
      getVoice: () => voiceById(voiceId),
      getHistory: () => historyRef.current,
      onTranscript: push,
      onPartial: setPartial,
      onListening: setListening,
      onSpeaking: setSpeaking,
      onError: (m) => setError(m),
    });
  }
  const engine = engineRef.current;

  useEffect(() => {
    void engine.probe().then(setConfig);
    if (greetedRef.current) return;
    greetedRef.current = true;
    // Greet on open so the room is not silent.
    const greet: Record<Lang, string> = {
      en: `Hi ${human.name}! I'm ${me.name}. Hold the mic and say something — I'll answer out loud.`,
      es: `¡Hola ${human.name}! Soy ${me.name}. Mantén el micrófono y dime algo — te responderé en voz alta.`,
      zh: `嗨 ${human.name}！我是 ${me.name}。按住麦克风跟我说话，我会用语音回答你。`,
      fr: `Salut ${human.name} ! Je suis ${me.name}. Maintiens le micro et dis-moi quelque chose — je te réponds à voix haute.`,
      ja: `こんにちは、${human.name}さん！${me.name}です。マイクを押しながら話しかけてください。声でお答えします。`,
    };
    const line = greet[voiceById(DEFAULT_VOICE_ID).lang];
    push({ role: 'agent', text: line, at: Date.now() });
    const t = setTimeout(() => void engine.speak(line), 450);
    return () => {
      clearTimeout(t);
      engine.stopSpeaking();
      engine.stopListening();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switching voice switches language — the product promise in one line.
  const changeVoice = (id: string) => {
    setVoiceId(id);
    langOverride.current = null;
    setError(null);
    const v = voiceById(id);
    engine.stopSpeaking();
    push({ role: 'agent', text: v.sample, at: Date.now() });
    setTimeout(() => engine.audition(v.sample), 120);
  };

  const preview = (v: VoiceOption) => {
    setVoiceId(v.id);
    langOverride.current = null;
    engine.audition(v.sample);
  };

  const talk = () => {
    setError(null);
    engine.startListening();
  };
  const stopTalk = () => engine.stopListening();

  const sendTyped = async () => {
    const t = typed.trim();
    if (!t) return;
    setTyped('');
    await engine.sendText(t);
  };

  const swap = () => {
    engine.stopSpeaking();
    setVoiceId((cur) => {
      const i = VOICES.findIndex((v) => v.id === cur);
      return VOICES[(i + 1) % VOICES.length].id;
    });
  };

  const bullets = useMemo(
    () => [
      { k: 'Voice', v: `${voice.name} · ${voice.locale}` },
      { k: 'Language', v: voice.locale.split(' (')[0] },
      {
        k: 'Engine',
        v: config
          ? config.engine === 'deepgram'
            ? 'Deepgram Aura + STT'
            : config.engine === 'neural'
              ? 'Neural voice (on-device server)'
              : 'Browser speech'
          : 'checking…',
      },
    ],
    [voice, config],
  );

  return (
    <Modal title={`🎙 Voice call · ${me.name}`} onClose={onClose} width={860}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 18 }}>
        {/* ---------------- left: the call ---------------- */}
        <div>
          <div
            className="card"
            style={{
              padding: 18, borderRadius: 24, position: 'relative', overflow: 'hidden',
              background: `radial-gradient(120% 90% at 80% 0%, ${voice.color}33, transparent 70%), #FBF7EE`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <motion.div
                animate={speaking ? { scale: [1, 1.06, 1] } : listening ? { scale: [1, 1.04, 1] } : {}}
                transition={{ repeat: Infinity, duration: speaking ? 1.6 : 1.1 }}
                style={{
                  width: 56, height: 56, borderRadius: 20,
                  background: `linear-gradient(150deg, ${me.color}, ${me.accent})`,
                  display: 'grid', placeItems: 'center', boxShadow: `0 8px 20px ${me.color}55`,
                }}
              >
                <span style={{ fontSize: 20 }}>{me.emojiFace}</span>
              </motion.div>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 16 }}>{me.name}</b>
                <div className="muted" style={{ fontSize: 11.5, fontWeight: 800 }}>
                  {listening ? '● Listening…' : speaking ? '● Speaking…' : 'Ready — hold the mic'}
                </div>
              </div>
              <span className="pill" style={{ fontSize: 10, background: '#fff' }}>
                {config?.engine === 'deepgram' ? 'LIVE AI' : config?.engine === 'neural' ? 'NEURAL VOICE' : 'DEMO ENGINE'}
              </span>
            </div>

            <div style={{ margin: '14px 0 6px' }}>
              <Bars active={speaking || listening} color={listening ? '#4FD6CE' : voice.color} />
            </div>

            {/* transcript */}
            <div ref={scrollRef} style={{ maxHeight: 190, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 7, padding: '4px 2px' }}>
              {turns.map((t, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{
                    alignSelf: t.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '86%', padding: '8px 12px', borderRadius: 14,
                    fontSize: 12.5, fontWeight: 700, lineHeight: 1.45,
                    background: t.role === 'user' ? 'linear-gradient(150deg,#FF9EC7,#FF7FB2)' : '#fff',
                    color: t.role === 'user' ? '#fff' : 'var(--ink)',
                    border: t.role === 'user' ? 'none' : '1px solid var(--line)',
                  }}
                >
                  {t.text}
                </motion.div>
              ))}
              {partial && (
                <div style={{ alignSelf: 'flex-end', maxWidth: '86%', padding: '8px 12px', borderRadius: 14, fontSize: 12.5, fontWeight: 700, background: '#FFE9F2', color: '#C4467B', fontStyle: 'italic' }}>
                  {partial}
                </div>
              )}
            </div>

            {/* push to talk */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <button
                onPointerDown={talk}
                onPointerUp={stopTalk}
                onPointerLeave={() => listening && stopTalk()}
                className="btn primary"
                style={{
                  flex: 1, height: 52, borderRadius: 18, fontSize: 14,
                  background: listening ? 'linear-gradient(150deg,#4FD6CE,#35B7B0)' : undefined,
                  boxShadow: listening ? '0 0 0 6px #4FD6CE33' : undefined,
                }}
              >
                {listening ? '● Listening — release to send' : '🎙 Hold to talk'}
              </button>
              <button className="btn" style={{ height: 52, borderRadius: 18 }} onClick={() => (speaking ? engine.stopSpeaking() : engine.audition(voice.sample))}>
                {speaking ? '⏹ Stop' : '▶ Sample'}
              </button>
              <button className="btn" style={{ height: 52, borderRadius: 18 }} onClick={swap} title="Cycle to the next voice">🔀</button>
            </div>

            {error && (
              <div style={{ marginTop: 10, fontSize: 11.5, fontWeight: 800, color: '#C4467B' }}>⚠ {error}</div>
            )}
            <div style={{ marginTop: 10, display: 'flex', gap: 6 }}>
              <input
                className="input"
                placeholder="…or type here (same voice replies out loud)"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendTyped()}
                style={{ height: 36 }}
              />
              <button className="btn sm" onClick={sendTyped}>Send</button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {['Who did you meet today?', 'Any opportunities?', 'Where are you now?', 'How is my mission going?'].map((q) => (
              <button key={q} className="btn sm" onClick={() => void engine.sendText(q)}>{q}</button>
            ))}
          </div>
        </div>

        {/* ---------------- right: voice choice ---------------- */}
        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>Choose your agent's voice</div>
          <p className="muted" style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.5, margin: '0 0 10px' }}>
            Five voices, five languages. Picking a voice also switches the language it listens and answers in —
            the agent keeps the same memory of the town.
          </p>
          <VoicePicker value={voiceId} onChange={changeVoice} onPreview={preview} compact />
          <div className="card" style={{ marginTop: 12, padding: 12, borderRadius: 16, background: '#FBF7EE' }}>
            {bullets.map((b) => (
              <div key={b.k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800, padding: '3px 0' }}>
                <span className="muted">{b.k}</span>
                <span>{b.v}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800, padding: '3px 0' }}>
              <span className="muted">Turns</span><span>{Math.floor(steps / 2)}</span>
            </div>
          </div>
          <AnimatePresence>
            {!config?.stt && config !== null && (
              <div style={{ marginTop: 10, fontSize: 11, fontWeight: 800, color: '#8A7A55', lineHeight: 1.5 }}>
                ⓘ Microphone transcription is not available in this browser. Typing still gets a spoken answer.
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Modal>
  );
}
