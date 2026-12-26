/**
 * Profiles and ratings on the room store.
 *
 * A profile is who you are across rooms. Anonymous players hold a
 * token (stored hashed); a signed-in player's profile is bound to their
 * account, so it follows them to other devices. Ratings are computed
 * per ladder from finished rooms by app/lib/geo/rating.js.
 *
 * Server only.
 */

import { hashToken, newPlayerToken } from './rooms';
import { outRoundOf, placeStandings, sanitizeName, sortStandings } from '../rooms';
import { LADDERS, PROVISIONAL_GAMES, RATING_DEFAULT, RD_DEFAULT, displayRating, isProvisional, rateGame } from '../rating';
import { rankingViews } from './rankings';
import { MAX_ROUND_SCORE } from '../distance';
import { equippedView } from '../items';
import { countryByCode } from './countries';
import { carryRating, daysLeft, previousSeasonKey, seasonByKey, seasonFor, seasonReward } from '../season';
import { grant } from './points';

export const LEADERBOARD_MIN_GAMES = PROVISIONAL_GAMES;

const toMs = (v) => (v instanceof Date ? v.getTime() : typeof v === 'number' ? v : v ? Date.parse(v) : null);

/**
 * Find or create the profile for a request.
 * Prefers the signed-in account; binds an anonymous token to it the
 * first time they meet. Returns { profile, token, created }; `token` is
 * set only when a new anonymous token was minted.
 */
/**
 * Thrown when a suspended account tries to play.
 *
 * Suspension used to stop exactly one thing: signing in again. Sessions
 * last ninety days, so anybody already signed in kept playing, kept
 * scoring, kept earning points and badges, and kept their place on the
 * boards. The admin screen said suspended and nothing in the game
 * agreed, which is the worst kind of moderation control: one that looks
 * like it worked.
 *
 * Play hangs off the PROFILE rather than the session, so this is where
 * the check belongs. Refusing here takes the rating, the points, the
 * badges and the boards away at once, and leaves the person able to
 * play as a guest, which is the intent: this suspends an account, not a
 * human being.
 */
export class GeoSuspended extends Error {
  constructor(message = 'This account has been suspended') {
    super(message);
    this.code = 'suspended';
  }
}

export async function resolveProfile(store, { token, accountId, name, now = Date.now(), createIfMissing = true } = {}) {
  // Asked before anything is read or written, so a suspended account
  // cannot even refresh its own lastSeenAt.
  if (accountId && typeof store.getAccountById === 'function') {
    const account = await store.getAccountById(accountId);
    if (account?.suspendedAt) throw new GeoSuspended();
    // A deleted account's still-signed cookie must not attach a new guest
    // profile to a nonexistent account (or lose its name during signup).
    if (!account) accountId = null;
  }
  const hash = token ? hashToken(token) : null;
  // The account is the game's own (server/accounts.js), never a
  // ReunitePets user: that binding was cut deliberately
  // (docs/PROBABLY_EARTH_SPLIT.md, D1).
  const byAccount = accountId ? await store.getProfileByAccountId(accountId) : null;
  const byToken = hash ? await store.getProfileByTokenHash(hash) : null;
  let profile = null;

  if (byAccount) {
    // The account already has a profile, so that one wins and this
    // browser's anonymous profile is left alone rather than folded in.
    // Merging two rating histories has no right answer.
    profile = byAccount;
  } else if (byToken && (!byToken.accountId || byToken.accountId === accountId)) {
    // A shared browser can retain another account's anonymous token.
    // Signed-out play or a different account must not adopt or rename it.
    profile = accountId && !byToken.accountId ? await store.updateProfile(byToken.id, { accountId }) : byToken;
  }

  if (!profile) {
    if (!createIfMissing) return { profile: null, token: null, created: false };
    const fresh = newPlayerToken();
    profile = await store.createProfile({
      tokenHash: hashToken(fresh),
      accountId: accountId || null,
      name: sanitizeName(name),
      createdAt: new Date(now),
      lastSeenAt: new Date(now),
    });
    return { profile, token: fresh, created: true };
  }

  const cleanName = name ? sanitizeName(name) : profile.name;
  const patch = { lastSeenAt: new Date(now) };
  if (cleanName && cleanName !== profile.name) patch.name = cleanName;
  profile = await store.updateProfile(profile.id, patch);
  return { profile, token: null, created: false };
}

