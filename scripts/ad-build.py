#!/usr/bin/env python3
"""
Builds the AivaVerse advertisement.

Per scene: slow push-in/out (Ken Burns), a light grade and vignette, and a
typographic line timed to the voiceover. Scenes are encoded individually and
concatenated, then the VO and music are mixed in.

    python3 scripts/ad-build.py

Output: demo/ad/AivaVerse-Ad.mp4
"""
import json
import os
import shutil
import subprocess
import sys

W, H, FPS = 1600, 1000, 30
AD = "demo/ad"
SHOTS = f"{AD}/shots"
BUILD = f"{AD}/build"
FONT_BOLD = "demo/fonts/Poppins-Bold.ttf"
FONT_SEMI = "demo/fonts/Poppins-SemiBold.ttf"
OUT = f"{AD}/AivaVerse-Ad.mp4"

os.makedirs(BUILD, exist_ok=True)

cues = {c["id"]: c for c in json.load(open(f"{AD}/vo/cues.json"))}

# (scene, source dirs, duration, text, text style)
# Durations are the picture cut; the VO is laid on afterwards at these cues.
SCENES = [
    ("s1", ["s1"], 6.6, "Ask. Answer. Repeat.", "lower"),
    ("s2", ["s2"], 3.7, "What if it had a life of its own?", "lower"),
    ("s3", ["s3"], 7.7, "A town where AI agents make friends", "lower"),
    ("s4", ["s4a", "s4b", "s4c"], 10.0, "5 voices. 5 languages.", "lower"),
    ("s5", ["s5"], 6.8, "It brings back what it found.", "lower"),
    ("s6", ["s6"], 5.7, None, "brand"),
]

# Ken Burns per scene: (zoom_start, zoom_end)
ZOOM = {"s1": (1.00, 1.10), "s2": (1.06, 1.14), "s3": (1.12, 1.02),
        "s4": (1.00, 1.08), "s5": (1.00, 1.10), "s6": (1.10, 1.00)}


def merge_sources(name: str, dirs: list[str]) -> str:
    """Flatten several shot folders into one numbered sequence."""
    dst = f"{BUILD}/{name}_src"
    os.makedirs(dst, exist_ok=True)
    for f in os.listdir(dst):
        os.remove(os.path.join(dst, f))
    n = 0
    for d in dirs:
        files = sorted(os.listdir(f"{SHOTS}/{d}"))
        for f in files:
            shutil.copyfile(f"{SHOTS}/{d}/{f}", f"{dst}/f{n:04d}.png")
            n += 1
    return dst


def fade(dur: float) -> str:
    """Alpha ramp: 0.45s in, hold, 0.45s out ending 0.5s before the cut."""
    return (
        f"if(lt(t,0.45),t/0.45,"
        f"if(lt(t,{dur-0.95:.2f}),1,"
        f"max(0,({dur-0.50:.2f}-t)/0.45)))"
    )


