"use client";

import dynamic from "next/dynamic";

// three.js and R3F only run in the browser; load them as a separate chunk and
// skip prerendering.
const Scene = dynamic(() => import("./Scene"), { ssr: false });

export function SceneLoader() {
  return <Scene />;
}
