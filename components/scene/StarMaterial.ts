import { Color, DoubleSide, Matrix4, ShaderMaterial, Vector3, Vector4 } from "three";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";

/** Most recent click impacts kept; older ones are overwritten. */
const MAX_IMPACTS = 16;
/** Crack radius around an impact, in star model units (tip radius is 1). */
const CRACK_RADIUS = 0.5;
/** Seconds for cracks to spread out to CRACK_RADIUS. */
const CRACK_GROW = 0.25;
/** Voronoi cells per model unit; sets the size of the crack pattern. */
const CRACK_SCALE = 2.6;
/** Crack line width, in cell-space distance. Wide enough to survive 1/4 res. */
const CRACK_WIDTH = 0.13;
/** Brightness of the light leaking through the cracks; above 1 blooms. */
const CRACK_GLOW = 1.4;

const vertexShader = /* glsl */ `
uniform mat4 uWorldToStar;
#ifdef SHARD
// Where this vertex sat on the intact star, so cracks stay put on the pieces.
attribute vec3 aStarPosition;
#endif

varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec3 vStarPosition;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  // Position in the star's own space (shared by every LOD level), so cracks
  // stay put as it spins and line up across LOD swaps.
  #ifdef SHARD
    vStarPosition = aStarPosition;
  #else
    vStarPosition = (uWorldToStar * modelMatrix * vec4(position, 1.0)).xyz;
  #endif
  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = /* glsl */ `
${sharedUniformsGlsl}
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform vec4 uImpacts[${MAX_IMPACTS}];
uniform int uImpactCount;
// 1 = cracks as they are, 0 = healed (faded out while the star rebuilds).
uniform float uCrackFade;

varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec3 vStarPosition;

vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}

// Distance to the nearest Voronoi cell border (approximated as F2 - F1).
float voronoiEdge(vec3 p) {
  vec3 cell = floor(p);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 neighbour = cell + vec3(x, y, z);
    float d = length(neighbour + hash3(neighbour) - p);
    if (d < f1) { f2 = f1; f1 = d; }
    else if (d < f2) { f2 = d; }
  }
  return f2 - f1;
}

// 0..1 crack coverage at this point, from all impacts so far.
float cracks(vec3 p) {
  float reach = 0.0;
  for (int i = 0; i < ${MAX_IMPACTS}; i++) {
    if (i >= uImpactCount) break;
    vec4 impact = uImpacts[i];
    float grow = clamp((uTime - impact.w) / ${CRACK_GROW.toFixed(3)}, 0.0, 1.0);
    float radius = ${CRACK_RADIUS.toFixed(3)} * (1.0 - pow(1.0 - grow, 3.0));
    reach = max(reach, 1.0 - smoothstep(radius * 0.6, radius, distance(p, impact.xyz)));
  }
  if (reach <= 0.0) return 0.0;

  vec3 q = p * ${CRACK_SCALE.toFixed(3)};
  // Smoothly warp the cells so borders wander like cracks, not clean polygons.
  q += 0.22 * sin(q.yzx * 3.1 + sin(q.zxy * 5.3));
  float line = 1.0 - smoothstep(${(CRACK_WIDTH * 0.5).toFixed(3)}, ${CRACK_WIDTH.toFixed(3)}, voronoiEdge(q));
  return line * reach;
}

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vViewPosition);

  // Key light from upper-left-front, in view space.
  vec3 l = normalize(vec3(-0.5, 0.7, 0.6));
  // Wrapped diffuse keeps the dark side from going fully black.
  float diffuse = clamp((dot(n, l) + 0.35) / 1.35, 0.0, 1.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);

  vec3 color = uColor * (0.12 + 0.9 * diffuse);
  color += uColor * rim * 0.6;
  // Self-lit term, brightest at the silhouette. Pushes the surface above 1.0
  // so the post pass picks it up as glow.
  color += uEmissive * (0.6 + 0.8 * rim);

  // Cracks leak light from inside: hot pink-white, bright enough to bloom,
  // with a slow uneven flicker.
  float flicker = 0.85 + 0.15 * sin(uTime * 7.0 + dot(vStarPosition, vec3(13.0, 7.0, 5.0)));
  vec3 leak = vec3(1.0, 0.45, 0.6) * ${CRACK_GLOW.toFixed(2)} * flicker;
  color = mix(color, leak, cracks(vStarPosition) * uCrackFade);
  color = mix(color, vec3(1.0), uFlash);

  float fog = smoothstep(uFogNear, uFogFar, length(vViewPosition));
  color = mix(color, uFogColor, fog);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

export function createStarMaterial(color: string, emission: number) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...sharedUniforms,
      uColor: { value: new Color(color) },
      uEmissive: { value: new Color(color).multiplyScalar(emission) },
      uWorldToStar: { value: new Matrix4() },
      uImpacts: { value: Array.from({ length: MAX_IMPACTS }, () => new Vector4()) },
      uImpactCount: { value: 0 },
      uCrackFade: { value: 1 },
    },
  });
}

/**
 * Material for the shattered pieces. Shares the star material's uniform
 * objects (colour, cracks, flash, time) so both stay in sync, and draws both
 * sides because the pieces are open shells.
 */
export function createShardMaterial(star: ShaderMaterial) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: star.uniforms,
    defines: { SHARD: "" },
    side: DoubleSide,
  });
}

/** Records a crack impact at `point` (star space) at `time` (scene clock, as uTime). */
export function addImpact(material: ShaderMaterial, point: Vector3, time: number) {
  const { uImpacts, uImpactCount } = material.uniforms;
  // Running total, so slots cycle oldest-first once the array is full.
  const total: number = material.userData.impactTotal ?? 0;
  (uImpacts.value as Vector4[])[total % MAX_IMPACTS].set(point.x, point.y, point.z, time);
  material.userData.impactTotal = total + 1;
  uImpactCount.value = Math.min(MAX_IMPACTS, total + 1);
}

/** Fades every crack: 1 shows them as they are, 0 hides them. */
export function setCrackFade(material: ShaderMaterial, fade: number) {
  material.uniforms.uCrackFade.value = fade;
}

/** Removes every crack, for a star made whole again. */
export function clearImpacts(material: ShaderMaterial) {
  material.uniforms.uImpactCount.value = 0;
  material.uniforms.uCrackFade.value = 1;
  material.userData.impactTotal = 0;
}
