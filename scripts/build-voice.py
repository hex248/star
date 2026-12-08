# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "chatterbox-tts==0.1.7",
#   "setuptools<81",  # chatterbox's watermarker still imports pkg_resources
#   "faster-whisper",
#   "soundfile",
#   "numpy",
#   "scipy",
# ]
# ///
"""
Pregenerates the star's voice: one mp3 per line in
components/scene/whisper-lines.json, written to public/audio/voice/NN.mp3.
Each line has `text` (shown on screen), and optionally `say` (what is spoken,
punctuated for delivery), `speed` (time stretch, below 1 is slower) and
`whisper` (0..1 breathiness, overriding WHISPER_MIX).

1. Chatterbox TTS (ResembleAI) speaks each line with its emotion
   exaggeration turned up, cloning the male timbre of
   scripts/voice-reference.flac (see build-voice-reference.py).
2. Short lines are unstable in Chatterbox, so each line gets several
   candidates. Each is transcribed with Whisper; the most emotional candidate
   that says the right words at a male pitch is kept.
3. Post-processing makes it a pained whisper from inside the star:
   - slowed with a pitch-preserving time stretch
   - partly whisperised: STFT magnitudes kept, phases randomised, so voicing
     turns to breath; blended with the original so the words stay clear
   - a shaky tremolo and pitch waver
   - a short, dark reverb

Seeded, but Chatterbox on the GPU isn't bit-exact, so rebuilds can differ
slightly. Takes several minutes. Needs ffmpeg.

Run: bun run build:voice [line numbers...]
"""

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
import torch
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
from scipy.signal import fftconvolve, istft, resample_poly, stft

ROOT = Path(__file__).resolve().parent.parent
LINES = ROOT / "components" / "scene" / "whisper-lines.json"
REFERENCE = Path(__file__).resolve().parent / "voice-reference.flac"
OUT_DIR = ROOT / "public" / "audio" / "voice"

SAMPLE_RATE = 24000
# Tried in order, most emotional first; the first that passes the checks wins.
EXAGGERATIONS = [0.7, 0.6, 0.5]
CFG_WEIGHT = 0.5
TEMPERATURE = 0.7
# Reject candidates whose voiced pitch sits above this (it shrieks).
MAX_MEDIAN_F0 = 170
DEFAULT_SPEED = 0.85
# Kept before the first expected word and after the last when trimming a
# candidate, in seconds. Word end times run early, so the tail gets more.
TRIM_BEFORE = 0.15
TRIM_AFTER = 0.4

WHISPER_MIX = 0.45
TREMOLO_HZ = 6.5
TREMOLO_DEPTH = 0.3
WAVER_HZ = 5.0
WAVER_MS = 0.35
REVERB_SECONDS = 0.7
REVERB_WET = 0.22
PEAK = 0.8


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x**2)) + 1e-9)


# Transcription can't tell these apart by sound.
HOMOPHONES = {"know": "no"}


def words(text: str) -> list[str]:
    return [HOMOPHONES.get(w, w) for w in re.findall(r"[a-z']+", text.lower())]


def median_f0(x: np.ndarray) -> float:
    y = resample_poly(x, 2, 3)  # 24k -> 16k
    f0, voiced, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000)
    f = f0[voiced & ~np.isnan(f0)]
    # Too little voicing to judge (breathy); don't reject on pitch.
    return float(np.median(f)) if len(f) >= 10 else 0.0


