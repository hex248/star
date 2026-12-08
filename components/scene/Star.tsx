"use client";

import { type ThreeEvent, useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { LOD, Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { playSfx } from "@/components/audio/sfx";
import { experience, now } from "./experience";
import { createStarMaterial } from "./StarMaterial";

const STAR_URL = "/models/star.glb";
const STAR_COLOR = "#ff3d6e";
/** Emissive strength relative to STAR_COLOR. Drives how much the star glows. */
const STAR_EMISSION = 0.3;
/** Camera distance beyond which `star_lod` is drawn instead of `star`. */
const LOD_DISTANCE = 8;
/** Radians per second around the vertical axis. */
const SPIN_SPEED = 0.8;
const STAR_SCALE = 0.6;

export function Star() {
  const gltf = useLoader(GLTFLoader, STAR_URL, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const ref = useRef<LOD>(null);

  const { lod, material } = useMemo(() => {
    const material = createStarMaterial(STAR_COLOR, STAR_EMISSION);
    const lod = new LOD();
    // Clone the nodes (not the geometry) so the quantisation transform glTF
    // stores on each node is kept.
    const levels: [string, number][] = [
      ["star", 0],
      ["star_lod", LOD_DISTANCE],
    ];
    for (const [name, distance] of levels) {
      const source = gltf.scene.getObjectByName(name);
      if (!(source instanceof Mesh)) throw new Error(`${STAR_URL} is missing mesh "${name}"`);
      const mesh = source.clone();
      mesh.material = material;
      lod.addLevel(mesh, distance);
    }
    return { lod, material };
  }, [gltf]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * SPIN_SPEED;
  });

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  return (
    <primitive
      ref={ref}
      object={lod}
      scale={STAR_SCALE}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        experience.starClicked = true;
        experience.flashAt = now();
        playSfx("chime");
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  );
}
