# Demo video

A real screen recording of AivaVerse — the running app, driven in a browser,
narrated.

**Output:** `demo/AivaVerse-Demo.mp4` — 61s, 1600×1000, 30fps, H.264 + AAC, ~4 MB.

## Why it is recorded this way

The app is WebGL, and headless Chrome in this environment has no GPU. The
recording therefore runs Chrome on a **virtual display** (Xvfb) with Mesa's
software rasteriser (llvmpipe), which gives real OpenGL 4.5:

```bash
Xvfb :99 -screen 0 1600x1000x24 &
DISPLAY=:99 LIBGL_ALWAYS_SOFTWARE=1 google-chrome --ignore-gpu-blocklist ...
```

`--ignore-gpu-blocklist` is the flag that makes Chrome accept the software GL
context. Nothing about the app is mocked — every frame is a genuine render of
the running product.

## Pipeline

```bash
npm run dev            # the app on :5173
npm run api            # the voice API on :8787

node record-demo.mjs       # 1. drive the app, capture frames
bash scripts/make-video.sh # 2. title card + frames + end card -> mp4
bash scripts/make-voiceover.sh  # 3. narrate (espeak-ng) + cue times
bash scripts/mux-audio.sh  # 4. lay the narration onto the timeline
```

Each step is independent — rerun any of them without redoing the others.

## What the script captures

| Beat | What happens |
|---|---|
| 1 | Welcome screen |
| 2 | The 3D town, then an orbit of the camera |
| 3 | Follow my agent — the camera chases it |
| 4 | Live activity feed |
| 5 | **Voice call** — the sheet opens, 5 voices shown |
| 6 | Switching voice: Mateo → Lin → Camille (Spanish, Mandarin, French) |
| 7 | A spoken turn in the call |
| 8 | The 10-scene guided tour, café meeting to approval |
| 9 | Reports, then the friends list |
| 10 | End card |

## Frame pacing

Software rendering makes a screenshot slow (~0.5–2s each), so `hold()` takes
one shot and duplicates it for the requested duration. On-screen timing is then
exact, which is what matters when a voiceover is laid over it.

## Voiceover

`espeak-ng` is used because it is on the box and needs no key. Each line has a
cue time in `demo/vo/cues.json`; `mux-audio.sh` delays each line to its cue
and mixes them. The lines were written to land on the visual beat they
describe — "Pick a voice" sits on the picker, "the agent asks you to approve"
sits on the Notifications panel.

To use a real voice instead, replace the `.wav` files in `demo/vo/` with
recorded audio of the same lines and keep the cue times.

## Encoder note

This ffmpeg build has no `libx264`, so the script encodes with `libopenh264`
(H.264) instead. If you move the script to a machine with `libx264`, swap the
encoder for higher quality:

```bash
-c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p
```