def whisperise(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    _, _, spec = stft(x, fs=SAMPLE_RATE, nperseg=1024, noverlap=768)
    phase = np.exp(2j * np.pi * rng.random(spec.shape))
    _, y = istft(np.abs(spec) * phase, fs=SAMPLE_RATE, nperseg=1024, noverlap=768)
    y = np.pad(y[: len(x)], (0, max(0, len(x) - len(y))))
    return y * (rms(x) / rms(y))


def shake(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    t = np.arange(len(x)) / SAMPLE_RATE
    # Uneven tremolo: the rate drifts a little so it sounds unsteady.
    drift = np.cumsum(rng.normal(0, 0.02, len(x)))
    drift = np.interp(t, t[::100], drift[::100]) * 0.02
    tremolo = 1 - TREMOLO_DEPTH * (0.5 + 0.5 * np.sin(2 * np.pi * TREMOLO_HZ * t + drift))
    # Pitch waver through a modulated fractional delay.
    delay = (WAVER_MS / 1000) * SAMPLE_RATE * (1 + np.sin(2 * np.pi * WAVER_HZ * t + 1.3))
    wavered = np.interp(np.arange(len(x)) - delay, np.arange(len(x)), x, left=0)
    return wavered * tremolo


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


def pick(tts: ChatterboxTTS, asr: WhisperModel, index: int, line: dict) -> np.ndarray:
    """
    Generates candidates until one says the expected words at a male pitch,
    then trims it to those words (Chatterbox sometimes adds stray syllables
    to short lines).
    """
    say = line.get("say", line["text"])
    want = words(line["text"])
    fallback = None
    for k, exaggeration in enumerate(EXAGGERATIONS):
        torch.manual_seed(1000 * index + k)
        wav = tts.generate(
            say,
            audio_prompt_path=str(REFERENCE),
            exaggeration=exaggeration,
            cfg_weight=CFG_WEIGHT,
            temperature=TEMPERATURE,
        )
        x = wav.squeeze(0).cpu().numpy().astype(np.float64)
        segments, _ = asr.transcribe(
            resample_poly(x, 2, 3).astype(np.float32), beam_size=5, word_timestamps=True
        )
        heard = [w for s in segments for w in (s.words or [])]
        heard_words = [words(w.word)[0] if words(w.word) else "" for w in heard]
        f0 = median_f0(x)
        ok = heard_words[: len(want)] == want and f0 <= MAX_MEDIAN_F0
        text = " ".join(w.word.strip() for w in heard)
        print(f"  {exaggeration:.1f}: heard {text!r}, F0 {f0:.0f} Hz {'ok' if ok else 'rejected'}", flush=True)
        if ok:
            start = max(0, int((heard[0].start - TRIM_BEFORE) * SAMPLE_RATE))
            end = min(len(x), int((heard[len(want) - 1].end + TRIM_AFTER) * SAMPLE_RATE))
            return x[start:end]
        fallback = fallback if fallback is not None else x
    print("  no candidate passed; using the first", flush=True)
    return fallback


def main() -> None:
    lines = json.loads(LINES.read_text())
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    tts = ChatterboxTTS.from_pretrained(device=device)
    asr = WhisperModel("base.en", device="cpu", compute_type="int8")

    # Optional line numbers to rebuild only those, e.g. `bun run build:voice 3 11`.
    only = {int(a) for a in sys.argv[1:]}
    for i, line in enumerate(lines):
        if only and i not in only:
            continue
        print(f"{i:02d} {line['text']!r}", flush=True)
        x = pick(tts, asr, i, line)
        rng = np.random.default_rng(1000 + i)
        x = librosa.effects.time_stretch(x, rate=line.get("speed", DEFAULT_SPEED))
        mix = line.get("whisper", WHISPER_MIX)
        x = (1 - mix) * x + mix * whisperise(x, rng)
        x = shake(x, rng)
        x = reverb(x, rng)
        fade = int(0.08 * SAMPLE_RATE)
        x[-fade:] *= np.linspace(1, 0, fade)
        x = x / (np.max(np.abs(x)) + 1e-9) * PEAK

        out = OUT_DIR / f"{i:02d}.mp3"
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "line.wav"
            sf.write(wav, x.astype(np.float32), SAMPLE_RATE)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame", "-b:a", "64k", str(out)],
                check=True,
            )
        print(f"  wrote {out.relative_to(ROOT)} ({len(x) / SAMPLE_RATE:.1f}s)")


if __name__ == "__main__":
    main()
