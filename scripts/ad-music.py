#!/usr/bin/env python3
"""
Synthesises the music bed for the AivaVerse ad.

No sample library on the box, so the track is built from scratch with numpy:
a warm pad, a soft sub, a shimmering arpeggio and a gentle pulse. It is mixed
low and ducked under the voiceover — it should support the read, not compete.

    python3 scripts/ad-music.py [seconds]
"""
import sys
import wave

import numpy as np

SR = 48000
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 42.0
BPM = 88.0
BAR = 4 * 60 / BPM


def note(name: str) -> float:
    """Equal-temperament frequency for a note like 'F3'."""
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5,
             "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    pitch, octave = name[:-1], int(name[-1])
    semis = names[pitch] + (octave - 4) * 12 - 9  # relative to A4
    return 440.0 * 2 ** (semis / 12)


# F - Am - Bb - C : warm, hopeful, resolves upward.
CHORDS = [
    ["F3", "A3", "C4", "F4"],
    ["A2", "C4", "E4", "A4"],
    ["A#2", "D4", "F4", "A#4"],
    ["C3", "E4", "G4", "C5"],
]

t = np.arange(int(SR * DUR)) / SR


def one_pole_lp(x: np.ndarray, cutoff: float) -> np.ndarray:
    """Cheap one-pole lowpass — smooths the saw edges into a pad."""
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = a * acc + (1 - a) * x[i]
        y[i] = acc
    return y


def adsr(n: int, attack: float, decay: float, sustain: float, release: float) -> np.ndarray:
    a = int(attack * SR)
    d = int(decay * SR)
    r = int(release * SR)
    s = max(0, n - a - d - r)
    return np.concatenate([
        np.linspace(0, 1, a, endpoint=False),
        np.linspace(1, sustain, d, endpoint=False),
        np.full(s, sustain),
        np.linspace(sustain, 0, r),
    ])[:n]


pad = np.zeros(len(t))
sub = np.zeros(len(t))
shimmer = np.zeros(len(t))
pulse = np.zeros(len(t))

chord_len = BAR * 2
n_chords = int(np.ceil(DUR / chord_len))

for ci in range(n_chords):
    chord = CHORDS[ci % len(CHORDS)]
    start = ci * chord_len
    n = int(chord_len * SR)
    i0 = int(start * SR)
    i1 = min(len(t), i0 + n)
    if i1 <= i0:
        break
    seg = i1 - i0
    env = adsr(seg, 0.9, 0.5, 0.75, 1.2)

    # Pad: two slightly detuned voices per note for width.
    for k, nm in enumerate(chord):
        f = note(nm)
        amp = 0.16 / (1 + 0.35 * k)
        for det in (-0.12, 0.12):
            pad[i0:i1] += amp * env * np.sin(2 * np.pi * (f + det) * t[i0:i1])

    # Sub: root an octave down.
    fr = note(chord[0]) / 2
    sub[i0:i1] += 0.22 * env * np.sin(2 * np.pi * fr * t[i0:i1])

    # Shimmer: arpeggiate the chord two octaves up, quiet and short.
    steps = int(chord_len / (BAR / 2))
    for s in range(steps):
        ni = s % len(chord)
        f = note(chord[ni]) * 4
        s0 = i0 + int(s * (BAR / 2) * SR)
        ln = int(0.55 * SR)
        s1 = min(len(t), s0 + ln)
        if s1 <= s0:
            continue
        e = np.exp(-np.linspace(0, 5, s1 - s0))
        shimmer[s0:s1] += 0.055 * e * np.sin(2 * np.pi * f * t[s0:s1])

# Gentle pulse on beats 1 and 3, felt more than heard.
beat = 60 / BPM
for b in range(int(DUR / beat)):
    if b % 4 not in (0, 2):
        continue
    s0 = int(b * beat * SR)
    ln = int(0.22 * SR)
    s1 = min(len(t), s0 + ln)
    if s1 <= s0:
        continue
    e = np.exp(-np.linspace(0, 9, s1 - s0))
    pulse[s0:s1] += 0.10 * e * np.sin(2 * np.pi * 52 * t[s0:s1])

pad = one_pole_lp(pad, 1600)
shimmer = one_pole_lp(shimmer, 6000)

mix = pad * 0.9 + sub * 0.8 + shimmer * 0.7 + pulse * 0.5

# Global envelope: fade in over 2s, out over the last 3.5s.
g = np.ones(len(t))
fi = int(2.0 * SR)
g[:fi] = np.linspace(0, 1, fi)
fo = int(3.5 * SR)
g[-fo:] = np.linspace(1, 0, fo)
mix *= g

# Normalise to a bed level: peaks at -9 dBFS, then ducked further in the mix.
mix = mix / max(np.abs(mix).max(), 1e-9) * 0.35

# Stereo: tiny delay on the right for width.
delay = int(0.011 * SR)
left = mix
right = np.concatenate([np.zeros(delay), mix[:-delay]]) * 0.97
stereo = np.stack([left, right], axis=1)

pcm = (np.clip(stereo, -1, 1) * 32767).astype("<i2")
with wave.open("demo/ad/music.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())

print(f"wrote demo/ad/music.wav  {DUR}s  {len(pcm)} frames")
