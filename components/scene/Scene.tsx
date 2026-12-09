"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { Layers } from "three";
import { CameraRig } from "./CameraRig";
import { DescentWhisper } from "./DescentWhisper";
import { RENDER_SCALE } from "./look";
import { PostPass } from "./PostPass";
import { Star } from "./Star";
import { TEXT_LAYER } from "./text-texture";
import { Whisper } from "./Whisper";

const RAYCAST_LAYERS = new Layers();
RAYCAST_LAYERS.enable(TEXT_LAYER);

export default function Scene() {
  return (
    <Canvas
      // Shaders handle colour themselves; no tone mapping.
      flat
      // The post pass renders at reduced resolution, so MSAA on the canvas is wasted.
      gl={{ antialias: false }}
      dpr={Math.min(window.devicePixelRatio, 2) * RENDER_SCALE}
      camera={{ position: [0, 0, 5.5], fov: 35 }}
      // Clicks reach text on TEXT_LAYER (project labels) as well as layer 0.
      raycaster={{ layers: RAYCAST_LAYERS }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 1)}
    >
      <Suspense fallback={null}>
        <Star />
      </Suspense>
      <Whisper />
      <DescentWhisper />
      <CameraRig />
      <PostPass />
    </Canvas>
  );
}
