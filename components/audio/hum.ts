import { loop, setSuspended, unlock } from "./audio";

const HUM_URL = "/audio/hum.mp3";
/** The clip is periodic over 1s..5s; the padding absorbs mp3 encoder delay. */
const HUM_LOOP = { loopStart: 1, loopEnd: 5 };
const HUM_VOLUME = 0.25;

let started = false;
let stop: ((fadeOut?: number) => void) | undefined;

/**
 * Starts the ambient hum. Call from a user gesture (click, key press) so the
 * browser lets audio play. Safe to call more than once.
 */
export async function startHum(fadeIn = 3) {
  if (started) return;
  started = true;
  await unlock();
  stop = await loop(HUM_URL, { ...HUM_LOOP, volume: HUM_VOLUME, fadeIn });
  document.addEventListener("visibilitychange", () => setSuspended(document.hidden));
}

/** Fades the hum out and stops it. */
export function stopHum(fadeOut = 4) {
  stop?.(fadeOut);
  stop = undefined;
}
