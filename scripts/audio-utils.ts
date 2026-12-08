/** Shared helpers for the audio build scripts. Needs ffmpeg with libmp3lame. */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const SAMPLE_RATE = 44100;

/** Scales samples so the loudest one sits at `peak`. */
export function normalise(samples: Float32Array, peak: number) {
  const max = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] / max) * peak;
  return samples;
}

/** 16-bit mono PCM WAV. */
function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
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

/** Encodes mono samples to public/audio/<name>.mp3. */
export function writeMp3(name: string, samples: Float32Array) {
  const tmp = mkdtempSync(path.join(tmpdir(), `${name}-`));
  const wavPath = path.join(tmp, `${name}.wav`);
  const out = path.resolve("public", "audio", `${name}.mp3`);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(wavPath, wav(samples));

  const result = spawnSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", wavPath, "-codec:a", "libmp3lame", "-b:a", "96k", out],
    { stdio: "inherit" },
  );
  rmSync(tmp, { recursive: true, force: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}
