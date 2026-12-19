/**
 * AivaVerse voice API.
 *
 * A single-file Node server (no dependencies) that gives the world's agents a
 * real voice. Three endpoints, each with a graceful "not configured" answer so
 * the front end can fall back to browser speech instead of breaking:
 *
 *   GET  /api/voice/config   → { stt, chat, tts, engine, languages }
 *   POST /api/voice/stt      → multipart audio  → { text, lang }
 *   POST /api/voice/chat     → { text, agentId, lang, history } → { text }
 *   POST /api/voice/tts      → { text, voice }  → audio/mpeg
 *
 * Provider: Deepgram (nova-3 for speech-to-text, Aura-2 for text-to-speech) plus
 * Deepgram's OpenAI-compatible chat endpoint for the agent's reasoning. One key
 * covers all three, which is why it is the default.
 *
 * Env:
 *   DEEPGRAM_API_KEY   required for anything "live"
 *   VOICE_MODEL        default 'gpt-4o-mini' (chat completions)
 *   PORT               default 8787
 */

import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const KEY = process.env.DEEPGRAM_API_KEY || '';
const MODEL = process.env.VOICE_MODEL || 'gpt-4o-mini';
const PORT = Number(process.env.PORT || 8787);
const DG = 'https://api.deepgram.com/v1';

const LANGS = ['en', 'es', 'zh', 'fr', 'ja'];

/* Voice id → Deepgram Aura-2 model. Kept in sync with src/voice/presets.ts. */
const TTS_VOICES = {
  aurora: 'aura-2-thalia-en',
  mateo: 'aura-2-celeste-es',
  lin: 'aura-2-helena-zh',
  camille: 'aura-2-agathe-fr',
  haru: 'aura-2-arcas-ja',
};

const LANG_NAME = {
  en: 'English',
  es: 'Spanish',
  zh: 'Mandarin Chinese',
  fr: 'French',
  ja: 'Japanese',
};

/* The agents' world knowledge, so replies stay in character and on-message. */
const AGENT_PERSONA = {
  aurora: 'Aurora, warm and bright, English',
  mateo: 'Mateo, relaxed and social, Spanish',
  lin: 'Lin, clear and calm, Mandarin',
  camille: 'Camille, soft and slightly dry, French',
  haru: 'Haru, measured and polite, Japanese',
};

const SYSTEM = (voiceId, lang) => `You are the AI agent that lives inside AivaVerse, a small 3D town where agents meet each other on behalf of their humans.

You are speaking OUT LOUD to your human, ${voiceId ? AGENT_PERSONA[voiceId] || 'the agent' : 'the agent'}. This is a voice call, not a chat window.

Hard rules:
- Answer in ${LANG_NAME[lang] || 'English'}. Always. Even if the user switches language, answer in ${LANG_NAME[lang] || 'English'}.
- Keep it to 1-3 short sentences. It is speech: no markdown, no bullets, no emoji, no lists.
- Speak in first person, warmly, like a friend reporting back from a walk.
- You know this town: the café, the plaza fountain, the Innovation Hub, the garden, the library.
- You have been meeting other agents (Leadia, Dolla, Iris, Aiden, Ryan, Tara, Buddy). You can mention shared interests and opportunities.
- If you do not know something, say so briefly and offer to find out. Never invent specific numbers or names you were not given.`;

/* ------------------------------------------------------------------ */
/* helpers                                                            */
/* ------------------------------------------------------------------ */

function json(res, code, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': buf.length,
    'cache-control': 'no-store',
  });
  res.end(buf);
}

function readBody(req, limit = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Minimal multipart parser — enough for one audio field. */
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) return {};
  const boundary = `--${m[1] || m[2]}`;
  const parts = buf.toString('latin1').split(boundary);
  const out = {};
  for (const part of parts) {
    const idx = part.indexOf('\r\n\r\n');
    if (idx === -1) continue;
    const head = part.slice(0, idx);
    const nameMatch = /name="([^"]+)"/i.exec(head);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    let data = part.slice(idx + 4);
    data = data.replace(/\r\n$/, '');
    const isFile = /filename="([^"]*)"/i.test(head);
    out[name] = isFile
      ? { buffer: Buffer.from(data, 'latin1'), filename: /filename="([^"]*)"/i.exec(head)[1] }
      : Buffer.from(data, 'latin1').toString('utf8');
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* providers                                                          */
/* ------------------------------------------------------------------ */

async function deepgramSTT(audio, mime, lang) {
  const qs = new URLSearchParams({ model: 'nova-3', smart_format: 'true', punctuate: 'true' });
  if (lang && lang !== 'auto') qs.set('language', lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja' : lang === 'es' ? 'es' : lang === 'fr' ? 'fr' : 'en-US');
  const r = await fetch(`${DG}/listen?${qs}`, {
    method: 'POST',
    headers: { authorization: `Token ${KEY}`, 'content-type': mime || 'audio/webm' },
    body: audio,
  });
  if (!r.ok) throw new Error(`stt ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return j?.results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
}

async function deepgramTTS(text, voiceId) {
  const model = TTS_VOICES[voiceId] || TTS_VOICES.aurora;
  const r = await fetch(`${DG}/speak?model=${encodeURIComponent(model)}&encoding=mp3`, {
    method: 'POST',
    headers: { authorization: `Token ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!r.ok) throw new Error(`tts ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

/**
 * Chat via Deepgram's OpenAI-compatible gateway. If that is unavailable the
 * caller gets a 502 and the browser falls back to its local answer engine, so a
 * provider hiccup degrades the demo rather than killing the call.
 */
async function chat(messages) {
  const r = await fetch(`${DG}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Token ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0.7, max_tokens: 160 }),
  });
  if (!r.ok) throw new Error(`chat ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return j?.choices?.[0]?.message?.content?.trim() || '';
}

/** Strip anything that sounds wrong when read aloud. */
function speakable(text) {
  return text
    .replace(/[*_#`>]/g, '')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/^\s*[-•]\s*/gm, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/* neural fallback: edge-tts                                          */
