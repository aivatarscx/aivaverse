# AivaVerse — Verification Report

**Build:** `index-DVT6bpqe.js` · React 18 + TypeScript + Vite + React Three Fiber
**Date:** 8 December 2026

---

## Acceptance suite — 28 / 28 passing, 0 console errors

| # | Check | Result |
|---|---|---|
| 1 | Landing screen renders, product name + feature bullets | PASS |
| 2 | 3D world mounts (`window.__aivaverse` live) | PASS |
| 3 | Scene renders — 560 draw calls, 146,588 tris, 8 textures, 15 programs | PASS |
| 4 | Eight AI avatars | PASS |
| 5 | Agent selectable → profile opens with interests + human owner | PASS |
| 6–10 | Free simulation: feed 5, relationships 6, notification 1, reports 3, mission 1/2 | PASS |
| 11–14 | Reports / Friends / Communities / Missions sheets render | PASS |
| 15 | Notifications panel | PASS |
| 16 | **Guided: café friendship recorded** (`nikkie|ryan`, score 22, opportunity set) | PASS |
| 16b | Relationship carries a collaboration opportunity | PASS |
| 16c | Achievements unlocked: First Friend, Opportunity Hunter, Coffee Buddy | PASS |
| 16d | Report + notification recorded from the scripted conversation | PASS |
| 16e | Intro request seeded `pending` at scene 10 | PASS |
| 17 | Tour advances through all 10 scenes | PASS |
| 18 | Notification carries `relatedAgentId` | PASS |
| 19 | Intro action buttons present | PASS |
| 20 | **Approve introduction → `approved`** | PASS |

## Soak test — 4 min continuous, 0 errors

| Metric | Start | End |
|---|---|---|
| Feed items | 3 | 23 |
| Relationships | 5 | 11 |
| Notifications | 0 | 3 |
| Reports | 0 | 9 |
| Mission progress | 0 | 2 (complete) |
| Achievements | 0 | 3 |

Reset restored the clean baseline: 8 agents, 5 seed relationships, 3 feed items.

---

## Bugs fixed this session

### Guided demo (was completely broken after 20 s of free simulation)

