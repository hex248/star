import { play, preload } from "./audio";

/** One-shot sounds for scene events. */
const SFX = {
  chime: { url: "/audio/chime.mp3", volume: 0.5 },
} as const;

export function preloadSfx() {
  Object.values(SFX).forEach(({ url }) => preload(url));
}

export function playSfx(name: keyof typeof SFX) {
  const { url, volume } = SFX[name];
  void play(url, volume);
}
