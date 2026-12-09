/**
 * Progress through the experience, shared between DOM UI and the scene.
 * Plain mutable state: the scene reads it every frame, so it needs no
 * subscriptions. Times are `performance.now()` in seconds.
 */
export const experience = {
  enteredAt: null as number | null,
  /** How many times the star has been clicked. */
  starClicks: 0,
  /** Last time the star was clicked; drives the flash and the next whisper. */
  lastClickAt: null as number | null,
  shattered: false,
  shatteredAt: null as number | null,
  /** Set while the star is being rebuilt, from clicking its heart. */
  rebuildingAt: null as number | null,
  /** When the star was last made whole again; restarts its pleading. */
  rebuiltAt: null as number | null,
};

export const now = () => performance.now() / 1000;
