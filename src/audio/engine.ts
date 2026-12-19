/**
 * AivaVerse audio engine.
 *
 * Everything here is synthesised in the browser with the Web Audio API — there
 * are no mp3/ogg assets to download, so the whole soundscape adds zero bytes to
 * the bundle and works offline. Two systems live in this file:
 *
 *  1. A generative lo-fi soundtrack: a warm pad, a soft bass, a jazz-tinged
 *     chord progression on an electric piano and a light percussion bed, all on
 *     a look-ahead scheduler so the groove never drifts.
 *  2. Agent voices: conversations are spoken aloud as "syllable" chirps whose
 *     pitch, timbre and cadence are derived from the agent id, so Nikkie always
 *     sounds like Nikkie and you can tell two speakers apart with your eyes
 *     closed.
 *
 * Browsers only allow audio after a user gesture, so nothing starts until
 * `unlock()` is called from a real click/keypress.
 */

/* ------------------------------------------------------------------ */
/* Shared context                                                      */
/* ------------------------------------------------------------------ */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let voiceBus: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let reverbSend: GainNode | null = null;
let compressor: DynamicsCompressorNode | null = null;

type Settings = { music: boolean; musicVol: number; voiceVol: number };

const settings: Settings = { music: false, musicVol: 0.55, voiceVol: 0.85 };

/**
 * Creates the context and the master chain. Safe to call repeatedly; returns
 * null in environments without Web Audio (or if the browser blocks it).
 */
export function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const AC: typeof AudioContext | undefined =
    (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    return null;
  }

  compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 24;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.24;

  master = ctx.createGain();
  master.gain.value = 0.9;

  musicBus = ctx.createGain();
  musicBus.gain.value = settings.musicVol;

  voiceBus = ctx.createGain();
  voiceBus.gain.value = settings.voiceVol;

  // A small algorithmic room so voices and pads share one space. Built as an
  // impulse response of decaying noise — cheap, and it makes the chirps sit in
  // the scene instead of on top of it.
  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 1.9, 2.6);
  reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.5;

  reverbSend.connect(reverb);
  reverb.connect(master);
  musicBus.connect(master);
  voiceBus.connect(master);
  master.connect(compressor);
  compressor.connect(ctx.destination);

  return ctx;
}

function makeImpulse(c: AudioContext, seconds: number, decay: number) {
  const rate = c.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = c.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // Slight early-reflection shaping plus a smooth exponential tail.
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
    }
  }
  return buf;
}

export function isRunning() {
  return !!ctx && ctx.state === 'running';
}

/**
 * Must be called from inside a user gesture (click / keydown). Resumes the
 * context — Chrome and Safari both start it suspended until then.
 */
export async function unlock(): Promise<boolean> {
  const c = ensureContext();
  if (!c) return false;
  if (c.state === 'suspended') {
    try {
      await c.resume();
    } catch {
      return false;
    }
  }
  return c.state === 'running';
}

/* ------------------------------------------------------------------ */
/* The soundtrack                                                      */
/* ------------------------------------------------------------------ */

/**
 * 8 bars of a warm progression in F major:  Fmaj9 – Am7 – Dm9 – Bb maj7.
 * Each entry is a chord voiced in a comfortable mid register.
 */
const PROGRESSION: number[][] = [
  [53, 57, 60, 64, 67], // Fmaj9
  [57, 60, 64, 67, 71], // Am7/add9
  [50, 57, 60, 64, 65], // Dm9
  [58, 62, 65, 69, 72], // Bbmaj7
];

