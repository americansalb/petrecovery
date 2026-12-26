"use client";

/**
 * The end of a match: who won, where everybody finished, and the next
 * game one tap away.
 *
 * Play again is at the bottom of the screen where the thumb is, like
 * the lobby's Start. In a 2v2 the result belongs to the teams, so they
 * are what is listed, each with its two players.
 */

import { useState } from "react";
import Link from "next/link";
import { Check, LogOut, RefreshCw, Share2 } from "lucide-react";
import { formatScore, ordinal } from "@/app/lib/geo/distance";
import { TEAMS, VARIANTS, initials } from "@/app/lib/geo/rooms";
import { PROVISIONAL_GAMES } from "@/app/lib/geo/rating";
import PlayerName from "../PlayerName";
import RankEmblem from "../RankEmblem";
import Car from "../signs/Car";
import { matchStandings, nameList, placedLeague } from "../../lib/matchPresentation";
import { shareOrCopy } from "../../lib/share";
import { PlayerBadge, HpBar } from "./PlayersPanel";

function MatchRating({ player }) {
  if (!player || !Number.isFinite(player.ratingDelta)) return null;
  const league = placedLeague(player);
  const delta = player.ratingDelta;
  return (
    <div className="pe-match-rating">
      <RankEmblem tier={league} />
      <div>
        <span>Your {league ? "league" : "placement"}</span>
        <strong>
          {league ||
            `${Math.min(player.rating?.games || 0, PROVISIONAL_GAMES)} of ${PROVISIONAL_GAMES} games`}
        </strong>
        <p>
          <b data-positive={delta >= 0}>
            {delta >= 0 ? "+" : ""}
            {delta} rating
          </b>
          {league && Number.isFinite(player.ratingAfter)
            ? ` · ${formatScore(player.ratingAfter)}`
            : ""}
        </p>
      </div>
    </div>
  );
}

function VictoryBurst() {
  return (
    <div className="pe-victory-burst" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i
          key={i}
          style={{
            "--angle": `${i * 30}deg`,
            "--arrival": `${(i % 3) * 60}ms`,
          }}
        />
      ))}
    </div>
  );
}

const wins = (n) => (n ? `${n} round ${n === 1 ? "win" : "wins"}` : "");

