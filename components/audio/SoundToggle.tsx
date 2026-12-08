"use client";

import { useState } from "react";
import { setMuted } from "./audio";

/** Corner text button that mutes and unmutes all audio. */
export function SoundToggle() {
  const [muted, setMutedState] = useState(false);

  return (
    <button
      type="button"
      className="text-button sound-toggle"
      onClick={() => {
        setMuted(!muted);
        setMutedState(!muted);
      }}
    >
      {muted ? "sound off" : "sound on"}
    </button>
  );
}
