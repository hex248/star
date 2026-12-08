import { Color } from "three";

/**
 * Uniforms shared by every custom material. Materials reference these objects
 * directly (not copies), so one per-frame update reaches all of them.
 */
export const sharedUniforms = {
  uTime: { value: 0 },
  /** 0..1, brief full-scene flash driven by scene events. */
  uFlash: { value: 0 },
  uFogColor: { value: new Color(0x000000) },
  uFogNear: { value: 4 },
  uFogFar: { value: 12 },
};

/** GLSL declarations matching `sharedUniforms`. */
export const sharedUniformsGlsl = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
`;
