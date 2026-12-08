import lines from "@/components/scene/whisper-lines.json";
import { play, preload } from "./audio";

/** The star's pregenerated voice; see scripts/build-voice.py. */
const VOICE_VOLUME = 0.9;

const url = (line: number) => `/audio/voice/${String(line).padStart(2, "0")}.mp3`;

let stopCurrent: ((fadeOut?: number) => void) | undefined;
let request = 0;

export function preloadVoice() {
  lines.forEach((_, i) => preload(url(i)));
}

/** Speaks a line, cutting off whatever was still being said. */
export async function speak(line: number) {
  hush();
  const id = ++request;
  const stop = await play(url(line), { volume: VOICE_VOLUME });
  // A newer line (or hush) came in while this one was loading.
  if (id !== request) stop(0);
  else stopCurrent = stop;
}

/** Cuts off the current line. */
export function hush(fadeOut = 0.15) {
  request++;
  stopCurrent?.(fadeOut);
  stopCurrent = undefined;
}
