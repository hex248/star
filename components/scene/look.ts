/**
 * Post-processing style, fixed at build time. Set NEXT_PUBLIC_LOOK to change it;
 * Next.js inlines the value, so unused branches are compiled out of the shader.
 */
export const LOOKS = ["none", "vhs", "crt", "print"] as const;
export type Look = (typeof LOOKS)[number];

const requested = process.env.NEXT_PUBLIC_LOOK;
export const LOOK: Look = LOOKS.includes(requested as Look) ? (requested as Look) : "none";

/**
 * Fraction of the display resolution the canvas renders at. The scene and the
 * post pass both run at this size; CSS scales the canvas up with nearest-
 * neighbour filtering.
 */
export const RENDER_SCALE = 0.25;