const BASS: number[][] = [
  [41, 45],
  [45, 48],
  [38, 41],
  [46, 50],
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let musicTimer: number | null = null;
let nextNoteTime = 0;
let step = 0; // 16th notes elapsed
let tempo = 74;

/** One simulated voice at a time — two chirps overlapping sounds like noise. */
let currentVoiceUntil = 0;
/** Timestamp of the muffled café murmur bed, if running. */
let murmur: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

const LOOKAHEAD = 0.12; // seconds of scheduling headroom
const SCHED_INTERVAL = 25; // ms

/** Soft sawtooth-ish pad note with a slow filter sweep. */
function pad(time: number, note: number, dur: number, level = 0.055) {
  const c = ctx!;
  const osc = c.createOscillator();
  const osc2 = c.createOscillator();
  const filter = c.createBiquadFilter();
  const g = c.createGain();

  osc.type = 'sawtooth';
  osc2.type = 'sawtooth';
  osc.frequency.value = mtof(note);
  osc2.frequency.value = mtof(note) * 1.004; // gentle detune for width

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(700, time);
  filter.frequency.linearRampToValueAtTime(1500, time + dur * 0.5);
  filter.frequency.linearRampToValueAtTime(600, time + dur);
  filter.Q.value = 1.2;

  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(level, time + Math.min(0.9, dur * 0.35));
  g.gain.linearRampToValueAtTime(0, time + dur);

  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(g);
  g.connect(musicBus!);
  g.connect(reverbSend!);

  osc.start(time);
  osc2.start(time);
  osc.stop(time + dur + 0.05);
  osc2.stop(time + dur + 0.05);
}

/** FM electric-piano-ish pluck — the melodic hook of the loop. */
function keys(time: number, note: number, dur: number, level = 0.1) {
  const c = ctx!;
  const carrier = c.createOscillator();
  const mod = c.createOscillator();
  const modGain = c.createGain();
  const g = c.createGain();

  carrier.type = 'sine';
  carrier.frequency.value = mtof(note);
  mod.type = 'sine';
  mod.frequency.value = mtof(note) * 2;

  // Decaying index = that classic tine "bark" on the attack.
  modGain.gain.setValueAtTime(mtof(note) * 1.8, time);
  modGain.gain.exponentialRampToValueAtTime(1, time + 0.28);

  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(level, time + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(g);
  g.connect(musicBus!);
  g.connect(reverbSend!);

  carrier.start(time);
  mod.start(time);
  carrier.stop(time + dur + 0.02);
  mod.stop(time + dur + 0.02);
}

/** Round sine bass with a little thump. */
function bass(time: number, note: number, dur: number) {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  const lp = c.createBiquadFilter();

  osc.type = 'sine';
  osc.frequency.value = mtof(note);
  lp.type = 'lowpass';
  lp.frequency.value = 320;

  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(0.22, time + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(lp);
  lp.connect(g);
  g.connect(musicBus!);

  osc.start(time);
  osc.stop(time + dur + 0.02);
}

/** Brushed-noise percussion. `kind` picks the filter shape. */
function perc(time: number, kind: 'hat' | 'brush' | 'kick', level = 0.05) {
  const c = ctx!;
  const len = kind === 'kick' ? 0.22 : kind === 'brush' ? 0.1 : 0.045;
  const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * len)), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const src = c.createBufferSource();
  src.buffer = buf;

  const f = c.createBiquadFilter();
  const g = c.createGain();

  if (kind === 'hat') {
    f.type = 'highpass';
    f.frequency.value = 7200;
  } else if (kind === 'brush') {
    f.type = 'bandpass';
    f.frequency.value = 2400;
    f.Q.value = 0.8;
  } else {
    f.type = 'lowpass';
    f.frequency.value = 140;
  }

  if (kind === 'kick') {
    // The kick is a pitched sine drop, not noise.
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    g.gain.setValueAtTime(0.16, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    osc.connect(g);
    g.connect(musicBus!);
    osc.start(time);
    osc.stop(time + 0.22);
    return;
  }

  g.gain.setValueAtTime(level, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + len);

  src.connect(f);
  f.connect(g);
  g.connect(musicBus!);
  src.start(time);
  src.stop(time + len + 0.01);
}

/** Schedules one 16th-note step of the arrangement. */
function scheduleStep(s: number, time: number) {
  const beat = 60 / tempo;
  const sixteenth = beat / 4;
  const bar = Math.floor(s / 16) % PROGRESSION.length;
  const pos = s % 16;

  // Pads: re-voice on every bar.
  if (pos === 0) {
    const chord = PROGRESSION[bar];
    const dur = beat * 4;
    chord.forEach((n, i) => pad(time + i * 0.012, n, dur, 0.045));
    bass(time, BASS[bar][0], beat * 1.7);
    bass(time + beat * 2, BASS[bar][1], beat * 1.4);
  }

  // A sparse, humanised melody on the keys. Quarter/eighth placement with the
  // occasional syncopation keeps it feeling played rather than sequenced.
  const chord = PROGRESSION[bar];
  if (pos === 0 || pos === 6 || pos === 10 || pos === 13) {
    const pick = chord[(pos === 0 ? 2 : pos === 6 ? 3 : pos === 10 ? 4 : 1) % chord.length] + 12;
    keys(time, pick, beat * (pos === 0 ? 1.1 : 0.7), 0.075 + Math.random() * 0.02);
  }
  if (pos === 8) keys(time, chord[1] + 12, beat * 0.9, 0.06);

  // Percussion bed: soft kick on 1 and 3, brushes on the backbeat, hats on 8ths.
  if (pos === 0 || pos === 8) perc(time, 'kick');
  if (pos === 4 || pos === 12) perc(time, 'brush', 0.05);
  if (pos % 2 === 0) perc(time, 'hat', pos % 4 === 0 ? 0.03 : 0.018);
}

function scheduler() {
  const c = ctx;
  if (!c) return;
  while (nextNoteTime < c.currentTime + LOOKAHEAD) {
    scheduleStep(step, nextNoteTime);
    nextNoteTime += 60 / tempo / 4;
    step++;
  }
}

export function startMusic() {
  const c = ensureContext();
  if (!c || musicTimer !== null) return;
  settings.music = true;
  nextNoteTime = Math.max(nextNoteTime, c.currentTime + 0.08);
  scheduler();
  musicTimer = window.setInterval(scheduler, SCHED_INTERVAL);
  // Fade the bus in rather than snapping it on.
  musicBus!.gain.cancelScheduledValues(c.currentTime);
  musicBus!.gain.setValueAtTime(0.0001, c.currentTime);
  musicBus!.gain.linearRampToValueAtTime(settings.musicVol, c.currentTime + 1.4);
}

export function stopMusic() {
  settings.music = false;
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (ctx && musicBus) {
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
    musicBus.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
  }
}

/** Duck the music so a spoken line reads clearly, then bring it back. */
let duckTimer: number | null = null;
function duckMusic(amount = 0.42, forSeconds = 1.4) {
  if (!ctx || !musicBus || !settings.music) return;
  const now = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
  musicBus.gain.linearRampToValueAtTime(settings.musicVol * amount, now + 0.18);
  if (duckTimer) clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => {
    if (!ctx || !musicBus) return;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t);
    musicBus.gain.linearRampToValueAtTime(settings.musicVol, t + 0.5);
  }, forSeconds * 1000);
}

