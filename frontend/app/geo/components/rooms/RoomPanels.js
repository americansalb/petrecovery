"use client";

/**
 * The room's non-imagery screens. The bigger ones have files of their
 * own (LobbyPanel, RevealPanel, StandingsPanel); what is here is the way
 * in, the waits between rounds, and the reactions floating over a round.
 * The imagery, map and HUD live in RoomClient.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import {
  DEFAULT_PLAYER_NAME,
  MATCH_TYPES,
  VARIANTS,
  initials,
  matchTypeOf,
} from "@/app/lib/geo/rooms";
import Card from "../ui/Card";
import { nameList } from "../../lib/matchPresentation";
import { PlayerBadge } from "./PlayersPanel";
import Plate from "../signs/Plate";
import Car from "../signs/Car";
import LobbyPanel, { roomRules } from "./LobbyPanel";
import RevealPanel from "./RevealPanel";
import StandingsPanel from "./StandingsPanel";
import { ReactionsBar } from "./Reactions";

export { LobbyPanel, RevealPanel, StandingsPanel, ReactionsBar };

/** One card on the stage: joining a room, or a message about it. */
export function Panel({ children }) {
  return (
    <div className="pe-room-stage absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-pe-canvas px-4 py-10 sm:items-center sm:py-16">
      <Card className="w-full max-w-md">{children}</Card>
    </div>
  );
}

export function JoinPanel({ state, defaultName, onJoin, busy, error }) {
  const room = state.room;
  const finished = room.status === "finished";
  const playing = room.status === "playing";
  const duel = (room.variant || room.config?.variant) === "duel";
  const type = duel ? MATCH_TYPES[matchTypeOf(room.config)] : VARIANTS.classic;
  const seats = Math.max(0, (room.size || 4) - state.players.length);
  // Somebody who followed a friend's invite link is here to play, not to
  // fill in a form. They play under their account's name, which is
  // theirs to change on their profile; the panel used to hold a name box
  // whose contents renamed the account (RoomClient, onJoin).
  const named = defaultName && defaultName !== DEFAULT_PLAYER_NAME;
  const here = state.players.length;
  return (
    <Panel>
      <Plate code={room.code} />
      <h1 className="ui-h1 mt-4 break-words">{room.name}</h1>
      <p className="mt-3 font-semibold text-pe-fg">{type.label}</p>
      <p className="mt-1 text-sm leading-relaxed text-pe-muted">{type.description}</p>
      <p className="mt-2 text-sm text-pe-muted">{roomRules(room)}</p>
      {here && !finished ? (
        <div className="mt-5 flex items-center gap-3">
          <span className="pe-side-badges">
            {state.players.slice(0, 4).map((p) => (
              <PlayerBadge key={p.id} player={p} />
            ))}
          </span>
          <p className="min-w-0 text-sm text-pe-muted">
            {nameList(state.players)} {here === 1 ? "is" : "are"} here
            {playing ? "." : seats ? `. ${seats} ${seats === 1 ? "seat" : "seats"} left.` : ". The room is full."}
          </p>
        </div>
      ) : null}
      {finished ? (
        <div className="mt-6">
          <p className="text-pe-fg">This game is over.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {room.rematchCode ? (
              <Link href={`/geo/room/${room.rematchCode}`} className="ui-btn ui-btn--primary">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Join the rematch
              </Link>
            ) : null}
            <Link href="/geo/rooms" className="ui-btn ui-btn--secondary">
              Back to Multiplayer
            </Link>
          </div>
        </div>
      ) : (
        <form
          method="post"
          className="mt-6 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onJoin();
          }}
        >
          {named ? (
            <p className="text-sm text-pe-muted">
              You will play as{" "}
              <span className="font-semibold text-pe-fg">{defaultName}</span>.
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="ui-btn ui-btn--primary ui-btn--lg ui-btn--block"
          >
            {busy ? "Joining…" : playing ? "Rejoin" : "Join"}
          </button>
        </form>
      )}
      {error ? <p role="alert" className="ui-error mt-3">{error}</p> : null}
      {!finished && (playing || !seats) ? (
        <p className="mt-3 text-sm text-pe-muted">
          {playing
            ? "Already playing? Use the same account to rejoin. New players can join the next game."
            : "Already in this room? Use the same account to come back."}
        </p>
      ) : null}
      {finished ? null : (
        <Link href="/geo/rooms" className="ui-btn ui-btn--ghost ui-btn--block mt-2">
          Back to Multiplayer
        </Link>
      )}
    </Panel>
  );
}

