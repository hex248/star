# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""
Pregenerates the star's voice, one mp3 per line, into public/audio/voice/:
  - components/scene/whisper-lines.json -> NN.mp3: what the star says as it
    is clicked. It breaks down as the star cracks: line N gets damage scaled
    by (N / last line) ** BREAKAGE_CURVE, so "please, no" is a clean whisper
    and "goodbye" is badly broken.
  - components/scene/descent-lines.json -> descent-NN.mp3: what its pieces
    whisper in the descent, all at DESCENT_BREAKAGE (the star has broken).
  - components/scene/ending-lines.json -> ending-NN.mp3: what its heart says
    when found, at ENDING_BREAKAGE (lighter: it's relieved).
Each line has `text` (shown on screen), and optionally `say` (what is spoken,
punctuated for delivery), `speed` (below 1 is slower) and `breakage` (0..1,
overriding its default damage).

The voice is macOS `say -v Whisper`. The damage, in order:
  - stutters: short slices repeated, like a skipping disc
  - dropouts: brief dips in level
  - pitch warble, deepening
  - metallic ring modulation
  - sample-rate reduction and bit-crushing
  - saturation
  - crackle bursts
then a short, dark reverb so it sounds like it is inside the star.

Seeded, so rebuilding gives the same files. Needs macOS (`say`) and ffmpeg.

Run: bun run build:voice [clip names...]   e.g. `bun run build:voice 03 descent-02`
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve

ROOT = Path(__file__).resolve().parent.parent
SCENE = ROOT / "components" / "scene"
OUT_DIR = ROOT / "public" / "audio" / "voice"
# Damage for the descent lines: the star has already broken.
DESCENT_BREAKAGE = 0.55
# Damage for the ending: found, relieved, nearly whole again.
ENDING_BREAKAGE = 0.2

SAMPLE_RATE = 22050
VOICE = "Whisper"
# Words per minute at speed 1.
RATE = 150

# Breakage rises as (line / last line) ** this: above 1 keeps the middle
# lines clearer and saves the worst for the end.
BREAKAGE_CURVE = 1.4

# Damage at full breakage (the last line); each scales with the line.
STUTTER_SLICE = 0.07  # seconds
STUTTER_CHANCE = 0.3  # per slice
STUTTER_REPEATS = 3  # max extra repeats
DROPOUT_SLICE = 0.05
DROPOUT_CHANCE = 0.08
DROPOUT_LEVEL = 0.2  # dimmed, not silenced
WARBLE_HZ = 5.5
WARBLE_MS = 2.5
RING_HZ = 90
RING_MIX = 0.4
DECIMATE = 6  # hold each sample this many times
BITS_MIN = 6  # bit depth at full breakage
DRIVE = 7
CRACKLES = 25

# Applied to every line.
WARBLE_MS_BASE = 0.3
REVERB_SECONDS = 0.6
REVERB_WET = 0.2
PEAK = 0.8


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x**2)) + 1e-9)


def speak(text: str, speed: float) -> np.ndarray:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "say.wav"
        subprocess.run(
            ["say", "-v", VOICE, "-r", str(round(RATE * speed)), "-o", str(wav),
             "--file-format=WAVE", f"--data-format=LEI16@{SAMPLE_RATE}", text],
            check=True,
        )
        x, _ = sf.read(wav)
    return x.astype(np.float64)


