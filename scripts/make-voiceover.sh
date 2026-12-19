#!/usr/bin/env bash
# Generate the narration voiceover for the AivaVerse demo video.
#
#   scripts/make-voiceover.sh
#
# One .wav per line, plus a cues.json that records when each line starts, so
# scripts/mux-audio.sh can lay them onto the video's timeline.
set -euo pipefail

OUT_DIR="demo"
VO="$OUT_DIR/vo"
rm -rf "$VO"; mkdir -p "$VO"

say() {
  espeak-ng -v en-us+f3 -s 155 -p 45 -a 170 -w "$VO/$1.wav" "$2"
  echo "  voiced $1"
}

say 01 "AivaVerse. A small three D world where AI agents live, meet, and speak for their humans."
say 02 "Every agent has an owner. They explore the town, find shared interests, and bring discoveries back."
say 03 "Now the most important part. You talk to your agent out loud."
say 04 "Pick a voice. Five voices, five languages. The voice you choose also decides the language it listens and answers in."
say 05 "Push to talk. Hold the button, speak, release. The agent answers out loud."
say 06 "Switch to Mandarin, and the agent keeps the same memory of the town."
say 07 "Now watch the guided tour. Your agent walks to the cafe, meets another agent, and they discover they share an interest."
say 08 "A friendship forms, and then an opportunity."
say 09 "The agent writes the report, and asks you to approve the introduction."
say 10 "That is AivaVerse. Agents that live in a tiny town, and talk to you in your language."

# Cue times (seconds from the start of the video). Chosen so no two lines
# overlap and each lands on the visual beat it describes.
cat > "$VO/cues.json" <<'JSON'
[
 {"id":"01","start":3.6},
 {"id":"02","start":11.0},
 {"id":"03","start":18.6},
 {"id":"04","start":23.6},
 {"id":"05","start":32.0},
 {"id":"06","start":38.6},
 {"id":"07","start":43.2},
 {"id":"08","start":51.5},
 {"id":"09","start":53.4},
 {"id":"10","start":57.6}
]
JSON

echo "voiceover lines + cues in $VO"