/** Between rounds: your own car, on the way to the next place. */
function OnTheWay({ state }) {
  const me = state.players?.find((p) => p.you);
  return (
    <span className="pe-on-the-way" aria-hidden="true">
      <Car color={me?.color || "#4da3ff"} label={me ? initials(me.name) : ""} width={62} />
    </span>
  );
}

export function LoadingPanel({ state }) {
  const next = Math.min(state.room.roundsTotal, state.room.roundIndex + 2);
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-pe-canvas text-center text-pe-fg"
      role="status"
      aria-live="polite"
    >
      {/* The page is there at once, so the last round does not show
          through it; what it says rises in. */}
      <div className="pe-swap flex flex-col items-center">
        <OnTheWay state={state} />
        <p className="ui-h2 mt-5">
          Round {next} of {state.room.roundsTotal}
        </p>
        <p className="mt-1 text-sm text-pe-muted">
          {state.room.config?.game === "script" ? "Choosing a language" : "Finding a place with imagery"}
        </p>
      </div>
    </div>
  );
}

/** Street: a browser is trying the places offered; the screen waits with it. */
export function LocatingPanel({ state, attempt = 0 }) {
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-pe-canvas text-center text-pe-fg"
      role="status"
      aria-live="polite"
    >
      <div className="pe-swap flex flex-col items-center">
        <OnTheWay state={state} />
        <p className="ui-h2 mt-5">
          Round {state.room.roundIndex + 1} of {state.room.roundsTotal}
        </p>
        <p className="mt-1 text-sm text-pe-muted">
          {attempt > 1 ? "Still looking for a place with imagery" : "Finding a place with imagery"}
        </p>
      </div>
    </div>
  );
}

export function ReactionToasts({ reactions, players }) {
  const byId = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p])),
    [players],
  );
  const [shown, setShown] = useState([]);
  // The newest reaction already shown, by its server timestamp. A ref,
  // not state: a state change here would re-run the effect and cancel
  // the timer that clears the toast.
  const seenRef = useRef(Date.now());
  useEffect(() => {
    const fresh = (reactions || []).filter((r) => r.at > seenRef.current);
    if (!fresh.length) return;
    seenRef.current = fresh[fresh.length - 1].at;
    const shownAt = Date.now();
    // Each toast keeps one key for its whole life. It was keyed on its
    // place in the list, so when the oldest went every other toast got
    // a new key, was mounted again, and started its animation over.
    setShown((list) =>
      [
        ...list,
        ...fresh.map((r, j) => ({ ...r, shownAt, key: `${r.at}-${r.p}-${j}` })),
      ].slice(-6),
    );
    setTimeout(
      () =>
        setShown((list) => list.filter((r) => Date.now() - r.shownAt < 4000)),
      4200,
    );
  }, [reactions]);
  if (!shown.length) return null;
  return (
    <div className="pe-toasts">
      {shown.map((r) => {
        const p = byId[r.p];
        return (
          <div
            key={r.key}
            className="pe-reaction flex items-center gap-1.5 rounded-full border-2 border-pe-fg bg-pe-surface px-3 py-1 text-sm shadow-lg"
          >
            <span className="text-lg">{r.e}</span>
            {p?.color ? <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" /> : null}
            <span className="font-semibold">{r.n}</span>
          </div>
        );
      })}
    </div>
  );
}
