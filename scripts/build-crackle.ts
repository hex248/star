/**
 * Synthesises the crackle layered under the chime when the star is clicked,
 * and writes it to public/audio/crackle.mp3.
 *
 * A short grainy crunch, then random pops that thin out like settling embers.
 * Seeded, so rebuilding gives the same clip.
 *
 * Run: bun run build:audio
 */
import { normalise, SAMPLE_RATE, writeMp3 } from "./audio-utils";

const SECONDS = 1.4;
const PEAK = 0.8;

/** Initial crunch: grainy noise burst. */
const CRUNCH_DECAY = 0.035;
const CRUNCH_GRAIN = 0.002;
const CRUNCH_LEVEL = 0.6;

/** Pops per second: a dense burst decaying to a sparse tail. */
const POP_RATE_START = 450;
const POP_RATE_DECAY = 0.22;
const POP_RATE_TAIL = 12;
/** Overall pop loudness fades with this time constant. */
const POP_LEVEL_DECAY = 0.45;

/** Filter corners: drop rumble, soften harsh highs. */
const HIGHPASS_HZ = 350;
const LOWPASS_HZ = 7000;

let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = () => rand() * 2 - 1;

function synth(): Float32Array {
  const total = Math.round(SAMPLE_RATE * SECONDS);
  const out = new Float32Array(total);

  // Crunch: noise whose loudness jumps every grain, under a fast decay.
  const grain = Math.round(CRUNCH_GRAIN * SAMPLE_RATE);
  let grainLevel = 0;
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    if (t > CRUNCH_DECAY * 6) break;
    if (i % grain === 0) grainLevel = rand() ** 2;
    out[i] += noise() * grainLevel * Math.exp(-t / CRUNCH_DECAY) * CRUNCH_LEVEL;
  }

  // Pops: Poisson-timed, each a tiny decaying noise burst.
  for (let t = 0; t < SECONDS; ) {
    const rate = POP_RATE_START * Math.exp(-t / POP_RATE_DECAY) + POP_RATE_TAIL;
    t += -Math.log(1 - rand()) / rate;
    const start = Math.round(t * SAMPLE_RATE);
    const amp = rand() ** 2 * Math.exp(-t / POP_LEVEL_DECAY);
    const decay = (0.0002 + rand() * 0.0008) * SAMPLE_RATE;
    const length = Math.round(decay * 5);
    for (let j = 0; j < length && start + j < total; j++) {
      out[start + j] += noise() * amp * Math.exp(-j / decay);
    }
  }

  // One-pole high-pass then low-pass.
  const hp = Math.exp((-2 * Math.PI * HIGHPASS_HZ) / SAMPLE_RATE);
  const lp = 1 - Math.exp((-2 * Math.PI * LOWPASS_HZ) / SAMPLE_RATE);
  let prevIn = 0;
  let hpOut = 0;
  let lpOut = 0;
  for (let i = 0; i < total; i++) {
    hpOut = hp * (hpOut + out[i] - prevIn);
    prevIn = out[i];
    lpOut += lp * (hpOut - lpOut);
    out[i] = lpOut;
  }

  return normalise(out, PEAK);
}

writeMp3("crackle", synth());
