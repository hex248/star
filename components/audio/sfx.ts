import { play, preload } from "./audio";

/** One-shot sounds for scene events. */
const SFX = {
  /** Each click on the star. */
  crackle: { url: "/audio/crackle.mp3", volume: 0.3 },
  shatter: { url: "/audio/shatter.mp3", volume: 0.7 },
  /** The shatter backwards, as the star rebuilds. */
  rewind: { url: "/audio/shatter.mp3", volume: 0.6, reverse: true },
} as const satisfies Record<string, { url: string; volume: number; reverse?: boolean }>;

export function preloadSfx() {
  Object.values(SFX).forEach(({ url }) => preload(url));
}

export function playSfx(name: keyof typeof SFX) {
  const sfx: { url: string; volume: number; reverse?: boolean } = SFX[name];
  void play(sfx.url, sfx.volume, { reverse: sfx.reverse });
}
