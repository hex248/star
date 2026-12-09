"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Mesh, PlaneGeometry, type ShaderMaterial, Vector3 } from "three";
import { hush, speak, whisperClip } from "@/components/audio/voice";
import { experience, now } from "./experience";
import { createTextMaterial, createTextWriter } from "./text-texture";
import lines from "./whisper-lines.json";

/**
 * What the star says, by how many times it has been clicked (edit
 * whisper-lines.json, then `bun run build:voice`). Each line is said once.
 */
const LINES = lines.map((line) => line.text);

/** Seconds after entering before the first whisper. */
const FIRST_DELAY = 2;
/** Seconds after a click before the next line starts. */
const CLICK_DELAY = 0.35;
/** How long a line's text stays on screen. */
const LIFETIME = 3;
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

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The star pleading: a line per click, shown and spoken once. */
export function Whisper() {
  const ref = useRef<Mesh>(null);
  const state = useRef({ line: -1, aspect: 1, started: false, whispers: 0, hushed: false, direction: new Vector3() });
  // Random starting point in the direction sequence, so it varies per visit.
  const [phase] = useState(Math.random);

  const { geometry, material, writer } = useMemo(() => {
    const writer = createTextWriter();
    const material = createTextMaterial(writer.texture, COLOR, INTENSITY);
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

    const { enteredAt, lastClickAt, starClicks, shattered, rebuiltAt } = experience;
    const s = state.current;
    if (enteredAt === null || shattered) {
      if (shattered && !s.hushed) {
        s.hushed = true;
        hush();
      }
      mesh.visible = false;
      return;
    }
    // Whole again (after a rebuild): ready to fall silent at the next shatter.
    s.hushed = false;

    const line = Math.min(starClicks, LINES.length - 1);
    if (line !== s.line) {
      s.line = line;
      s.started = false;
      s.aspect = writer.write(LINES[line]);
    }

    // The first line starts a little after entering; later ones right after
    // the click that prompted them.
    // A whole star starts pleading a little after entering, or after being
    // rebuilt; later lines come right after the click that prompted them.
    const start = (rebuiltAt ?? enteredAt) + FIRST_DELAY;
    const origin = line === 0 || lastClickAt === null ? start : lastClickAt + CLICK_DELAY;
    const age = now() - origin;

    if (age >= 0 && !s.started) {
      s.started = true;
      // Within 60° of straight up. A golden-ratio sequence spreads successive
      // whispers evenly across the arc; plain random clumps on one side.
      const spread = (phase + s.whispers++ * GOLDEN_RATIO_FRACTION) % 1;
      const angle = Math.PI / 2 + (spread - 0.5) * ((Math.PI * 2) / 3);
      s.direction.set(Math.cos(angle), Math.sin(angle), 0);
      void speak(whisperClip(line));
    }

    const alive = age >= 0 && age < LIFETIME;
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
