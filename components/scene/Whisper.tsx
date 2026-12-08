"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, Color, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { experience, now } from "./experience";

const TEXT = "click me";
/** Seconds after entering before the first whisper. */
const FIRST_DELAY = 2;
/** Lifetime of one whisper, and the pause before the next. */
const LIFETIME = 3;
const GAP = 2;
const FADE_IN = 0.5;
const FADE_OUT = 1.5;
/** World-space height of the text plane. */
const HEIGHT = 0.26;
/** Drift from the star's centre, in world units. */
const START_RADIUS = 0.25;
const END_RADIUS = 1.1;
/** Kept in front of the star so it is never hidden by it. */
const Z = 0.5;
const COLOR = "#ff9fb8";
const GOLDEN_RATIO_FRACTION = 0.618034;
/** Kept low so the text only catches a faint glow. */
const INTENSITY = 0.3;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float alpha = texture2D(uMap, vUv).a * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`;

/**
 * Renders the text into a canvas in the page's mono font. Redraws once the
 * font has loaded, in case the scene mounts first.
 */
function createTextTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
  const font = `64px ${family}`;

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = font;
    ctx.letterSpacing = "6px";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(TEXT, canvas.width / 2, canvas.height / 2);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts.load(font, TEXT).then(draw);

  return { texture, aspect: canvas.width / canvas.height };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** "click me", whispered out of the star on a loop until it is clicked. */
export function Whisper() {
  const ref = useRef<Mesh>(null);
  const cycle = useRef({ index: -1, direction: new Vector3() });
  // Random starting point in the sequence, so the first whisper varies per visit.
  const [phase] = useState(Math.random);

  const { geometry, material, texture } = useMemo(() => {
    const { texture, aspect } = createTextTexture();
    const geometry = new PlaneGeometry(HEIGHT * aspect, HEIGHT);
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMap: { value: texture },
        uColor: { value: new Color(COLOR).multiplyScalar(INTENSITY) },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry, material, texture };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
    [geometry, material, texture],
  );

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;

    const { enteredAt, starClicked } = experience;
    const elapsed = enteredAt === null ? -1 : now() - enteredAt - FIRST_DELAY;
    const index = Math.floor(elapsed / (LIFETIME + GAP));
    const age = elapsed - index * (LIFETIME + GAP);

    // Start a new whisper each cycle, unless the star has been clicked.
    if (elapsed >= 0 && index !== cycle.current.index) {
      if (starClicked) {
        mesh.visible = false;
        return;
      }
      cycle.current.index = index;
      // Within 60° of straight up. A golden-ratio sequence spreads successive
      // whispers evenly across the arc; plain random clumps on one side.
      const spread = (phase + index * GOLDEN_RATIO_FRACTION) % 1;
      const angle = Math.PI / 2 + (spread - 0.5) * ((Math.PI * 2) / 3);
      cycle.current.direction.set(Math.cos(angle), Math.sin(angle), 0);
    }

    const alive = elapsed >= 0 && cycle.current.index === index && age < LIFETIME;
    mesh.visible = alive;
    if (!alive) return;

    const t = age / LIFETIME;
    // Fast start, slow finish.
    const travel = 1 - (1 - t) ** 3;
    const radius = START_RADIUS + (END_RADIUS - START_RADIUS) * travel;
    mesh.position.copy(cycle.current.direction).multiplyScalar(radius).setZ(Z);
    mesh.scale.setScalar(0.85 + 0.15 * travel);
    mesh.quaternion.copy(camera.quaternion);
    (mesh.material as ShaderMaterial).uniforms.uOpacity.value =
      smoothstep(0, FADE_IN, age) * (1 - smoothstep(LIFETIME - FADE_OUT, LIFETIME, age));
  });

  return <mesh ref={ref} geometry={geometry} material={material} visible={false} />;
}
