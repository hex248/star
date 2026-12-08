import { play, preload } from "./audio";

/** One-shot sounds for scene events. */
const SFX = {
  /** Each click on the star. */
  crackle: { url: "/audio/crackle.mp3", volume: 0.3 },
  shatter: { url: "/audio/shatter.mp3", volume: 0.7 },
} as const;

export function preloadSfx() {
  Object.values(SFX).forEach(({ url }) => preload(url));
}

export function playSfx(name: keyof typeof SFX) {
  const { url, volume } = SFX[name];
  void play(url, volume);
}
