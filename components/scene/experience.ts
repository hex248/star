/**
 * Progress through the experience, shared between DOM UI and the scene.
 * Plain mutable state: the scene reads it every frame, so it needs no
 * subscriptions. Times are `performance.now()` in seconds.
 */
export const experience = {
  enteredAt: null as number | null,
  starClicked: false,
};

export const now = () => performance.now() / 1000;
