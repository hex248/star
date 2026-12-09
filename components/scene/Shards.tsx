"use client";

import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CircleGeometry,
  type Group,
  type Matrix4,
  type Mesh,
  PlaneGeometry,
  Quaternion,
  type ShaderMaterial,
  Vector3,
} from "three";
import { playSfx } from "@/components/audio/sfx";
import { endingClip, hush, speak } from "@/components/audio/voice";
import { openProject } from "@/components/project-store";
import { formatPeriod, type Project } from "@/content/projects";
import { GRAVITY, heartPlace, labelPlace, RISE_SECONDS, REBUILD_SECONDS, restingPlace, riseProgress } from "./descent";
import { experience, now } from "./experience";
import type { Piece } from "./fracture";
import { createShardMaterial, setCrackFade } from "./StarMaterial";
import { createTextMaterial, createTextWriter, TEXT_LAYER, textWidthRatio } from "./text-texture";

/** Outward pop when the star breaks, world units per second. */
const POP_MIN = 0.2;
const POP_MAX = 0.6;
/** Small upward kick before gravity takes over. */
const KICK_UP_MAX = 0.6;
/** The fastest a piece falls, world units per second. */
const TERMINAL_SPEED = 14;
/** How hard a falling piece steers toward its resting place sideways. */
const STEER = 6;
const STEER_DAMPING = 4;
/** Tumble while falling, radians per second. */
const TUMBLE_MIN = 1;
const TUMBLE_MAX = 4;
/** Landing spring: stiffness and damping (underdamped, so it settles with a bob). */
const SPRING = 40;
const SPRING_DAMPING = 5;
/** Once landed: how fast a piece turns face-on, its slow spin and its bob. */
const SETTLE_RATE = 2.5;
const IDLE_SPIN = 0.35;
const BOB = 0.05;
/** Landed pieces grow to this radius in world units, whatever their size. */
const DISPLAY_RADIUS = 0.5;
/**
 * Radius of the invisible disc that takes a landed piece's clicks: pieces
 * are thin and turn, so clicking their silhouette alone is hit-and-miss.
 */
const HIT_RADIUS = DISPLAY_RADIUS * 1.3;
const MAX_GROW = 3;

const LABEL_TITLE_HEIGHT = 0.3;
const LABEL_DATE_HEIGHT = 0.22;
const LABEL_TITLE_WEIGHT = 700;
const LABEL_DATE_WEIGHT = 500;
const LABEL_TITLE_COLOR = "#ffc2d1";
const LABEL_DATE_COLOR = "#ff9fb8";
/** Labels skip the glow, so these are plain brightness, not bloom drivers. */
const LABEL_TITLE_INTENSITY = 1;
const LABEL_DATE_INTENSITY = 0.75;
/** Labels fade in this long after their piece lands. */
const LABEL_DELAY = 0.4;
const LABEL_FADE = 0.8;

/** "YOU FOUND ME!" above the heart, and how close (in screens) counts as found. */
const FOUND_TEXT = "YOU FOUND ME!";
const FOUND_HEIGHT = 0.36;
const FOUND_ABOVE = 0.95;
const FOUND_COLOR = "#ffc2d1";
const FOUND_NEAR = 0.2;
/** Pieces other than the heart take this share of the rise, so they arrive around the same time. */
const REBUILD_SPREAD_MIN = 0.85;
const REBUILD_SPREAD_MAX = 1.05;
/** Share of the rise over which the cracks fade out. */
const CRACK_HEAL = 0.9;

const between = (a: number, b: number) => a + Math.random() * (b - a);
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const turn = new Quaternion();
const rest = new Quaternion();
const goal = new Vector3();
const pull = new Vector3();

export type ShatterSource = {
  /**
   * Pieces in project order, pieces[i] belonging to projects[i], then one
   * more: the star's heart, which rests below the last project.
   */
  pieces: Piece[];
  projects: readonly Project[];
  /** The star's world transform at the moment it broke. */
  matrix: Matrix4;
  /** The star's material; the pieces share its uniforms. */
  material: ShaderMaterial;
};

type Motion = {
  velocity: Vector3;
  target: Vector3;
  axis: Vector3;
  tumble: number;
  displayScale: number;
  /** Where the piece sat on the whole star, to fly back to. */
  home: { position: Vector3; quaternion: Quaternion; scale: Vector3 };
};

