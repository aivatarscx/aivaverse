# AivaVerse — vertical demo video

Two 9:16 cuts of the same demo, built for TikTok and Instagram Reels.

| File | Platform | Length | Notes |
|---|---|---|---|
| `aivaverse-tiktok-1080x1920.mp4` | TikTok | 31.8 s | Faster read; end card holds ~3 s |
| `aivaverse-reels-1080x1920.mp4` | Instagram Reels | 34.8 s | Same body; end card holds ~6 s so the QR can be scanned |
| `cover-vertical.png` | — | — | Poster frame — the agent meeting people in the town |
| `cover-hook.png` | — | — | Frame 0, the hook |

Both: **H.264 High, 1080×1920, 30 fps, yuv420p, AAC 48 kHz stereo, ~1.4 Mbps, ~5.5 MB.**
TikTok's limit is 287 MB in-app / 4 GB on web; Reels is 4 GB. Both are far under.

## The CTA

> **Your agents do the meeting.**
> **You manage the human relationship.**

It closes the film, under the wordmark and above the QR. The hook sets it up:
"Your AI agent has a life you never see."

## What's in it

| Time | Scene |
|---|---|
| 0.0–3.0 | Hook — "Your AI agent has a life you never see." |
| 3.0–7.6 | The town — real capture of the island, slow push-in |
| 7.6–12.6 | **In the world** — Nikkie walks the town and meets three people (Tara, Ryan, Iris). Each meeting pulses the pin, flips the name tag to ✓, and rings a chime. Closes on "Nikkie met 3 people · 1 warm intro". |
| 12.6–20.2 | The call — transcript, live level meter, neural voice audio |
| 20.2–28.8 | Five voices, five languages — Lin (中文), Camille (français), Haru (日本語) each answer aloud |
| 28.8–end | End card — wordmark, CTA, QR to the live demo |

## Audio

Every spoken line is **real neural TTS** (Microsoft Edge voices via `edge-tts`), not a placeholder:

- `en-US-AvaNeural` — Nikkie, English
- `zh-CN-XiaoxiaoNeural` — Lin, Mandarin
- `fr-FR-DeniseNeural` — Camille, French
- `ja-JP-NanamiNeural` — Haru, Japanese

Underneath is a synthesised pad + mallet bed (numpy, 4-chord loop, lowpassed) so the quiet stretches aren't dead air. The three meetings carry a rising three-note marimba chime (C5–E5–G5), and the summary toast gets a two-note confirm — so the beat is audible with the sound on and the screen face-down. Integrated loudness is **−14.3 LUFS**, which is where TikTok and Instagram normalise to.

## How it was made

The 3D town can't render in this sandbox (no WebGL in headless Chromium), so the video is a **motion composition, not a screen recording**:

- The town plate is a **real capture** of the running app, cropped to the café district and upscaled to native size.
- The pins, route, tags, call UI, voice rows and end card are rebuilt in HTML using the app's own design tokens — same fonts (Baloo 2 / Nunito), same colours, same radii, same copy.
- Frames are rendered deterministically: `renderAt(t)` is a pure function of time, so every frame is exact and nothing drops.

```
video/stage.html               the 1080×1920 timeline (scenes, easing, type)
video/render.mjs               steps the timeline, screenshots 954 frames at 1620×2880
video/assets/town-district.png the world plate used in the meeting scene
video/audio/*.mp3              the neural voice lines
video/audio/meet.wav           the meeting chimes
video/audio/master.wav         mixed bed + voice + chimes
video/out/*.mp4                the two encodes
```

Rebuild:

```bash
cd aivaverse
npx vite --host 0.0.0.0 --port 5173 &
node video/render.mjs --platform tiktok --fps 30 --out frames/tiktok
ffmpeg -framerate 30 -i frames/tiktok/f%05d.jpg -i video/audio/tiktok.wav \
  -vf "scale=1080:1920:flags=lanczos,format=yuv420p" \
  -c:v libx264 -preset slow -crf 17 -profile:v high -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest -movflags +faststart out.mp4
```

## Platform notes

- **Safe areas.** All text sits inside x 96–936 and above y 1440, clear of TikTok's right-hand action rail and the bottom caption block. The end card's QR is centred, so it survives either platform's overlay.
- **No clickable links.** TikTok won't let you tap a URL in a video, so the end card uses a QR plus "scan to try the live demo". Put the demo link in the bio as well.
- **Captions.** The video carries burned-in text for the story beats, but the spoken lines are *not* subtitled — if you want platform captions, upload with TikTok's auto-captions on; the English is clean enough to transcribe accurately.
- **The QR points at the currently deployed build**, which does not yet include the voice feature. Re-cut the end card once the site is redeployed, or the scan will land on the older build.
