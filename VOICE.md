# AivaVerse — Live Voice Conversation

You talk to your agent out loud. You pick the voice; the voice also decides the
language it listens and answers in.

**MVP: 5 voices, 5 languages.**

| Voice | Language | Gender | Personality |
|---|---|---|---|
| Aurora | English (US) | f | warm and bright, the default |
| Mateo | Español (España) | m | relaxed and social |
| Lin | 中文 (普通话) | f | clear and calm |
| Camille | Français (France) | f | soft Parisian cadence |
| Haru | 日本語 (東京) | m | measured and polite |

---

## Run it

```bash
npm install

# Terminal 1 — the voice API (optional, see below)
npm run api

# Terminal 2 — the app
npm run dev
```

Then open **http://localhost:5173** → enter the demo world → click **💬 Talk** in
the HUD.

To go straight to the voice call without the 3D world (useful on machines with
no WebGL): **http://localhost:5173/voice.html**

---

## Two engines, picked automatically

The front end probes `GET /api/voice/config` on open and shows which engine is
live in the top-right of the call card (`DEMO ENGINE` or `LIVE AI`).

### 1. Live AI — Deepgram (preferred)

Set one key and everything becomes real:

```bash
export DEEPGRAM_API_KEY=your_key_here
npm run api
```

| Endpoint | What it does |
|---|---|
| `GET /api/voice/config` | reports which engines are configured |
| `POST /api/voice/stt` | audio blob → `{ text }` (Deepgram `nova-3`) |
| `POST /api/voice/chat` | `{ text, agentId, lang, history }` → `{ text }` (Deepgram chat completions) |
| `POST /api/voice/tts` | `{ text, voice }` → `audio/mpeg` (Deepgram `aura-2`) |

One key covers speech-to-text, the agent's reasoning, and the neural voice.
The key lives only in the Node process — it never enters the bundle.

Env vars: `DEEPGRAM_API_KEY`, `VOICE_MODEL` (default `gpt-4o-mini`), `PORT`
(default `8787`).

### 1b. Neural voice — no key needed

`python3 -m pip install edge-tts` and the API speaks with Microsoft's neural
voices. `GET /api/voice/config` then reports `engine: "neural"` and the call
card badge reads **NEURAL VOICE**. This is the recommended path for a demo:
human-sounding, free, no key to leak. See `demo/AD.md` for the voice map.

### 2. Browser engine — zero setup

With no key (or no server running), the demo still works end to end:

* **Listening** — `SpeechRecognition` / `webkitSpeechRecognition`
* **Speaking** — `speechSynthesis`, picking the best system voice for the
  language and gender (preferring Neural/Premium voices). This is the last
  resort: it is the robotic one. Install `edge-tts` for the neural path.
* **Thinking** — the simulation's own answer engine, wrapped so the answer
  comes back *in the caller's language*

This is a real path, not an error state. The demo never dies because a key is
missing.

---

## How a turn works

```
hold mic → speech recognised → (server STT) → text
        → agent answers        → (server chat) → text
        → text spoken aloud    → (server TTS) → audio
```

Press-to-talk ducks the agent's voice while you are speaking, so the two never
talk over each other. Typing into the box does exactly the same thing and the
answer is still spoken aloud.

Language detection runs on every turn: ask in Spanish and the answer comes back
in Spanish, whichever voice is selected. Picking a voice sets the language the
agent listens in.

---

## Files

| File | Role |
|---|---|
| `src/voice/engine.ts` | the engine — listening, speaking, turn orchestration, server/browser switching |
| `src/voice/presets.ts` | the 5 voices and their languages |
| `src/voice/brain.ts` | local reply generator + language detection + per-language sentence frames |
| `src/ui/VoiceTalk.tsx` | the voice call sheet, picker, transcript, push-to-talk |
| `server/voice.mjs` | the Deepgram-backed API (no dependencies) |
| `src/dev/voice-harness.tsx` | mounts the call sheet alone, no 3D — `voice.html` |

---

## Tests

```bash
node test-voice.mjs
```

Drives the real UI in Chrome: 5 voices, 5 languages, language switching, a
completed turn, and the engine badge. Set `BASE` to point at another host.

---

## Notes and limits

* **Browser STT needs network** (Chrome sends audio to Google's servers).
  The server-side Deepgram path does not, which is another reason to add a key.
* **The browser engine cannot translate.** Without a key, a Mandarin question
  gets a Mandarin *sentence frame* built from the simulation's facts — real
  names, places and interests — not a word-for-word translation. With a key,
  the LLM does it properly.
* **The agent stays in character.** The server prompt pins the agent to the
  AivaVerse town, the other agents, and 1–3 spoken sentences with no markdown.
* **No dependency added.** The API server uses only Node's standard library.