/** Where each piece was when the rebuild started, and how long it takes home. */
type Rewind = { position: Vector3; quaternion: Quaternion; scale: Vector3; duration: number; captured: boolean };

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The star's pieces: they pop apart, fall, and each lands at its project's
 * depth in the descent, then turns face-on and idles beside its label. The
 * heart lands last; clicking it rewinds everything back into the star, then
 * calls `onRebuilt`.
 */
export function Shards({ source, onRebuilt }: { source: ShatterSource; onRebuilt: () => void }) {
  const group = useRef<Group>(null);
  const heart = source.projects.length;
  // When each piece landed (seconds), read by its label.
  const landedAt = useRef<(number | null)[]>(source.pieces.map(() => null));
  const rewind = useRef<Rewind[]>(
    source.pieces.map(() => ({
      position: new Vector3(),
      quaternion: new Quaternion(),
      scale: new Vector3(),
      duration: 0,
      captured: false,
    })),
  );
  const rebuilt = useRef(false);
  const material = useMemo(() => createShardMaterial(source.material), [source]);
  const hitDisc = useMemo(() => new CircleGeometry(HIT_RADIUS, 24), []);
  useEffect(() => () => hitDisc.dispose(), [hitDisc]);

  useEffect(
    () => () => {
      source.pieces.forEach((p) => p.geometry.dispose());
      material.dispose();
    },
    [source, material],
  );

  // Start each piece where it sat on the star, and give it its motion.
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    const starPosition = new Vector3();
    const starRotation = new Quaternion();
    const starScale = new Vector3();
    source.matrix.decompose(starPosition, starRotation, starScale);

    g.children.forEach((child, i) => {
      const piece = source.pieces[i];
      child.position.copy(piece.centre).applyMatrix4(source.matrix);
      child.quaternion.copy(starRotation);
      child.scale.copy(starScale);

      const outward = piece.centre.clone().setZ(0);
      if (outward.lengthSq() < 1e-4) outward.set(Math.random() - 0.5, Math.random() - 0.5, 0);
      outward.normalize().setZ((Math.random() - 0.5) * 0.8).normalize().applyQuaternion(starRotation);
      const velocity = outward.multiplyScalar(between(POP_MIN, POP_MAX)).addScaledVector(UP, Math.random() * KICK_UP_MAX);

      const motion: Motion = {
        velocity,
        target: i === heart ? heartPlace(heart) : restingPlace(i),
        axis: new Vector3().randomDirection(),
        tumble: between(TUMBLE_MIN, TUMBLE_MAX),
        displayScale: Math.min(MAX_GROW, DISPLAY_RADIUS / piece.radius),
        home: { position: child.position.clone(), quaternion: starRotation.clone(), scale: starScale.clone() },
      };
      child.userData.motion = motion;
    });
  }, [source, heart]);

  useFrame((_, rawDelta) => {
    const g = group.current;
    if (!g) return;
    const delta = Math.min(rawDelta, 1 / 20);
    const t = now();

    const { rebuildingAt } = experience;
    if (rebuildingAt !== null) {
      // Rewind: every piece flies home. The heart leads, on the same curve
      // as the camera; the rest arrive around the same time.
      const age = t - rebuildingAt;
      g.children.forEach((child, i) => {
        const m = child.userData.motion as Motion | undefined;
        const r = rewind.current[i];
        if (!m) return;
        if (!r.captured) {
          r.position.copy(child.position);
          r.quaternion.copy(child.quaternion);
          r.scale.copy(child.scale);
          r.duration = RISE_SECONDS * (i === heart ? 1 : between(REBUILD_SPREAD_MIN, REBUILD_SPREAD_MAX));
          r.captured = true;
        }
        const p = i === heart ? riseProgress(age) : easeInOut(Math.min(1, age / r.duration));
        child.position.lerpVectors(r.position, m.home.position, p);
        child.quaternion.slerpQuaternions(r.quaternion, m.home.quaternion, p);
        child.scale.lerpVectors(r.scale, m.home.scale, p);
      });
      // The cracks heal on the way up, so the star arrives whole. The pieces
      // share the star's uniforms, so this fades them on every piece.
      setCrackFade(source.material, 1 - smoothstep(0, RISE_SECONDS * CRACK_HEAL, age));
      if (age >= REBUILD_SECONDS && !rebuilt.current) {
        rebuilt.current = true;
        onRebuilt();
      }
      return;
    }

    g.children.forEach((child, i) => {
      const m = child.userData.motion as Motion | undefined;
      if (!m) return;

      if (landedAt.current[i] === null) {
        // Falling: gravity down, steering sideways toward the resting place.
        m.velocity.addScaledVector(DOWN, GRAVITY * delta);
        if (m.velocity.y < -TERMINAL_SPEED) m.velocity.setY(-TERMINAL_SPEED);
        pull.subVectors(m.target, child.position).multiplyScalar(STEER).addScaledVector(m.velocity, -STEER_DAMPING);
        pull.setY(0);
        m.velocity.addScaledVector(pull, delta);
        child.position.addScaledVector(m.velocity, delta);
        child.quaternion.premultiply(turn.setFromAxisAngle(m.axis, m.tumble * delta));
        if (child.position.y <= m.target.y) landedAt.current[i] = t;
        return;
      }

      // Landed: spring to the resting place (overshooting a little), bob,
      // turn face-on with a slow spin, and grow to display size.
      goal.copy(m.target).setY(m.target.y + Math.sin(t * 0.9 + i) * BOB);
      pull.subVectors(goal, child.position).multiplyScalar(SPRING).addScaledVector(m.velocity, -SPRING_DAMPING);
      m.velocity.addScaledVector(pull, delta);
      child.position.addScaledVector(m.velocity, delta);
      const settle = 1 - Math.exp(-SETTLE_RATE * delta);
      rest.setFromAxisAngle(UP, Math.sin(t * IDLE_SPIN + i) * 0.6);
      child.quaternion.slerp(rest, settle);
      child.scale.lerp(goal.setScalar(m.displayScale), settle);
    });
  });

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  // A landed piece, or its label, opens its project; the heart rebuilds the
  // star. Falling pieces, and anything mid-rebuild, don't respond.
  const handlers = (i: number): Handlers => ({
    onClick: (e) => {
      if (landedAt.current[i] === null || experience.rebuildingAt !== null) return;
      e.stopPropagation();
      document.body.style.cursor = "";
      if (i === heart) {
        experience.rebuildingAt = now();
        hush();
        playSfx("rewind");
      } else {
        openProject(source.projects[i].slug);
      }
    },
    onPointerOver: () => {
      if (landedAt.current[i] !== null && experience.rebuildingAt === null) document.body.style.cursor = "pointer";
    },
    onPointerOut: () => (document.body.style.cursor = ""),
  });

  return (
    <>
      <group ref={group}>
        {source.pieces.map((piece, i) => (
          <mesh key={i} geometry={piece.geometry} material={material} {...handlers(i)} />
        ))}
      </group>
      {source.pieces.map((_, i) => (
        <mesh
          key={i}
          geometry={hitDisc}
          position={i === heart ? heartPlace(heart) : restingPlace(i)}
          visible={false}
          {...handlers(i)}
        />
      ))}
      {source.projects.map((project, i) => (
        <ProjectLabel key={project.slug} project={project} index={i} landedAt={landedAt} handlers={handlers(i)} />
      ))}
      <FoundLabel index={heart} landedAt={landedAt} handlers={handlers(heart)} />
    </>
  );
}

