/**
 * The room store on Prisma. Same contract as memoryRoomStore.js.
 * updateRoom with expectVersion is an updateMany on (id, version), so
 * exactly one of two racing requests wins a phase transition.
 *
 * With no DATABASE_URL, and outside production, the export at the bottom
 * of this file is the in-memory store instead. That is what lets someone
 * clone the repository and play without installing Postgres; the cost is
 * that everything is forgotten on restart, which is said out loud rather
 * than discovered.
 */

import prisma from '@/app/lib/geo/server/db';
import { seasonFor } from '@/app/lib/geo/season';
import { createMemoryRoomStore } from './memoryRoomStore';
import { enabledVoices, voiceClip } from './voice';

const include = {
  players: { orderBy: { joinedAt: 'asc' } },
  rounds: { include: { guesses: true }, orderBy: { index: 'asc' } },
};

export function databaseStoreFor(prisma) { return {
  async withRatingLock(work) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(73041929)`;
      return work(databaseStoreFor(tx));
    }, { maxWait: 10000, timeout: 10000 });
  },
  async withAccountLock(work) {
    return prisma.$transaction(async (tx) => {
      // First sign-in claims both an account and a guest profile. Serialize
      // that small DB-only operation across instances, including email/phone
      // attempts sharing one guest. Token consumption rolls back on failure.
      // Sending mail and checking SMS codes must remain outside this lock.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(73041928)`;
      return work(databaseStoreFor(tx));
    }, { maxWait: 10000, timeout: 10000 });
  },
  async withMatchmakingLock(work) {
    return prisma.$transaction(async (tx) => {
      // A transaction-scoped lock works across server instances and releases
      // on crash/rollback. Never hold it while fetching imagery or sending mail.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(73041927)`;
      return work(databaseStoreFor(tx));
    }, { maxWait: 10000, timeout: 10000 });
  },
  // Listen (server/listen.js): the voices that are on, and one clip.
  listenVoices() {
    return enabledVoices({ store: prisma });
  },
  listenClip(clip) {
    return voiceClip(clip, { store: prisma });
  },
  getMatchmakingTicket(profileId) {
    return prisma.geoMatchmakingTicket.findUnique({ where: { profileId } });
  },
  putMatchmakingTicket(data) {
    return prisma.geoMatchmakingTicket.upsert({ where: { profileId: data.profileId }, create: data, update: data });
  },
  deleteMatchmakingTicket(profileId) {
    return prisma.geoMatchmakingTicket.deleteMany({ where: { profileId } });
  },
  listMatchmakingOpponents({ game, profileId, since }) {
    return prisma.geoMatchmakingTicket.findMany({
      where: { game, profileId: { not: profileId }, roomCode: null, lastSeenAt: { gte: new Date(since) }, profile: { account: { is: { suspendedAt: null } } } },
      orderBy: [{ joinedAt: 'asc' }, { profileId: 'asc' }],
    });
  },
  getRoomByCode(code) {
    return prisma.geoRoom.findUnique({ where: { code }, include });
  },
  getRoomByCreationKey(creationKey) {
    return prisma.geoRoom.findUnique({ where: { creationKey }, include });
  },
  getRoomById(id) {
    return prisma.geoRoom.findUnique({ where: { id }, include });
  },
  listPublicRooms({ since }) {
    return prisma.geoRoom.findMany({
      where: { visibility: 'public', status: { in: ['lobby', 'playing'] }, lastActiveAt: { gte: new Date(since) } },
      include: { players: true, rounds: { select: { index: true } } },
      orderBy: { lastActiveAt: 'desc' },
      take: 30,
    });
  },
  createRoom(data) {
    return prisma.geoRoom.create({ data, include });
  },
  async updateRoom(id, data, { expectVersion } = {}) {
    const where = expectVersion === undefined ? { id } : { id, version: expectVersion };
    const result = await prisma.geoRoom.updateMany({ where, data });
    return result.count === 1;
  },
  createPlayer(data) {
    return prisma.geoRoomPlayer.create({ data });
  },
  updatePlayer(id, data) {
    return prisma.geoRoomPlayer.update({ where: { id }, data });
  },
  createRound(data) {
    return prisma.geoRoomRound.create({ data });
  },
  updateRound(id, data) {
    return prisma.geoRoomRound.update({ where: { id }, data });
  },
  upsertGuess({ roundId, playerId, ...data }) {
    return prisma.geoRoomGuess.upsert({
      where: { roundId_playerId: { roundId, playerId } },
      create: { roundId, playerId, ...data },
      update: data,
    });
  },
  /**
   * Write a guess row only if the player has none. The reveal's
   * timed-out rows go through this: a real guess that landed while the
   * reveal was being computed must never be overwritten with nulls.
   */
  async createGuessIfAbsent({ roundId, playerId, ...data }) {
    try {
      return await prisma.geoRoomGuess.create({ data: { roundId, playerId, ...data } });
    } catch (error) {
      if (error?.code === 'P2002') return null;
      throw error;
    }
  },

  // Profiles and ratings
  getProfileByTokenHash(tokenHash) {
    return prisma.geoProfile.findUnique({ where: { tokenHash } });
  },
  getProfileByAccountId(accountId) {
    return prisma.geoProfile.findUnique({ where: { accountId } });
  },

  // The game's own accounts (server/accounts.js). Not ReunitePets
  // users: a Probably Earth player is not a pet-site user and does not
  // become one (docs/PROBABLY_EARTH_SPLIT.md, D1).
  getAccountByEmail(email) {
    return prisma.geoAccount.findUnique({ where: { email } });
  },
  getAccountByPhone(phone) {
    return prisma.geoAccount.findUnique({ where: { phone } });
  },
  getAccountById(id) {
    return prisma.geoAccount.findUnique({ where: { id } });
  },
  createAccount(data) {
    return prisma.geoAccount.create({ data });
  },
  updateAccount(id, data) {
    return prisma.geoAccount.update({ where: { id }, data });
  },
  async saveAccountGame(id, expectedRevision, savedGame) {
    const result = await prisma.geoAccount.updateMany({
      where: { id, savedGameRevision: expectedRevision },
      data: { savedGame, savedGameRevision: { increment: 1 } },
    });
    return result.count === 1;
  },
  getAccountById(id) {
    return prisma.geoAccount.findUnique({ where: { id } });
  },
  /** Account deletion (server/accounts.js). Profile rows cascade. */
  deleteAccount(id) {
    return prisma.geoAccount.delete({ where: { id } });
  },
  deleteProfile(id) {
    return prisma.geoProfile.delete({ where: { id } });
  },
  deleteLoginTokensForEmail(email) {
    return prisma.geoLoginToken.deleteMany({ where: { email } });
  },
  // Voices: a contributor's recordings, sets and terms, and any
  // voice made from them (server/recordings.js).
  async deleteVoiceContributions(accountId) {
    await prisma.geoVoiceRecording.deleteMany({ where: { accountId } });
    await prisma.geoVoiceSet.deleteMany({ where: { accountId } });
    await prisma.geoVoice.deleteMany({ where: { kind: 'recorded', voiceId: accountId } });
    await prisma.geoVoiceContributor.deleteMany({ where: { accountId } });
  },
  createLoginToken(data) {
    return prisma.geoLoginToken.create({ data });
  },
  getLoginTokenByHash(tokenHash) {
    return prisma.geoLoginToken.findUnique({ where: { tokenHash } });
  },
  /** The newest sign-in email for an address: only its code counts. */
  getLatestLoginTokenForEmail(email) {
    return prisma.geoLoginToken.findFirst({ where: { email }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  },
  /** One more wrong code against a sign-in email; returns the new count. */
  async countLoginCodeAttempt(id) {
    const row = await prisma.geoLoginToken.update({ where: { id }, data: { codeAttempts: { increment: 1 } }, select: { codeAttempts: true } });
    return row.codeAttempts;
  },
  /** Burn a link. The usedAt guard makes a double click a no-op, not a second sign-in. */
  async useLoginToken(id, at) {
    const done = await prisma.geoLoginToken.updateMany({ where: { id, usedAt: null }, data: { usedAt: at } });
    return done.count === 1;
  },
  /** Housekeeping: drop links nobody followed (server/sweep.js). */
  deleteExpiredLoginTokens(before) {
    return prisma.geoLoginToken.deleteMany({ where: { expiresAt: { lt: before } } });
  },
  /** Cached rounds are read-filtered by expiry; this is what removes them. */
  deleteExpiredRoundCache(before) {
    return prisma.geoRoundCache.deleteMany({ where: { expiresAt: { lt: before } } });
  },
  /** Play-meter rows for days long past. */
  deleteUsageBefore(day) {
    return prisma.geoUsage.deleteMany({ where: { day: { lt: day } } });
  },
  /** A Script report keeps its hashed address only long enough to count repeats once. */
  forgetReportAddressesBefore(before) {
    return prisma.geoScriptReport.updateMany({ where: { createdAt: { lt: before }, NOT: { ipHash: null } }, data: { ipHash: null } });
  },
  /**
   * Rooms nobody will open again: finished a while ago, or abandoned
   * part way. Players, rounds and guesses cascade with them;
   * GeoMatchResult has no foreign key here, so a player's record of the
   * games they played survives the room.
   */
  deleteOldRooms({ finishedBefore, staleBefore }) {
    return prisma.geoRoom.deleteMany({
      where: {
        OR: [
          { status: 'finished', lastActiveAt: { lt: finishedBefore } },
          { status: { not: 'finished' }, lastActiveAt: { lt: staleBefore } },
        ],
      },
    });
  },
  getProfileById(id) {
    return prisma.geoProfile.findUnique({ where: { id } });
  },
  createProfile(data) {
    return prisma.geoProfile.create({ data });
  },
  updateProfile(id, data) {
    return prisma.geoProfile.update({ where: { id }, data });
  },
  // Ratings live per season (server/profiles.js); the current one by
  // default. Season "s0", everything before the first season, is the
  // original GeoRating table; the seasons are GeoSeasonRating.
  getRatings(profileIds, ladder, season = seasonFor().key) {
    if (!profileIds.length) return Promise.resolve([]);
    if (season === 's0') return prisma.geoRating.findMany({ where: { profileId: { in: profileIds }, ladder } }).then((rows) => rows.map((r) => ({ ...r, season: 's0' })));
    return prisma.geoSeasonRating.findMany({ where: { profileId: { in: profileIds }, ladder, season } });
  },
  upsertRating(profileId, ladder, data, season = seasonFor().key) {
    if (season === 's0') {
      return prisma.geoRating.upsert({
        where: { profileId_ladder: { profileId, ladder } },
        create: { profileId, ladder, ...data },
        update: data,
      });
    }
    return prisma.geoSeasonRating.upsert({
      where: { profileId_ladder_season: { profileId, ladder, season } },
      create: { profileId, ladder, season, ...data },
      update: data,
    });
  },
  createMatchResult(data) {
    return prisma.geoMatchResult.create({ data });
  },
  async claimRoomRating(roomId, now) {
    const result = await prisma.geoRoom.updateMany({ where: { id: roomId, ratedAt: null }, data: { ratedAt: new Date(now) } });
    return result.count === 1;
  },
  listLeaderboard(ladder, { limit = 50, minGames = 0, season = seasonFor().key } = {}) {
    const table = season === 's0' ? prisma.geoRating : prisma.geoSeasonRating;
    return table.findMany({
      where: season === 's0' ? { ladder, games: { gte: minGames } } : { ladder, season, games: { gte: minGames } },
      orderBy: [{ rating: 'desc' }, { games: 'desc' }, { profileId: 'asc' }],
      ...(limit == null ? {} : { take: limit }),
      include: { profile: { select: { id: true, name: true, equipped: true } } },
    });
  },
  getRecentResults(profileId, limit = 10) {
    return prisma.geoMatchResult.findMany({ where: { profileId }, orderBy: { createdAt: 'desc' }, take: limit });
  },

  // The play meter (server/meter.js)
  listUsage(subjects, day) {
    if (!subjects.length) return Promise.resolve([]);
    return prisma.geoUsage.findMany({ where: { subject: { in: subjects }, day } });
  },
  async bumpUsage(subject, day, provider, inc = {}) {
    const data = { rounds: inc.rounds || 0, free: inc.free || 0, paid: inc.paid || 0, games: inc.games || 0, challenge: inc.challenge || 0, loads: inc.loads || 0 };
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await prisma.geoUsage.upsert({
          where: { subject_day_provider: { subject, day, provider } },
          create: { subject, day, provider, ...data },
          update: { rounds: { increment: data.rounds }, free: { increment: data.free }, paid: { increment: data.paid }, games: { increment: data.games }, challenge: { increment: data.challenge }, loads: { increment: data.loads } },
        });
      } catch (error) {
        // Two first rounds of the day racing to create the row: retry once.
        if (error?.code !== 'P2002' || attempt) throw error;
      }
    }
    return null;
  },
  async consumePaidRound(profileId) {
    const result = await prisma.geoProfile.updateMany({ where: { id: profileId, paidRounds: { gt: 0 } }, data: { paidRounds: { decrement: 1 } } });
    return result.count === 1;
  },

  // Challenges with a board (server/challenges.js)
  async createChallengeRound(data) {
    try {
      return await prisma.geoChallengeRound.create({ data });
    } catch (error) {
      if (error?.code === 'P2002') return null; // the round was already counted
      throw error;
    }
  },
  async bumpChallengeEntry(profileId, key, { scoreDelta = 0, roundsDelta = 0, rounds, now }) {
    let row;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        row = await prisma.geoChallengeEntry.upsert({
          where: { profileId_key: { profileId, key } },
          create: { profileId, key, total: scoreDelta, rounds: roundsDelta, createdAt: new Date(now) },
          update: { total: { increment: scoreDelta }, rounds: { increment: roundsDelta } },
        });
        break;
      } catch (error) {
        if (error?.code !== 'P2002' || attempt) throw error;
      }
    }
    if (row && rounds && row.rounds >= rounds && !row.finishedAt) {
      row = await prisma.geoChallengeEntry.update({ where: { id: row.id }, data: { finishedAt: new Date(now) } });
    }
    return row;
  },
  getChallengeEntry(profileId, key) {
    return prisma.geoChallengeEntry.findUnique({ where: { profileId_key: { profileId, key } } });
  },
  // `accountsOnly`: the boards people see list signed-in players only
  // (server/challenges.js, challengeBoard). A guest's entry stays held
  // until the profile is bound to an account.
  listChallengeBoard(key, { rounds, limit = 20, accountsOnly = false }) {
    return prisma.geoChallengeEntry.findMany({
      where: { key, rounds: { gte: rounds }, ...(accountsOnly ? { profile: { accountId: { not: null } } } : {}) },
      orderBy: [{ total: 'desc' }, { finishedAt: 'asc' }],
      take: limit,
      include: { profile: { select: { id: true, name: true, equipped: true } } },
    });
  },
  countChallengeEntries(key, { rounds, accountsOnly = false } = {}) {
    const posted = accountsOnly ? { profile: { accountId: { not: null } } } : {};
    return prisma.geoChallengeEntry.count({ where: rounds ? { key, rounds: { gte: rounds }, ...posted } : { key, ...posted } });
  },
  countChallengeBetter(key, { rounds, total, finishedAt, accountsOnly = false }) {
    return prisma.geoChallengeEntry.count({
      where: {
        key,
        rounds: { gte: rounds },
        ...(accountsOnly ? { profile: { accountId: { not: null } } } : {}),
        OR: [{ total: { gt: total } }, { total, finishedAt: { lt: finishedAt } }],
      },
    });
  },

  // The weekly cup's prizes, paid once per week (server/challenges.js)
  async claimChallengeFinal(key, now, prizes = 0) {
    try {
      await prisma.geoChallengeFinal.create({ data: { key, finalizedAt: new Date(now), prizes } });
      return true;
    } catch (error) {
      if (error?.code === 'P2002') return false;
      throw error;
    }
  },
  getChallengeFinal(key) {
    return prisma.geoChallengeFinal.findUnique({ where: { key } });
  },

  // Points, unlocks and badges (server/points.js)
  getProfilesByIds(ids) {
    if (!ids.length) return Promise.resolve([]);
    return prisma.geoProfile.findMany({ where: { id: { in: ids } } });
  },
  async createLedger(data) {
    try {
      return await prisma.geoLedger.create({ data });
    } catch (error) {
      if (error?.code === 'P2002') return null; // this event was already paid
      throw error;
    }
  },
  /** Undo a ledger row whose balance write failed (server/points.js). */
  deleteLedger(id) {
    return prisma.geoLedger.delete({ where: { id } });
  },
  async addPoints(profileId, delta, { requireBalance = false } = {}) {
    const where = requireBalance && delta < 0 ? { id: profileId, points: { gte: -delta } } : { id: profileId };
    const result = await prisma.geoProfile.updateMany({ where, data: { points: { increment: delta } } });
    return result.count === 1;
  },
  listLedger(profileId, limit = 20) {
    return prisma.geoLedger.findMany({ where: { profileId }, orderBy: { createdAt: 'desc' }, take: limit });
  },
  async createUnlock(profileId, itemId, now) {
    try {
      return await prisma.geoUnlock.create({ data: { profileId, itemId, createdAt: new Date(now) } });
    } catch (error) {
      if (error?.code === 'P2002') return null;
      throw error;
    }
  },
  listUnlocks(profileId) {
    return prisma.geoUnlock.findMany({ where: { profileId }, orderBy: { createdAt: 'asc' } });
  },
  async upsertBadge(profileId, countryCode, km, now) {
    const existing = await prisma.geoBadge.findUnique({ where: { profileId_countryCode: { profileId, countryCode } } });
    if (!existing) {
      try {
        const row = await prisma.geoBadge.create({ data: { profileId, countryCode, bestKm: km, createdAt: new Date(now) } });
        return { badge: row, created: true };
      } catch (error) {
        if (error?.code !== 'P2002') throw error;
      }
    }
    const row = await prisma.geoBadge.update({
      where: { profileId_countryCode: { profileId, countryCode } },
      data: km < (existing?.bestKm ?? Infinity) ? { bestKm: km } : {},
    });
    return { badge: row, created: false };
  },
  listBadges(profileId) {
    return prisma.geoBadge.findMany({ where: { profileId }, orderBy: { createdAt: 'desc' } });
  },
  countBadges(profileId) {
    return prisma.geoBadge.count({ where: { profileId } });
  },
}; }