/* ------------------------------------------------------------------ */
/* Agent voices                                                        */
/* ------------------------------------------------------------------ */

/** FNV-1a — tiny, stable hash so a given agent always sounds the same. */
function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

type VoiceProfile = {
  base: number; // fundamental in Hz
  formant: number; // bandpass centre — the "vowel colour"
  wobble: number; // vibrato depth
  rate: number; // syllables per second
  timbre: OscillatorType;
  /** 0..1 where the agent sits in the town's vocal register (low → high). */
  slot: number;
};

const voices = new Map<string, VoiceProfile>();

/**
 * Give every agent a recognisably different voice.
 *
 * Random ranges alone made everyone sound like the same person, because two
 * draws from overlapping bands land close together. Instead we spread agents
 * across a fixed ladder of pitch bands, so the town sounds like a cast rather
 * than a clone army: low tenors up to bright sopranos, with the formant and
 * speaking rate following the same ladder (deeper voices read slower and
 * darker).
 */
function voiceFor(agentId: string): VoiceProfile {
  const cached = voices.get(agentId);
  if (cached) return cached;
  const h1 = hash(agentId);
  const h2 = hash(agentId + '~2');
  const h3 = hash(agentId + '~3');

  // The ladder: 5 bands from 150 Hz to 400 Hz.
  const bands = [152, 186, 224, 268, 318];
  const band = Math.floor(h1 * bands.length) % bands.length;
  const within = ((h1 * 97) % 1) * 0.16 - 0.08; // ±8% placement inside the band
  const base = bands[band] * (1 + within);

  // Deeper voices get a darker formant and a statelier cadence; higher voices
  // get a brighter one and speak a touch faster.
  const warmth = 1 - band / (bands.length - 1); // 1 = lowest band
  const p: VoiceProfile = {
    base,
    formant: 760 + h2 * 420 + warmth * 520,
    wobble: 2 + h3 * 8,
    rate: 9.2 + (1 - warmth) * 4.6 + h2 * 1.2,
    timbre: band % 2 === 0 ? 'sawtooth' : 'triangle',
    slot: band / (bands.length - 1),
  };
  voices.set(agentId, p);
  return p;
}

