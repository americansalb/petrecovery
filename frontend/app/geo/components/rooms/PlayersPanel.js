"use client";

/**
 * The two marks a player carries through a match: a coloured badge with
 * their initials, and their health.
 *
 * The badge is dark ink on a bright colour. It was white, which on the
 * yellow and the pale blue could not be read at badge size.
 */

import { Check } from "lucide-react";
import { DUEL_START_HP, initials } from "@/app/lib/geo/rooms";

const SIZES = {
  xs: "h-6 w-6 text-[11px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
};

export function PlayerBadge({ player, size = "md", locked = false }) {
  return (
    <span
      className={`relative inline-flex ${SIZES[size] || SIZES.md} shrink-0 items-center justify-center rounded-full font-bold leading-none text-pe-on-action ring-2 ring-white`}
      style={{
        backgroundColor: player.color,
        filter: player.eliminated ? "grayscale(0.8)" : undefined,
        // A frame from the shop sits outside the ring.
        boxShadow: player.cosmetics?.frame
          ? `0 0 0 3px ${player.cosmetics.frame}`
          : undefined,
      }}
      title={player.name}
    >
      {initials(player.name)}
      {locked ? (
        <span className="pe-badge-lock" aria-hidden="true">
          <Check size={10} strokeWidth={4} />
        </span>
      ) : player.online === false ? (
        <span className="pe-badge-away" aria-hidden="true" />
      ) : null}
    </span>
  );
}

export function HpBar({ hp, max = DUEL_START_HP, color, damage = 0, label = "Health" }) {
  const value = Math.max(0, Math.min(max, Number(hp) || 0));
  const pct = (value / max) * 100;
  const loss = Math.max(0, Math.min(max - value, damage));
  return (
    <div
      className="pe-hp-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuetext={`${value} HP`}
    >
      <span
        className="pe-hp-fill"
        style={{ width: `${pct}%`, backgroundColor: color || "rgb(var(--pe-good))" }}
      />
      {loss > 0 ? (
        <span
          className="pe-hp-loss"
          style={{ left: `${pct}%`, width: `${(loss / max) * 100}%` }}
        />
      ) : null}
    </div>
  );
}
