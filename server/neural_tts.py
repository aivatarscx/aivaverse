#!/usr/bin/env python3
"""
Neural TTS sidecar for the AivaVerse voice API.

Called by server/voice.mjs when no Deepgram key is configured, so the product
speaks with a real neural voice instead of the browser's robotic one.

    python3 server/edge_tts.py <out.mp3> <voice-id> <text>

Voice ids match src/voice/presets.ts. Exits non-zero if the engine is
unavailable, which makes the API fall back to the browser voice.
"""
import asyncio
import sys

try:
    import edge_tts
except ImportError:
    sys.exit(3)

# Product voice id -> Edge neural voice. Matches the gender in presets.ts.
VOICE_MAP = {
    "aurora": "en-US-AvaMultilingualNeural",
    "mateo": "es-ES-AlvaroNeural",
    "lin": "zh-CN-XiaoxiaoNeural",
    "camille": "fr-FR-DeniseNeural",
    "haru": "ja-JP-KeitaNeural",
}


async def main() -> int:
    if len(sys.argv) < 4:
        return 2
    out, voice_id, text = sys.argv[1], sys.argv[2], sys.argv[3]
    voice = VOICE_MAP.get(voice_id, VOICE_MAP["aurora"])
    # Slightly brisker than default: the agent is chatting, not narrating.
    c = edge_tts.Communicate(text, voice, rate="+6%")
    await c.save(out)
    return 0


try:
    sys.exit(asyncio.run(main()))
except Exception:
    sys.exit(4)
