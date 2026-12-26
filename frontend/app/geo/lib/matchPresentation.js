import { PROVISIONAL_GAMES } from "@/app/lib/geo/rating";
import { TEAMS, placeStandings, sortStandings } from "@/app/lib/geo/rooms";

/** Rating placements cover profile holders; match standings include everyone. */
export function matchStandings(players, variant, teams = false) {
  const sorted = sortStandings(players, variant);
  const places = placeStandings(sorted, { variant, teams });
  return sorted.map((player, i) => ({ ...player, placement: places[i] }));
}

/**
 * Names as a person would say them, with you as "you": "Ada, Grace and
 * Mira". `cap` starts the line with a capital. You always come first.
 */
export function nameList(players, { cap = false } = {}) {
  const names = [...players]
    .sort((a, b) => Number(Boolean(b.you)) - Number(Boolean(a.you)))
    .map((p) => (p.you ? "you" : p.name));
  const text =
    names.length < 2
      ? names.join("")
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return cap && players.some((p) => p.you) ? `Y${text.slice(1)}` : text;
}

/** One team's players in a fixed order, you first. */
export function teamMembers(players, teamId) {
  return players
    .filter((p) => p.team === teamId)
    .sort((a, b) => Number(Boolean(b.you)) - Number(Boolean(a.you)) || String(a.id).localeCompare(String(b.id)));
}

/**
 * A 2v2 round by team, best guess first: who is on it, the guess that
 * counted, what it cost, and the health left. Empty for a free for all.
 */
export function teamRound(state) {
  if (state.room?.config?.teams !== true) return [];
  const guesses = state.reveal?.guesses || [];
  return TEAMS.map((team) => {
    const members = teamMembers(state.players || [], team.id);
    const rows = members
      .map((player) => ({ player, guess: guesses.find((g) => g.playerId === player.id) || null }))
      .sort((a, b) => (b.guess?.score || 0) - (a.guess?.score || 0));
    return {
      ...team,
      mine: members.some((p) => p.you),
      members,
      rows,
      best: rows[0]?.guess?.score || 0,
      damage: rows[0]?.guess?.damage || 0,
      hp: members[0]?.hp ?? 0,
      out: members.length > 0 && members.every((p) => p.eliminated),
    };
  })
    .filter((team) => team.members.length)
    .sort((a, b) => b.best - a.best || Number(b.mine) - Number(a.mine));
}

/** Presentation follows server results, including ties and missed rounds. */
export function roundOutcome(state) {
  const guesses = state.reveal?.guesses || [];
  const mine = guesses.find((g) => g.playerId === state.me?.id);
  const player = state.players?.find((p) => p.id === state.me?.id);
  const teams = teamRound(state);
  if (teams.length) {
    const us = teams.find((team) => team.mine);
    const [first, second] = teams;
    if (us?.out) return { title: "Your team is out.", tone: "loss", mine };
    if (!first.best) return { title: "No points this round.", tone: "quiet", mine };
    if (second && first.best === second.best) return { title: "The teams tied.", tone: "quiet", mine };
    if (us && first.id === us.id)
      return { title: "Your team took the round.", tone: "win", mine };
    return { title: `${first.name} takes the round.`, tone: "rival", mine };
  }
  const leaders = guesses.filter(
    (g) => g.rank === 1 && !g.timedOut && g.score > 0,
  );
  if (state.room.variant === "duel" && player?.eliminated && mine?.damage > 0)
    return { title: "You are out.", tone: "loss", mine };
  if (mine?.timedOut)
    return { title: "No pin this round.", tone: "quiet", mine };
  if (!leaders.length)
    return { title: "No points this round.", tone: "quiet", mine };
  if (leaders.some((g) => g.playerId === state.me?.id))
    return {
      title: leaders.length > 1 ? "A shared round win." : "You took the round.",
      tone: "win",
      mine,
    };
  const leader = state.players?.find((p) => p.id === leaders[0].playerId);
  return {
    title:
      leaders.length > 1
        ? "A tie at the top."
        : `${leader?.name || "Another player"} takes the round.`,
    tone: "rival",
    mine,
  };
}

export function placedLeague(player) {
  const rating = player?.rating;
  return rating && !rating.provisional && rating.games >= PROVISIONAL_GAMES
    ? rating.tier
    : null;
}
