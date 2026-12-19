/**
 * AivaVerse voice — real-time speech in, speech out.
 *
 * Two engines, chosen automatically:
 *
 *  1. **Server (Deepgram, preferred).** `src/server` exposes
 *     `GET  /api/voice/config`  → which engines are configured
 *     `POST /api/voice/stt`     → audio blob  → { text }
 *     `POST /api/voice/chat`    → { text, agentId, lang, history } → { text }
 *     `POST /api/voice/tts`     → { text, voice } → audio/mpeg
 *     When DEEPGRAM_API_KEY is present the agent replies come from a real LLM
 *     and the voice is a real neural voice, in five languages.
 *
 *  2. **Browser (fallback, zero setup).** Web Speech `SpeechRecognition` for
 *     listening and `speechSynthesis` for speaking — with the agent's reply
 *     generated locally in `src/voice/brain.ts`. This means the demo's voice
 *     conversation works even with no server, no key and no network.
 *
 * Everything is push-to-talk with ducking: while you hold the mic the agent's
 * voice stops, so you never talk over yourself.
 */

import type { VoiceOption } from './presets';

export type Lang = 'en' | 'es' | 'zh' | 'fr' | 'ja';

export interface VoiceConfig {
  stt: boolean;
  chat: boolean;
  tts: boolean;
  engine: 'deepgram' | 'neural' | 'browser';
  languages: string[];
}

export interface Turn {
  role: 'user' | 'agent';
  text: string;
  at: number;
}

export interface VoiceDeps {
  /** Reply generator used when the server is not available. */
  localReply: (text: string) => string;
  getLang: () => Lang;
  getVoice: () => VoiceOption;
  onTranscript: (t: Turn) => void;
  onPartial: (text: string) => void;
  onListening: (on: boolean) => void;
  onSpeaking: (on: boolean) => void;
  onError: (msg: string) => void;
  getHistory: () => Turn[];
}

const LANG_TO_BCP: Record<Lang, string> = {
  en: 'en-US',
  es: 'es-ES',
  zh: 'zh-CN',
  fr: 'fr-FR',
  ja: 'ja-JP',
};

/** Voice "gender" per preset is part of the product promise, so we bias the
 *  browser engine towards a matching system voice by name. */
const FEMALE_HINTS = ['female', 'samantha', 'victoria', 'zira', 'maria', 'monica', 'amelie', 'amelie', 'tingting', 'ting-ting', 'kyoko', 'google español', 'paulina'];
const MALE_HINTS = ['male', 'daniel', 'alex', 'david', 'jorge', 'thomas', 'yunxi', 'otoya', 'google us english male'];

function scoreVoice(v: SpeechSynthesisVoice, lang: Lang, gender: 'f' | 'm') {
  let s = 0;
  const name = v.name.toLowerCase();
  if (v.lang.toLowerCase().startsWith(LANG_TO_BCP[lang].slice(0, 2))) s += 10;
  if (v.lang === LANG_TO_BCP[lang]) s += 4;
  if (v.localService) s += 1;
  // "Natural"/"Neural"/"Premium" system voices sound dramatically better.
  if (/natural|neural|premium|enhanced/.test(name)) s += 6;
  if (gender === 'f' && FEMALE_HINTS.some((h) => name.includes(h))) s += 5;
  if (gender === 'm' && MALE_HINTS.some((h) => name.includes(h))) s += 5;
  return s;
}

export class VoiceEngine {
  private deps: VoiceDeps;
  private recognition: any = null;
  private config: VoiceConfig = { stt: false, chat: false, tts: false, engine: 'browser', languages: ['en', 'es', 'zh', 'fr', 'ja'] };
  private audioEl: HTMLAudioElement | null = null;
  private listening = false;
  private serverReady = false;
  private abortSpeech = false;

  constructor(deps: VoiceDeps) {
    this.deps = deps;
  }

  /* ---------------- capability probe ---------------- */