/**
 * The current season's rating rows for these profiles, carrying last
 * season's in softly the first time a profile is seen this season
 * (docs/GEO.md, "Seasons") and paying last season's reward once.
 */
export async function ensureSeasonRows(store, profileIds, ladder, now = Date.now()) {
  const ids = [...new Set(profileIds.filter(Boolean))];
  if (!ids.length) return [];
  const season = seasonFor(now);
  const rows = await store.getRatings(ids, ladder, season.key);
  const missing = ids.filter((id) => !rows.some((r) => r.profileId === id));
  const prevKey = previousSeasonKey(season.key);
  if (missing.length && prevKey) {
    const previous = await store.getRatings(missing, ladder, prevKey);
    for (const prev of previous) {
      const carried = carryRating(prev.rating, prev.rd);
      await store.upsertRating(
        prev.profileId,
        ladder,
        { rating: carried.rating, rd: carried.rd, games: 0, wins: 0, podiums: 0, peak: carried.rating, streak: 0, lastPlayedAt: prev.lastPlayedAt || null },
        season.key
      );
      const tier = (await rankingViews(store, ladder, prevKey)).find((r) => r.profileId === prev.profileId)?.tier;
      const reward = seasonReward(tier, prev.games);
      if (reward > 0) {
        const last = seasonByKey(prevKey);
        await grant(store, {
          profileId: prev.profileId,
          amount: reward,
          reason: `Season ${last?.number ?? ''} ${ladder}: ${tier}`.replace(/\s+/g, ' ').trim(),
          ref: `season:${prevKey}:${ladder}`,
          now,
        });
      }
    }
    return store.getRatings(ids, ladder, season.key);
  }
  return rows;
}

/** The season as the screens show it. */
export function seasonView(now = Date.now()) {
  const season = seasonFor(now);
  return { key: season.key, number: season.number, label: season.label, startsAt: Number.isFinite(season.startsAt) ? season.startsAt : null, endsAt: season.endsAt, daysLeft: daysLeft(season, now) };
}

function ratingView(row, placement = null) {
  const rating = row?.rating ?? RATING_DEFAULT;
  const rd = row?.rd ?? RD_DEFAULT;
  const games = row?.games || 0;
  return {
    ...displayRating(rating, rd),
    rating,
    rd,
    games,
    wins: row?.wins || 0,
    podiums: row?.podiums || 0,
    peak: Math.round(row?.peak ?? rating),
    streak: row?.streak || 0,
    provisional: isProvisional(games),
    tier: placement?.tier || null,
    rank: placement?.rank || null,
    population: placement?.population || 0,
    accuracy: placement?.accuracy ?? null,
    lastPlayedAt: toMs(row?.lastPlayedAt),
  };
}

