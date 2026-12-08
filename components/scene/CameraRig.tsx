"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { cameraDepth, GRAVITY, SPACING } from "./descent";
import { experience, now } from "./experience";

/** Higher follows the scroll more tightly; lower glides more. */
const FOLLOW = 6;
/** Seconds after the shatter before the camera starts falling with the pieces. */
const FALL_DELAY = 0.15;

/**
 * Moves the camera down the descent as the page scrolls. Right after the
 * shatter it scrolls the page itself, falling with the pieces to the first
 * project, unless the visitor takes over by scrolling.
 */
export function CameraRig() {
  // "waiting" until the shatter, "falling" while it scrolls for the visitor.
  const fall = useRef<"waiting" | "falling" | "done">("waiting");

  useEffect(() => {
    // Every visit starts at the star: don't restore a scroll position from
    // before a reload into a page that is locked until the star breaks.
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    // Any input of the visitor's own ends the automatic fall.
    const takeOver = () => {
      if (fall.current === "falling") fall.current = "done";
    };
    const events = ["wheel", "touchstart", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, takeOver, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, takeOver));
  }, []);

  useFrame(({ camera }, delta) => {
    const { shattered, shatteredAt } = experience;

    if (shattered && shatteredAt !== null && fall.current !== "done") {
      // Free fall, the same as the pieces, down to the first project.
      const t = Math.max(0, now() - shatteredAt - FALL_DELAY);
      const depth = Math.min(SPACING, 0.5 * GRAVITY * t * t);
      fall.current = depth >= SPACING ? "done" : "falling";
      window.scrollTo(0, (depth / SPACING) * window.innerHeight);
    }

    const target = shattered ? cameraDepth() : 0;
    const follow = 1 - Math.exp(-FOLLOW * Math.min(delta, 0.1));
    camera.position.setY(camera.position.y + (target - camera.position.y) * follow);
  });

  return null;
}