/** Every round of the match in one line each: the place, and who got nearest. */
function Rounds({ history, players }) {
  if (!history?.length) return null;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  return (
    <section className="pe-finish-rounds" aria-labelledby="finish-rounds">
      <h2 id="finish-rounds">Rounds</h2>
      <ol>
        {history.map((round) => {
          const best = round.guesses.find((g) => g.rank === 1 && g.score > 0 && byId[g.playerId]);
          const where = round.scriptAnswer
            ? round.scriptAnswer.name
            : [round.answer?.city, round.answer?.country?.name].filter(Boolean).join(", ") || "Unnamed place";
          return (
            <li key={round.index}>
              <span className="pe-finish-round-number">{round.index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{where}</span>
              <span className="pe-finish-round-best">
                {best ? `${byId[best.playerId].you ? "You" : byId[best.playerId].name} ${formatScore(best.score)}` : "Nobody scored"}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function StandingsPanel({ state, onRematch, onLeave, busy, error }) {
  const [copied, setCopied] = useState(false);
  const { room, players, me } = state;
  const duel = room.variant === "duel";
  const teams = room.config?.teams === true;
  const standings = matchStandings(players, room.variant, teams);
  const winners = standings.filter((p) => p.placement === 1);
  const own = standings.find((p) => p.you || p.id === me?.id);
  // Everybody else walking out leaves a winner on their feet even if no
  // round was ever scored.
  const hasWinner = winners.length > 0 && winners.some((p) => (duel ? p.hp > 0 : p.score > 0));
  const won = hasWinner && winners.some((p) => p.id === own?.id);
  const sides = teams ? new Set(winners.map((p) => p.team)).size : winners.length;
  const shared = sides > 1;
  const team = teams ? TEAMS.find((t) => t.id === winners[0]?.team) : null;
  const host = players.find((p) => p.isHost);
  const canHost = me?.isHost || room.hostAway;
  const name = room.match || VARIANTS[room.variant]?.label || room.variant;

  const title = !hasWinner
    ? "Match complete"
    : shared
      ? "Draw"
      : teams
        ? won
          ? "Your team won"
          : `${team?.name} won`
        : won
          ? "You won"
          : `${winners[0].name} won`;
  const line = !hasWinner
    ? "Nobody scored."
    : shared
      ? teams
        ? "Both teams finished level."
        : `${nameList(winners, { cap: true })} finished level.`
      : teams
        ? `${nameList(winners, { cap: true })} finished with ${formatScore(winners[0].hp)} health.`
        : won
          ? players.length > 1
            ? duel
              ? `You finished with ${formatScore(own.hp)} health.`
              : `You scored ${formatScore(own.score)} points.`
            : "Everyone else left."
          : own
            ? `You finished ${ordinal(own.placement)} of ${standings.length}.`
            : "";

  const score = (p) => (duel ? `${formatScore(p.hp)} HP` : `${formatScore(p.score)} points`);
  const text = [
    `Probably Earth, ${name}, ${room.roundsTotal} rounds`,
    ...(teams
      ? TEAMS.map((t) => standings.filter((p) => p.team === t.id))
          .filter((list) => list.length)
          .sort((a, b) => a[0].placement - b[0].placement)
          .map((list) => `${list[0].placement}. ${list.map((p) => p.name).join(" and ")}: ${score(list[0])}`)
      : standings.map((p) => `${p.placement}. ${p.name}: ${score(p)}`)),
  ].join("\n");
  const share = async () => {
    if ((await shareOrCopy({ title: "Probably Earth", text })) === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const board = teams
    ? TEAMS.map((t) => ({ ...t, members: standings.filter((p) => p.team === t.id) }))
        .filter((t) => t.members.length)
        .sort((a, b) => a.members[0].placement - b.members[0].placement)
    : [];

  return (
    <div className="pe-room-stage pe-lobby absolute inset-0 z-40 bg-pe-canvas">
      <div className="pe-lobby-page pe-match-finish" data-won={won || undefined}>
        <div className="pe-finish-road" style={{ "--lanes": standings.length }} aria-hidden="true">
          {standings.map((p) => (
            <div key={p.id} className="pe-finish-lane" style={{ "--back": Math.min(3, p.placement - 1) }}>
              <Car color={p.color} label={initials(p.name)} width={56} />
            </div>
          ))}
          {won ? <VictoryBurst /> : null}
        </div>
        <div className="pe-finish-hero pe-board mb-5">
          <h1>{title}</h1>
          {line ? <p>{line}</p> : null}
        </div>

        <section aria-labelledby="final-standings">
          <h2 id="final-standings" className="sr-only">Final standings</h2>
          <ol className="pe-finish-board">
            {teams
              ? board.map((t, i) => (
                  <li key={t.id} className="pe-finish-row pe-finish-row--team" data-you={t.members.some((p) => p.you) || undefined} style={{ "--side": t.color, "--arrival": `${120 + i * 80}ms` }}>
                    <div className="flex w-full items-center gap-3">
                      <span className="pe-finish-position">{t.members[0].placement}</span>
                      <strong className="pe-finish-team">{t.name}</strong>
                      <span className="flex-1" />
                      <strong className="pe-finish-score">{formatScore(t.members[0].hp)}<small> HP</small></strong>
                    </div>
                    <HpBar hp={t.members[0].hp} color={t.color} label={`${t.name} team, health`} />
                    {t.members.map((p) => (
                      <div key={p.id} className="pe-finish-mate">
                        <PlayerBadge player={p} size="sm" />
                        <PlayerName name={p.name} cosmetics={p.cosmetics} you={p.you} className="min-w-0 flex-1" />
                        <span>{formatScore(p.score)} points</span>
                      </div>
                    ))}
                  </li>
                ))
              : standings.map((p, i) => (
                  <li key={p.id} className="pe-finish-row" data-you={p.you || undefined} style={{ "--side": p.color, "--arrival": `${120 + i * 60}ms` }}>
                    <span className="pe-finish-position">{p.placement}</span>
                    <PlayerBadge player={p} />
                    <div className="min-w-0 flex-1">
                      <PlayerName name={p.name} cosmetics={p.cosmetics} you={p.you} className="pe-finish-name" />
                      <span className="pe-finish-note">
                        {[
                          p.eliminated && Number.isInteger(p.outRound) ? `Out in round ${p.outRound + 1}` : "",
                          wins(p.roundWins),
                        ].filter(Boolean).join(" · ") || placedLeague(p) || "No round wins"}
                      </span>
                    </div>
                    <div className="text-right">
                      <strong className="pe-finish-score" data-player={p.name} data-player-hp={duel ? p.hp : undefined}>
                        {formatScore(duel ? p.hp : p.score)}
                        <small> {duel ? "HP" : "pts"}</small>
                      </strong>
                      {Number.isFinite(p.ratingDelta) ? (
                        <span className="pe-finish-delta" data-positive={p.ratingDelta >= 0}>
                          {p.ratingDelta >= 0 ? "+" : ""}
                          {p.ratingDelta} rating
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
          </ol>
        </section>

        <MatchRating player={own} />
        <p className="mt-4 text-sm text-pe-muted">
          {own?.pointsEarned > 0 ? (
            <>
              You earned {formatScore(own.pointsEarned)} points.{" "}
              <Link href="/geo/me" className="ui-link">See your profile</Link>.
            </>
          ) : null}
          {teams ? `${own?.pointsEarned > 0 ? " " : ""}2v2 does not change ratings.` : ""}
        </p>

        <Rounds history={state.history} players={players} />

        {error ? <p role="alert" className="ui-error mt-4">{error}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={share} className="ui-btn ui-btn--secondary flex-1">
            {copied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
            {copied ? "Result copied" : "Share result"}
          </button>
          <button type="button" onClick={onLeave} className="ui-btn ui-btn--ghost flex-1">
            <LogOut size={18} aria-hidden="true" />
            Leave room
          </button>
        </div>
      </div>

      <div className="pe-lobby-bar">
        <div className="pe-lobby-bar-inner">
          {room.config?.matchmaking ? (
            <Link href={`/geo/rooms?game=${room.config.game === "script" ? "script" : "street"}`} className="ui-btn ui-btn--primary ui-btn--lg flex-1">
              <RefreshCw size={18} aria-hidden="true" />
              Find another opponent
            </Link>
          ) : room.rematchCode ? (
            <Link href={`/geo/room/${room.rematchCode}?name=${encodeURIComponent(me?.name || "")}`} className="ui-btn ui-btn--primary ui-btn--lg flex-1">
              <RefreshCw size={18} aria-hidden="true" />
              Join the rematch
            </Link>
          ) : canHost ? (
            <button type="button" onClick={onRematch} disabled={busy} className="ui-btn ui-btn--primary ui-btn--lg flex-1">
              <RefreshCw size={18} aria-hidden="true" />
              {busy ? "Opening the next game…" : "Play again"}
            </button>
          ) : (
            <p className="flex-1 py-3 text-center text-pe-muted" role="status">
              {host ? `${host.name} can start the next game.` : "Waiting for the next game."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