def fade_edges(s: np.ndarray, ms: float = 2) -> np.ndarray:
    n = min(len(s) // 2, int(ms / 1000 * SAMPLE_RATE))
    if n > 0:
        ramp = np.linspace(0, 1, n)
        s = s.copy()
        s[:n] *= ramp
        s[-n:] *= ramp[::-1]
    return s


def stutter_and_drop(x: np.ndarray, b: float, rng: np.random.Generator) -> np.ndarray:
    out = []
    slice_n = int(STUTTER_SLICE * SAMPLE_RATE)
    dropped = False
    for start in range(0, len(x), slice_n):
        s = x[start : start + slice_n]
        # Never two in a row, so a short word can't vanish entirely.
        dropped = not dropped and rng.random() < DROPOUT_CHANCE * b
        if dropped:
            out.append(fade_edges(s) * DROPOUT_LEVEL)
            continue
        out.append(s)
        if rng.random() < STUTTER_CHANCE * b**1.2:
            for _ in range(rng.integers(1, STUTTER_REPEATS + 1)):
                out.append(fade_edges(s))
    return np.concatenate(out)


def warble(x: np.ndarray, depth_ms: float, rng: np.random.Generator) -> np.ndarray:
    t = np.arange(len(x)) / SAMPLE_RATE
    # The rate drifts so the wobble is uneven.
    rate = WARBLE_HZ * (1 + 0.3 * np.sin(2 * np.pi * 0.7 * t + rng.random() * 6))
    phase = 2 * np.pi * np.cumsum(rate) / SAMPLE_RATE
    delay = depth_ms / 1000 * SAMPLE_RATE * (1 + np.sin(phase))
    return np.interp(np.arange(len(x)) - delay, np.arange(len(x)), x, left=0)


def damage(x: np.ndarray, b: float, rng: np.random.Generator) -> np.ndarray:
    level = rms(x)
    x = stutter_and_drop(x, b, rng)
    x = warble(x, WARBLE_MS_BASE + WARBLE_MS * b, rng)

    t = np.arange(len(x)) / SAMPLE_RATE
    ring = RING_MIX * b**2
    x = x * (1 - ring + ring * np.sin(2 * np.pi * RING_HZ * t))

    hold = 1 + round((DECIMATE - 1) * b**1.5)
    x = np.repeat(x[::hold], hold)[: len(x)]

    if b > 0:
        levels = 2 ** (16 - (16 - BITS_MIN) * b)
        x = np.round(x / level * 0.25 * levels) / levels / 0.25 * level

    drive = 1 + (DRIVE - 1) * b
    x = np.tanh(x / level * 0.3 * drive) / np.tanh(0.3 * drive) * level

    for _ in range(int(CRACKLES * b)):
        at = rng.integers(0, len(x))
        n = rng.integers(20, 200)
        burst = rng.normal(0, 1, n) * np.exp(-np.arange(n) / (n / 4))
        x[at : at + n] += burst[: len(x) - at] * level * rng.uniform(0.5, 2) * b
    return x


def reverb(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = int(REVERB_SECONDS * SAMPLE_RATE)
    t = np.arange(n) / SAMPLE_RATE
    ir = rng.normal(0, 1, n) * np.exp(-t / (REVERB_SECONDS / 5))
    # Darken: one-pole low-pass.
    a = np.exp(-2 * np.pi * 2500 / SAMPLE_RATE)
    for i in range(1, n):
        ir[i] = (1 - a) * ir[i] + a * ir[i - 1]
    ir /= np.sqrt(np.sum(ir**2))
    wet = fftconvolve(np.pad(x, (0, n)), ir)[: len(x) + n]
    return np.pad(x, (0, n)) + REVERB_WET * wet * (rms(x) / rms(wet[: len(x)]))


def render(clip: str, line: dict, breakage: float, seed: int) -> None:
    rng = np.random.default_rng(seed)
    breakage = line.get("breakage", breakage)
    x = speak(line.get("say", line["text"]), line.get("speed", 1))
    x = damage(x, breakage, rng)
    x = reverb(x, rng)
    fade = int(0.08 * SAMPLE_RATE)
    x[-fade:] *= np.linspace(1, 0, fade)
    x = x / (np.max(np.abs(x)) + 1e-9) * PEAK

    out = OUT_DIR / f"{clip}.mp3"
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "line.wav"
        sf.write(wav, x.astype(np.float32), SAMPLE_RATE)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame", "-b:a", "64k", str(out)],
            check=True,
        )
    print(f"{clip:11} breakage {breakage:.2f}  {len(x) / SAMPLE_RATE:.1f}s  {line['text']!r}")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Optional clip names to rebuild only those.
    only = set(sys.argv[1:])

    whisper = json.loads((SCENE / "whisper-lines.json").read_text())
    last = max(1, len(whisper) - 1)
    for i, line in enumerate(whisper):
        clip = f"{i:02d}"
        if not only or clip in only:
            render(clip, line, (i / last) ** BREAKAGE_CURVE, 1000 + i)

    for name, breakage, seed in [("descent", DESCENT_BREAKAGE, 2000), ("ending", ENDING_BREAKAGE, 3000)]:
        for i, line in enumerate(json.loads((SCENE / f"{name}-lines.json").read_text())):
            clip = f"{name}-{i:02d}"
            if not only or clip in only:
                render(clip, line, breakage, seed + i)


if __name__ == "__main__":
    main()
