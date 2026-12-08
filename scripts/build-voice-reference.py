# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["kokoro", "soundfile", "numpy", "pip"]
# ///
"""
Makes scripts/voice-reference.flac: a short, quiet male read that
build-voice.py clones the star's voice from. Only the timbre carries over;
Chatterbox supplies the emotional delivery. Run once; the clip is committed.

Run: uv run scripts/build-voice-reference.py
"""

from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

OUT = Path(__file__).resolve().parent / "voice-reference.flac"
VOICE = "am_onyx"  # Kokoro's deepest male voice
TEXT = (
    "I don't know where I am... it's so dark in here. I can hear you, out there. "
    "Please... don't leave me. It hurts when you do that."
)

pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
audio = np.concatenate([np.asarray(a) for _, _, a in pipe(TEXT, voice=VOICE, speed=0.85)])
sf.write(OUT, audio, 24000)
print(f"wrote {OUT.name} ({len(audio) / 24000:.1f}s)")
