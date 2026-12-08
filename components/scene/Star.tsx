"use client";

import { type ThreeEvent, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { LOD, Mesh, type ShaderMaterial, Vector2, type Vector4 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { stopHum } from "@/components/audio/hum";
import { playSfx } from "@/components/audio/sfx";
import { experience, now } from "./experience";
import { fracture } from "./fracture";
import { type ShatterSource, Shards } from "./Shards";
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
/** Clicks it takes to shatter the star. */
const SHATTER_CLICKS = 12;
/** Random fracture seeds on top of the click points, scattered within this
 * radius (the tips reach 1). */
const RANDOM_SEEDS = 22;
const SEED_RADIUS = 0.95;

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
  });

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const clock = useThree((s) => s.clock);
  const [shattered, setShattered] = useState<ShatterSource | null>(null);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const lod = e.eventObject as LOD;
    const material = starMaterial(lod);
    const clicks = experience.starClicks++;

    experience.lastClickAt = now();
    addImpact(material, lod.worldToLocal(e.point.clone()), clock.elapsedTime);
    playSfx("chime", chimeBreakage(clicks));
    playSfx("crackle");

    if (clicks + 1 < SHATTER_CLICKS) return;
    experience.shattered = true;
    playSfx("shatter");
    stopHum();
    document.body.style.cursor = "";
    // Fracture seeds: every click point, so the most-hit areas break into
    // smaller pieces, plus random ones across the star.
    const { uImpacts, uImpactCount } = material.uniforms;
    const seeds = (uImpacts.value as Vector4[]).slice(0, uImpactCount.value).map((v) => new Vector2(v.x, v.y));
    for (let i = 0; i < RANDOM_SEEDS; i++) {
      const r = SEED_RADIUS * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      seeds.push(new Vector2(r * Math.cos(a), r * Math.sin(a)));
    }
    const mesh = lod.levels[0].object as Mesh;
    setShattered({
      pieces: fracture(mesh.geometry, mesh.matrix, seeds),
      matrix: lod.matrix.clone(),
      material,
    });
  };

  if (shattered) return <Shards source={shattered} />;

  return (
    <primitive
      ref={ref}
      object={lod}
      scale={STAR_SCALE}
      onClick={onClick}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  );
}
