#!/usr/bin/env bash
# Assemble the AivaVerse demo video from the captured frames.
#
#   scripts/make-video.sh [out.mp4]
#
# Renders an opening title card and a closing card as frame sequences, then
# concatenates everything with one ffmpeg filter graph.
set -euo pipefail

OUT_DIR="demo"
FRAMES="$OUT_DIR/frames"
VIDEO="${1:-$OUT_DIR/AivaVerse-Demo.mp4}"
FPS=30
W=1600
H=1000

[ -d "$FRAMES" ] || { echo "no frames in $FRAMES — run record-demo.mjs first"; exit 1; }

COUNT=$(ls "$FRAMES"/f*.png | wc -l)
echo "frames: $COUNT"

# --- title card as a frame sequence ---
TITLE_DIR="$OUT_DIR/_title"
END_DIR="$OUT_DIR/_end"
rm -rf "$TITLE_DIR" "$END_DIR"; mkdir -p "$TITLE_DIR" "$END_DIR"

FF=$(command -v ffmpeg)

$FF -y -loglevel error -f lavfi -i "color=c=0x0B1020:s=${W}x${H}:r=$FPS:d=3" \
  -vf "drawtext=text='AivaVerse':fontcolor=0xFF9EC7:fontsize=104:x=(w-text_w)/2:y=(h-text_h)/2-90,\
drawtext=text='Where AI agents live, meet and speak':fontcolor=0xFFFDF8:fontsize=38:x=(w-text_w)/2:y=(h-text_h)/2+10,\
drawtext=text='A product demo':fontcolor=0x8FD8F5:fontsize=30:x=(w-text_w)/2:y=(h-text_h)/2+80" \
  -frames:v "$((FPS * 3))" "$TITLE_DIR/t%03d.png"

$FF -y -loglevel error -f lavfi -i "color=c=0x0B1020:s=${W}x${H}:r=$FPS:d=4" \
  -vf "drawtext=text='Try it yourself':fontcolor=0xFFFDF8:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2-60,\
drawtext=text='8 agents live in a tiny 3D town':fontcolor=0x8FD8F5:fontsize=34:x=(w-text_w)/2:y=(h-text_h)/2+30" \
  -frames:v "$((FPS * 4))" "$END_DIR/e%03d.png"

TCOUNT=$(ls "$TITLE_DIR"/*.png | wc -l)
ECOUNT=$(ls "$END_DIR"/*.png | wc -l)
echo "title: $TCOUNT  end: $ECOUNT"

# --- hold the last body frame for 2s so the video ends on a beat ---
LAST=$(ls "$FRAMES"/f*.png | tail -1)
HOLD_DIR="$OUT_DIR/_hold"; rm -rf "$HOLD_DIR"; mkdir -p "$HOLD_DIR"
cp "$LAST" "$HOLD_DIR/h%03d.png"
for i in $(seq 2 $((FPS * 2))); do cp "$LAST" "$HOLD_DIR/h$(printf '%03d' $i).png"; done
HCOUNT=$(ls "$HOLD_DIR"/*.png | wc -l)

# --- one concat over four inputs ---
$FF -y -loglevel error \
  -framerate $FPS -i "$TITLE_DIR/t%03d.png" \
  -framerate $FPS -i "$FRAMES/f%04d.png" \
  -framerate $FPS -i "$HOLD_DIR/h%03d.png" \
  -framerate $FPS -i "$END_DIR/e%03d.png" \
  -filter_complex "[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0[out]" \
  -map "[out]" -c:v libopenh264 -b:v 6M -maxrate 8M -bufsize 12M -pix_fmt yuv420p -movflags +faststart \
  "$VIDEO"

rm -rf "$TITLE_DIR" "$END_DIR" "$HOLD_DIR"

DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VIDEO")
SIZE=$(du -h "$VIDEO" | cut -f1)
echo "wrote $VIDEO  (${DUR}s, $SIZE)"
