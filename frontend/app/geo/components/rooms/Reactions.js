"use client";

/** Quick emoji reactions, sent to everyone in the room. */

import { useState } from "react";
import { REACTION_EMOJI } from "@/app/lib/geo/rooms";

export function ReactionsBar({ onReact, disabled, emoji = REACTION_EMOJI }) {
  const [cooldown, setCooldown] = useState(false);
  const send = async (emoji) => {
    if (cooldown || disabled) return;
    setCooldown(true);
    setTimeout(() => setCooldown(false), 1200);
    try {
      await onReact(emoji);
    } catch {
      /* a lost reaction is no loss */
    }
  };
  return (
    <div className="pe-reactions" role="group" aria-label="Send a reaction">
      {emoji.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => send(e)}
          disabled={disabled || cooldown}
          aria-label={`React ${e}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}
