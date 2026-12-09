"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { cameraDepth, GRAVITY, riseProgress, SPACING } from "./descent";
import { experience, now } from "./experience";

/** Higher follows the scroll more tightly; lower glides more. */
const FOLLOW = 6;
/** Tighter during the rebuild, so the rising heart stays centred. */
const FOLLOW_RISING = 30;
/** Seconds after the shatter before the camera starts falling with the pieces. */
const FALL_DELAY = 0.15;

/**
 * Moves the camera down the descent as the page scrolls. The page scrolls
 * itself twice: right after the shatter it falls with the pieces to the first
 * project (unless the visitor takes over), and during the rebuild it rises
 * with the heart back to the star.
 */
export function CameraRig() {
  // The automatic fall, per shatter: "falling" until it reaches the first
  // project or the visitor scrolls themselves.
  const fall = useRef({ run: null as number | null, falling: false });
  // Where the page was when the rebuild started.
  const rise = useRef({ run: null as number | null, from: 0 });

  useEffect(() => {
    // Every visit starts at the star: don't restore a scroll position from
    // before a reload into a page that is locked until the star breaks.
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    // Any input of the visitor's own ends the automatic fall.
    const takeOver = () => {
      fall.current.falling = false;
    };
    const events = ["wheel", "touchstart", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, takeOver, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, takeOver));
  }, []);

  useFrame(({ camera }, delta) => {
    const { shattered, shatteredAt, rebuildingAt } = experience;
    const f = fall.current;
    const r = rise.current;

    if (rebuildingAt !== null) {
      // Rise with the heart, on the same curve, back to the top.
      if (r.run !== rebuildingAt) {
        r.run = rebuildingAt;
        r.from = window.scrollY;
        f.falling = false;
      }
      window.scrollTo(0, r.from * (1 - riseProgress(now() - rebuildingAt)));
    } else if (shattered && shatteredAt !== null) {
      // A new shatter starts a new fall.
      if (f.run !== shatteredAt) {
        f.run = shatteredAt;
        f.falling = true;
      }
      if (f.falling) {
        // Free fall, the same as the pieces, down to the first project.
        const t = Math.max(0, now() - shatteredAt - FALL_DELAY);
        const depth = Math.min(SPACING, 0.5 * GRAVITY * t * t);
        if (depth >= SPACING) f.falling = false;
        window.scrollTo(0, (depth / SPACING) * window.innerHeight);
      }
    }

    const target = shattered ? cameraDepth() : 0;
    const rate = rebuildingAt !== null ? FOLLOW_RISING : FOLLOW;
    const follow = 1 - Math.exp(-rate * Math.min(delta, 0.1));
    camera.position.setY(camera.position.y + (target - camera.position.y) * follow);
  });

  return null;
}
