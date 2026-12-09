import descentLines from "@/components/scene/descent-lines.json";
import endingLines from "@/components/scene/ending-lines.json";
import whisperLines from "@/components/scene/whisper-lines.json";
import { play, preload } from "./audio";

/** The star's pregenerated voice; see scripts/build-voice.py. */
const VOICE_VOLUME = 0.675;

const pad = (n: number) => String(n).padStart(2, "0");
/** Clip for line `n` of whisper-lines.json. */
export const whisperClip = (n: number) => pad(n);
/** Clip for line `n` of descent-lines.json. */
export const descentClip = (n: number) => `descent-${pad(n)}`;
/** Clip for line `n` of ending-lines.json. */
export const endingClip = (n: number) => `ending-${pad(n)}`;

const url = (clip: string) => `/audio/voice/${clip}.mp3`;

let stopCurrent: ((fadeOut?: number) => void) | undefined;
let request = 0;

export function preloadVoice() {
  whisperLines.forEach((_, i) => preload(url(whisperClip(i))));
  descentLines.forEach((_, i) => preload(url(descentClip(i))));
  endingLines.forEach((_, i) => preload(url(endingClip(i))));
}

/** Speaks a clip, cutting off whatever was still being said. */
export async function speak(clip: string) {
  hush();
  const id = ++request;
  const stop = await play(url(clip), VOICE_VOLUME);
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
