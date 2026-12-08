"use client";

import { type ThreeEvent, useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { LOD, Mesh, type ShaderMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { playSfx } from "@/components/audio/sfx";
import { experience, now } from "./experience";
import { addImpact, createStarMaterial } from "./StarMaterial";

const STAR_URL = "/models/star.glb";
const STAR_COLOR = "#ff3d6e";
/** Emissive strength relative to STAR_COLOR. Drives how much the star glows. */
const STAR_EMISSION = 0.3;
/** Camera distance beyond which `star_lod` is drawn instead of `star`. */
const LOD_DISTANCE = 8;
/** Radians per second around the vertical axis. */
const SPIN_SPEED = 0.8;
const STAR_SCALE = 0.6;

/** Cents the chime drops per previous click, plus up to ± half that at random. */
const BREAK_CENTS_PER_CLICK = 30;
const MAX_DETUNE_CENTS = 1200;
/** Warble depth added per previous click, in cents, up to a cap. */
const WARBLE_CENTS_PER_CLICK = 6;
const MAX_WARBLE_CENTS = 50;

/**
 * The chime goes further out of tune with every click, as if the star is
 * being broken. The first click plays clean.
 */
function chimeBreakage(previousClicks: number) {
  const drift = BREAK_CENTS_PER_CLICK * previousClicks;
  const jitter = (Math.random() - 0.5) * drift;
  return {
    detune: -Math.min(MAX_DETUNE_CENTS, drift + jitter),
    warble: Math.min(MAX_WARBLE_CENTS, WARBLE_CENTS_PER_CLICK * previousClicks),
  };
}

/** The material shared by every LOD level. */
const starMaterial = (lod: LOD) => (lod.levels[0].object as Mesh).material as ShaderMaterial;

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
    const lod = ref.current;
    if (!lod) return;
    lod.rotation.y += delta * SPIN_SPEED;
    // Update now so the crack space matches this frame's spin.
    lod.updateWorldMatrix(true, false);
    const { uniforms } = starMaterial(lod);
    uniforms.uWorldToStar.value.copy(lod.matrixWorld).invert();
    uniforms.uNow.value = now();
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
        const lod = e.eventObject as LOD;
        addImpact(starMaterial(lod), lod.worldToLocal(e.point.clone()), now());
        playSfx("chime", chimeBreakage(experience.starClicks++));
        playSfx("crackle");
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  );
}