/** Speaks a short sample so the user can hear an agent's voice. */
export async function previewVoice(agentId: string, text: string): Promise<void> {
  if (!(await unlock())) return;
  speak(agentId, text);
}

/** Speaks a line as a stream of little syllables. Returns the duration in
 * seconds so callers can keep the bubble and the sound in sync.
 */
export function speak(agentId: string, text: string, level = 1): number {
  const c = ctx;
  if (!c || c.state !== 'running') return 0;

  const now = c.currentTime;
  // Never stack two simulated voices — wait for the previous one to finish.
  const start = Math.max(now + 0.02, currentVoiceUntil + 0.05);

  const v = voiceFor(agentId);
  const syllables = Math.max(1, Math.round(text.replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean).length * 1.45));
  const chunk = 1 / v.rate;
  const phraseGap = 0.14;

  // Break the line into word-sized phrases so it breathes like speech.
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  let t = start;
  let spoken = 0;

  for (let w = 0; w < words.length; w++) {
    const word = words[w];
    const wSyl = Math.max(1, Math.ceil(word.length / 3));
    // Small pitch drift across a sentence — a flat line sounds robotic.
    const drift = 1 + Math.sin(w * 0.7 + hash(agentId) * 6) * 0.09;

    for (let s = 0; s < wSyl; s++) {
      const accent = s === 0 ? 1 : 0.86;
      const pitch = v.base * drift * (1 + (Math.random() - 0.5) * 0.06) * (1 - (s / wSyl) * 0.04);
      voiceBlip(c, t, pitch, pitch * (0.94 + Math.random() * 0.1), v, accent * level, chunk * 0.72);
      t += chunk;
      spoken++;
      if (spoken > 140) break; // safety valve against pathological input
    }
    t += phraseGap * (word.length > 6 ? 1.3 : 0.8);
    if (spoken > 140) break;
  }

  const dur = t - start;
  currentVoiceUntil = start + dur;
  duckMusic(0.45, Math.min(2.6, dur + 0.3));
  return dur;
}

function voiceBlip(
  c: AudioContext,
  time: number,
  f0: number,
  f1: number,
  v: VoiceProfile,
  level: number,
  dur: number,
) {
  const osc = c.createOscillator();
  const filter = c.createBiquadFilter();
  const g = c.createGain();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();

  osc.type = v.timbre;
  osc.frequency.setValueAtTime(f0, time);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, f1), time + dur);

  // Vibrato makes it read as a voice rather than a beep.
  lfo.type = 'sine';
  lfo.frequency.value = 5.2 + Math.random() * 1.4;
  lfoGain.gain.value = v.wobble;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(v.formant, time);
  filter.frequency.linearRampToValueAtTime(v.formant * 1.12, time + dur);
  filter.Q.value = 3.2;

  const peak = 0.5 * level;
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(peak, time + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(filter);
  filter.connect(g);
  g.connect(voiceBus!);
  g.connect(reverbSend!);

  osc.start(time);
  lfo.start(time);
  osc.stop(time + dur + 0.02);
  lfo.stop(time + dur + 0.02);
}

