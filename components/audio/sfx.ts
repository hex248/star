import { play, type PlayOptions, preload } from "./audio";

/** One-shot sounds for scene events. */
const SFX = {
  chime: { url: "/audio/chime.mp3", volume: 0.5 },
  /** Sits under the chime on a star click. */
  crackle: { url: "/audio/crackle.mp3", volume: 0.3 },
  shatter: { url: "/audio/shatter.mp3", volume: 0.7 },
} as const;

export function preloadSfx() {
  Object.values(SFX).forEach(({ url }) => preload(url));
}

export function playSfx(name: keyof typeof SFX, options: Omit<PlayOptions, "volume"> = {}) {
  const { url, volume } = SFX[name];
  void play(url, { volume, ...options });
}