1. **Stale-snapshot overwrite** — `tick()` wrote its captured `demo` snapshot back over state that a deferred `setTimeout` had already advanced, rewinding `demo.step` and replaying scene transitions forever. Now the live value wins when it differs.
2. **Competing conversations** — a free-sim pair opened a chat in the same frame the script started the café meeting, and both played at once (the *other* pair's lines were what landed in the report). `startConversation` now retires the previous conversation, and during scenes 4–8 no other pair may open one.
3. **Scripted pair stranded in `GREETING`** — Nikkie and Ryan could sit frozen outside the café holding a lock they did not own. The script now reclaims them every frame and force-starts the meeting at scene 4 unconditionally.
4. **Payoff never landed** — a safety net at scene 9 records the relationship, opportunity, report, notification and achievements if the conversation was interrupted.
5. **Intro request never seeded** — it read the store's stale `relationships` and wrote through `set()`, which the end-of-tick `set()` then overwrote. Now a local variable, written in the same update.
6. **Scene 10 had no call to action** — the tour now opens the Reports sheet at scene 9 and the Notifications sheet at scene 10, with a **✅ Approve introduction** button and an on-screen hint.

### Modals

7. **Escape did not close the agent profile** — the sheet stayed on screen with `selectedId` cleared.
8. **Two overlays stacked** — `AnimatePresence` mounted the new sheet before the old one unmounted, so the stale overlay intercepted every click. Now `mode="wait"` with keyed children, and the overlay participates in the exit animation.
9. **✕ fired `onClose` twice** — the button click bubbled to the overlay's own `onClick`.
10. **Friends → Profile replaced the sheet** — clicking a Profile button inside Friends left two sheets stacked.

### Simulation

11. **Nikkie permanently frozen in Demo Mode** — the guard skipped simulation while `demo.step < 4`, but `step` only advanced in guided mode.
12. **Notification action button permanently disabled** — the relationship was resolved by matching the *other* agent's name against a title that only ever names our own agent. Added `relatedAgentId`.
13. **Camera focus angles ignored** — `focusOn` angles were never read by the camera rig.
14. **Avatars rendered at 2× their logical position** — a wrapper `position` doubled the transform already applied by `AgentAvatar`.
15. **Avatar faces unreadable** — the visor dome bulged past the eyes; split the smile into its own opaque material, flattened the head on Z, rebuilt the face plate as a flattened dome.

---

## Files changed

| File | Change |
|---|---|
| `src/state/store.ts` | Guided-script ownership, conversation retirement, stale-snapshot guard, `approveIntro`, `guideSheet`, `introRequests` plumbing, `stopGuided` recovery |
| `src/App.tsx` | Sheet open/close on selection change, `guideSheet` handling, keyed `AnimatePresence mode="wait"` |
| `src/ui/shared.tsx` | `Modal` overlay is now a motion element with an exit animation; ✕ no longer double-fires |
| `src/ui/Modals.tsx` | **✅ Approve introduction** button; enabled Request button while pending |
| `src/ui/Hud.tsx` | Guided-tour call-to-action hint on the closing scenes |
| `src/types.ts` | `Notification.relatedAgentId` |
| `src/world/camera.ts`, `src/world/Scene.tsx` | `focusOn` honours `theta` / `phi` / `y` |
| `src/world/World.tsx` | Removed the double position transform |
| `src/world/AgentAvatar.tsx` | Readable face: flattened head, opaque smile, separated cheeks |

---

# Audio & Voice — Session 2

**Live URL:** https://a34305983d007b333.apps.workbuddy.host/?sharecode=H77KRBJJNB
**Bundle:** `index-D27xQU2K.js` 1,349 kB (392 kB gzip) · CSS 16.6 kB

## Approach

Music and agent voices are **synthesised in the browser** with the Web Audio API —
no audio files, no downloads, no CDN. The soundscape added ~12 kB to the bundle.

- **Music** — generative lo-fi loop (detuned pad, sine bass, FM electric piano,
  brush/kick/hat percussion, café-murmour ambience) on a look-ahead scheduler.
  Ducks automatically under speech.
- **Voices** — conversation lines spoken as syllable chirps with vibrato and
  formant filtering. Each agent's voice is derived from a stable hash of its id.

## Acceptance suite — 12 / 12 passing

| # | Check | Result |
|---|---|---|
| 1 | Welcome chip starts as "Sound off" | PASS |
| 2 | Enter Demo World auto-enables sound + voices | PASS |
| 3 | Music producing audio | PASS — 50/50 frames, −19.8 dBFS, peak 0.25 |
| 4 | Guided-tour conversation generated and voiced | PASS — 6 lines, 4 agents |
| 5 | Mute fades to silence | PASS — 0.00000 RMS by t+3 s |
| 6 | Unmute restores audio | PASS |
| 7 | No clipping | PASS — peak 0.25 |
| 8 | All 8 agent voices distinct | PASS — 8 unique fundamentals, 156–309 Hz |
| 9 | 60 s soak: errors | PASS — 0 |
| 10 | 60 s soak: heap stable | PASS |
| 11 | AudioContext alive after soak | PASS |
| 12 | Page / console errors | PASS — 0 / 0 |

Measurement method: an `AnalyserNode` was tapped onto the master output inside the
page, so the numbers above are measured signal, not inference.

## Bugs fixed this session

1. **Enter Demo World started in silence** — the guard checked `audioOn`, but
   `voiceOn` defaults to `true`, so `audioOn` was already true and music never
   switched on. Now gated on `soundOn`.
2. **Welcome chip claimed "Sound on" before anything was audible** — same
   `audioOn` confusion; the chip now reflects music only.
3. **All agents sounded alike** — independent random ranges landed close
   together (spectral centroids differed by only 38 Hz). Replaced with a fixed
   5-band pitch ladder (152–318 Hz) where formant and speaking rate follow the
   band. Every agent is now distinct.
4. **Right panel overlapped the minimap** — pre-existing layout bug found while
   screenshotting; the panel's `max-height` did not reserve space for the
   minimap and zoom row, so the activity feed was unreadable.
5. **Top-bar speaker toggled both layers** — a single click could silence the
   music while leaving voices on; it now toggles both together.

## Files added / changed

| File | Change |
|---|---|
| `src/audio/engine.ts` | **New** — Web Audio engine: music scheduler, synthesis, agent voices, reverb, volume |
| `src/audio/AudioBridge.tsx` | **New** — store → engine bridge, speaks new conversation lines |
| `src/state/store.ts` | `voiceOn`, `musicVolume`, `voiceVolume`, `toggleVoice`, `setMusicVolume`, `setVoiceVolume`, `previewVoice` |
| `src/ui/Welcome.tsx` | "Sound off" chip; audio starts on Enter Demo World |
| `src/ui/Hud.tsx` | Speaker button in the top bar |
| `src/ui/Modals.tsx` | Soundscape panel: toggles, volume sliders, voice previews |
| `src/styles.css` | `.sound-chip`, `.audio-toggle`, `.eq` styles; fixed `.side.right` max-height |
