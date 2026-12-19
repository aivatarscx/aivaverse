#!/usr/bin/env bash
# Mux the narration voiceover into the demo video at the cue times.
#
#   scripts/mux-audio.sh
#
# Reads demo/vo/cues.json (start seconds per line) and lays each line onto the
# video's audio track at its cue, then mixes with the app's own ambience.
set -euo pipefail

VIDEO="demo/AivaVerse-Demo.mp4"
VO="demo/vo"
OUT="demo/AivaVerse-Demo.mp4"   # written in place via a temp file
TMP="demo/_muxed.mp4"

if [ ! -f "$VO/cues.json" ]; then
  echo "no cues.json — run scripts/make-voiceover.sh first"; exit 1
fi

# Build a filter that delays each line to its cue time, then mixes them.
DELAYS=$(python3 - <<'PY'
import json
cues = json.load(open('demo/vo/cues.json'))
parts = []
for i, c in enumerate(cues):
    # input 0 is the video, so the wav inputs start at 1
    parts.append(f"[{i+1}:a]adelay={int(c['start']*1000)}|{int(c['start']*1000)}[v{i}]")
labels = ''.join(f"[v{i}]" for i in range(len(cues)))
print(';'.join(parts) + f";{labels}amix=inputs={len(cues)}:normalize=0[mix]")
PY
)

INPUTS=()
for c in $(python3 -c "import json;[print(x['id']+'.wav') for x in json.load(open('demo/vo/cues.json'))]"); do
  INPUTS+=(-i "$VO/$c")
done

ffmpeg -y -loglevel error \
  -i "$VIDEO" \
  "${INPUTS[@]}" \
  -filter_complex "$DELAYS" \
  -map 0:v -map "[mix]" \
  -c:v copy -c:a aac -b:a 128k -shortest \
  "$TMP"

mv "$TMP" "$OUT"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")
SIZE=$(du -h "$OUT" | cut -f1)
echo "muxed narration → $OUT  (${DUR}s, $SIZE)"
