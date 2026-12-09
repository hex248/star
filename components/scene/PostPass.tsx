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
import { experience, now } from "./experience";
import { LOOK } from "./look";
import { TEXT_LAYER } from "./text-texture";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Share of the VHS line wobble that text gets (0 = none, 1 = full). */
const TEXT_WOBBLE = 0.35;

const fragmentShader = /* glsl */ `
${sharedUniformsGlsl}
uniform sampler2D uScene;
uniform sampler2D uText;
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

#if defined(LOOK_VHS)
const mat3 RGB_TO_YIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 YIQ_TO_RGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);

// Horizontal offset for this scanline: slow wobble, per-line jitter and a
// tracking band that rolls up the screen.
float vhsLineOffset(vec2 uv, float row, float t, out float band) {
  float offset = (sin(uv.y * 11.0 + t * 1.3) + 0.5 * sin(uv.y * 29.0 - t * 2.1)) * 0.0012;
  offset += (hash(vec2(row, floor(t * 24.0))) - 0.5) * 0.0025;

  band = smoothstep(0.05, 0.0, abs(uv.y - fract(t * 0.06)));
  offset += band * (hash(vec2(row, fract(t))) - 0.5) * 0.012;
  return offset;
}

// Full-detail luma with chroma that is smeared and shifted to the right, the
// way tape stores colour at a fraction of the luma bandwidth.
vec3 vhsSample(vec2 uv) {
  float px = 1.0 / uResolution.x;
  float luma = (RGB_TO_YIQ * texture2D(uScene, uv).rgb).x;
  vec2 chroma = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 tap = uv - vec2((float(i) + 0.5) * px, 0.0);
    chroma += (RGB_TO_YIQ * texture2D(uScene, tap).rgb).yz;
  }
  return max(YIQ_TO_RGB * vec3(luma, chroma / 4.0), 0.0);
}
#endif

void main() {
  vec2 uv = vUv;

  #if defined(LOOK_VHS)
    float t = uTime;
    float row = floor(vUv.y * uResolution.y);
    float band;
    uv.x += vhsLineOffset(vUv, row, t, band);
    vec3 color = vhsSample(uv);
  #else
    vec3 color = texture2D(uScene, uv).rgb;
  #endif

  color += glow(uv) * uGlowStrength;
  // Faint pink lift across the whole frame while the star flashes.
  color += uFlash * vec3(1.0, 0.25, 0.4) * 0.05;

  // Legible text (TEXT_LAYER), composited after the glow and colour smear
  // with only a little of the line wobble. Premultiplied alpha.
  vec4 text = texture2D(uText, vUv + (uv - vUv) * ${TEXT_WOBBLE.toFixed(2)});
  color = color * (1.0 - text.a) + text.rgb;

  #if defined(LOOK_VHS)
    // Washed-out tape tone: slightly desaturated, lifted blacks, cool shadows.
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luma), color, 0.85);
    color = color * 0.95 + vec3(0.0012, 0.0008, 0.002);

    // Animated grain, stronger inside the tracking band.
    float grain = hash(gl_FragCoord.xy + fract(t * 7.0) * 113.0) - 0.5;
    color += grain * (0.005 + band * 0.012);

    // Rare white dropout streaks across a single line.
    float dropout = step(0.9993, hash(vec2(row, floor(t * 15.0))));
    float streak = hash(vec2(floor(vUv.x * 12.0), row + floor(t * 15.0)));
    color += dropout * streak * 0.35;

    // Soft vignette.
    vec2 centred = vUv - 0.5;
    color *= 1.0 - dot(centred, centred) * 0.6;
  #elif defined(LOOK_CRT)
    // TODO
  #elif defined(LOOK_PRINT)
    // TODO
  #endif

  // Grain can push channels below zero, which the sRGB curve can't take.
  gl_FragColor = vec4(max(color, 0.0), 1.0);
  #include <colorspace_fragment>
}
`;

const FLASH_PEAK = 0.85;
/** Exponential decay time constant; the flash is mostly gone after ~3x this. */
const FLASH_DECAY = 0.25;

function flashAmount() {
  if (experience.lastClickAt === null) return 0;
  return FLASH_PEAK * Math.exp(-(now() - experience.lastClickAt) / FLASH_DECAY);
}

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

  const { target, textTarget, quadScene, quadCamera, material } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
      // Half-float keeps emissive values above 1.0 so the glow can threshold them.
      type: HalfFloatType,
    });
    // Text on TEXT_LAYER, drawn separately so it skips the glow and smear.
    const textTarget = new WebGLRenderTarget(1, 1, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
    });
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { [`LOOK_${LOOK.toUpperCase()}`]: "" },
      uniforms: {
        ...sharedUniforms,
        uScene: { value: target.texture },
        uText: { value: textTarget.texture },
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
    return { target, textTarget, quadScene, quadCamera: new OrthographicCamera(), material };
  }, []);

  // The canvas itself is low resolution (see Scene), so the target matches the
  // drawing buffer one-to-one.
  useEffect(() => {
    const { x: width, y: height } = gl.getDrawingBufferSize(new Vector2());
    target.setSize(width, height);
    textTarget.setSize(width, height);
    material.uniforms.uResolution.value.set(width, height);
  }, [gl, size, dpr, target, textTarget, material]);

  useEffect(
    () => () => {
      target.dispose();
      textTarget.dispose();
      material.dispose();
      quadScene.traverse((o) => (o instanceof Mesh ? o.geometry.dispose() : undefined));
    },
    [target, textTarget, material, quadScene],
  );

  // Priority > 0 disables R3F's automatic render, so this owns the frame.
  useFrame(({ scene, camera, clock }) => {
    sharedUniforms.uTime.value = clock.elapsedTime;
    sharedUniforms.uFlash.value = flashAmount();

    // The camera only sees layer 0 here, so TEXT_LAYER text is left out.
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);

    // render() auto-clears, so the clear colour must stay transparent until
    // it's done, or the text target comes out opaque and hides the scene.
    gl.setRenderTarget(textTarget);
    gl.setClearColor(0x000000, 0);
    camera.layers.set(TEXT_LAYER);
    gl.render(scene, camera);
    camera.layers.set(0);
    gl.setClearColor(0x000000, 1);

    gl.setRenderTarget(null);
    gl.render(quadScene, quadCamera);
  }, 1);

  return null;
}
