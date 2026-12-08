"use client";

import { useState } from "react";
import { startHum } from "@/components/audio/hum";
import { preloadSfx } from "@/components/audio/sfx";
import { preloadVoice } from "@/components/audio/voice";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { experience, now } from "@/components/scene/experience";

/**
 * Black screen with an "enter" button over the scene. Entering starts the hum
 * (the click is the gesture browsers require for audio), fades the screen away
 * to reveal the star, and shows the sound toggle.
 */
export function EnterGate() {
  const [state, setState] = useState<"waiting" | "fading" | "gone">("waiting");

  return (
    <>
      {state !== "waiting" && <SoundToggle />}
      {state !== "gone" && (
        <div
          className="gate"
          data-state={state}
          onTransitionEnd={(e) => e.target === e.currentTarget && setState("gone")}
        >
          <button
            type="button"
            className="text-button"
            autoFocus
            disabled={state !== "waiting"}
            onClick={() => {
              void startHum();
              preloadSfx();
              preloadVoice();
              experience.enteredAt = now();
              setState("fading");
            }}
          >
            enter
          </button>
        </div>
      )}
    </>
  );
}
