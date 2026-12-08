/**
 * Synthesises the chime played when the star is clicked and writes it to
 * public/audio/chime.mp3.
 *
 * A soft bell in A (the hum is A1): decaying sine partials on an A major
 * chord, then a few feedback delays for a short, airy tail.
 *
 * Run: bun run build:audio
 */
import { normalise, SAMPLE_RATE, writeMp3 } from "./audio-utils";

const SECONDS = 3;
const ATTACK = 0.004;
const PEAK = 0.7;

// [frequency Hz, amplitude, decay time constant in seconds]
const PARTIALS: [number, number, number][] = [
  [440, 0.35, 1.4],
  [880, 1, 1.1],
  [1108.73, 0.25, 0.8], // C#6, the major third
  [1320, 0.45, 0.8],
  [1760, 0.25, 0.6],
  [2640, 0.12, 0.4],
  [3527, 0.06, 0.25], // slightly sharp shimmer
];

// [delay seconds, feedback]
const ECHOES: [number, number][] = [
  [0.037, 0.55],
  [0.053, 0.5],
  [0.079, 0.45],
  [0.113, 0.4],
];
const WET = 0.3;
const FADE_OUT = 0.4;

function synth(): Float32Array {
  const total = Math.round(SAMPLE_RATE * SECONDS);
  const dry = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / ATTACK);
    let s = 0;
    for (const [hz, amp, decay] of PARTIALS) s += amp * Math.exp(-t / decay) * Math.sin(2 * Math.PI * hz * t);
    dry[i] = s * attack;
  }

  // Parallel feedback combs make a cheap room tail.
  const out = Float32Array.from(dry);
  for (const [delay, feedback] of ECHOES) {
    const d = Math.round(delay * SAMPLE_RATE);
    const comb = new Float32Array(total);
    for (let i = 0; i < total; i++) comb[i] = dry[i] + (i >= d ? comb[i - d] * feedback : 0);
    for (let i = 0; i < total; i++) out[i] += (comb[i] * WET) / ECHOES.length;
  }

  const fadeStart = total - Math.round(FADE_OUT * SAMPLE_RATE);
  for (let i = fadeStart; i < total; i++) out[i] *= (total - i) / (total - fadeStart);
  return normalise(out, PEAK);
}

writeMp3("chime", synth());
