import { Vector3 } from "three";

/**
 * Layout of the descent: after the star shatters, the page scrolls and the
 * camera follows the pieces down a shaft. Project i rests one screen below
 * the last, alternating slightly left and right, with its label opposite.
 */

/** World units between projects; about one screen at the camera's distance. */
export const SPACING = 3.6;
/** Pieces fall at this rate (world units/s²), and the camera falls with them. */
export const GRAVITY = 9;
/** Sideways offset of each piece from the centre line. */
const SWAY = 0.55;
/** How far a label sits from its piece, on the other side. */
const LABEL_GAP = 0.75;

const side = (index: number) => (index % 2 === 0 ? -1 : 1);

/** Where project `index` comes to rest, in world space. */
export function restingPlace(index: number) {
  return new Vector3(side(index) * SWAY, -(index + 1) * SPACING, 0);
}

/**
 * Where the star's heart rests: centred, one screen below the last of
 * `projectCount` projects.
 */
export function heartPlace(projectCount: number) {
  return new Vector3(0, -(projectCount + 1) * SPACING, 0);
}

/** Where its label sits, and which way the text should align. */
export function labelPlace(index: number) {
  const align = side(index) < 0 ? "left" : "right";
  return { position: restingPlace(index).add(new Vector3(-side(index) * LABEL_GAP, 0, 0)), align } as const;
}

/** Camera height for the current scroll: one screen of scroll per project. */
export function cameraDepth() {
  return -(window.scrollY / window.innerHeight) * SPACING;
}

/** Lets the page scroll; the shaft below the star is closed until it breaks. */
export function openDescent() {
  document.documentElement.dataset.descent = "open";
}

/** Shuts the shaft again, once the star is rebuilt. */
export function closeDescent() {
  window.scrollTo(0, 0);
  delete document.documentElement.dataset.descent;
}

/**
 * The rewind: clicking the heart sends it up the shaft with the camera, every
 * piece flies home, and the star is whole again after REBUILD_SECONDS.
 */
export const RISE_SECONDS = 2.2;
export const REBUILD_SECONDS = 2.5;

/** Eased 0..1 progress of the rise: slow to leave, fast through the middle, soft landing. */
export function riseProgress(seconds: number) {
  const t = Math.min(1, Math.max(0, seconds / RISE_SECONDS));
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
