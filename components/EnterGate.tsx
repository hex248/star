"use client";

import { useState } from "react";
import { startHum } from "@/components/audio/hum";

/**
 * Black screen with an "enter" button over the scene. Entering starts the hum
 * (the click is the gesture browsers require for audio) and fades the screen
 * away to reveal the star.
 */
export function EnterGate() {
  const [state, setState] = useState<"waiting" | "fading" | "gone">("waiting");
  if (state === "gone") return null;

  return (
    <div
      className="gate"
      data-state={state}
      onTransitionEnd={(e) => e.target === e.currentTarget && setState("gone")}
    >
      <button
        type="button"
        className="gate-button"
        autoFocus
        disabled={state !== "waiting"}
        onClick={() => {
          void startHum();
          setState("fading");
        }}
      >
        enter
      </button>
    </div>
  );
}
