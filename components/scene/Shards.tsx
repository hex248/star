"use client";

import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  type Group,
  type Matrix4,
  type Mesh,
  PlaneGeometry,
  Quaternion,
  type ShaderMaterial,
  Vector3,
} from "three";
import { openProject } from "@/components/project-store";
import { formatPeriod, type Project } from "@/content/projects";
import { GRAVITY, labelPlace, restingPlace } from "./descent";
import { now } from "./experience";
import type { Piece } from "./fracture";
import { createShardMaterial } from "./StarMaterial";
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

const between = (a: number, b: number) => a + Math.random() * (b - a);
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const turn = new Quaternion();
const rest = new Quaternion();
const goal = new Vector3();
const pull = new Vector3();

export type ShatterSource = {
  /** Pieces in project order: pieces[i] belongs to projects[i]. */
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
};

/**
 * The star's pieces: they pop apart, fall, and each lands at its project's
 * depth in the descent, then turns face-on and idles beside its label.
 */
export function Shards({ source }: { source: ShatterSource }) {
  const group = useRef<Group>(null);
  // When each piece landed (seconds), read by its label.
  const landedAt = useRef<(number | null)[]>(source.pieces.map(() => null));
  const material = useMemo(() => createShardMaterial(source.material), [source]);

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
        target: restingPlace(i),
        axis: new Vector3().randomDirection(),
        tumble: between(TUMBLE_MIN, TUMBLE_MAX),
        displayScale: Math.min(MAX_GROW, DISPLAY_RADIUS / piece.radius),
      };
      child.userData.motion = motion;
    });
  }, [source]);

  useFrame((_, rawDelta) => {
    const g = group.current;
    if (!g) return;
    const delta = Math.min(rawDelta, 1 / 20);
    const t = now();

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

  // A landed piece, or its label, opens its project. Falling ones don't.
  const handlers = (i: number): Handlers => ({
    onClick: (e) => {
      if (landedAt.current[i] === null) return;
      e.stopPropagation();
      document.body.style.cursor = "";
      openProject(source.projects[i].slug);
    },
    onPointerOver: () => {
      if (landedAt.current[i] !== null) document.body.style.cursor = "pointer";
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
      {source.projects.map((project, i) => (
        <ProjectLabel key={project.slug} project={project} index={i} landedAt={landedAt} handlers={handlers(i)} />
      ))}
    </>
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
    const fade = landed === null ? 0 : Math.min(1, Math.max(0, (now() - landed - LABEL_DELAY) / LABEL_FADE));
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
