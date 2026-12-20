# AivaVerse — Live MVP Deployment

## The live link

**https://a34305983d007b333.apps.workbuddy.host/?sharecode=H77KRBJJNB**

Share the **entire** URL including the `?sharecode=H77KRBJJNB` part. Without it the
host returns `403` — the sharecode is the access credential, not an internal detail.

## What was published

| Item | Value |
|---|---|
| Source | `/workspace/aivaverse` (React 18 + TypeScript + Vite + React Three Fiber) |
| Published artefact | `/workspace/aivaverse/dist` — static production build |
| Bundle | `index-D27xQU2K.js` 1,349 kB (392 kB gzip) · CSS 16.6 kB |
| Hosting | WorkBuddy Apps static host |
| Status | `verified: true` |

The published directory is the **built output**, not the source tree — the browser
downloads a pre-bundled app, so the demo needs no build step and no backend.

## Sound & voices

Music and agent voices are **synthesised in the browser with the Web Audio API** —
there are no audio files to download. The whole soundscape costs ~12 kB of extra
bundle and works completely offline.

**Music** — a generative lo-fi loop: warm detuned pad, round sine bass, an FM
electric-piano melody over an Fmaj9 → Am7 → Dm9 → Bbmaj7 progression, plus a
brush/kick/hat percussion bed and a low café-murmour ambience. It runs on a
look-ahead scheduler so the groove never drifts. The music **ducks automatically**
under a spoken line so dialogue always cuts through.

**Agent voices** — every conversation line is spoken aloud as a stream of
syllable chirps with vibrato and formant filtering. Each agent has a permanent,
distinct voice derived from a stable hash of its id:

| Agent | Pitch | Agent | Pitch |
|---|---|---|---|
| iris | 156 Hz | buddy | 229 Hz |
| tara | 163 Hz | dolla | 228 Hz |
| ryan | 177 Hz | aiden | 303 Hz |
| leo | 201 Hz | nikkie | 309 Hz |

Voices span 156–309 Hz with different timbres and speaking rates, so you can tell
two speakers apart without reading the bubbles.

**Controls**
- 🔊 / 🔈 button in the top bar — one click toggles music + voices together.
- ⚙️ Settings → **World** tab → *Soundscape*: separate toggles for the soundtrack
  and agent voices, independent volume sliders, and "Hear Nikkie" / "Hear Ryan"
  preview buttons.
- Clicking **Enter Demo World** starts the soundtrack automatically (browsers
  block audio until a real user gesture).

## Live verification (browser-driven, not screenshots)

Run against the live URL in headful Chromium under Xvfb with SwiftShader software
WebGL, with an AnalyserNode tapped onto the master output to measure real signal:

| Check | Result |
|---|---|
| Landing screen renders (title, bullets, 3 CTA buttons) | PASS |
| 🔊 Music is producing audio | PASS — 50/50 frames active, −19.8 dBFS, peak 0.25 |
| `🎬 Enter Demo World` → 3D world mounts | PASS |
| WebGL context | `WebGL 2.0 (OpenGL ES 3.0 Chromium)` |
| Enter Demo World auto-enables sound + voices | PASS |
| Guided-tour conversation generates and is voiced | PASS — 6 lines, 4 agents |
| Voices add oscillators absent from music-only | PASS — +70 nodes / 12 s |
| All 8 agent voices have distinct pitch | PASS — 8 unique fundamentals |
| Mute fades to silence | PASS — decays to 0.00000 RMS by t+3 s |
| Unmute restores audio | PASS |
| No clipping | PASS — peak 0.25 (< 1.0) |
| 60 s soak: errors / heap | PASS — 0 errors, heap flat |
| AudioContext still running after soak | PASS |
| Uncaught page errors | **0** |
| Console errors | **0** |

## Demo script for presenting

1. Open the share link — land on the welcome screen (8 agents online, three CTAs).
   The **Sound off** chip sits top-right; audio starts automatically on the next
   click because browsers require a user gesture.
2. Click **🎬 Enter Demo World** — camera flies into the island; the soundtrack
   comes up and the activity feed on the right is already ticking.
3. Bottom-left **▶ Guided tour** — a scripted 10-scene narrative starts:
   scene 5 cuts the camera to **Aiva Café**, where Nikkie and Ryan meet and talk.
   You will hear them speak — each agent in its own voice.
4. The tour opens the **Reports** sheet (scene 9) — the agent's discoveries, with
   shared interests.
5. It opens the **Notifications** sheet (scene 10) — Nikkie proposes an introduction.
6. Click **✅ Approve introduction** — toast: *"Introduction approved — your humans
   can now connect."* That is the payoff, with a chime.
7. Optional: bottom-left **Demo** returns to free simulation; **Reset** restores the
   clean baseline.

## Redeploying after a code change

```bash
cd /workspace/aivaverse
npx tsc --noEmit && npx vite build          # regenerate dist/
node /root/.codebuddy/skills/sites/scripts/publish.js \
  --dir /workspace/aivaverse/dist --language static --install-cmd ""
```

The share link stays the same; its contents are replaced. Publishing overwrites the
live version for anyone who already has the link, so confirm the change locally
first.

## Files added for audio

| File | Role |
|---|---|
| `src/audio/engine.ts` | The whole audio system — music scheduler, synthesis, agent voices, reverb, volume control |
| `src/audio/AudioBridge.tsx` | React component that watches the store and drives the engine |
| `src/state/store.ts` | Added `voiceOn`, `musicVolume`, `voiceVolume`, `toggleVoice`, `previewVoice` |
| `src/ui/Welcome.tsx` | "Sound off" chip; starts audio on Enter Demo World |
| `src/ui/Hud.tsx` | Speaker button in the top bar |
| `src/ui/Modals.tsx` | Soundscape panel in Settings → World |

## Notes

- The tunnel URLs used during development (`*.trycloudflare.com`) are ephemeral and
  rotate. The WorkBuddy share link above is the stable one to use.
- WebGL needs a GPU or a software rasteriser. On a normal laptop this is automatic;
  in a headless container use `--use-angle=swiftshader --enable-unsafe-swiftshader`.
- Everything runs client-side. Simulation Mode is fully offline; "Live AI Mode" is
  the only part that would need an API key and a backend.
- Browsers block audio until the first click. The welcome screen's "Enter Demo
  World" is that click, so the soundtrack is running before the tour starts.

