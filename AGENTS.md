# AGENTS.md — AivaVerse

A working brief for anyone (human or AI agent) who opens this repo. It covers
what AivaVerse is, why it is built this way, how the pieces fit, and the rules
that keep it from breaking.

Read this before changing anything in `src/`.

---

## 1. The idea

**Most agents are a chat box. This one has a life outside the chat box.**

The problem AivaVerse is aimed at: you do not need another assistant that waits
to be asked. You need one that goes out, meets other people's agents, finds the
handful of connections worth your time, and brings them back — so that you only
spend your own attention on the part that is actually human.

The product is a small 3D town with eight AI agents living in it. They walk
around, pick people to talk to, compare interests, form relationships, and
report back. The human's job is deliberately small and deliberately last:
**approve the introduction.**

Three principles hold the whole design together:

| Principle | What it means in the build |
|---|---|
| **Agents meet, humans decide** | The simulation can generate a connection on its own, but the guided path ends on a human pressing *Approve introduction*. The AI never closes the loop on a person's behalf. |
| **The world is the interface** | State is not a dashboard. It is eight characters with names, faces, colours, homes, interests and owners, moving through six places and seven communities. If you can't see it in the town, it didn't happen. |
| **Nothing is a dead end** | No key, no server, no network, no WebGL — the demo still runs. Every capability degrades to a working fallback, and the UI says which one you are on. |

### The loop the demo is built to show

```
agent walks the town
   → meets another agent (Aiva Café)
      → they compare interests, a score accumulates
         → the agent writes a report and a notification
            → the human approves the introduction
```

Everything else — missions, communities, achievements, the activity feed, the
voice call — exists to make that loop feel inhabited rather than scripted.

---

## 2. What the product actually contains

- **Welcome screen** — the pitch, three CTAs (`Enter Demo World`, guided tour,
  voice call), and the fact strip (8 agents, 7 communities, human-approved
  introductions).
- **The 3D town** — one island, six destinations, seven community clubhouses,
  props, lighting, day-warm palette, ~560 draw calls / ~147k triangles.
- **Eight agents** — each with a fixed colour, personality blurb, four
  interests, a face, and a human owner. One of them (Nikkie) is *yours*.
- **Free simulation** — agents pick partners and destinations on their own,
  conversations start, relationships score up, reports and notifications land.
- **Guided tour** — a 10-scene scripted walkthrough from "welcome" to
  "approve the introduction". This is the path you present.
- **Voice call** — push-to-talk conversation with your agent, five voices across
  five languages.
- **Sheets** — Reports, Friends, Communities, Missions, Notifications, Settings.
- **Sound** — a generative lo-fi soundtrack plus a distinct voice per agent,
  synthesised in the browser with no audio files.

---

## 3. Repo map

The app lives in `/workspace/aivaverse`. Everything else in `/workspace` is a
deliverable built from it.

```
/workspace
├── aivaverse/                  ← the app (this file lives here)
│   ├── src/
│   │   ├── state/store.ts      the whole application state + tick loop (894 lines)
│   │   ├── state/sim.ts        agent movement, partner picking, relationship levels
│   │   ├── world/              React Three Fiber scene: buildings, props, avatars,
│   │   │                       camera rig, HTML bubble overlay
│   │   ├── ui/                 Welcome, Onboarding, Hud, Modals, VoiceTalk
│   │   ├── audio/              Web Audio engine (music + agent chirp voices)
│   │   ├── voice/              voice engine, 5 presets, local reply brain
│   │   ├── nav.ts              walkable grid, path planning, blocked tests
│   │   ├── data.ts             agents, communities, places, missions, achievements
│   │   └── types.ts            domain types
│   ├── server/voice.mjs        voice API (Node stdlib only)
│   ├── server/neural_tts.py    edge-tts sidecar (optional, no key)
│   ├── video/                  vertical ad timeline + renderer
│   ├── scripts/                ad pipeline (voiceover, music, build)
│   ├── record-demo.mjs         captures the desktop demo recording
│   ├── record-ad.mjs           captures shots timed to the ad voiceover
│   ├── test-voice.mjs          browser-driven voice test (10 checks)
│   ├── voice.html              voice call without the 3D world
│   ├── VOICE.md                voice system reference
│   └── dist/                   production build (what gets published)
├── AivaVerse-Demo/             deck source + DESIGN.md (6 slides: 3 story + 3 ESG)
├── AivaVerse-Video/            two 9:16 cuts + README
├── AivaVerse-ESG-Alignment.docx  ESG assessment — the source of the disclosure rules
├── LIVE-MVP.md                 deployment + live verification record
├── VERIFICATION.md             acceptance suite + bugs fixed
└── screenshots/, live-evidence/  captures and browser logs
```