const databaseStore = databaseStoreFor(prisma);

/**
 * The store the game actually uses.
 *
 * Postgres when there is one. Memory when there is not and this is not
 * production, so a clone of the repository is playable with an empty
 * environment: rooms, profiles, ratings and points all work and none of
 * them survive a restart.
 *
 * In production a missing DATABASE_URL stays an error, and it surfaces
 * where it should, as a failing query rather than as a game that
 * silently forgets everyone.
 */
function chooseStore() {
  const hasDatabase = Boolean(process.env.GEO_DATABASE_URL || process.env.DATABASE_URL);
  if (hasDatabase || process.env.NODE_ENV === 'production') return databaseStore;
  // Next dev evaluates this module in multiple route bundles and on hot reload.
  // Keep one process-local store so a room created by /rooms is visible at /rooms/:code.
  if (globalThis.__probablyEarthDevStore) return globalThis.__probablyEarthDevStore;
  console.warn(
    '[geo] No DATABASE_URL, so the game is running on an in-memory store.\n' +
      '      Rooms, profiles, ratings and points all work and are forgotten when this process stops.\n' +
      '      Set DATABASE_URL to keep anything.'
  );
  globalThis.__probablyEarthDevStore = createMemoryRoomStore();
  return globalThis.__probablyEarthDevStore;
}

export const prismaRoomStore = chooseStore();
