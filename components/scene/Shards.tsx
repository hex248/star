"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, type Matrix4, Quaternion, type ShaderMaterial, Vector3 } from "three";
import type { Piece } from "./fracture";
import { createShardMaterial } from "./StarMaterial";

/** Outward pop when the star breaks, in star units per second. */
const POP_MIN = 0.3;
const POP_MAX = 1.0;
/** Small upward kick before gravity takes over. */
const KICK_UP_MAX = 0.8;
/** How far the pop scatters out of the star's plane, relative to outward. */
const DEPTH_SPREAD = 1.2;
/** Downward acceleration, in star units per second squared. */
const GRAVITY = 3.5;
/** Light air drag, per second. */
const DRAG = 0.3;
/** Radians per second. */
const SPIN_MIN = 1;
const SPIN_MAX = 4;
/** Pieces below this height (star units) are off screen and stop drawing. */
const FLOOR = -8;

const between = (a: number, b: number) => a + Math.random() * (b - a);
const turn = new Quaternion();
const DOWN = new Vector3(0, -1, 0);

type Motion = {
  velocity: Vector3;
  axis: Vector3;
  spin: number;
};

export type ShatterSource = {
  pieces: Piece[];
  /** Star's transform in the scene at the moment it broke. */
  matrix: Matrix4;
  /** The star's material; the pieces share its uniforms. */
  material: ShaderMaterial;
};

/** The star's pieces popping apart, then tumbling down out of frame. */
export function Shards({ source }: { source: ShatterSource }) {
  const group = useRef<Group>(null);

  const { pieces } = source;
  const material = useMemo(() => createShardMaterial(source.material), [source]);

  useEffect(
    () => () => {
      pieces.forEach((p) => p.geometry.dispose());
      material.dispose();
    },
    [pieces, material],
  );

  // Place the group where the star was, and give each piece its motion.
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    source.matrix.decompose(g.position, g.quaternion, g.scale);
    g.children.forEach((child) => {
      const outward = child.position.clone().setZ(0);
      if (outward.lengthSq() < 1e-4) outward.set(Math.random() - 0.5, Math.random() - 0.5, 0);
      outward.normalize().setZ((Math.random() - 0.5) * DEPTH_SPREAD).normalize();
      const velocity = outward.multiplyScalar(between(POP_MIN, POP_MAX));
      velocity.y += Math.random() * KICK_UP_MAX;
      const motion: Motion = {
        velocity,
        axis: new Vector3().randomDirection(),
        spin: between(SPIN_MIN, SPIN_MAX),
      };
      child.userData.motion = motion;
    });
  }, [source]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    for (const child of g.children) {
      const motion = child.userData.motion as Motion | undefined;
      if (!motion || child.position.y < FLOOR) continue;
      // Star space shares world "down": the star only ever turns about Y.
      motion.velocity.addScaledVector(DOWN, GRAVITY * delta);
      motion.velocity.multiplyScalar(Math.exp(-DRAG * delta));
      child.position.addScaledVector(motion.velocity, delta);
      child.quaternion.premultiply(turn.setFromAxisAngle(motion.axis, motion.spin * delta));
      if (child.position.y < FLOOR) child.scale.setScalar(0);
    }
  });

  return (
    <group ref={group}>
      {pieces.map((piece, i) => (
        <mesh key={i} geometry={piece.geometry} material={material} position={piece.centre} />
      ))}
    </group>
  );
}
