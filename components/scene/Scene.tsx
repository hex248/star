"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { PostPass } from "./PostPass";
import { Star } from "./Star";

export default function Scene() {
  return (
    <Canvas
      // Shaders handle colour themselves; no tone mapping.
      flat
      // The post pass renders at reduced resolution, so MSAA on the canvas is wasted.
      gl={{ antialias: false }}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5.5], fov: 35 }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 1)}
    >
      <Suspense fallback={null}>
        <Star />
      </Suspense>
      <PostPass />
    </Canvas>
  );
}
