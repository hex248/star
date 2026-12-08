"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { cameraDepth } from "./descent";
import { experience } from "./experience";

/** Higher follows the scroll more tightly; lower glides more. */
const FOLLOW = 6;

/** Moves the camera down the descent as the page scrolls. */
export function CameraRig() {
  useEffect(() => {
    // Every visit starts at the star: don't restore a scroll position from
    // before a reload into a page that is locked until the star breaks.
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  useFrame(({ camera }, delta) => {
    const target = experience.shattered ? cameraDepth() : 0;
    const follow = 1 - Math.exp(-FOLLOW * Math.min(delta, 0.1));
    camera.position.setY(camera.position.y + (target - camera.position.y) * follow);
  });

  return null;
}