/** Silence anything still queued (used when a conversation is retired). */
export function stopVoice() {
  currentVoiceUntil = 0;
}

/* ------------------------------------------------------------------ */
/* Ambient café murmur                                                 */
/* ------------------------------------------------------------------ */

/**
 * A filtered-noise bed that stands in for a room full of distant chatter.
 * Fades in with the music and stays low under it.
 */
export function startAmbience() {
  const c = ensureContext();
  if (!c || murmur) return;

  const len = Math.floor(c.sampleRate * 4);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    // Brown-ish noise: warmer and less hissy than pure white.
    last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
    d[i] = last * 8;
  }

  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 620;
  bp.Q.value = 0.7;

  const g = c.createGain();
  g.gain.value = 0.0001;
  g.gain.linearRampToValueAtTime(0.035, c.currentTime + 2.5);

  src.connect(bp);
  bp.connect(g);
  g.connect(musicBus!);
  src.start();
  murmur = { src, gain: g };
}

export function stopAmbience() {
  if (!ctx || !murmur) return;
  const t = ctx.currentTime;
  murmur.gain.gain.cancelScheduledValues(t);
  murmur.gain.gain.setValueAtTime(murmur.gain.gain.value, t);
  murmur.gain.gain.linearRampToValueAtTime(0.0001, t + 0.5);
  try { murmur.src.stop(t + 0.6); } catch { /* already stopped */ }
  murmur = null;
}

/* ------------------------------------------------------------------ */
/* One-shot UI sounds                                                  */
/* ------------------------------------------------------------------ */

/** A soft rising three-note flourish for achievements / approvals. */
export function chime(kind: 'achievement' | 'approve' | 'notify' = 'notify') {
  const c = ctx;
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime + 0.02;
  const notes =
    kind === 'achievement' ? [72, 76, 79, 84] :
    kind === 'approve' ? [67, 72, 76] :
    [79, 83];
  notes.forEach((n, i) => {
    const t = t0 + i * 0.09;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = mtof(n);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(g);
    g.connect(voiceBus!);
    g.connect(reverbSend!);
    osc.start(t);
    osc.stop(t + 0.6);
  });
}

/* ------------------------------------------------------------------ */
/* Public controls                                                     */
/* ------------------------------------------------------------------ */

export function setMusicVolume(v: number) {
  settings.musicVol = Math.max(0, Math.min(1, v));
  if (ctx && musicBus && settings.music) {
    musicBus.gain.setTargetAtTime(settings.musicVol, ctx.currentTime, 0.1);
  }
}

export function setVoiceVolume(v: number) {
  settings.voiceVol = Math.max(0, Math.min(1, v));
  if (ctx && voiceBus) voiceBus.gain.setTargetAtTime(settings.voiceVol, ctx.currentTime, 0.1);
}

/** Music + ambience together — what the 🔊 button actually toggles. */
export function setSoundtrack(on: boolean) {
  if (!ensureContext()) return;
  if (on) {
    startMusic();
    startAmbience();
  } else {
    stopMusic();
    stopAmbience();
  }
}

/** Exposed for diagnostics and for the settings panel's voice list. */
export function voiceProfileFor(agentId: string) {
  return voiceFor(agentId);
}

if (typeof window !== 'undefined') {
  (window as any).__aivaverseAudio = {
    speak,
    previewVoice,
    unlock,
    setSoundtrack,
    startMusic,
    stopMusic,
    stopVoice,
    chime,
    voiceProfileFor,
    isRunning,
  };
}
