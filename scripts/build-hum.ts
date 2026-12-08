/**
 * Synthesises the ambient hum and writes it to public/audio/hum.mp3.
 *
 * Every component repeats exactly every LOOP_SECONDS, so playing the window
 * [LOOP_START, LOOP_START + LOOP_SECONDS] on repeat is seamless. The padding
 * around that window absorbs MP3 encoder delay; see HUM_LOOP in the app.
 *
 * Run: bun run build:audio
 */
import { normalise, SAMPLE_RATE, writeMp3 } from "./audio-utils";

const LOOP_SECONDS = 4;
const TOTAL_SECONDS = 6;

// All frequencies are whole multiples of 1 / LOOP_SECONDS (0.25 Hz).
const PARTIALS: [hz: number, amp: number][] = [
  [55, 1],
  [55.5, 0.6], // beats against 55 Hz twice a second
  [110, 0.35],
  [165, 0.12],
  [220.25, 0.06],
];
const BREATH_HZ = 0.25;
// The low-passed noise sits around 0.15 RMS before this gain.
const HISS_GAIN = 0.6;
const PEAK = 0.5;

function synth(): Float32Array {
  const total = SAMPLE_RATE * TOTAL_SECONDS;
  const loop = SAMPLE_RATE * LOOP_SECONDS;
  const out = new Float32Array(total);

  // One loop of low-passed noise, repeated so the hiss loops too. The filter
  // runs over the block twice so its state at the seam matches.
  const hiss = new Float32Array(loop);
  let state = 0;
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const noise = Float32Array.from({ length: loop }, rand);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop; i++) {
      state += 0.04 * (noise[i] - state);
      hiss[i] = state;
    }
  }

  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    let tone = 0;
    for (const [hz, amp] of PARTIALS) tone += amp * Math.sin(2 * Math.PI * hz * t);
    const breath = 0.8 + 0.2 * Math.sin(2 * Math.PI * BREATH_HZ * t);
    out[i] = tone * breath + hiss[i % loop] * HISS_GAIN;
  }

  return normalise(out, PEAK);
}

writeMp3("hum", synth());
