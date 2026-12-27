"use client";

/**
 * What a round came to: the place, who was closest, and what it cost.
 *
 * The panel is exactly as tall as what is in it (revealHeight), and the
 * map above takes the rest, so on a phone four players and the map are
 * on one screen with nothing to scroll. In a 2v2 the players are
 * grouped by team, with the guess that counted marked.
 */

import { SkipForward } from "lucide-react";
import { formatDistance, formatScore } from "@/app/lib/geo/distance";
import ClipPlayer from "../listen/ClipPlayer";
import ScriptSample from "../script/ScriptSample";
import { REACTION_EMOJI, sidesStanding } from "@/app/lib/geo/rooms";
import { roundOutcome, teamRound } from "../../lib/matchPresentation";
import { useCountUp } from "../../lib/countUp";
import { inkOn } from "../../lib/ink";
import { PlayerBadge, HpBar } from "./PlayersPanel";
import { ReactionsBar } from "./Reactions";

const ROW = 52;
const TEAM_HEAD = 44;
const TEAM_ROW = 34;
const HEAD = 78;
const FOOT = 60;
/** Listen: what was said, on one line's height, to read and hear again. */
const HEARD = 60;

/**
 * How tall the panel is, in CSS pixels, before the screen caps it. The
 * map frame reads the same number (--reveal-h), so the two always meet.
 * The sizes above are the ones match.css gives those rows.
 */
export function revealHeight(state) {
  const teams = teamRound(state);
  const rows = teams.length
    ? teams.reduce((sum, team) => sum + TEAM_HEAD + team.rows.length * TEAM_ROW, 0)
    : (state?.reveal?.guesses?.length || 0) * ROW;
  return HEAD + (state?.reveal?.heard ? HEARD : 0) + rows + FOOT + 1;
}

function Points({ guess, index, round }) {
  const shown = useCountUp(guess?.score || 0, { key: round, delayMs: 120 + index * 60 });
  return (
    <strong className="pe-round-points" aria-label={`${formatScore(guess?.score || 0)} points`}>
      <span aria-hidden="true">{formatScore(Math.round(shown))}</span>
    </strong>
  );
}

function PlayerRow({ player, guess, index, round, duel }) {
  return (
    <li
      className="pe-round-row"
      data-you={player.you || undefined}
      data-first={(guess.rank === 1 && guess.score > 0) || undefined}
      style={{ "--side": player.color, "--arrival": `${120 + index * 60}ms` }}
    >
      <PlayerBadge player={player} size="sm" />
      <div className="pe-round-player">
        <strong>{player.you ? "You" : player.name}</strong>
        <span>{guess.timedOut ? "No guess" : `${formatDistance(guess.distanceKm)} away`}</span>
      </div>
      <div className="pe-round-score">
        <Points guess={guess} index={index} round={round} />
        {duel ? (
          <span className="pe-round-damage">
            {guess.damage > 0 ? <b>−{formatScore(guess.damage)} </b> : null}
            {player.eliminated ? "Out" : `${formatScore(player.hp)} HP`}
          </span>
        ) : null}
      </div>
      {duel ? <HpBar hp={player.hp} damage={guess.damage} color={player.color} label={`${player.name}, health`} /> : null}
    </li>
  );
}

function TeamRows({ team, round, from }) {
  return (
    <li className="pe-round-team" style={{ "--side": team.color, "--ink": inkOn(team.color), "--arrival": `${120 + from * 60}ms` }} data-you={team.mine || undefined}>
      <div className="pe-round-team-head">
        <strong>{team.mine ? `${team.name}, your team` : team.name}</strong>
        <span className="pe-round-damage">
          {team.damage > 0 ? <b>−{formatScore(team.damage)}</b> : null}
        </span>
        <span className="pe-round-hp" data-team={team.id} data-team-hp={team.hp}>
          {team.out ? "Out" : `${formatScore(team.hp)} HP`}
        </span>
        <HpBar hp={team.hp} damage={team.damage} color={team.color} label={`${team.name} team, health`} />
      </div>
      <ul>
        {team.rows.map(({ player, guess }, i) => (
          <li key={player.id} className="pe-round-mate" data-counts={(i === 0 && team.best > 0) || undefined}>
            <PlayerBadge player={player} size="xs" />
            <strong className="min-w-0 truncate">{player.you ? "You" : player.name}</strong>
            <span className="pe-round-far">{!guess || guess.timedOut ? "No guess" : formatDistance(guess.distanceKm)}</span>
            <Points guess={guess} index={from + i} round={round} />
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function RevealPanel({ state, secondsLeft, onNext, onReact, busy }) {
  const { room, reveal, players, me } = state;
  const duel = room.variant === "duel";
  const teams = teamRound(state);
  const outcome = roundOutcome(state);
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const answer = reveal?.answer;
  const place = [answer?.city, answer?.country?.name].filter(Boolean).join(", ");
  // The place is the answer, so it is set small enough to be read whole.
  const script = reveal?.scriptAnswer;
  const heading = script ? `${script.name} ${script.endonym || ""}` : `00 ${place || "Location revealed"}`;
  const last =
    room.roundIndex + 1 >= room.roundsTotal ||
    (duel && sidesStanding(players, room.config?.teams === true) <= 1);
  const canSkip = (me?.isHost || room.hostAway) && !room.config?.matchmaking;
  return (
    <div
      className="geo-reveal-panel pe-round-reveal pe-sheen absolute inset-x-0 bottom-0 z-40"
      data-outcome={outcome.tone}
    >
      <div className="pe-reveal-inner">
        <div className="pe-reveal-heading">
          <h2>
            {outcome.title}
            {duel && reveal?.multiplier > 1 ? <span> {reveal.multiplier}× damage.</span> : null}
          </h2>
          <p className="pe-reveal-place" style={{ "--chars": heading.length }}>
            {reveal?.scriptAnswer ? (
              <>
                <b>{reveal.scriptAnswer.name}</b> <i>{reveal.scriptAnswer.endonym}</i>
              </>
            ) : (
              <>
                {answer?.country?.flag} <b>{place || "Location revealed"}</b>
              </>
            )}
          </p>
        </div>
        {reveal?.heard ? (
          <div className="pe-reveal-heard">
            <ClipPlayer key={room.roundIndex} token={reveal.heard.token} clips={reveal.heard.clips} size="sm" />
            <ScriptSample text={reveal.heard.text} script={reveal.heard.script} size="sm" />
          </div>
        ) : null}
        <ol className="pe-round-standings" aria-label="This round’s results">
          {teams.length
            ? teams.map((team, i) => <TeamRows key={team.id} team={team} round={room.roundIndex} from={i * 2} />)
            : (reveal?.guesses || []).map((g, i) =>
                byId[g.playerId] ? (
                  <PlayerRow key={g.playerId} player={byId[g.playerId]} guess={g} index={i} round={room.roundIndex} duel={duel} />
                ) : null,
              )}
        </ol>
        <div className="pe-reveal-foot">
          {onReact ? <ReactionsBar onReact={onReact} disabled={busy} emoji={me?.reactions || REACTION_EMOJI} /> : null}
          <div className="pe-reveal-next">
            <span role="timer">
              {last ? "Results" : "Next round"} in {secondsLeft}s
            </span>
            {canSkip ? (
              <button type="button" onClick={onNext} disabled={busy} className="ui-btn ui-btn--secondary" aria-label={last ? "See the results now" : "Start the next round now"} title={last ? "See the results now" : "Start the next round now"}>
                <SkipForward size={18} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