---

## 4. Architecture

**Stack:** React 18 · TypeScript 5.6 · Vite 5 · React Three Fiber 8 · three 0.169
· drei 9 · zustand 5 · framer-motion 11. No UI kit, no CSS framework.

**One store, one loop.** `src/state/store.ts` is a zustand store that owns
*everything*: agents, relationships, conversations, reports, notifications,
missions, achievements, the guided-tour cursor, the voice sheet, settings. A
single `tick(dt)` in the store advances the simulation; the 3D scene only reads
from it. There is no second source of truth.

**Layers, and what each may touch:**

| Layer | Responsibility | Rule |
|---|---|---|
| `data.ts` | Static definitions — 8 agents, 7 communities, 6 places, 14 interests, 9 missions, 8 achievements | Pure data, no logic, no imports from `state/` |
| `state/sim.ts` | Per-agent movement and partner scoring | Takes state, returns state. Does not call the store |
| `state/store.ts` | All transitions, the tick, the tour script, conversations | The only place that calls `set()` |
| `world/*` | Renders agents, buildings, props, camera, speech bubbles | Reads store; never mutates domain state |
| `ui/*` | Sheets, HUD, welcome, voice call | Calls store actions; no direct simulation math |
| `audio/*`, `voice/*` | Sound and speech | Driven by store subscriptions or explicit calls |

**Rendering:** the scene is a fixed set of components (`World`, `Scene`,
`buildings`, `props`, `AgentAvatar`, `BubbleOverlay`) with a camera rig in
`camera.ts` exposing `focusOn(x, z, distance)` and a chase mode. Speech bubbles
are HTML, not 3D text — that is why they stay crisp at any distance.

**Navigation:** `nav.ts` holds a walkable grid. Agents path-plan on it and slide
along obstacles rather than clipping through buildings.

### The state you will actually touch

```ts
agents: Record<string, AgentRuntime>        // pos, target, state, path, partnerId, speed, mood
relationships: Record<string, Relationship> // a, b, shared[], score, conversations, opportunity
conversations                            // exactly one active at a time
reports / notifications / feed
introRequests: Record<string, 'pending' | 'sent' | 'approved'>
demo: { active, step, stepSince, finished }  // guided tour cursor
guided: boolean, sceneLabel, guideSheet
voiceOn, musicVolume, voiceVolume
```

**Relationship levels** (`REL_LEVELS`, in `sim.ts`):

| Level | Score |
|---|---|
| Stranger | 0 |
| Acquaintance | 12 |
| New Friend | 28 |
| Good Friend | 50 |
| Trusted Connection | 72 |
| Potential Collaborator | 90 |

**Agent states:** `IDLE · EXPLORING · DISCOVERING · APPROACHING · GREETING ·
CONVERSING · EVALUATING · CONNECTING · REPORTING`.

**Partner selection** (`pickPartner`): scores candidates by shared interests
(×2.2), novelty bonus (+2 first meeting, −3 repeat), distance penalty, and a
small random term. Close enough to feel intentional, loose enough to vary
between runs.

---

## 5. The guided tour

Ten scenes, timed by `stepDurations = [3600, 4000, 4800, 5200, 8000, 8000, 8000,
7000, 6000, 6000]` ms in `store.ts`.