/** What the browser shows for a profile: ratings per ladder and recent games. */
export async function profileSummary(store, profile, { now = Date.now() } = {}) {
  const ratings = {};
  for (const ladder of LADDERS) {
    const [row] = await ensureSeasonRows(store, [profile.id], ladder, now);
    const placement = (await rankingViews(store, ladder, seasonFor(now).key)).find((r) => r.profileId === profile.id);
    ratings[ladder] = ratingView(row, placement);
  }
  const recent = (await store.getRecentResults(profile.id, 10)).map((r) => ({
    roomId: r.roomId,
    ladder: r.ladder,
    placement: r.placement,
    players: r.players,
    score: r.score,
    delta: Math.round(r.ratingAfter - r.ratingBefore),
    after: Math.round(r.ratingAfter),
    at: toMs(r.createdAt),
  }));
  // Points and cosmetics (docs/GEO.md, "Points and cosmetics").
  const [fresh, badgeRows, ledgerRows] = await Promise.all([
    store.getProfileById(profile.id),
    store.listBadges ? store.listBadges(profile.id) : [],
    store.listLedger ? store.listLedger(profile.id, 12) : [],
  ]);
  // XM and XL are Mars and Moon badges from rounds retired 2026-09-23: the rows stay, the profile hides them.
  const badges = badgeRows.filter((b) => !['XM', 'XL'].includes(b.countryCode)).map((b) => {
    const country = countryByCode(b.countryCode);
    return { countryCode: b.countryCode, name: country?.name || b.countryCode, flag: country?.flag || '', bestKm: b.bestKm, at: toMs(b.createdAt) };
  });
  const ledger = ledgerRows.map((r) => ({ kind: r.kind, amount: r.amount, reason: r.reason, at: toMs(r.createdAt) }));
  return {
    id: profile.id,
    name: profile.name,
    signedIn: Boolean(profile.accountId),
    ratings,
    recent,
    provisionalGames: PROVISIONAL_GAMES,
    points: fresh?.points || 0,
    // What is worn was checked against ownership when it was put on (server/points.js).
    equipped: equippedView(fresh?.equipped),
    badges,
    ledger,
    season: seasonView(now),
  };
}

/** Ratings for the players of a room, keyed by profile id. */
export async function ratingsForRoom(store, room) {
  const ladder = room.config?.game === 'script' ? 'script' : room.variant === 'duel' ? 'duel' : 'classic';
  const ids = [...new Set(room.players.map((p) => p.profileId).filter(Boolean))];
  if (!ids.length) return {};
  const [rows, profiles] = await Promise.all([ensureSeasonRows(store, ids, ladder), store.getProfilesByIds ? store.getProfilesByIds(ids) : []]);
  const out = {};
  const rankings = await rankingViews(store, ladder);
  for (const id of ids) {
    out[id] = { ...ratingView(rows.find((r) => r.profileId === id), rankings.find((r) => r.profileId === id)), cosmetics: equippedView(profiles.find((p) => p.id === id)?.equipped) };
  }
  return out;
}

/**
 * Rate a finished room once. Players without a profile are unrated and
 * do not affect anyone. Players who left count as a loss to everyone
 * who stayed. Returns the per-player results, or null when already done.
 */
export async function applyRoomRatings(store, room, now = Date.now()) {
  return store.withRatingLock((locked) => applyRoomRatingsLocked(locked, room, now));
}

