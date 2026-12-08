"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { CameraRig } from "./CameraRig";
import { RENDER_SCALE } from "./look";
import { PostPass } from "./PostPass";
import { Star } from "./Star";
import { Whisper } from "./Whisper";

export default function Scene() {
  return (
    <Canvas
      // Shaders handle colour themselves; no tone mapping.
      flat
      // The post pass renders at reduced resolution, so MSAA on the canvas is wasted.
      gl={{ antialias: false }}
      dpr={Math.min(window.devicePixelRatio, 2) * RENDER_SCALE}
      camera={{ position: [0, 0, 5.5], fov: 35 }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 1)}
    >
      <Suspense fallback={null}>
        <Star />
      </Suspense>
      <Whisper />
      <CameraRig />
      <PostPass />
    </Canvas>
  );
}