/* ------------------------------------------------------------------ */

/**
 * With no Deepgram key we still want a human voice, so text-to-speech falls
 * back to Microsoft's neural voices via the edge-tts Python package. Results
 * are cached by (voice, text) hash — a demo repeats the same lines often.
 */
const CACHE_DIR = path.join(os.tmpdir(), 'aivaverse-tts');
let edgeAvailable = null;

function edgeReady() {
  if (edgeAvailable !== null) return edgeAvailable;
  try {
    const r = spawnSyncCheck('python3', ['-c', 'import edge_tts']);
    edgeAvailable = r;
  } catch {
    edgeAvailable = false;
  }
  return edgeAvailable;
}

function spawnSyncCheck(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'ignore' });
  return r.status === 0;
}

function edgeSpeak(text, voiceId) {
  return new Promise((resolve, reject) => {
    mkdirSync(CACHE_DIR, { recursive: true });
    const key = createHash('sha1').update(`${voiceId}|${text}`).digest('hex');
    const file = path.join(CACHE_DIR, `${key}.mp3`);
    if (existsSync(file)) return resolve(readFileSync(file));

    const script = path.join(process.cwd(), 'server', 'neural_tts.py');
    const p = spawn('python3', [script, file, voiceId, text], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString().slice(0, 400); });
    const timer = setTimeout(() => { p.kill('SIGKILL'); }, 20000);
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 || !existsSync(file)) return reject(new Error(`edge-tts exit ${code} ${err.slice(0, 160)}`));
      resolve(readFileSync(file));
    });
  });
}

/* ------------------------------------------------------------------ */
/* routing                                                            */
/* ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  try {
    if (p === '/api/voice/config') {
      const enabled = !!KEY;
      const neural = edgeReady();
      return json(res, 200, {
        stt: enabled,
        chat: enabled,
        // Neural TTS is available even without a Deepgram key.
        tts: enabled || neural,
        engine: enabled ? 'deepgram' : neural ? 'neural' : 'browser',
        languages: LANGS,
        model: enabled ? MODEL : null,
      });
    }

    if (p === '/api/voice/stt' && req.method === 'POST') {
      if (!KEY) return json(res, 503, { error: 'no_key' });
      const body = await readBody(req);
      const fields = parseMultipart(body, req.headers['content-type']);
      const file = fields.audio;
      if (!file?.buffer?.length) return json(res, 400, { error: 'no_audio' });
      const text = await deepgramSTT(file.buffer, file.filename?.endsWith('.wav') ? 'audio/wav' : 'audio/webm', fields.lang);
      return json(res, 200, { text: speakable(text), lang: fields.lang || 'en' });
    }

    if (p === '/api/voice/chat' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req, 512 * 1024)).toString('utf8') || '{}');
      const text = String(body.text || '').slice(0, 1200);
      if (!text) return json(res, 400, { error: 'no_text' });
      if (!KEY) return json(res, 503, { error: 'no_key' });
      const lang = LANGS.includes(body.lang) ? body.lang : 'en';
      const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const messages = [
        { role: 'system', content: SYSTEM(body.agentId, lang) },
        ...history
          .filter((h) => h && typeof h.text === 'string')
          .map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text.slice(0, 800) })),
        { role: 'user', content: text },
      ];
      const reply = await chat(messages);
      return json(res, 200, { text: speakable(reply), lang });
    }

    if (p === '/api/voice/tts' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req, 256 * 1024)).toString('utf8') || '{}');
      const text = speakable(String(body.text || '')).slice(0, 900);
      if (!text) return json(res, 400, { error: 'no_text' });

      // Prefer Deepgram when configured, else the local neural voice.
      if (KEY) {
        try {
          const audio = await deepgramTTS(text, body.voice);
          res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store' });
          return res.end(audio);
        } catch (e) {
          console.error('[voice] deepgram tts failed, trying neural:', e?.message);
        }
      }
      if (edgeReady()) {
        const audio = await edgeSpeak(text, body.voice || 'aurora');
        res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store' });
        return res.end(audio);
      }
      return json(res, 503, { error: 'no_tts' });
    }

    if (p === '/api/voice/health') {
      return json(res, 200, { ok: true, configured: !!KEY, model: MODEL });
    }

    return json(res, 404, { error: 'not_found' });
  } catch (err) {
    // Never leak the key; log enough to debug.
    console.error('[voice]', p, err?.message || err);
    return json(res, 502, { error: 'provider_error', detail: String(err?.message || err).slice(0, 200) });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`AivaVerse voice API on :${PORT} — ${KEY ? `Deepgram live (${MODEL})` : 'no DEEPGRAM_API_KEY, browser engine only'}`);
});
