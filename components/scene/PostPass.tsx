"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from "three";
import { LOOK } from "./look";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragmentShader = /* glsl */ `
${sharedUniformsGlsl}
uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uGlowThreshold;
uniform float uGlowRadius;
uniform float uGlowStrength;
varying vec2 vUv;

#define GLOW_TAPS 32
#define GOLDEN_ANGLE 2.39996

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// Thresholds on luminance and keeps the hue, so a pink surface glows pink
// rather than only its saturated red channel bleeding.
vec3 bright(vec2 uv) {
  vec3 c = texture2D(uScene, uv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * (max(luma - uGlowThreshold, 0.0) / max(luma, 1e-4));
}

// Single-pass glow: a golden-angle spiral of taps over a disc, weighted toward
// the centre. A per-pixel rotation turns banding into fine grain.
vec3 glow(vec2 uv) {
  float rotation = hash(gl_FragCoord.xy) * 6.28318;
  float aspect = uResolution.y / uResolution.x;
  vec3 sum = vec3(0.0);
  float weights = 0.0;
  for (int i = 0; i < GLOW_TAPS; i++) {
    float f = (float(i) + 0.5) / float(GLOW_TAPS);
    float a = float(i) * GOLDEN_ANGLE + rotation;
    vec2 offset = vec2(cos(a) * aspect, sin(a)) * sqrt(f) * uGlowRadius;
    float w = exp(-3.0 * f);
    sum += bright(uv + offset) * w;
    weights += w;
  }
  return sum / weights;
}

void main() {
  vec3 color = texture2D(uScene, vUv).rgb;
  color += glow(vUv) * uGlowStrength;

  #if defined(LOOK_VHS)
    // TODO
  #elif defined(LOOK_CRT)
    // TODO
  #elif defined(LOOK_PRINT)
    // TODO
  #endif

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Takes over rendering: draws the scene into a target, then draws that target
 * to the canvas through one full-screen shader. Both run at the canvas's
 * reduced resolution, so every effect here happens before the browser scales
 * the canvas up.
 */
export function PostPass() {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const { target, quadScene, quadCamera, material } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
      // Half-float keeps emissive values above 1.0 so the glow can threshold them.
      type: HalfFloatType,
    });
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { [`LOOK_${LOOK.toUpperCase()}`]: "" },
      uniforms: {
        ...sharedUniforms,
        uScene: { value: target.texture },
        uResolution: { value: new Vector2() },
        // Linear scene luminance above this bleeds into the glow.
        uGlowThreshold: { value: 0.08 },
        // Glow radius as a fraction of screen height.
        uGlowRadius: { value: 0.085 },
        uGlowStrength: { value: 2.5 },
      },
      depthTest: false,
      depthWrite: false,
    });
    // One oversized triangle covers the screen without a diagonal seam.
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const quad = new Mesh(geometry, material);
    quad.frustumCulled = false;
    const quadScene = new Scene().add(quad);
    return { target, quadScene, quadCamera: new OrthographicCamera(), material };
  }, []);

  // The canvas itself is low resolution (see Scene), so the target matches the
  // drawing buffer one-to-one.
  useEffect(() => {
    const { x: width, y: height } = gl.getDrawingBufferSize(new Vector2());
    target.setSize(width, height);
    material.uniforms.uResolution.value.set(width, height);
  }, [gl, size, dpr, target, material]);

  useEffect(
    () => () => {
      target.dispose();
      material.dispose();
      quadScene.traverse((o) => (o instanceof Mesh ? o.geometry.dispose() : undefined));
    },
    [target, material, quadScene],
  );

  // Priority > 0 disables R3F's automatic render, so this owns the frame.
  useFrame(({ scene, camera, clock }) => {
    sharedUniforms.uTime.value = clock.elapsedTime;

    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);

    gl.setRenderTarget(null);
    gl.render(quadScene, quadCamera);
  }, 1);

  return null;
}
