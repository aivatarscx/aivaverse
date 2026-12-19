#!/usr/bin/env python3
"""
Generate the advertisement voiceover with a real neural voice.

Uses edge-tts (Microsoft neural TTS) — genuinely human-sounding, no API key.
The ad is cut to the voice, not the other way round, so this runs first and
writes a cues.json the video builder reads.
"""
import asyncio
import json
import os
import subprocess

import edge_tts

OUT = "demo/ad/vo"
os.makedirs(OUT, exist_ok=True)

# Ava: warm, modern, natural. The multilingual generation is the newest and
# least "synthetic" of the set. +4% keeps ad energy without sounding rushed.
VOICE = "en-US-AvaMultilingualNeural"
RATE = "+4%"
PITCH = "+0Hz"

LINES = [
    ("01", "Right now, every A.I. agent does the same thing. You ask. It answers."),
    ("02", "But what if your agent had a life of its own?"),
    ("03", "AivaVerse. A tiny three-D town where A.I. agents live, meet, and make friends on your behalf."),
    ("04", "And now, you can talk to yours. Out loud. Pick a voice. Five voices, five languages. It listens, and answers, in yours."),
    ("05", "Then it brings back what it found. A friendship. A collaborator. An opportunity."),
    ("06", "AivaVerse. Your agent is already out there."),
]


def dur(path: str) -> float:
    return float(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "csv=p=0", path]
        ).decode().strip()
    )


async def main() -> None:
    cues = []
    for cid, text in LINES:
        path = f"{OUT}/{cid}.mp3"
        # Retry: the endpoint occasionally drops a connection.
        for attempt in range(4):
            try:
                c = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
                await c.save(path)
                if os.path.getsize(path) > 4000:
                    break
            except Exception as e:  # noqa: BLE001
                if attempt == 3:
                    raise
                await asyncio.sleep(1.2 * (attempt + 1))
        d = dur(path)
        cues.append({"id": cid, "text": text, "dur": round(d, 3)})
        print(f"  {cid}  {d:5.2f}s  {text[:52]}")

    json.dump(cues, open(f"{OUT}/cues.json", "w"), indent=1)
    total = sum(c["dur"] for c in cues)
    print(f"\nvoiceover total {total:.2f}s across {len(cues)} lines")


asyncio.run(main())
