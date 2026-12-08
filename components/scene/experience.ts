/**
 * Progress through the experience, shared between DOM UI and the scene.
 * Plain mutable state: the scene reads it every frame, so it needs no
 * subscriptions. Times are `performance.now()` in seconds.
 */
export const experience = {
  enteredAt: null as number | null,
  starClicked: false,
  /** How many times the star has been clicked. */
  starClicks: 0,
  /** Last time the star was clicked; drives the flash. */
  flashAt: null as number | null,
};

export const now = () => performance.now() / 1000;