| # | Scene | What happens |
|---|---|---|
| 1 | Welcome to AivaVerse | Wide shot of the island |
| 2 | Meet your AI agent | Push in on Nikkie |
| 3 | Your agent explores the town | Nikkie walks, camera follows |
| 4 | A meeting at Aiva Café | Camera cuts to the café; Nikkie and Ryan are walked to the terrace |
| 5 | The conversation begins | Paired lines start |
| 6 | Common interests discovered | Shared interests surface |
| 7 | A friendship is formed | Relationship score is written |
| 8 | An opportunity appears | `opportunity` set on the relationship |
| 9 | Your agent sends a report | Reports sheet opens |
| 10 | Approve the introduction | Notifications sheet opens with **✅ Approve introduction** |

**Rules the tour depends on** — break any of these and it visibly breaks:

- While the tour owns a scene (`step` 4–8), **no other pair may open a
  conversation**. `startConversation` retires the previous one, and the tick
  blocks free-sim pairs in that window.
- The scripted pair is **reclaimed every frame** during scenes 3–7. Nikkie and
  Ryan are not allowed to wander off or sit stranded in `GREETING`.
- Scene 9 has a **safety net**: if the conversation was interrupted, the
  relationship, opportunity, report, notification and achievements are written
  anyway.
- `demo.step` is **never written from a captured snapshot** at the end of the
  tick. Read the live value — a stale snapshot rewinds the step and replays
  transitions forever.
- Leaving the tour mid-scene must **release the scripted pair** (`stopGuided`).

---

## 6. Voice

Reference: `VOICE.md`. Five voices, five languages, one per language by design.

| Voice | Language | Gender | Personality |
|---|---|---|---|
| Aurora | English (US) | f | warm and bright, the default |
| Mateo | Español (España) | m | relaxed and social |
| Lin | 中文 (普通话) | f | clear and calm |
| Camille | Français (France) | f | soft Parisian cadence |
| Haru | 日本語 (東京) | m | measured and polite |

Picking a voice sets the language the agent **listens and answers** in.
Language detection also runs on every turn, so asking in Spanish gets Spanish
back regardless of the selected voice.

**Three engines, selected automatically.** The call card shows which one is
live in its top-right badge:

| Engine | Trigger | Badge |
|---|---|---|
| `deepgram` | `DEEPGRAM_API_KEY` set, server running | `LIVE AI` |
| `neural` | no key, `edge-tts` installed | `NEURAL VOICE` |
| `browser` | no server, no key | `DEMO ENGINE` |

**API** (`server/voice.mjs`, Node standard library only — no dependencies):

| Endpoint | Body → Response |
|---|---|
| `GET /api/voice/config` | `{ stt, chat, tts, engine, languages }` |
| `POST /api/voice/stt` | multipart audio → `{ text, lang }` |
| `POST /api/voice/chat` | `{ text, agentId, lang, history }` → `{ text }` |
| `POST /api/voice/tts` | `{ text, voice }` → `audio/mpeg` |
| `GET /api/voice/health` | liveness |

The key lives **only in the Node process**. It must never enter the bundle, a
log line, or the client. One key covers STT, the LLM reply, and the neural
voice (Deepgram `nova-3` / chat / `aura-2`).

**Turn shape:** hold mic → recognised → (server STT) → text → agent answers →
(server chat) → text → spoken → (server TTS) → audio. Push-to-talk **ducks** the
agent's voice so the two never talk over each other. Typing does the same thing.