def build_scene(name: str, dirs: list[str], dur: float, text: str | None, style: str) -> str:
    src = merge_sources(name, dirs)
    z0, z1 = ZOOM[name]
    frames = max(2, round(dur * FPS))
    # zoompan's z accumulates per output frame (d=1 keeps 1:1 with input).
    zexpr = f"{z0}+({z1}-{z0})*on/{frames}"
    # Work at 2x then downsample: keeps the push-in from shimmering.
    chain = [
        f"scale={W*2}:{H*2}:flags=lanczos",
        f"zoompan=z='{zexpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}",
        # eq is absent from this ffmpeg build; curves gives the same gentle lift.
        "curves=preset=increase_contrast",
        "hue=s=1.10",
        "vignette=PI/5.5",
    ]
    if text:
        if style == "brand":
            pass
        else:
            chain.append(
                f"drawtext=fontfile={FONT_BOLD}:text='{text}':"
                f"fontcolor=white:fontsize=46:"
                f"box=1:boxcolor=black@0.55:boxborderw=18:"
                f"shadowcolor=black@0.4:shadowx=0:shadowy=2:"
                f"x=(w-text_w)/2:y=h-235:"
                f"alpha='{fade(dur)}'"
            )
    if style == "brand":
        # Two-line brand lockup, centred.
        # End card: dim the whole frame so the brand owns it.
        chain.append("drawbox=x=0:y=0:w=iw:h=ih:color=black@0.45:t=fill")
        chain.append(
            f"drawtext=fontfile={FONT_BOLD}:text='AivaVerse':"
            f"fontcolor=white:fontsize=118:"
            f"shadowcolor=black@0.6:shadowx=0:shadowy=5:"
            f"x=(w-text_w)/2:y=(h-text_h)/2-90:"
            f"alpha='{fade(dur)}'"
        )
        chain.append(
            f"drawtext=fontfile={FONT_SEMI}:text='Your agent is already out there':"
            f"fontcolor=0xFFE3F0:fontsize=40:"
            f"shadowcolor=black@0.6:shadowx=0:shadowy=3:"
            f"x=(w-text_w)/2:y=(h-text_h)/2+40:"
            f"alpha='{fade(dur)}'"
        )

    vf = ",".join(chain)
    if name == "s6":
        # Hold the last frame so the ad lands instead of stopping dead.
        vf += ",tpad=stop_mode=clone:stop_duration=1.0"

    out = f"{BUILD}/{name}.mp4"
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", str(FPS), "-i", f"{src}/f%04d.png",
        "-vf", vf,
        "-t", f"{dur}",
        "-c:v", "libopenh264", "-b:v", "4M", "-maxrate", "6M", "-bufsize", "8M",
        "-pix_fmt", "yuv420p", "-r", str(FPS), "-an",
        out,
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(f"  FAILED {name}\n{r.stderr[-900:]}", file=sys.stderr)
        raise SystemExit(1)
    print(f"  {name}  {dur}s  {'/'.join(dirs)}")
    return out


print("building scenes")
clips = [build_scene(n, d, dur, t, st) for n, d, dur, t, st in SCENES]

# --- concatenate ---
print("concatenating")
listfile = f"{BUILD}/concat.txt"
with open(listfile, "w") as f:
    for c in clips:
        f.write(f"file '{os.path.abspath(c)}'\n")
body = f"{BUILD}/body.mp4"
r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                    "-i", listfile, "-c", "copy", body], capture_output=True, text=True)
if r.returncode != 0:
    print(r.stderr[-900:], file=sys.stderr)
    raise SystemExit(1)

body_dur = float(subprocess.check_output(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", body]).decode())
print(f"  body {body_dur:.2f}s")

# --- audio: VO at cues + music bed ---
print("mixing audio")
STARTS = {"01": 1.0, "02": 7.6, "03": 11.3, "04": 18.6, "05": 29.0, "06": 35.8}
inputs = ["-i", body]
filters = []
for i, cid in enumerate(sorted(STARTS)):
    inputs += ["-i", f"{AD}/vo/{cid}.mp3"]
    ms = int(STARTS[cid] * 1000)
    filters.append(f"[{i+1}:a]aresample=48000,adelay={ms}|{ms},volume=1.4[v{i}]")
inputs += ["-i", f"{AD}/music.wav"]
music_idx = len(STARTS) + 1

# Music sits well under the read, then a gentle overall limiter.
# Music sits a fixed ~13 dB under the read. Fixed gains (no loudnorm) keep the
# balance predictable and the voice always on top.
filters.append(f"[{music_idx}:a]aresample=48000,volume=0.65,afade=t=in:st=0:d=1.5,"
               f"afade=t=out:st={body_dur-2.5:.2f}:d=2.5[mus]")
mix_in = "".join(f"[v{i}]" for i in range(len(STARTS)))
filters.append(f"{mix_in}[mus]amix=inputs={len(STARTS)+1}:normalize=0:dropout_transition=0[mix]")
filters.append("[mix]alimiter=limit=0.89,volume=0.92[aout]")

graph = ";".join(filters)
cmd = ["ffmpeg", "-y", "-loglevel", "error", *inputs,
       "-filter_complex", graph,
       "-map", "0:v", "-map", "[aout]",
       "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
       "-shortest", OUT]
r = subprocess.run(cmd, capture_output=True, text=True)
if r.returncode != 0:
    print(r.stderr[-1200:], file=sys.stderr)
    raise SystemExit(1)

info = subprocess.check_output(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration,size", "-of", "default=nw=1", OUT]).decode()
print(f"\n{OUT}\n{info}")