async function applyRoomRatingsLocked(store, room, now) {
  if (room.status !== 'finished') return null;
  const claimed = await store.claimRoomRating(room.id, now);
  if (!claimed) return null;

  const ladder = room.config?.game === 'script' ? 'script' : room.variant === 'duel' ? 'duel' : 'classic';
  const isDuel = room.variant === 'duel';
  // A rating says how one person plays. In 2v2 half the result is your
  // teammate's, so those games are for fun and move nobody's rating.
  if (room.config?.teams === true) return [];
  const rated = room.players.filter((p) => p.profileId).map((p) => ({ ...p, outRound: outRoundOf(p, room.rounds) }));
  if (rated.length < 2) return [];

  const stayed = sortStandings(rated.filter((p) => !p.leftAt), room.variant);
  const measureOf = (p) => (isDuel ? (p.eliminated ? 0 : p.hp || 0) : p.score || 0);
  const placements = placeStandings(stayed, { variant: room.variant });
  const rows = await ensureSeasonRows(store, rated.map((p) => p.profileId), ladder, now);
  const seasonKey = seasonFor(now).key;
  const byProfile = Object.fromEntries(rows.map((r) => [r.profileId, r]));

  const entries = rated.map((p) => {
    const row = byProfile[p.profileId];
    const idx = stayed.findIndex((s) => s.id === p.id);
    return {
      id: p.profileId,
      playerId: p.id,
      rating: row?.rating,
      rd: row?.rd,
      lastPlayedAt: row?.lastPlayedAt || null,
      placement: idx >= 0 ? placements[idx] : stayed.length + 1,
      measure: measureOf(p),
      left: Boolean(p.leftAt),
    };
  });
  const scale = isDuel ? 3000 : 0.2 * MAX_ROUND_SCORE * (room.config?.rounds || 5);
  const results = rateGame(entries, { scale, now });

  for (const result of results) {
    const entry = entries.find((e) => e.id === result.id);
    const row = byProfile[result.id];
    const won = result.placement === 1 && !entry.left;
    // Use server-scored guesses, not remaining duel HP or client totals.
    // Every revealed round counts, including timeouts/missing guesses as zero.
    const playedRounds = (room.rounds || []).filter((r) => r.revealedAt);
    const scoredPoints = playedRounds.reduce((sum, r) => sum + Math.max(0, Math.min(MAX_ROUND_SCORE, r.guesses?.find((g) => g.playerId === entry.playerId)?.score || 0)), 0);
    await store.upsertRating(result.id, ladder, {
      rating: result.after,
      rd: result.rdAfter,
      games: (row?.games || 0) + 1,
      scoredPoints: (row?.scoredPoints || 0) + scoredPoints,
      scoredRounds: (row?.scoredRounds || 0) + playedRounds.length,
      wins: (row?.wins || 0) + (won ? 1 : 0),
      podiums: (row?.podiums || 0) + (result.placement <= 3 && !entry.left ? 1 : 0),
      peak: Math.max(row?.peak ?? RATING_DEFAULT, result.after),
      streak: won ? (row?.streak || 0) + 1 : 0,
      lastPlayedAt: new Date(now),
    }, seasonKey);
    await store.createMatchResult({
      roomId: room.id,
      profileId: result.id,
      ladder,
      season: seasonKey,
      placement: result.placement,
      players: rated.length,
      score: Math.round(entry.measure),
      ratingBefore: result.before,
      ratingAfter: result.after,
      rdBefore: result.rdBefore,
      rdAfter: result.rdAfter,
      createdAt: new Date(now),
    });
    await store.updatePlayer(entry.playerId, { ratingBefore: result.before, ratingAfter: result.after, placement: result.placement });
  }
  return results;
}

/**
 * How a ranked solo set is rated.
 *
 * There is no opponent in a solo game, so the opponent is everyone else
 * who played this same hour's five places, taken together as one
 * player: their average rating, their average deviation, their average
 * total. Beat the field and you gain, lose to it and you drop, and the
 * margin is graded exactly as it is in a room, so squeaking past the
 * average is worth less than doubling it.
 *
 * The first person to finish an hour has no field to play. Rather than
 * leave the game unrated, which would punish playing early, they are
 * rated against a newcomer sitting on the default rating with the
 * widest deviation, scoring PAR of a perfect set. A wide deviation
 * barely moves anybody, which is the honest outcome: nothing is known
 * about that hour yet.
 */
const RANKED_PAR = 0.6;