/**
 * "YOU FOUND ME!" above the heart, once the visitor reaches it. Said aloud
 * the first time; clickable like the heart itself.
 */
function FoundLabel({
  index,
  landedAt,
  handlers,
}: {
  index: number;
  landedAt: React.RefObject<(number | null)[]>;
  handlers: Handlers;
}) {
  const mesh = useRef<Mesh>(null);
  const foundAt = useRef<number | null>(null);

  const { geometry, material, position, scale } = useMemo(() => {
    const writer = createTextWriter({ weight: LABEL_TITLE_WEIGHT });
    const aspect = writer.write(FOUND_TEXT);
    return {
      geometry: new PlaneGeometry(1, 1),
      material: createTextMaterial(writer.texture, FOUND_COLOR, LABEL_TITLE_INTENSITY),
      position: heartPlace(index).add(new Vector3(0, FOUND_ABOVE, 0)),
      scale: new Vector3(FOUND_HEIGHT * aspect, FOUND_HEIGHT, 1),
    };
  }, [index]);

  useEffect(
    () => () => {
      geometry.dispose();
      (material.uniforms.uMap.value as { dispose: () => void }).dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const t = now();
    if (foundAt.current === null && landedAt.current[index] !== null) {
      const screens = window.scrollY / window.innerHeight;
      if (Math.abs(screens - (index + 1)) < FOUND_NEAR) {
        foundAt.current = t;
        void speak(endingClip(0));
      }
    }
    const shown = foundAt.current === null ? 0 : Math.min(1, (t - foundAt.current) / LABEL_FADE);
    const rebuilding = experience.rebuildingAt === null ? 1 : Math.max(0, 1 - (t - experience.rebuildingAt) / 0.3);
    (m.material as ShaderMaterial).uniforms.uOpacity.value = shown * rebuilding;
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={position}
      scale={scale}
      onUpdate={(self) => self.layers.set(TEXT_LAYER)}
      {...handlers}
    />
  );
}

type Handlers = {
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver: () => void;
  onPointerOut: () => void;
};

/** A project's title and date beside its piece, fading in once it lands. */
function ProjectLabel({
  project,
  index,
  landedAt,
  handlers,
}: {
  project: Project;
  index: number;
  landedAt: React.RefObject<(number | null)[]>;
  handlers: Handlers;
}) {
  const title = useRef<Mesh>(null);
  const date = useRef<Mesh>(null);

  const lines = useMemo(() => {
    const { position, align } = labelPlace(index);
    const make = (text: string, height: number, y: number, weight: number, color: string, intensity: number) => {
      const writer = createTextWriter({ weight });
      const aspect = writer.write(text);
      const width = height * aspect;
      // Align by shifting the centred plane half its width, less the canvas's
      // side padding so lines of different sizes share an edge.
      const inset = (width - height * textWidthRatio(aspect)) / 2;
      const x = position.x + (align === "left" ? width / 2 - inset : -width / 2 + inset);
      return {
        writer,
        material: createTextMaterial(writer.texture, color, intensity),
        position: new Vector3(x, position.y + y, position.z),
        scale: new Vector3(width, height, 1),
      };
    };
    return [
      make(
        project.title,
        LABEL_TITLE_HEIGHT,
        LABEL_DATE_HEIGHT * 0.55,
        LABEL_TITLE_WEIGHT,
        LABEL_TITLE_COLOR,
        LABEL_TITLE_INTENSITY,
      ),
      make(
        formatPeriod(project.period, { short: true }),
        LABEL_DATE_HEIGHT,
        -LABEL_TITLE_HEIGHT * 0.55,
        LABEL_DATE_WEIGHT,
        LABEL_DATE_COLOR,
        LABEL_DATE_INTENSITY,
      ),
    ];
  }, [project, index]);

  const geometry = useMemo(() => new PlaneGeometry(1, 1), []);

  useEffect(
    () => () => {
      geometry.dispose();
      lines.forEach((l) => {
        l.material.dispose();
        l.writer.texture.dispose();
      });
    },
    [geometry, lines],
  );

  useFrame(() => {
    const landed = landedAt.current[index];
    const t = now();
    const shown = landed === null ? 0 : Math.min(1, Math.max(0, (t - landed - LABEL_DELAY) / LABEL_FADE));
    const rebuilding = experience.rebuildingAt === null ? 1 : Math.max(0, 1 - (t - experience.rebuildingAt) / 0.3);
    const fade = shown * rebuilding;
    for (const mesh of [title.current, date.current]) {
      if (mesh) (mesh.material as ShaderMaterial).uniforms.uOpacity.value = fade;
    }
  });

  return (
    <>
      {lines.map((line, i) => (
        <mesh
          key={i}
          ref={i === 0 ? title : date}
          geometry={geometry}
          material={line.material}
          position={line.position}
          scale={line.scale}
          // Kept out of the glow and colour smear; see TEXT_LAYER.
          onUpdate={(mesh) => mesh.layers.set(TEXT_LAYER)}
          {...handlers}
        />
      ))}
    </>
  );
}
