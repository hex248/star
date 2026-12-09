"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Mesh, PlaneGeometry, type ShaderMaterial, Vector3 } from "three";
import { descentClip, speak } from "@/components/audio/voice";
import { openProjectSlug } from "@/components/project-store";
import { projects } from "@/content/projects";
import { restingPlace } from "./descent";
import lines from "./descent-lines.json";
import { experience, now } from "./experience";
import { createTextMaterial, createTextWriter } from "./text-texture";

/**
 * What the pieces whisper in the descent (edit descent-lines.json, then
 * `bun run build:voice`), in order, wrapping round.
 */
const LINES = lines.map((line) => line.text);

/** Seconds stopped at a project, not scrolling, before its piece whispers. */
const IDLE_DELAY = 3.5;
/** How close to a project's screen (in screens) counts as stopped at it. */
const AT_PROJECT = 0.15;
/** How long a whisper's text is on screen, and its fades. */
const LIFETIME = 3.5;
const FADE_IN = 0.5;
const FADE_OUT = 1.5;
/** Starts just below the piece and drifts down, toward the next project. */
const START_BELOW = 0.55;
const DRIFT = 1.1;
const Z = 0.5;
/** Same look as the star's whispers. */
const HEIGHT = 0.26;
const COLOR = "#ff9fb8";
const INTENSITY = 0.3;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Hints that there is more below: when the visitor stops at a project, its
 * piece whispers once, and the words drift down toward the next one (below
 * the last project waits the star's heart).
 */
export function DescentWhisper() {
  const ref = useRef<Mesh>(null);
  const state = useRef({
    run: null as number | null,
    lastScrollAt: 0,
    whispered: new Set<number>(),
    count: 0,
    startedAt: null as number | null,
    aspect: 1,
    from: new Vector3(),
  });

  const { geometry, material, writer } = useMemo(() => {
    const writer = createTextWriter();
    return {
      geometry: new PlaneGeometry(1, 1),
      material: createTextMaterial(writer.texture, COLOR, INTENSITY),
      writer,
    };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      writer.texture.dispose();
    },
    [geometry, material, writer],
  );

  useEffect(() => {
    const onScroll = () => {
      state.current.lastScrollAt = now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const s = state.current;
    const t = now();

    // A dialog over the scene pauses everything, and restarts the wait.
    if (openProjectSlug()) s.lastScrollAt = t;
    // Each shatter is a new descent: every piece may whisper again.
    if (experience.shatteredAt !== s.run) {
      s.run = experience.shatteredAt;
      s.whispered.clear();
    }

    if (s.startedAt === null && experience.shattered && experience.rebuildingAt === null) {
      const screens = window.scrollY / window.innerHeight;
      const project = Math.round(screens) - 1;
      const stopped = Math.abs(screens - (project + 1)) < AT_PROJECT && t - s.lastScrollAt > IDLE_DELAY;
      if (stopped && project >= 0 && project < projects.length && !s.whispered.has(project)) {
        s.whispered.add(project);
        const line = s.count++ % LINES.length;
        s.aspect = writer.write(LINES[line]);
        s.from.copy(restingPlace(project)).setX(0).setY(restingPlace(project).y - START_BELOW).setZ(Z);
        s.startedAt = t;
        void speak(descentClip(line));
      }
    }

    const age = s.startedAt === null ? -1 : t - s.startedAt;
    mesh.visible = age >= 0 && age < LIFETIME && experience.rebuildingAt === null;
    if (!mesh.visible) {
      if (age >= LIFETIME) s.startedAt = null;
      return;
    }

    const progress = age / LIFETIME;
    // Slow start, then sinking: the opposite of the star's rising whispers.
    const travel = progress * progress;
    const size = HEIGHT * (0.9 + 0.1 * progress);
    mesh.position.copy(s.from).setY(s.from.y - DRIFT * travel);
    mesh.scale.set(size * s.aspect, size, 1);
    mesh.quaternion.copy(camera.quaternion);
    (mesh.material as ShaderMaterial).uniforms.uOpacity.value =
      smoothstep(0, FADE_IN, age) * (1 - smoothstep(LIFETIME - FADE_OUT, LIFETIME, age));
  });

  return <mesh ref={ref} geometry={geometry} material={material} visible={false} />;
}
