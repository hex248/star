/**
 * Synthesises the sound of the star shattering and writes it to
 * public/audio/shatter.mp3.
 *
 * A low thump and a bright noise crunch on impact, then dozens of glassy
 * tinkles that scatter and thin out as the pieces fly apart. Seeded, so
 * rebuilding gives the same clip.
 *
 * Run: bun run build:audio
 */
import { normalise, SAMPLE_RATE, writeMp3 } from "./audio-utils";

const SECONDS = 2.5;
const PEAK = 0.85;

/** Low body of the impact. */
const THUMP_HZ = 70;
const THUMP_DECAY = 0.12;
const THUMP_LEVEL = 0.9;

/** Bright noise burst. */
const CRUNCH_DECAY = 0.06;
const CRUNCH_LEVEL = 0.7;

/** Glassy pings: count, pitch range, and how quickly they thin out. */
const TINKLES = 70;
const TINKLE_LOW_HZ = 2200;
const TINKLE_HIGH_HZ = 7000;
const TINKLE_SPREAD = 0.35;
const TINKLE_LEVEL = 0.35;

const HIGHPASS_HZ = 40;

let seed = 11;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = () => rand() * 2 - 1;

function synth(): Float32Array {
  const total = Math.round(SAMPLE_RATE * SECONDS);
  const out = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    // Thump: sine with a falling pitch.
    const pitch = THUMP_HZ * (1 + 1.5 * Math.exp(-t / 0.03));
    out[i] += Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t / THUMP_DECAY) * THUMP_LEVEL;
    // Crunch: noise with jumpy grain-level loudness.
    if (t < CRUNCH_DECAY * 8) {
      const grain = Math.floor(t / 0.0015);
      const level = Math.abs(Math.sin(grain * 12.9898) * 43758.5453) % 1;
      out[i] += noise() * level * Math.exp(-t / CRUNCH_DECAY) * CRUNCH_LEVEL;
    }
  }

  // Tinkles: short decaying sines at random high pitches, exponentially
  // distributed in time so most land early.
  for (let k = 0; k < TINKLES; k++) {
    const start = -Math.log(1 - rand() * 0.98) * TINKLE_SPREAD;
    const hz = TINKLE_LOW_HZ * (TINKLE_HIGH_HZ / TINKLE_LOW_HZ) ** rand();
    const amp = (0.3 + 0.7 * rand()) * Math.exp(-start / 0.8) * TINKLE_LEVEL;
    const decay = 0.02 + rand() * 0.08;
    const s0 = Math.round(start * SAMPLE_RATE);
    const length = Math.round(decay * 6 * SAMPLE_RATE);
    for (let j = 0; j < length && s0 + j < total; j++) {
      const t = j / SAMPLE_RATE;
      out[s0 + j] += Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / decay) * amp;
    }
  }

  // One-pole high-pass to remove DC from the thump.
  const hp = Math.exp((-2 * Math.PI * HIGHPASS_HZ) / SAMPLE_RATE);
  let prevIn = 0;
  let hpOut = 0;
  for (let i = 0; i < total; i++) {
    hpOut = hp * (hpOut + out[i] - prevIn);
    prevIn = out[i];
    out[i] = hpOut;
  }

  // Fade the last 0.3s.
  const fade = Math.round(0.3 * SAMPLE_RATE);
  for (let i = total - fade; i < total; i++) out[i] *= (total - i) / fade;
  return normalise(out, PEAK);
}

writeMp3("shatter", synth());
