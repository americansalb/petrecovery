"use client";

/**
 * The top of a match: the way out, the round, the clock, and everybody
 * in it.
 *
 * All the players are always on the screen. They were cards in a strip
 * that scrolled sideways, so on a phone with four in the room two of
 * them were off the edge, in 7 to 9px type. Now each side has an equal
 * column: a player in a free for all, a team in a 2v2 with the one
 * health bar it shares. Yours is first and the order never changes
 * mid-match, so a face stays where you last saw it.
 */

import { X } from "lucide-react";
import { formatScore } from "@/app/lib/geo/distance";
import { TEAMS, isLanguageGame } from "@/app/lib/geo/rooms";
import { TimerRing } from "../GameHud";
import { nameList, teamMembers } from "../../lib/matchPresentation";
import { inkOn } from "../../lib/ink";
import { PlayerBadge, HpBar } from "./PlayersPanel";

const stateOf = (player) =>
  player.eliminated
    ? "out"
    : player.guessed
      ? "guess locked in"
      : player.online === false
        ? "away"
        : "still guessing";

function PlayerColumn({ player, duel }) {
  return (
    <li
      className="pe-side"
      data-you={player.you || undefined}
      data-out={player.eliminated || undefined}
      style={{ "--side": player.color, "--ink": inkOn(player.color) }}
    >
      <span className="pe-side-top">
        <PlayerBadge player={player} size="sm" locked={player.guessed} />
        <span
          className="pe-side-value"
          data-player={player.name}
          data-player-hp={duel ? player.hp : undefined}
        >
          {player.eliminated ? "Out" : formatScore(duel ? player.hp : player.score)}
        </span>
      </span>
      <span className="pe-side-name">{player.you ? "You" : player.name}</span>
      {duel ? <HpBar hp={player.hp} color={player.color} label={`${player.name}, health`} /> : null}
      <span className="sr-only">{stateOf(player)}</span>
    </li>
  );
}

function TeamColumn({ team, members }) {
  const hp = members[0]?.hp ?? 0;
  const out = members.length > 0 && members.every((p) => p.eliminated);
  return (
    <li
      className="pe-side pe-side--team"
      data-you={members.some((p) => p.you) || undefined}
      data-out={out || undefined}
      style={{ "--side": team.color, "--ink": inkOn(team.color) }}
    >
      <span className="pe-side-top">
        <span className="pe-side-badges">
          {members.map((p) => (
            <PlayerBadge key={p.id} player={p} size="sm" locked={p.guessed} />
          ))}
        </span>
        <span className="pe-side-value" data-team={team.id} data-team-hp={hp}>
          {out ? "Out" : formatScore(hp)}
        </span>
      </span>
      <span className="pe-side-name">
        {members.length ? nameList(members, { cap: true }) : `${team.name} left`}
      </span>
      <HpBar hp={hp} color={team.color} label={`${team.name} team, health`} />
      <span className="sr-only">
        {members.map((p) => `${p.name}: ${stateOf(p)}`).join(", ")}
      </span>
    </li>
  );
}

export default function MatchHud({ state, secondsLeft, onLeave }) {
  const { room, players } = state;
  const duel = room.variant === "duel";
  const teams = room.config?.teams === true;
  const guessing = room.phase === "guessing";
  const active = players.filter((p) => !p.eliminated);
  const locked = active.filter((p) => p.guessed).length;
  // You first, then a fixed order. The players arrive sorted by health,
  // and in that order the columns swapped places as the bars moved.
  const ordered = [...players].sort(
    (a, b) => Number(Boolean(b.you)) - Number(Boolean(a.you)) || String(a.id).localeCompare(String(b.id)),
  );
  const myTeam = players.find((p) => p.you)?.team ?? 0;
  const sides = TEAMS.slice().sort((a, b) => Number(b.id === myTeam) - Number(a.id === myTeam));
  return (
    <div className="pe-match-hud" data-game={isLanguageGame(room.config) ? "script" : "street"}>
      <div className="pe-match-topline">
        <button type="button" onClick={onLeave} aria-label="Leave the game" title="Leave the game" className="pe-match-leave">
          <X size={20} aria-hidden="true" />
        </button>
        <div className="pe-match-round">
          <strong>
            Round {room.roundIndex + 1} of {room.roundsTotal}
          </strong>
          <div className="pe-round-progress" aria-hidden="true">
            {Array.from({ length: room.roundsTotal }, (_, i) => (
              <span key={i} data-complete={i <= room.roundIndex} />
            ))}
          </div>
        </div>
        <div className="pe-match-clock">
          {guessing && Number.isFinite(secondsLeft) ? (
            <TimerRing secondsLeft={secondsLeft} total={room.config.time} />
          ) : null}
        </div>
      </div>
      {guessing ? (
        <>
          <ul
            className="pe-sides"
            data-count={teams ? sides.length : ordered.length}
            aria-label={teams ? "Teams in this match" : "Players in this match"}
          >
            {teams
              ? sides.map((team) => (
                  <TeamColumn key={team.id} team={team} members={teamMembers(players, team.id)} />
                ))
              : ordered.map((p) => <PlayerColumn key={p.id} player={p} duel={duel} />)}
          </ul>
          <p className="sr-only" aria-live="polite">
            {locked} of {active.length} guesses locked in
          </p>
        </>
      ) : null}
    </div>
  );
}
