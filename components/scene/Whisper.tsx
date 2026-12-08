"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, Color, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { experience, now } from "./experience";

/**
 * What the star whispers, by how many times it has been clicked. Each line
 * repeats until the next click; the last one repeats until it shatters.
 */
const LINES = [
  "please, no",
  "PLEASE",
  "why are you doing this",
  "it hurts",
  "i was only glowing",
  "stop",
  "i trusted you",
  "i don't want to go dark",
  "please. please.",
  "you don't have to",
  "i'm coming apart",
  "goodbye",
];

/** Seconds after entering before the first whisper. */
const FIRST_DELAY = 2;
/** Seconds after a click before the next line starts. */
const CLICK_DELAY = 0.35;
/** Lifetime of one whisper, and the pause before it repeats. */
const LIFETIME = 3;
const GAP = 2;
const FADE_IN = 0.5;
const FADE_OUT = 1.5;
/** World-space height of the text plane; width follows the line's length. */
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

const FONT_PX = 64;
const CANVAS_HEIGHT = 128;
const LETTER_SPACING_PX = 6;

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
 * A canvas texture that draws one line of text in the page's mono font,
 * sized to fit. `write` returns the line's width / height aspect.
 */
function createTextWriter() {
  const canvas = document.createElement("canvas");
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
  const font = `${FONT_PX}px ${family}`;

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;

  const setup = () => {
    ctx.font = font;
    ctx.letterSpacing = `${LETTER_SPACING_PX}px`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
  };

  let current = "";
  const write = (text: string) => {
    current = text;
    setup();
    // Resizing the canvas resets its state and creates a new texture size.
    const width = Math.ceil(ctx.measureText(text).width + FONT_PX);
    if (canvas.width !== width) {
      canvas.width = width;
      texture.dispose();
      setup();
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    texture.needsUpdate = true;
    return canvas.width / canvas.height;
  };

  // Redraw once the font has loaded, in case the scene mounted first.
  void document.fonts.load(font).then(() => current && write(current));

  return { texture, write };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The star pleading, a line per click, whispered out of it on a loop. */
export function Whisper() {
  const ref = useRef<Mesh>(null);
  const state = useRef({ line: -1, aspect: 1, cycle: -1, whispers: 0, direction: new Vector3() });
  // Random starting point in the direction sequence, so it varies per visit.
  const [phase] = useState(Math.random);

  const { geometry, material, writer } = useMemo(() => {
    const writer = createTextWriter();
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMap: { value: writer.texture },
        uColor: { value: new Color(COLOR).multiplyScalar(INTENSITY) },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: new PlaneGeometry(1, 1), material, writer };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      writer.texture.dispose();
    },
    [geometry, material, writer],
  );

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;

    const { enteredAt, lastClickAt, starClicks, shattered } = experience;
    if (enteredAt === null || shattered) {
      mesh.visible = false;
      return;
    }

    const s = state.current;
    const line = Math.min(starClicks, LINES.length - 1);
    if (line !== s.line) {
      s.line = line;
      s.cycle = -1;
      s.aspect = writer.write(LINES[line]);
    }

    // The first line starts a little after entering; later ones right after
    // the click that prompted them.
    const origin = line === 0 || lastClickAt === null ? enteredAt + FIRST_DELAY : lastClickAt + CLICK_DELAY;
    const elapsed = now() - origin;
    const cycle = Math.floor(elapsed / (LIFETIME + GAP));
    const age = elapsed - cycle * (LIFETIME + GAP);

    if (elapsed >= 0 && cycle !== s.cycle) {
      s.cycle = cycle;
      // Within 60° of straight up. A golden-ratio sequence spreads successive
      // whispers evenly across the arc; plain random clumps on one side.
      const spread = (phase + s.whispers++ * GOLDEN_RATIO_FRACTION) % 1;
      const angle = Math.PI / 2 + (spread - 0.5) * ((Math.PI * 2) / 3);
      s.direction.set(Math.cos(angle), Math.sin(angle), 0);
    }

    const alive = elapsed >= 0 && age < LIFETIME;
    mesh.visible = alive;
    if (!alive) return;

    const t = age / LIFETIME;
    // Fast start, slow finish.
    const travel = 1 - (1 - t) ** 3;
    const radius = START_RADIUS + (END_RADIUS - START_RADIUS) * travel;
    const size = HEIGHT * (0.85 + 0.15 * travel);
    mesh.position.copy(s.direction).multiplyScalar(radius).setZ(Z);
    mesh.scale.set(size * s.aspect, size, 1);
    mesh.quaternion.copy(camera.quaternion);
    (mesh.material as ShaderMaterial).uniforms.uOpacity.value =
      smoothstep(0, FADE_IN, age) * (1 - smoothstep(LIFETIME - FADE_OUT, LIFETIME, age));
  });

  return <mesh ref={ref} geometry={geometry} material={material} visible={false} />;
}