  async probe(): Promise<VoiceConfig> {
    try {
      const r = await fetch('/api/voice/config', { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const j = (await r.json()) as Partial<VoiceConfig>;
        this.config = {
          stt: !!j.stt,
          chat: !!j.chat,
          tts: !!j.tts,
          engine: j.engine === 'deepgram' ? 'deepgram' : j.engine === 'neural' ? 'neural' : 'browser',
          languages: j.languages?.length ? j.languages : this.config.languages,
        };
        this.serverReady = this.config.stt || this.config.chat || this.config.tts;
      }
    } catch {
      // No server (or it is not running) — the browser engine carries the demo.
      this.serverReady = false;
    }
    return this.config;
  }

  getConfig() {
    return this.config;
  }

  /* ---------------- listening ---------------- */

  static get sttSupported() {
    const w = window as any;
    return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
  }

  static get ttsSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  startListening() {
    if (this.listening) return;
    // Push-to-talk ducks the agent so the two never overlap.
    this.stopSpeaking();

    if (this.serverReady && this.config.stt && typeof MediaRecorder !== 'undefined') {
      void this.startServerListening();
      return;
    }
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      this.deps.onError('This browser cannot listen — try Chrome, or type instead.');
      return;
    }
    const rec = new SR();
    rec.lang = LANG_TO_BCP[this.deps.getLang()];
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = '';
    rec.onstart = () => {
      this.listening = true;
      this.deps.onListening(true);
    };
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      this.deps.onPartial(finalText + interim);
    };
    rec.onerror = (e: any) => {
      const map: Record<string, string> = {
        'not-allowed': 'Microphone permission was denied. Allow it in the address bar and try again.',
        'no-speech': "I didn't catch anything — hold the mic and speak a bit closer.",
        'audio-capture': 'No microphone found.',
        network: 'Speech recognition needs a network connection in this browser.',
      };
      if (e.error !== 'aborted') this.deps.onError(map[e.error] || `Mic error: ${e.error}`);
    };
    rec.onend = () => {
      this.listening = false;
      this.deps.onListening(false);
      const text = finalText.trim();
      if (text) void this.handleUserTurn(text);
      else this.deps.onPartial('');
    };
    this.recognition = rec;
    try {
      rec.start();
    } catch {
      this.deps.onError('Could not start the microphone.');
    }
  }

  stopListening() {
    try {
      this.recognition?.stop();
    } catch {
      /* already stopped */
    }
    if (this.serverRecorder?.state === 'recording') this.serverRecorder.stop();
  }

  private serverRecorder: MediaRecorder | null = null;

  private async startServerListening() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      this.serverRecorder = rec;
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstart = () => {
        this.listening = true;
        this.deps.onListening(true);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        this.listening = false;
        this.deps.onListening(false);
        this.serverRecorder = null;
        const blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' });
        if (blob.size < 1200) return;
        this.deps.onPartial('…');
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'speech.webm');
          fd.append('lang', this.deps.getLang());
          const r = await fetch('/api/voice/stt', { method: 'POST', body: fd });
          const j = await r.json();
          this.deps.onPartial('');
          if (j.text?.trim()) void this.handleUserTurn(j.text.trim());
          else this.deps.onError("I didn't catch that — try again.");
        } catch {
          this.deps.onPartial('');
          this.deps.onError('Transcription failed. Falling back to typing.');
        }
      };
      rec.start();
    } catch {
      this.deps.onError('Microphone permission was denied.');
    }
  }

  /* ---------------- a full turn ---------------- */

  private async handleUserTurn(text: string) {
    this.deps.onPartial('');
    this.deps.onTranscript({ role: 'user', text, at: Date.now() });
    const history = this.deps.getHistory();
    let reply = '';
    if (this.serverReady && this.config.chat) {
      try {
        const r = await fetch('/api/voice/chat', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            text,
            agentId: this.deps.getVoice().id,
            lang: this.deps.getLang(),
            history: history.slice(-8),
          }),
        });
        const j = await r.json();
        reply = j.text || '';
      } catch {
        reply = '';
      }
    }
    if (!reply) reply = this.deps.localReply(text);
    this.deps.onTranscript({ role: 'agent', text: reply, at: Date.now() });
    await this.speak(reply);
  }

  /** Type a message in — same pipeline minus the mic. */
  async sendText(text: string) {
    await this.handleUserTurn(text);
  }

  /* ---------------- speaking ---------------- */

  async speak(text: string): Promise<void> {
    this.abortSpeech = false;
    const voice = this.deps.getVoice();
    const lang = this.deps.getLang();
    this.deps.onSpeaking(true);
    try {
      if (this.serverReady && this.config.tts) {
        const ok = await this.speakServer(text, voice.id, lang);
        if (ok) return;
      }
      await this.speakBrowser(text, voice.gender === 'f' ? 'f' : 'm', lang);
    } finally {
      this.deps.onSpeaking(false);
    }
  }

  private async speakServer(text: string, voiceId: string, lang: Lang): Promise<boolean> {
    try {
      const r = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, voice: voiceId, lang }),
      });
      if (!r.ok) return false;
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const el = this.audioEl || new Audio();
      this.audioEl = el;
      el.src = url;
      el.onended = () => URL.revokeObjectURL(url);
      await el.play();
      // Wait for playback so the "speaking" flag and captions stay in sync.
      await new Promise<void>((res) => {
        const done = () => res();
        el.addEventListener('ended', done, { once: true });
        el.addEventListener('error', done, { once: true });
        if (el.paused) res();
      });
      return true;
    } catch {
      return false;
    }
  }

  private speakBrowser(text: string, gender: 'f' | 'm', lang: Lang): Promise<void> {
    return new Promise((resolve) => {
      if (!VoiceEngine.ttsSupported) return resolve();
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const pick = () => {
        const voices = synth.getVoices();
        if (!voices.length) return null;
        return [...voices].sort(
          (a, b) => scoreVoice(b, lang, gender) - scoreVoice(a, lang, gender),
        )[0];
      };
      const v = pick();
      if (v) u.voice = v;
      u.lang = v?.lang || LANG_TO_BCP[lang];
      u.rate = gender === 'f' ? 1.04 : 0.98;
      u.pitch = gender === 'f' ? 1.06 : 0.94;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      // Chrome sometimes drops the first utterance while voices load.
      if (!synth.getVoices().length) {
        synth.onvoiceschanged = () => {
          const late = pick();
          if (late) u.voice = late;
          synth.speak(u);
          synth.onvoiceschanged = null;
        };
        setTimeout(() => {
          if (!synth.speaking && !synth.pending) synth.speak(u);
        }, 300);
      } else {
        synth.speak(u);
      }
      // Hard stop guard so a stuck engine cannot leave us "speaking" forever.
      const words = text.split(/\s+/).length;
      setTimeout(() => resolve(), 1200 + words * 420);
    });
  }

  stopSpeaking() {
    this.abortSpeech = true;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* noop */
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    this.deps.onSpeaking(false);
  }

  /** Short sample so users can audition a voice before they commit. */
  audition(text: string) {
    this.stopSpeaking();
    void this.speak(text);
  }

  get isListening() {
    return this.listening;
  }
}
