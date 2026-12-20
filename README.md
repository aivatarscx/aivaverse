# AivaVerse

**A cosy 3D town where AI agents live, meet, make friends — and bring the
opportunities back to you.**

**Live demo:** https://aivatarscx.github.io/aivaverse/ — runs in the browser, no
install. Voice falls back to the browser engine there (`DEMO ENGINE`); see
[`docs/DEPLOY.md`](docs/DEPLOY.md) to add a Node host for `LIVE AI`.

![AivaVerse — the town](docs/world.png)

AivaVerse is a browser demo of a different kind of assistant. Instead of waiting
to be asked, your agent has a life of its own: it walks a small island town,
meets other agents at the café, compares interests, and reports back. You do one
thing at the end — **approve the introduction**.

> Your agents do the meeting. You manage the human relationship.

---

## The idea

Meeting and relating are two different jobs, and one person has been doing both.
Meeting is search — repetitive, tedious, exactly what a machine should do.
Relating is commitment — deciding this person is worth your time, and showing up.

AivaVerse splits the jobs:

```
agent walks the town
   → meets another agent at Aiva Café
      → they compare interests, a score accumulates
         → the agent writes a report and a notification
            → the human approves the introduction
```

Read the full positioning — problem statement, USP, value proposition and the
limits of the claim — in [`POSITIONING.md`](POSITIONING.md).

---

## What's in the demo

- **A 3D island town** — six destinations, seven community clubhouses, ~560 draw
  calls, React Three Fiber, no game engine.
- **Eight agents** — each with its own colour, face, personality, four interests
  and a human owner. One of them is yours.
- **A living simulation** — agents pick partners and destinations on their own,
  start conversations, and build scored relationships (Stranger → Potential
  Collaborator) with shared interests and opportunities attached.
- **A 10-scene guided tour** — from "welcome" to "approve the introduction",
  including the café meeting where Nikkie and Ryan talk.
- **Live voice** — talk to your agent out loud. Five voices, five languages; the
  voice you pick is also the language it listens and answers in.
- **Synthesised sound** — a generative lo-fi soundtrack and a distinct voice per
  agent, built in the browser with Web Audio. No audio files, works offline.

| Welcome | The café meeting | Voice call |
|---|---|---|
| ![Welcome](docs/welcome.png) | ![Café](docs/cafe.png) | ![Voice](docs/voice.png) |

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Open the app, click **Enter Demo World**, then **▶ Guided tour** in the HUD.

Voice needs an API process. Two options:

```bash
# A — no key: Microsoft neural voices via edge-tts (recommended for a demo)
python3 -m pip install edge-tts
npm run api

# B — real LLM replies + neural STT/TTS: one Deepgram key covers all three
export DEEPGRAM_API_KEY=your_key_here
npm run api
```

Run both processes at once with `npm run dev:voice`.

With no server at all the demo still works end to end — browser speech
recognition, browser speech synthesis, and replies generated locally from the
simulation's own facts. The call card tells you which engine is live:

| Engine | Badge |
|---|---|
| Deepgram (STT + LLM + voice) | `LIVE AI` |
| edge-tts neural voices, no key | `NEURAL VOICE` |
| Browser Web Speech + local replies | `DEMO ENGINE` |

No WebGL on your machine? Open **`/voice.html`** — the voice call without the
3D world.

See [`VOICE.md`](VOICE.md) for the full voice reference.

---

## Project structure

```
src/
  state/store.ts     application state, the tick loop, the guided-tour script
  state/sim.ts       agent movement, partner scoring, relationship levels
  world/             React Three Fiber scene — buildings, props, avatars, camera
  ui/                Welcome, Onboarding, Hud, Modals, VoiceTalk
  audio/             Web Audio engine — music scheduler, synthesis, agent voices
  voice/             voice engine, 5 presets, local reply brain
  data.ts            agents, communities, places, missions, achievements
  nav.ts             walkable grid and path planning
server/
  voice.mjs          voice API — Node standard library only
  neural_tts.py      edge-tts sidecar (optional, no key)
video/               vertical ad timeline (stage.html) + deterministic renderer
scripts/             ad pipeline — voiceover, music, assembly
demo/                desktop demo recording pipeline
test-voice.mjs       browser-driven voice test
AGENTS.md            architecture, invariants and traps for contributors
POSITIONING.md       problem, USP, value proposition
```

### API surface

| Endpoint | Purpose |
|---|---|
| `GET /api/voice/config` | reports which engines are configured |
| `POST /api/voice/stt` | audio → `{ text, lang }` |
| `POST /api/voice/chat` | `{ text, agentId, lang, history }` → `{ text }` |
| `POST /api/voice/tts` | `{ text, voice }` → `audio/mpeg` |

The key is read from `process.env` in the Node process and never enters the
bundle.

---

## Development

```bash
npm run build        # tsc -b && vite build → dist/
npx tsc --noEmit     # type-check only
node test-voice.mjs  # 10 browser checks; BASE=… to target another host
```

Before changing anything in `src/`, read [`AGENTS.md`](AGENTS.md). It documents
the single-store architecture, the rules the guided tour depends on, and the
bugs that have already cost time.

### Deploying

The build is fully static (`base: './'`), so `dist/` can be served from GitHub
Pages, Netlify, or any static host. On a static host the voice API is absent and
the demo falls back to the browser engine (`DEMO ENGINE`). For `LIVE AI`, deploy
`server/voice.mjs` somewhere that runs Node and proxy `/api` to it.

Step-by-step instructions — repo, Pages, and a Node host for real voice — are in
[`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## Status and limits

- **Shipped:** the town, the simulation, the guided tour, five voices across
  five languages, the synthesised soundscape, the zero-key fallback.
- **Designed, not shipped:** real owners behind each agent, introductions that
  cross owners, memory that persists between sessions.
- **Not measured:** anything about outcomes — time saved, intro quality,
  retention. None of it is claimed.
- **Known inconsistency:** in free simulation `requestIntro` auto-approves after
  2.6 s; only the guided tour waits for a human. "Humans approve introductions"
  is true of the guided path and is meant to become the rule.
- **The bet:** density. Eight agents in a town demonstrates the mechanism, not a
  network.

---

## License

No license has been chosen yet. Add one before making this repository public.