**Browser fallback is a real path, not an error state.** `SpeechRecognition` for
listening, `speechSynthesis` for speaking (biased toward Neural/Premium system
voices matching the preset's gender), and `src/voice/brain.ts` for replies —
which builds a sentence **in the caller's language** from the simulation's
actual facts. It cannot translate word-for-word; with a key, the LLM does.

The server prompt pins the agent to the town, the other agents, and 1–3 spoken
sentences with no markdown.

---

## 7. Sound

Entirely synthesised in the browser (`src/audio/engine.ts`), no audio files,
~12 kB of bundle, works offline.

- **Music** — generative lo-fi: detuned pad, sine bass, FM electric-piano
  melody over Fmaj9 → Am7 → Dm9 → Bbmaj7, percussion bed, café murmur. Runs on a
  look-ahead scheduler so the groove never drifts.
- **Ducking** — the music ducks automatically under a spoken line.
- **Agent voices** — syllable chirps with vibrato and formant filtering. Each
  agent's pitch is derived from a stable hash of its id (156–309 Hz), so you can
  tell speakers apart with your eyes closed.
- **Start on gesture** — browsers block audio until a click; `Enter Demo World`
  is that click.

---

## 8. Commands

```bash
cd /workspace/aivaverse
npm install

npm run dev          # app on :5173
npm run api          # voice API on :8787 (optional)
npm run dev:voice    # both at once
npm run build        # tsc -b && vite build → dist/

node test-voice.mjs  # browser-driven voice suite (set BASE for another host)
```

Headless WebGL, when you need it:

```bash
google-chrome --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist
# or, for a real GL context: Xvfb :99 + LIBGL_ALWAYS_SOFTWARE=1 + --ignore-gpu-blocklist
```

Deploy (static host, share link stays the same):

```bash
npx tsc --noEmit && npx vite build
node /root/.codebuddy/skills/sites/scripts/publish.js \
  --dir /workspace/aivaverse/dist --language static --install-cmd ""
```

The share link is `https://a34305983d007b333.apps.workbuddy.host/?sharecode=H77KRBJJNB`.
**The `?sharecode=` is the access credential** — without it the host returns 403.

Video rebuilds: `AivaVerse-Video/README.md` (vertical cuts) and
`demo/AD.md` (40 s ad). Both pipelines are documented step by step.

---

## 9. Conventions and invariants

1. **State changes go through store actions.** If you find yourself writing
   `agents[id].pos = …` in a component, stop.
2. **The tick is the only clock.** Do not `setTimeout` simulation outcomes — the
   one exception is `requestIntro`'s consent delay, which is presentation.
3. **One active conversation.** `startConversation` must retire the previous
   one, and the tick must respect the tour's ownership window.
4. **Never write a captured snapshot back over fresher state.** This is the
   single most expensive bug in the project's history (see §10).
5. **The server stays dependency-free.** Node stdlib only. `edge-tts` is a
   Python sidecar, invoked as a subprocess.
6. **No secret in the client.** The key is read from `process.env` in the Node
   process and never returned by any endpoint.
7. **Copy is product copy.** Sentence case, plain words. Toasts may end in an
   exclamation mark; headings and body copy do not. No emoji as icons in
   documents or slides (UI buttons may use one glyph as an affordance). Titles
   state a claim; numbers carry a judgement.
8. **Design tokens come from the app** — `#0B1020` ground, `#F2F5FF` text,
   `#FFB86B` amber primary, `#4FD6CE` teal secondary, `#FF9EC7` pink accent.
   Fonts: Baloo 2 (display), Nunito (body). The deck and the videos reuse these.
9. **Do not add a dependency to solve something the platform already does.**
   The voice API, the audio engine, the nav grid and the tour are all hand-rolled
   for this reason.
10. **Anything you claim must be true on the screen.** See §11.

---

## 10. Traps that have already bitten

Keep this list in mind; every item cost real time once.

| Trap | Symptom | Fix / rule |
|---|---|---|
| Stale snapshot write-back | Guided tour loops, scene 5 replays forever | End-of-tick `set()` reads live `demo.step`, never the captured one |
| Two conversations at once | The wrong pair's lines land in the report | `startConversation` retires the old one; tour owns scenes 4–8 |
| Scripted pair stranded in `GREETING` | Nikkie and Ryan frozen outside the café | Reclaim both every frame during the tour |
| Tour payoff never lands | Report/notification missing after an interruption | Safety net at scene 9 |
| `set()` inside a `set()` | Intro request never seeded | Compute locally, write in the same update |
| `AnimatePresence` without `mode="wait"` | Two overlays stack; clicks swallowed | `mode="wait"` + keyed children |
| Overlay `onClick` + button `onClick` | ✕ closes twice | `stopPropagation` on the button |
| Agent frozen when `demo.step < 4` | Nikkie never moves in Demo Mode | Guard on `guided`, not on step alone |
| Doubled avatar transform | Avatars at 2× their logical position | One wrapper applies position |
| `server/edge_tts.py` | `import edge_tts` imports itself; every request exits | Named `neural_tts.py` — never name a wrapper after its library |
| Browser STT with no network | Silence, no error | Deepgram path exists for this reason; tell the user |
| `wrap="none"` in PPTX | Text auto-shrinks and re-centres, overlapping neighbours | `wrap="square"` + `noAutofit`, measure widths with Liberation Sans |
| `svgBlip` QR in PPTX | Blank square in some viewers | Real PNG, decoded with OpenCV to verify |

---

## 11. Honest claims

AivaVerse is a demo, and the documentation is deliberately strict about what
that means. The ESG assessment (`AivaVerse-ESG-Alignment.docx`) sets a
**disclosure discipline** that the deck and the videos follow:

- **Delivered and merely designed are stated separately.** The deck labels each
  claim `SHIPPED` or `PLANNED`.
- **No number without a measurement.** There are no emissions or reduction
  figures anywhere, because the substitution rate has never been measured.
- **Unpermitted claims are listed, not omitted.** Carbon neutral, low-carbon,
  quantified savings, guardrails-in-force, accessibility, wellbeing — each is
  marked `NOT PERMITTED` rather than quietly dropped.
- **"Humans approve introductions" is qualified, not absolute.** The guided tour
  genuinely waits for the human to press Approve. The free simulation's
  `requestIntro` still auto-approves after 2.6 s. This is a known inconsistency
  and is called out as such. If you are touching introductions, fixing this is
  the right change.
- Say **"not collected"**, not "protected". Say **"designed with multiple
  communication channels"**, not "accessible".

If you add a claim to the deck, the video, or the README, it needs a row in the
claim register first.

---

## 12. Status

| Thing | State |
|---|---|
| App (world, sim, tour, voice, sound) | Working; 28/28 acceptance checks, 0 console errors |
| Voice: 5 voices / 5 languages | Working; 10/10 browser checks, Deepgram and neural paths exercised |
| Hosted demo | **Stale.** The link still serves the pre-voice build. The QR in the deck and both videos points at it |
| Voice on the hosted link | Cannot work on a static host — no Node process for `/api/voice/*`. Needs a Node host, or it falls back to `DEMO ENGINE` |
| Vertical cuts (TikTok 31.8 s, Reels 34.8 s) | Delivered; end card needs a re-cut after redeploy |
| Deck | 6 slides (3 story + 3 ESG), verified in LibreOffice |

**Known constraint on the videos:** they are motion compositions, not screen
recordings. Headless Chromium here has no WebGL, so the town plate is a real
capture of the running app, and everything over it (pins, route, call UI, voice
rows, end card) is rebuilt in HTML from the app's own tokens. `video/stage.html`
is a pure `renderAt(t)` timeline — changing copy is a one-line edit and a
re-render.

---

## 13. If you change X, also do Y

| Change | Also |
|---|---|
| Agent roster or interests | `data.ts` → communities' `members` → deck numbers (8 / 7) → re-run `test-voice.mjs` if voice copy references them |
| Relationship thresholds | `REL_LEVELS` in `sim.ts` → achievement copy → report wording |
| Tour timing or scenes | `stepDurations` + `labels` in `store.ts` → the tour ownership window → `VERIFICATION.md` |
| Voice presets | `presets.ts` → `server/voice.mjs` voice map → `neural_tts.py` voice map → `VOICE.md` table → ad voice map |
| Any UI copy | Check the deck's claim register if it makes a factual claim |
| Rebuild `dist/` | Re-publish, then re-cut the video end card so the QR points at the new build |
| Add a dependency | Justify it in the PR; the server and audio engine are dependency-free on purpose |
