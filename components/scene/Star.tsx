"use client";

import { type ThreeEvent, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { LOD, Mesh, type ShaderMaterial, Vector2, type Vector4 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { playSfx } from "@/components/audio/sfx";
import { projects } from "@/content/projects";
import { experience, now } from "./experience";
import { closeDescent, openDescent } from "./descent";
import { fracture, pickSeeds } from "./fracture";
import { type ShatterSource, Shards } from "./Shards";
import { addImpact, clearImpacts, createStarMaterial } from "./StarMaterial";

const STAR_URL = "/models/star.glb";
const STAR_COLOR = "#ff3d6e";
/** Emissive strength relative to STAR_COLOR. Drives how much the star glows. */
const STAR_EMISSION = 0.3;
/** Camera distance beyond which `star_lod` is drawn instead of `star`. */
const LOD_DISTANCE = 8;
/** Radians per second around the vertical axis. */
const SPIN_SPEED = 0.8;
const STAR_SCALE = 0.6;

/** Clicks it takes to shatter the star. */
const SHATTER_CLICKS = 12;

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
    playSfx("crackle");

    if (clicks + 1 < SHATTER_CLICKS) return;
    experience.shattered = true;
    experience.shatteredAt = now();
    playSfx("shatter");
    document.body.style.cursor = "";
    openDescent();

    // One piece per project, broken around where it was hit, plus the heart:
    // the piece nearest the centre, found below the last project. The
    // biggest of the rest go to the projects listed first.
    const { uImpacts, uImpactCount } = material.uniforms;
    const impacts = (uImpacts.value as Vector4[]).slice(0, uImpactCount.value).map((v) => new Vector2(v.x, v.y));
    const mesh = lod.levels[0].object as Mesh;
    const seeds = pickSeeds(mesh.geometry, mesh.matrix, impacts, projects.length + 1);
    const all = fracture(mesh.geometry, mesh.matrix, seeds);
    const heart = all.reduce((best, p) => (p.centre.lengthSq() < best.centre.lengthSq() ? p : best));
    const pieces = [...all.filter((p) => p !== heart).sort((a, b) => b.radius - a.radius), heart];
    setShattered({ pieces, projects, matrix: lod.matrixWorld.clone(), material });
  };

  // The heart was found and everything flew home: the star is whole again,
  // uncracked, and the page goes back to the start of the loop.
  const onRebuilt = () => {
    if (!shattered) return;
    clearImpacts(shattered.material);
    Object.assign(experience, {
      starClicks: 0,
      lastClickAt: now(),
      shattered: false,
      shatteredAt: null,
      rebuildingAt: null,
      rebuiltAt: now(),
    });
    closeDescent();
    setShattered(null);
  };

  if (shattered) return <Shards source={shattered} onRebuilt={onRebuilt} />;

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