export async function applyRankedSolo(store, { profileId, key, rounds, now = Date.now() }) {
  // Without a profile there is nobody to rate, and an undefined id
  // would key every anonymous player's entry to the same row.
  if (!profileId || !key || !rounds) return null;
  const mine = await store.getChallengeEntry(profileId, key);
  if (!mine || mine.rounds < rounds) return null;

  const board = await store.listChallengeBoard(key, { rounds, limit: 200 });
  const others = board.filter((entry) => entry.profileId && entry.profileId !== profileId);

  const [myRow] = await ensureSeasonRows(store, [profileId], 'solo', now);
  const seasonKey = seasonFor(now).key;

  let fieldRating = RATING_DEFAULT;
  let fieldRd = RD_DEFAULT;
  let fieldTotal = Math.round(RANKED_PAR * MAX_ROUND_SCORE * rounds);
  if (others.length) {
    const rows = await ensureSeasonRows(store, others.map((entry) => entry.profileId), 'solo', now);
    const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
    fieldRating = mean(rows.map((row) => row.rating ?? RATING_DEFAULT));
    // Deviations do not average honestly, but the field is a crowd and
    // a crowd is better known than any one of them: the mean is already
    // generous here.
    fieldRd = mean(rows.map((row) => row.rd ?? RD_DEFAULT));
    fieldTotal = mean(others.map((entry) => entry.total || 0));
  }

  const won = (mine.total || 0) >= fieldTotal;
  const scale = 0.2 * MAX_ROUND_SCORE * rounds;
  const [result] = rateGame(
    [
      {
        id: profileId,
        rating: myRow?.rating,
        rd: myRow?.rd,
        lastPlayedAt: myRow?.lastPlayedAt || null,
        placement: won ? 1 : 2,
        measure: mine.total || 0,
      },
      { id: '__field__', rating: fieldRating, rd: fieldRd, placement: won ? 2 : 1, measure: fieldTotal },
    ],
    { scale, now }
  );

  await store.upsertRating(
    profileId,
    'solo',
    {
      rating: result.after,
      rd: result.rdAfter,
      games: (myRow?.games || 0) + 1,
      scoredPoints: (myRow?.scoredPoints || 0) + Math.max(0, Math.min(MAX_ROUND_SCORE * rounds, mine.total || 0)),
      scoredRounds: (myRow?.scoredRounds || 0) + rounds,
      wins: (myRow?.wins || 0) + (won ? 1 : 0),
      podiums: myRow?.podiums || 0,
      peak: Math.max(myRow?.peak ?? RATING_DEFAULT, result.after),
      streak: won ? (myRow?.streak || 0) + 1 : 0,
      lastPlayedAt: new Date(now),
    },
    seasonKey
  );

  const games = (myRow?.games || 0) + 1;
  const placement = (await rankingViews(store, 'solo', seasonKey)).find((r) => r.profileId === profileId);
  return {
    ladder: 'solo',
    before: result.before,
    after: result.after,
    delta: result.after - result.before,
    games,
    tier: placement?.tier || null,
    // A rating built on four games is mostly noise, so it is not shown
    // as a rank until it has five behind it.
    placements: Math.max(0, PROVISIONAL_GAMES - games),
    provisional: games < PROVISIONAL_GAMES,
    field: { players: others.length, total: Math.round(fieldTotal), rating: Math.round(fieldRating) },
    total: mine.total || 0,
  };
}

/** The ladder table, with the asker's own row even when unranked. */
export async function leaderboard(store, { ladder = 'classic', limit = 50, profileId = null, now = Date.now() } = {}) {
  const which = LADDERS.includes(ladder) ? ladder : 'classic';
  const season = seasonView(now);
  const rankings = await rankingViews(store, which, season.key);
  const view = (r) => ({ profileId: r.profileId, name: r.profile?.name || 'Player', cosmetics: equippedView(r.profile?.equipped), ...ratingView(r, r) });
  const table = rankings.slice(0, limit).map(view);
  let you = null;
  if (profileId) {
    const ranked = rankings.find((r) => r.profileId === profileId);
    if (ranked) you = view(ranked);
    else {
      const [row] = await ensureSeasonRows(store, [profileId], which, now);
      const profile = await store.getProfileById?.(profileId);
      you = { rank: null, profileId, name: profile?.name || 'You', ...ratingView(row) };
    }
  }
  return { ladder: which, minGames: LEADERBOARD_MIN_GAMES, population: rankings.length, season, rows: table, you };
}
