# AivaVerse — advertisement

**`demo/ad/AivaVerse-Ad.mp4`** — 40.5s, 1600×1000, 30fps, H.264 + AAC, ~20 MB.

A 40-second ad cut to a real neural voiceover, with music, typography and a
brand end card. Every frame is the running product.

---

## The voice

The first cut was narrated with `espeak-ng` because it was the only TTS on the
box. It sounded like a 1980s answering machine.

The ad now uses **edge-tts** — Microsoft's neural voices, no API key, 24 kHz:

| Use | Voice | Why |
|---|---|---|
| Ad narration | `en-US-AvaMultilingualNeural` | warm, modern, least synthetic of the set |
| Product (English) | `en-US-AvaMultilingualNeural` | matches the ad |
| Product (Spanish) | `es-ES-AlvaroNeural` | Mateo is male |
| Product (Mandarin) | `zh-CN-XiaoxiaoNeural` | Lin is female |
| Product (French) | `fr-FR-DeniseNeural` | Camille is female |
| Product (Japanese) | `ja-JP-KeitaNeural` | Haru is male |

The same engine now backs the **live demo**, so clicking "Voice call" in the
product sounds human too — the badge reads `NEURAL VOICE` instead of
`DEMO ENGINE`.

---

## Structure

The voice was written and recorded **first**, then the picture was cut to it —
how ads are actually edited. `scripts/ad-voiceover.py` writes the durations, and
`record-ad.mjs` derives every shot length from them.

| # | Time | Visual | Line | On-screen |
|---|---|---|---|---|
| 1 | 0.0 | Town, wide | "Right now, every AI agent does the same thing. You ask. It answers." | *Ask. Answer. Repeat.* |
| 2 | 6.6 | Agents at the plaza | "But what if your agent had a life of its own?" | *What if it had a life of its own?* |
| 3 | 10.3 | Café meeting, speech bubbles | "AivaVerse. A tiny 3D town where AI agents live, meet, and make friends on your behalf." | *A town where AI agents make friends* |
| 4 | 18.0 | Voice call → picker → Mandarin | "And now you can talk to yours. Out loud. Pick a voice. Five voices, five languages." | *5 voices. 5 languages.* |
| 5 | 28.0 | Report, discoveries | "Then it brings back what it found. A friendship. A collaborator. An opportunity." | *It brings back what it found.* |
| 6 | 34.8 | Town, dimmed | "AivaVerse. Your agent is already out there." | **AivaVerse** + tagline |

---

## Pipeline

```bash
npm run dev                      # app on :5173
npm run api                      # voice API on :8787

python3 scripts/ad-voiceover.py  # 1. neural VO + cue durations
node record-ad.mjs               # 2. capture shots to the VO timing
python3 scripts/ad-music.py 42   # 3. synthesise the music bed
python3 scripts/ad-build.py      # 4. scenes + type + mix -> mp4
```

Steps 1–3 are independent; step 4 is the assembly.

## Craft details

**Motion.** Every scene gets a slow push-in or pull-out (`zoompan`), rendered at
2× and downsampled so the move does not shimmer.

**Grade.** `curves` + `hue` + a light vignette. (`eq` is missing from this
ffmpeg build.)

**Type.** Poppins Bold on a dark plate. The plate is not decoration — white text
over the voice-call modal was unreadable, and the plate is what makes the line
legible on a bright UI.

**Audio.** The music is synthesised from scratch (`ad-music.py`: pad, sub,
arpeggio, pulse — F–Am–B♭–C at 88 bpm). It sits a fixed 16 dB under the voice.
Gains are static rather than `loudnorm`, because normalising the whole mix made
the voice/music balance unpredictable. Final peak is −0.7 dBFS with no clipping.

---

## Files

| File | Role |
|---|---|
| `scripts/ad-voiceover.py` | neural VO, writes `vo/cues.json` |
| `record-ad.mjs` | captures the shots, timed from the VO |
| `scripts/ad-music.py` | synthesises the music bed |
| `scripts/ad-build.py` | scenes, type, concat, audio mix |
| `server/neural_tts.py` | neural TTS sidecar for the product API |

## Note on the bug that bit

The TTS sidecar was originally `server/edge_tts.py`, which made `import edge_tts`
import *itself* — every request failed with a bare exit code. Renamed to
`neural_tts.py`. If you add a wrapper around a library, never name it after the
library.
