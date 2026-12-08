/**
 * Synthesises the ambient hum and writes it to public/audio/hum.mp3.
 *
 * Every component repeats exactly every LOOP_SECONDS, so playing the window
 * [LOOP_START, LOOP_START + LOOP_SECONDS] on repeat is seamless. The padding
 * around that window absorbs MP3 encoder delay; see HUM_LOOP in the app.
 *
 * Run: bun run build:audio (needs ffmpeg with libmp3lame)
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const SAMPLE_RATE = 44100;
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

  const max = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  for (let i = 0; i < total; i++) out[i] = (out[i] / max) * PEAK;
  return out;
}

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(s * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const tmp = mkdtempSync(path.join(tmpdir(), "hum-"));
const wavPath = path.join(tmp, "hum.wav");
const out = path.resolve("public", "audio", "hum.mp3");
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(wavPath, wav(synth()));

const result = spawnSync(
  "ffmpeg",
  ["-y", "-loglevel", "error", "-i", wavPath, "-codec:a", "libmp3lame", "-b:a", "96k", out],
  { stdio: "inherit" },
);
rmSync(tmp, { recursive: true, force: true });
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`wrote ${path.relative(process.cwd(), out)}`);
