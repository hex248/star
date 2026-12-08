import { Color, ShaderMaterial } from "three";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";

const vertexShader = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = /* glsl */ `
${sharedUniformsGlsl}
uniform vec3 uColor;
uniform vec3 uEmissive;

varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vViewPosition);

  // Key light from upper-left-front, in view space.
  vec3 l = normalize(vec3(-0.5, 0.7, 0.6));
  // Wrapped diffuse keeps the dark side from going fully black.
  float diffuse = clamp((dot(n, l) + 0.35) / 1.35, 0.0, 1.0);
  float spec = pow(max(dot(n, normalize(l + v)), 0.0), 48.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);

  vec3 color = uColor * (0.12 + 0.9 * diffuse);
  color += vec3(1.0, 0.85, 0.9) * spec * 0.5;
  color += uColor * rim * 0.6;
  // Self-lit term, brightest at the silhouette. Pushes the surface above 1.0
  // so the post pass picks it up as glow.
  color += uEmissive * (0.6 + 0.8 * rim);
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
    },
  });
}
