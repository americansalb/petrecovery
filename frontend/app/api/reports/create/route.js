import { NextResponse } from 'next/server';
import { parsePlace } from '@/app/lib/placeLabel';
import prisma from '@/app/lib/prisma';
import bcrypt from 'bcryptjs';
import { sendEmail, sendVerificationEmail, renderBrandedEmail, escapeHtml } from '../../../lib/email';
import { placeholderEmailForPhone } from '@/app/lib/placeholderEmail';
import { sendSms } from '@/app/lib/sms';
import { seedActivation, enqueueCascade } from '@/app/lib/cascade/runCascade';
import { ensureStreets } from '@/app/lib/searchBoard';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import { logEvent } from '@/lib/logging';
import { describePet } from '@/app/lib/species';
import { looksLikeCoordinates, reverseGeocodeLabel } from '@/app/lib/maps/reverseLabel';
import crypto from 'crypto';
import { getEmailBaseUrl } from '@/app/lib/config';
import { withRateLimitAsync, RateLimitPresets, rateLimitResponse } from '@/app/lib/rateLimit';
import { withCaseNumberRetry } from '@/app/lib/caseNumber';
import { forcesCovering, alertForceMembers, countryOfPlace } from '@/app/lib/forceCoverage';
import { lastSeenFromAnswer } from '@/app/lib/lastSeenAnswer';
import { feedPost } from '@/app/lib/forceFeed';
import { fillForceOutlineSoon } from '@/app/lib/forceOutlines';
import { normalizeDetails, isEmptyDetails, needsMedication, healthUrgency, petFieldsFromDetails } from '@/app/lib/caseDetails';
import { signDetailsToken } from '@/app/lib/detailsToken';
import { mintOwnerKey, ownerCookie, madeCookie, casesHeldBy } from '@/app/lib/ownerKey';
import { OPEN_CASE_STATUSES, isCaseOpen } from '@/app/lib/caseStatus';
import { searchHome } from '@/app/lib/searchHome';

/**
 * How many searches one person can have open at once (founder, 2026-11-12:
 * "is it possible to ensure that we don't get spammed? Like one lost pet
 * per person"). Someone who has not signed in is one email, one phone and
 * one browser, and none of those has been proven theirs, so they get one.
 * Someone signed in has confirmed their email, and two pets do get out of
 * the same open gate, so they get a few. A report that is closed (the pet
 * is home, or the search was called off) no longer counts.
 */
const MAX_OPEN_SEARCHES_GUEST = 1;
const MAX_OPEN_SEARCHES_SIGNED_IN = 3;
/**
 * And how many reports one address can send without signing in, whoever it
 * says it is: a few an hour and a handful a day. Every report mints an
 * account and sends email, texts and alerts to neighbours, so making them
 * in bulk is both spam and a bill. Signed-in people are held to their own
 * limit above and not to this one, which a whole office or a phone network
 * can share.
 */
const REPORTS_AN_HOUR = { windowMs: 60 * 60 * 1000, maxRequests: 6, blockDurationMs: 60 * 60 * 1000 };
const REPORTS_A_DAY = { windowMs: 24 * 60 * 60 * 1000, maxRequests: 15, blockDurationMs: 6 * 60 * 60 * 1000 };

// Allow large body for base64 image uploads and longer timeout
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const correlationId = crypto.randomUUID();

  // This route mints accounts and fans out verification email + SMS + the
  // whole cascade, so it must be throttled - otherwise it's an account-flood
  // and Twilio/email cost-DoS vector. Per-IP moderate public-write limit.
  const rl = await withRateLimitAsync(request, RateLimitPresets.PUBLIC_WRITE, 'reports:create');
  if (!rl.success) {
    logEvent({
      event_type: 'report.create.rate_limited',
      correlation_id: correlationId,
      resource_type: 'case',
      action: 'create',
      result: 'failure',
      error_code: 'RATE_LIMITED',
    }).catch(() => {});
    return rateLimitResponse(rl);
  }

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      // Not signed in: the slower limits on top of the one above.
      for (const [limit, name] of [[REPORTS_AN_HOUR, 'reports:create:hour'], [REPORTS_A_DAY, 'reports:create:day']]) {
        const more = await withRateLimitAsync(request, limit, name);
        if (!more.success) {
          logEvent({ event_type: 'report.create.rate_limited', correlation_id: correlationId, resource_type: 'case', action: 'create', result: 'failure', error_code: 'RATE_LIMITED', metadata: { limit: name } }).catch(() => {});
          return rateLimitResponse(more);
        }
      }
      // This browser already has a search open: it holds that search's own key (app/lib/ownerKey.js), so it can
      // be told which, and sent to it.
      // Only searches this browser itself reported, and not one that has run past its date and was never closed.
      const open = (await casesHeldBy(request, { madeHere: true })).filter((c) => c.reportType === 'LOST' && isCaseOpen(c.status) && !(c.expiresAt && new Date(c.expiresAt) < new Date()));
      if (open.length >= MAX_OPEN_SEARCHES_GUEST) {
        const [mine] = open;
        return NextResponse.json(
          {
            error: `You already have a search open for ${mine.petName}. Mark ${mine.petName} found or close that search before reporting another pet, or sign in to report a second one.`,
            code: 'OPEN_REPORT_EXISTS',
            caseNumber: mine.caseNumber,
            // Where that search is run: the pet's own page (app/lib/searchHome.js).
            openUrl: searchHome(mine),
            signInUrl: '/login?callbackUrl=%2Freport%2Fnew',
          },
          { status: 409 }
        );
      }
    }
    const body = await request.json();
    let {
      email, phone, firstName,
      petName, breed, color, size, distinctiveMarks,
      lastSeenAddress, center, radiusMiles, timeElapsed, petType,
      petSize, isIndoorCat, // New fields for probability zones
      photos, locationType, cityName, selectedPetId,
      createAccount, password, // Account creation consent fields
      reporterLocation, // Reporter's auto-detected GPS [lat, lng]
      escapeScenario, // How the pet got out (wizard details step)
      collarInfo, microchipId, // Optional identifiers, stored on the Pet
      details, hasReward, rewardAmount, rewardScamAcknowledged, // the questionnaire (docs/REPORT_QUESTIONNAIRE.md)
    } = body;

    // For dogs, use petSize if provided (more specific than generic size)
    if (petType?.toUpperCase() === 'DOG' && petSize) {
      size = petSize;
    }

    // Default locationType to 'address' for backwards compatibility
    locationType = locationType || 'address';

    // If user is logged in, use their session data
    if (session?.user) {
      email = session.user.email;
      firstName = session.user.name || firstName;
    }

    // Normalize email like /api/auth/register does - a mixed-case email here
    // would create an account that credentials login (which lowercases) can
    // never find, and a duplicate once the user registers properly.
    email = email?.toLowerCase().trim() || null;

    // Phone-only reporters: User.email is required + unique, so synthesize a
    // deterministic placeholder from the phone digits (same phone → same
    // account next time). Placeholder addresses are undeliverable by design;
    // every email send below is skipped for them.
    let phoneOnly = false;
    if (!email && phone) {
      email = placeholderEmailForPhone(phone);
      phoneOnly = true;
    }

    // Validate required fields - need at least email OR phone for contact
    if ((!email && !phone) || !firstName || !petName || !color || !lastSeenAddress || !center) {
      return NextResponse.json(
        { error: 'Missing required fields. Please provide at least an email or phone number.' },
        { status: 400 }
      );
    }

    // The questionnaire (app/lib/caseDetails.js). A reward needs the owner's
    // tick on the scam note first: nobody pays before the pet is back in
    // their hands. The answers also fill the Pet row's own columns.
    const wantsReward = hasReward === true;
    const rewardValue = wantsReward && Number.isFinite(Number(rewardAmount)) && Number(rewardAmount) > 0 ? Math.round(Number(rewardAmount)) : null;
    if (wantsReward && rewardScamAcknowledged !== true) {
      return NextResponse.json(
        { error: 'Tick the note about reward scams before offering a reward.', code: 'REWARD_SCAM_ACK_REQUIRED' },
        { status: 400 }
      );
    }
    // The report form asks the size after posting (founder, 2026-11-17), so a report usually arrives without one.
    // Case.petSize must hold something: it holds MEDIUM, and the answers say it is a placeholder, so no flyer or
    // post calls the pet medium (knownSize in app/lib/caseDetails.js). A cat's indoor answer is kept with them.
    const answers = normalizeDetails({
      ...(details && typeof details === 'object' && !Array.isArray(details) ? details : {}),
      ...(size ? {} : { sizeUnknown: true }),
      ...(petType?.toUpperCase() === 'CAT' && typeof isIndoorCat === 'boolean' ? { indoor: isIndoorCat ? 'INDOOR' : 'OUTDOOR' } : {}),
    });
    const hasAnswers = !isEmptyDetails(answers);
    const petExtras = petFieldsFromDetails(answers);
    collarInfo = collarInfo || petExtras.collarInfo;
    microchipId = microchipId || petExtras.microchipId;
    distinctiveMarks = distinctiveMarks || petExtras.distinctiveMarks;
    escapeScenario = answers.howOut || escapeScenario;
    const urgency = healthUrgency(answers);

    // A pin-only report arrives with raw "lat, lng" as its address: all
    // three client geocoders failed, or the reporter tapped "use my
    // location" with no network for the reverse lookup. Resolve a human
    // label for it, overlapped with the bcrypt hash below so a slow
    // geocoder never adds its full timeout to the post; if it fails the
    // coordinates stay stored, and the display layer knows not to print
    // them.
    const reverseLabelPromise =
      looksLikeCoordinates(lastSeenAddress) && Array.isArray(center)
        ? reverseGeocodeLabel(Number(center[0]), Number(center[1]))
        : Promise.resolve(null);

    let accountCreated = false;
    let tempPassword = null;

    // Password hashing happens BEFORE the transaction opens. bcrypt at cost 12
    // is ~250-500ms of CPU and blocks the event loop, and it used to run inside
    // the interactive transaction below - which takes Prisma's default 5000ms
    // budget. Under any concurrency the budget expired mid-write and the report
    // failed with "Transaction already closed ... 7483ms passed". That is the
    // most important write in the product, failing for the person whose pet has
    // just gone missing.
    //
    // Neither input depends on the lookup inside the transaction, so both can be
    // computed up front. When the user already exists the hash is simply unused;
    // one wasted hash off the transaction's clock is the right trade.
    // Someone not signed in is given the key to this one search (app/lib/ownerKey.js): their browser keeps it, and
    // it is in the link emailed to them, so they can run the search they just started.
    const ownerKey = session?.user ? null : mintOwnerKey();
    const optedInWithPassword = Boolean(password && createAccount);
    const candidateTempPassword = optedInWithPassword ? null : crypto.randomBytes(12).toString('base64');
    const [precomputedPasswordHash, reverseLabel] = await Promise.all([
      bcrypt.hash(optedInWithPassword ? password : candidateTempPassword, 12),
      reverseLabelPromise,
    ]);
    const resolvedLastSeenAddress = reverseLabel || lastSeenAddress;

    // Use transaction to ensure all related records are created atomically
    // User lookup is inside the transaction to prevent race conditions (Fix 5)
    //
    // Wrapped in withCaseNumberRetry: the case number is generated per attempt
    // and Case.caseNumber is @unique, so a genuine collision retries with a new
    // number instead of 500ing the report. Only a caseNumber unique violation
    // retries; everything else propagates.
    const result = await withCaseNumberRetry((caseNumber) => prisma.$transaction(async (tx) => {
      // Check if user exists by email (inside transaction for serialized access)
      let existingUser = await tx.user.findUnique({
        where: { email }
      });

      // An anonymous caller must not be able to post as somebody else. Typing a
      // stranger's address used to attach the case to THEIR account, publish it
      // under their name, and copy their stored phone onto a public record.
      //
      // The test is emailVerified, NOT passwordHash: this endpoint gives every
      // guest a hashed temp password, so a password proves nothing about who
      // owns the address. A verified account means that person clicked a link
      // in that inbox - posting as them anonymously is impersonation. An
      // unverified row is either a guest shell this endpoint minted on an
      // earlier report or a signup that never confirmed, and in both cases
      // nobody has proven ownership, so a repeat guest report still goes
      // through. Mirrors the PHONE_CONFLICT contract just below.
      //
      // Residual, deliberately: an account registered but not yet verified can
      // still be reported against anonymously. Closing that needs verification
      // to be enforced at signup, which is a separate change.
      if (existingUser?.emailVerified && !session?.user) {
        throw new Error('ACCOUNT_EXISTS');
      }

      // One open search to a person who has not signed in, a few to someone who has (see the limits at the top).
      // Counted by the account the report would be filed to, inside the transaction, so two reports sent at
      // once cannot both pass.
      if (existingUser) {
        // A report nobody confirmed runs out after a month: one that ran out and was never closed is not counted.
        const openSearches = await tx.case.count({
          where: { reporterId: existingUser.id, reportType: 'LOST', status: { in: [...OPEN_CASE_STATUSES] }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        });
        // Said for a phone number when the account is one: it has no email and no password.
        if (openSearches >= (session?.user ? MAX_OPEN_SEARCHES_SIGNED_IN : MAX_OPEN_SEARCHES_GUEST)) throw refusal('OPEN_REPORT_EXISTS', { phoneOnly });
      }

      // If user exists and phone wasn't provided, try to get it from their record
      if (existingUser && !phone) {
        phone = existingUser.phone;
      }

      // Check phone uniqueness only if phone is provided and user doesn't exist yet
      if (!existingUser && phone) {
        const phoneExists = await tx.user.findFirst({
          where: { phone }
        });
        if (phoneExists && phoneExists.email !== email) {
          throw new Error('PHONE_CONFLICT:' + phoneExists.email.substring(0, 3) + '***@' + phoneExists.email.split('@')[1]);
        }
      }

      let user = existingUser;

      // Create account if doesn't exist (always need user record for pets/cases)
      if (!user) {
        // Hashed above, outside the transaction - see the note there.
        const passwordHash = precomputedPasswordHash;

        if (optedInWithPassword) {
          // User explicitly opted in with password
          accountCreated = true;
        } else if (session?.user) {
          // Logged in via session
          tempPassword = candidateTempPassword;
          accountCreated = true;
        } else {
          // Guest report - create account but user didn't opt in for full access
          // accountCreated stays false - they didn't explicitly create account
          tempPassword = candidateTempPassword;
        }

        user = await tx.user.create({
          data: {
            email,
            phone,
            firstName,
            passwordHash,
            role: 'USER',
            // Confirmed only by the link in the email sent below, like every other new account.
            emailVerified: null,
          }
        });
      }

      // Use existing pet if selectedPetId provided, otherwise create new
      let pet;
      if (selectedPetId) {
        // Verify the pet belongs to this user PERSONALLY. Roster animals are
        // excluded on purpose: the picker no longer offers them, and the
        // update below would overwrite shelter intake data (name, microchip,
        // primary photo) with whatever the report form carried. A shelter
        // animal that goes missing is a shelter workflow, not a personal
        // lost-pet report.
        pet = await tx.pet.findFirst({
          where: {
            id: selectedPetId,
            ownerId: user.id,
            isDeleted: false,
            managedByShelterId: null,
          }
        });

        if (!pet) {
          throw new Error('Selected pet not found or does not belong to you');
        }

        // A pet already missing has its search: a second one splits the helpers and alerts the force twice.
        // The owner is sent to the open one. A search that ran past its date and was never closed does not count.
        const alreadyMissing = await tx.case.findFirst({
          where: {
            petId: pet.id,
            reportType: 'LOST',
            status: { in: [...OPEN_CASE_STATUSES] },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          // With what says where that search is run (app/lib/searchHome.js), for the link the answer carries.
          select: { caseNumber: true, petName: true, status: true, resolution: true, reportType: true, lastSeenLatitude: true, lastSeenLongitude: true },
        });
        if (alreadyMissing) throw refusal('PET_ALREADY_MISSING', { open: alreadyMissing });

        // Update pet details if they've changed
        pet = await tx.pet.update({
          where: { id: selectedPetId },
          data: {
            name: petName || pet.name,
            color: color || pet.color,
            breed: breed || pet.breed,
            size: size || pet.size,
            distinctiveMarks: distinctiveMarks || pet.distinctiveMarks,
            collarInfo: collarInfo || pet.collarInfo,
            microchipId: microchipId || pet.microchipId,
            primaryPhotoUrl: photos && photos.length > 0 ? photos[0] : pet.primaryPhotoUrl,
            photos: photos && photos.length > 0 ? JSON.stringify(photos) : pet.photos,
          }
        });
      } else {
        // Create new pet record
        pet = await tx.pet.create({
          data: {
            ownerId: user.id,
            name: petName,
            species: (petType || 'OTHER').toUpperCase(),
            breed: breed || '',
            color,
            size: size || 'MEDIUM', // Default to medium if not provided
            distinctiveMarks: distinctiveMarks || '',
            collarInfo: collarInfo || null,
            microchipId: microchipId || null,
            primaryPhotoUrl: photos && photos.length > 0 ? photos[0] : '',
            photos: JSON.stringify(photos || []),
            personality: "[]",
          }
        });
      }

      // Create case. The time is the band the owner picked, counted back from now (app/lib/lastSeenAnswer.js):
      // with the row's createdAt it says which band, so no screen has to show it as an exact time.
      // Both times are written from the one clock, so the band reads back exactly.
      const reportedAt = new Date();
      const lastSeenAt = lastSeenFromAnswer(timeElapsed, reportedAt);
      const petSizeValue = size || 'MEDIUM';

      // Build pet description including indoor/outdoor status for cats.
      // describePet keeps the enum out of prose ("Dark Brown Dog", never
      // "Dark Brown DOG"), and a breed recorded as 'Unknown' is not a word
      // for a poster.
      const petTypeNormalized = (petType || 'OTHER').toUpperCase();
      const knownBreed = breed && breed.toLowerCase() !== 'unknown' ? breed : null;
      let petDescription =
        distinctiveMarks ||
        describePet({ species: petTypeNormalized, breed: knownBreed, color });
      if (petTypeNormalized === 'CAT' && isIndoorCat !== undefined && isIndoorCat !== null) {
        const indoorStatus = isIndoorCat ? 'Indoor cat' : 'Outdoor access cat';
        petDescription = `${indoorStatus}. ${petDescription}`;
      }

      const report = await tx.case.create({
        data: {
          caseNumber,
          petId: pet.id,
          reporterId: user.id,
          reportType: 'LOST',
          petName,
          petSpecies: petTypeNormalized,
          petBreed: breed || 'Unknown',
          petColor: color,
          petSize: petSizeValue,
          petPhotoUrl: photos && photos.length > 0 ? photos[0] : '',
          petDescription,
          ownerName: firstName,
          ownerPhone: phone || 'Not provided',
          ownerEmail: phoneOnly ? 'Not provided' : email,
          createdAt: reportedAt,
          lastSeenAt,
          lastSeenLatitude: center[0],
          lastSeenLongitude: center[1],
          lastSeenAddress: resolvedLastSeenAddress,
          searchRadius: radiusMiles,
          // Guard on null, not truthiness: a valid 0.0 coordinate (equator /
          // prime meridian) is falsy and `0 || null` would drop it.
          reporterLatitude: reporterLocation?.[0] != null ? reporterLocation[0] : null,
          reporterLongitude: reporterLocation?.[1] != null ? reporterLocation[1] : null,
          escapeScenario: escapeScenario || 'unknown',
          status: 'ACTIVE',
          // Lost within the hour, or a pet that needs its medication: urgent.
          priority: timeElapsed === 'less_than_hour' || urgency === 'URGENT' ? 'URGENT' : urgency === 'HIGH' ? 'HIGH' : 'NORMAL',
          details: hasAnswers ? answers : undefined,
          detailsUpdatedAt: hasAnswers ? new Date() : undefined,
          needsMedication: needsMedication(answers),
          hasReward: wantsReward,
          rewardAmount: rewardValue,
          rewardScamAcknowledgedAt: wantsReward ? new Date() : null,
          ...(ownerKey ? { ownerKeyHash: ownerKey.hash, ownerKeyAt: new Date() } : {}),
        }
      });

      return { user, pet, report, isNewUser: !existingUser };
    }, {
      // Defence in depth: the hashing that used to blow this budget is gone,
      // but this callback still does ~10 writes and prod runs against a
      // network-attached database. 15s is generous for that and still bounded.
      timeout: 15000,
      maxWait: 10000,
    }), { cityName, lastSeenAddress });

    const { user, report, isNewUser } = result;

    // Seed the durable cascade activation now (cheap, awaited) so the success
    // screen can read/poll it immediately and the response can carry a
    // snapshot. The heavy work is ENQUEUED later (just before the response),
    // after the patrol Alert + rescue-force assignment rows exist - those are
    // inputs the cascade's neighbor_alert / rescue_force actions read.
    let activationSnapshot = null;
    try {
      const activation = await seedActivation(report, correlationId);
      activationSnapshot = { caseNumber: report.caseNumber, status: activation.status };
    } catch (cascadeErr) {
      logEvent({
        event_type: 'cascade.seed_failed',
        correlation_id: correlationId,
        resource_type: 'case',
        resource_id: report.id,
        action: 'create',
        result: 'failure',
        error_message: String(cascadeErr?.message || cascadeErr).slice(0, 300),
      }).catch(() => {});
    }

    // Send verification email for ALL new users (Fix 4: unified for guest + createAccount paths)
    if (isNewUser && !session?.user) {
      // Case expiry applies to every unverified reporter - including
      // phone-only ones, who can never verify an email.
      const caseExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
      await prisma.case.update({
        where: { id: report.id },
        data: { expiresAt: caseExpiry }
      });

      // Placeholder addresses (phone-only reporters) are undeliverable -
      // skip the token + send entirely.
      if (!phoneOnly) {
        const rawVerifyToken = crypto.randomBytes(32).toString('hex');
        const hashedVerifyToken = crypto.createHash('sha256').update(rawVerifyToken).digest('hex');
        const verifyExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        await prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerifyToken: hashedVerifyToken,
            emailVerifyExpiry: verifyExpiry,
          }
        });

        const BASE_URL = getEmailBaseUrl();
        const verifyUrl = `${BASE_URL}/verify-email?token=${rawVerifyToken}`;
        sendVerificationEmail(email, firstName, verifyUrl).catch((err) => {
          console.error('Failed to send verification email:', err);
        });
      }
    }

    // Find nearby patrol members (outside transaction as it's read-only)
    const patrolMembers = await prisma.user.findMany({
      where: {
        patrolProfile: {
          isActive: true,
          isPaused: false,
        }
      },
      include: {
        profile: true,
        patrolProfile: true,
      }
    });

    // Filter by distance and create alerts
    const nearbyPatrol = patrolMembers.filter(member => {
      if (member.profile?.latitude == null || member.profile?.longitude == null) return false;
      const distance = calculateDistance(
        center[0], center[1],
        member.profile.latitude, member.profile.longitude
      );
      return distance <= member.patrolProfile.radiusMiles;
    });

    // Create alerts for nearby patrol members
    if (nearbyPatrol.length > 0) {
      await prisma.alert.createMany({
        data: nearbyPatrol.map(member => ({
          caseId: report.id,
          userId: member.id,
          method: member.patrolProfile.alertMethod,
        }))
      });
    }

    // Find and assign to rescue forces. A report reaches a force when it is
    // inside the force's town outline or within a mile of it; a force with
    // no outline yet uses its circle (radiusMiles) plus the same mile
    // (areaCovers in app/lib/maps/forceArea.js).
    let assignedSquad = null;
    let assignedSquads = [];
    let forceAlerted = { bell: 0, pushed: 0 };
    const COVERAGE_BUFFER = 1; // miles past the town line (or the circle)

    try {
      // Every active force with its distance and whether it covers the
      // report (app/lib/forceCoverage.js), the rule found pets follow too.
      const squadsWithDistance = await forcesCovering({ lat: center[0], lng: center[1] });
      console.log('[Report Debug] Location type:', locationType, 'City name:', cityName);

      console.log('[Report Debug] Squads with valid coordinates:', squadsWithDistance.length);
      // Log a few closest squads with their coverage
      const closestSquads = [...squadsWithDistance].sort((a, b) => a.distance - b.distance).slice(0, 5);
      console.log('[Report Debug] 5 closest squads:', closestSquads.map(s => ({
        name: s.name,
        city: s.city,
        distance: s.distance.toFixed(2),
        coverageRadius: s.effectiveRadius,
        withinCoverage: s.covers
      })));

      // Determine which squads to notify - use squad's actual coverage area
      // A squad is notified if the report location falls within their coverage radius
      let squadsToNotify = [];

      // Check if report falls within each squad's coverage area (its outline or circle, plus a mile)
      squadsToNotify = squadsWithDistance.filter(squad => {
        const withinCoverage = squad.covers;

        if (withinCoverage) {
          console.log('[Report Debug] Report within squad coverage:', {
            name: squad.name,
            city: squad.city,
            distance: squad.distance.toFixed(2),
            squadRadius: squad.radiusMiles,
            effectiveRadius: squad.effectiveRadius,
          });
        }
        return withinCoverage;
      });

      // Also check for city name match as fallback (for squads without coordinates)
      if (cityName) {
        const normalizedCityName = cityName.toLowerCase().trim();
        const cityMatchSquads = squadsWithDistance.filter(squad => {
          const squadCity = (squad.city || '').toLowerCase().trim();
          const sameCity = squadCity === normalizedCityName;
          const alreadyIncluded = squadsToNotify.some(s => s.id === squad.id);
          return sameCity && !alreadyIncluded;
        });

        if (cityMatchSquads.length > 0) {
          console.log('[Report Debug] Adding city-matched squads:', cityMatchSquads.map(s => s.name));
          squadsToNotify.push(...cityMatchSquads);
        }
      }

      // A force that has paused new reports (its Settings) still covers the
      // area, so the town does not get a second force, but it is not
      // assigned the pet. This setting used to be ignored here.
      const coveringCount = squadsToNotify.length;
      squadsToNotify = squadsToNotify.filter((squad) => squad.isAcceptingCases !== false);

      console.log('[Report Debug] Squads to notify:', squadsToNotify.length);

      // If no squads cover this location, auto-create one for this city AND find nearby squads
      if (coveringCount === 0 && cityName) {
        console.log('[Report Debug] No local squads found - auto-creating squad for:', cityName);

        // Auto-create a rescue force for this city. The state comes from the
        // last-seen address: forces made here used to have none, which hid
        // them from the Rescue Forces search and let a second force be
        // created for the same town.
        // The country comes from the address too: it used to be US wherever the pet was.
        const autoPlace = parsePlace(resolvedLastSeenAddress);
        const newSquad = await prisma.rescueForce.create({
          data: {
            name: `${cityName} Pet Rescue`,
            city: cityName,
            state: autoPlace?.country === 'US' && autoPlace.state ? autoPlace.state : null,
            country: countryOfPlace(resolvedLastSeenAddress),
            centerLatitude: center[0],
            centerLongitude: center[1],
            radiusMiles: 5, // Default 5 mile coverage
            isActive: true,
            description: `Neighbors who search for lost pets in ${cityName}. Set up automatically when the first pet was reported here.`,
          },
        });

        console.log('[Report Debug] Auto-created squad:', { id: newSquad.id, name: newSquad.name });
        // Its town's outline, looked up in the background (app/lib/forceOutlines.js).
        fillForceOutlineSoon(newSquad);

        // Add the auto-created squad to the list
        squadsToNotify.push({
          ...newSquad,
          distance: 0,
          effectiveRadius: newSquad.radiusMiles + COVERAGE_BUFFER,
          isAutoCreated: true,
        });

        // Also find squads within 10 miles as "nearby assist" squads
        // These are squads whose coverage doesn't reach the report, but are close enough to help
        const NEARBY_ASSIST_RADIUS = 10; // miles
        const nearbyAssistSquads = squadsWithDistance.filter(squad =>
          squad.distance <= NEARBY_ASSIST_RADIUS && !squad.covers && squad.isAcceptingCases !== false
        );

        if (nearbyAssistSquads.length > 0) {
          console.log('[Report Debug] Found', nearbyAssistSquads.length, 'nearby assist squads within 10 miles');
          nearbyAssistSquads.forEach(squad => {
            squad.isNearbyAssist = true;
            squadsToNotify.push(squad);
          });
        }
      }

      // Sort by distance (closest first)
      squadsToNotify.sort((a, b) => a.distance - b.distance);

      // Create assignments for all qualifying squads (unlimited)
      if (squadsToNotify.length > 0) {
        console.log('[Report Debug] Creating assignments for', squadsToNotify.length, 'squads');
        for (const squad of squadsToNotify) {
          console.log('[Report Debug] Creating assignment for squad:', { id: squad.id, name: squad.name, city: squad.city, distance: squad.distance });
          const assignment = await prisma.caseAssignment.create({
            data: {
              missionId: report.id,
              rescueSquadId: squad.id,
              status: 'ACCEPTED',
              acceptedById: user.id, // Required field - use reporter as initial accepter
            },
          });
          console.log('[Report Debug] Created assignment:', { id: assignment.id, missionId: assignment.missionId, rescueSquadId: assignment.rescueSquadId });

          // Auto-join reporter to rescue force (Phase 1.2)
          // Only add if this is the primary squad (first one) and user exists
          if (squad === squadsToNotify[0] && user) {
            try {
              // Check if user is already a member
              const existingMember = await prisma.rescueForceMember.findFirst({
                where: {
                  rescueSquadId: squad.id,
                  userId: user.id
                }
              });

              if (!existingMember) {
                // Auto-add user as member
                await prisma.rescueForceMember.create({
                  data: {
                    rescueSquadId: squad.id,
                    userId: user.id,
                    role: 'MEMBER',
                    isActive: true,
                    joinedAt: new Date()
                  }
                });
                console.log('[Report Debug] Auto-joined reporter to squad:', squad.name);
              } else {
                console.log('[Report Debug] Reporter already member of squad:', squad.name);
              }
            } catch (memberError) {
              // Non-fatal: log but continue
              console.error('[Report Debug] Failed to auto-join reporter to squad:', memberError);
            }
          }

          // Create automatic mascot post about the new case
          try {
            const isNearbyAssist = squad.isNearbyAssist;
            const miles = squad.distance ? Math.max(1, Math.round(squad.distance)) : 0;
            const distanceText = miles ? `about ${miles} ${miles === 1 ? 'mile' : 'miles'} away` : '';

            // Plain words: these show in the force's Updates tab, where the
            // case number becomes a link to the pet's page. They used to be
            // emoji banners with markdown asterisks nothing rendered.
            // The force's automatic post about the pet (app/lib/forceFeed.js):
            // the Discussion draws it as a pet card, from the report itself.
            const note = squad.isAutoCreated
              ? `This force was set up for ${squad.city || 'this town'} with this report.`
              : isNearbyAssist
                ? `Just outside this force's area${distanceText ? `, ${distanceText}` : ''}.`
                : timeElapsed === 'less_than_hour'
                  ? 'Lost within the last hour.'
                  : '';
            const { title: postTitle, content: postContent } = feedPost('LOST', report, { note: note || undefined });

            await prisma.squadPost.create({
              data: {
                rescueSquadId: squad.id,
                authorId: user.id,
                caseId: report.id,
                kind: 'LOST',
                title: postTitle,
                content: postContent,
              }
            });
            console.log('[Report Debug] Created mascot post for squad:', squad.name, isNearbyAssist ? '(nearby assist)' : '');
          } catch (postError) {
            // Non-fatal: log but continue
            console.error('[Report Debug] Failed to create mascot post:', postError);
          }

          assignedSquads.push({
            id: squad.id,
            name: squad.name,
            city: squad.city,
            distance: squad.distance,
            // Set up by this report (its only member is the reporter), or one near the spot whose area does not reach it.
            setUpNow: Boolean(squad.isAutoCreated),
            nearby: Boolean(squad.isNearbyAssist),
          });
        }

        // Members of each force hear about the pet in their notification
        // bell, and those on duty on their phone (app/lib/forceCoverage.js).
        // Non-fatal, like the posts above. What it returns is what the
        // success screen says.
        try {
          const alerted = await alertForceMembers({ forces: squadsToNotify, pet: report, exceptUserId: user.id });
          forceAlerted = { bell: alerted?.bell || 0, pushed: alerted?.pushed || 0 };
        } catch (alertError) {
          console.error('[Report Debug] Member alerts failed:', alertError);
        }

        // Set the closest squad as the primary assigned squad. It carries
        // what happened, for the success screen: whether this report set it
        // up, and how many people were alerted through the forces.
        const closestSquad = squadsToNotify[0];
        assignedSquad = {
          id: closestSquad.id,
          name: closestSquad.name,
          city: closestSquad.city,
          setUpNow: Boolean(closestSquad.isAutoCreated),
          membersAlerted: forceAlerted.bell,
          membersPushed: forceAlerted.pushed,
        };

        // Log squad assignments
        await logEvent({
          event_type: 'case.assigned_to_squads',
          correlation_id: correlationId,
          resource_type: 'case_assignment',
          resource_id: report.id,
          action: 'create',
          result: 'success',
          metadata: {
            locationType,
            cityName: cityName || '',
            squadsNotified: squadsToNotify.length,
            primarySquadId: closestSquad.id,
            primarySquadName: closestSquad.name,
            squads: assignedSquads.map(s => ({ id: s.id, name: s.name, distance: s.distance.toFixed(2) })),
          },
        });
      }
    } catch (squadError) {
      // Non-fatal: log but continue - case still created successfully
      console.error('Squad assignment error:', squadError);
      await logEvent({
        event_type: 'case.squad_assignment_failed',
        correlation_id: correlationId,
        resource_type: 'case_assignment',
        action: 'create',
        result: 'failure',
        error_message: squadError.message,
      });
    }

    // Calculate distance between reporter and last-seen location (if both available)
    let reporterToLastSeenMiles = null;
    if (reporterLocation?.[0] != null && reporterLocation?.[1] != null && center?.[0] != null && center?.[1] != null) {
      reporterToLastSeenMiles = calculateDistance(
        reporterLocation[0], reporterLocation[1],
        center[0], center[1]
      );
    }

    // Log success with both location data points
    await logEvent({
      event_type: 'case.created',
      correlation_id: correlationId,
      resource_type: 'mission',
      resource_id: report.id,
      actor_user_id: user.id,
      action: 'create',
      result: 'success',
      metadata: {
        petName,
        accountCreated,
        patrolAlerted: nearbyPatrol.length,
        lastSeenLocation: { lat: center[0], lng: center[1], address: lastSeenAddress },
        reporterLocation: reporterLocation ? { lat: reporterLocation[0], lng: reporterLocation[1] } : null,
        reporterToLastSeenMiles: reporterToLastSeenMiles !== null ? parseFloat(reporterToLastSeenMiles.toFixed(2)) : null,
      }
    });

    // Send email in background
    if (accountCreated) {
      if (tempPassword) {
        // Legacy flow: send welcome email with temp password
        sendEmail({
          to: email,
          subject: 'Your ReunitePets.org Account - Lost Pet Alert Created',
          html: buildWelcomeEmail(firstName, petName, email, tempPassword, nearbyPatrol.length)
        }).catch(err => {
          logEvent({
            event_type: 'email.send_failed',
            correlation_id: correlationId,
            resource_type: 'email',
            action: 'create',
            result: 'failure',
            error_message: err.message
          });
        });
      } else if (createAccount && password) {
        // New flow: user chose to create account with their own password
        // Send verification email (will be implemented in Phase 3.1)
        sendEmail({
          to: email,
          subject: 'Welcome to ReunitePets.org - Verify Your Email',
          html: `
            <h2>Welcome to ReunitePets.org, ${firstName}!</h2>
            <p>Thank you for creating an account. Your lost pet report for <strong>${petName}</strong> has been submitted successfully.</p>
            <p><strong>Case Number:</strong> ${report.caseNumber}</p>
            <p>You can now log in with your email (${email}) and the password you created.</p>
            <p><strong>Next steps:</strong></p>
            <ul>
              <li>Log in to view your case dashboard</li>
              <li>Coordinate with your assigned rescue force</li>
              <li>Update information as needed</li>
            </ul>
            <p>We'll send you updates when volunteers report sightings.</p>
          `
        }).catch(err => {
          logEvent({
            event_type: 'email.send_failed',
            correlation_id: correlationId,
            resource_type: 'email',
            action: 'create',
            result: 'failure',
            error_message: err.message
          });
        });
      }
    }

    // The link to the report, by email or by text: the sends, waited on below.
    let linkEmail = null;
    let linkText = null;

    // Send guest report email if account was not explicitly created
    // (skipped for phone-only reporters - their address is a placeholder)
    if (!accountCreated && !session?.user && !phoneOnly) {
      // Guest report: the user row exists but has no usable password, so give
      // them (1) a direct link back to their live case and (2) a way to set a
      // password so they can log in and manage it (mark reunited, coordinate).
      const baseUrl = getEmailBaseUrl();
      const caseUrl = `${baseUrl}/cases/${report.caseNumber}`;
      // The owner's own way in: this link carries the key to this one search (app/lib/ownerKey.js), so opening it on
      // any phone or computer runs the search without a password. It is sent only to the address they gave. It opens
      // where the search is run (app/lib/searchHome.js): the pet's own page, as its owner. So the words below say
      // "search", which is true of that page and of the search screen a report with no place still opens.
      const runUrl = ownerKey ? `${baseUrl}/api/mission/${encodeURIComponent(report.caseNumber)}/own?k=${ownerKey.key}` : caseUrl;
      const setPasswordUrl = `${baseUrl}/forgot-password?email=${encodeURIComponent(email)}`;
      // These values are user-supplied (the reporter's own name, pet name,
      // email). bodyHtml is raw HTML, so escape them; the set-password link
      // lives here in the body because footnote is escaped as plain text.
      const firstNameSafe = escapeHtml(firstName);
      const petNameSafe = escapeHtml(petName);
      const caseNumberSafe = escapeHtml(report.caseNumber);
      linkEmail = sendEmail({
        to: email,
        subject: `${petName}'s lost-pet report is live - here's your link`,
        html: renderBrandedEmail({
          preheader: `Track sightings and manage ${petName}'s case.`,
          heading: `${petName}'s report is live`,
          bodyHtml: `
            <p>Hi ${firstNameSafe},</p>
            <p>Your lost-pet report for <strong>${petNameSafe}</strong> is now live${assignedSquad && !assignedSquad.setUpNow ? `, and ${escapeHtml(assignedSquad.name)} has it` : ''}. We email you here when someone reports a sighting.</p>
            <p style="margin:20px 0 8px;"><strong>Your case:</strong> ${caseNumberSafe}</p>
            <p style="color:#64748b; font-size:14px;">The button below opens ${petNameSafe}'s search as you, the owner: from there you see who is helping, mark ground searched, answer sightings and mark ${petNameSafe} found. It works on any phone or computer for 60 days. Keep this email to yourself: anyone who opens the link can run ${petNameSafe}'s search.</p>
            <p style="margin:16px 0 0; font-size:14px;"><a href="${caseUrl}" style="color:#0f172a; font-weight:600;">${petNameSafe}'s public page</a> &nbsp;·&nbsp; <a href="${setPasswordUrl}" style="color:#0f172a; font-weight:600;">Set a password</a></p>
          `,
          ctaLabel: `Run ${petName}'s search`,
          ctaUrl: runUrl,
          footnote: "You're receiving this because you reported a lost pet on ReunitePets.",
        }),
      }).then((res) => {
        if (!res?.success) {
          logEvent({ event_type: 'email.send_failed', correlation_id: correlationId, resource_type: 'email', action: 'create', result: 'failure', error_message: res?.error || 'unknown' }).catch(() => {});
        }
        return res;
      }, (err) => {
        logEvent({ event_type: 'email.send_failed', correlation_id: correlationId, resource_type: 'email', action: 'create', result: 'failure', error_message: err.message }).catch(() => {});
        return { success: false };
      });
    }

    // Phone-only reporters get no email at all: text them the link that runs
    // their search (it carries the key to it, like the guest email's button),
    // so they have a way back after closing the tab. Sent only to the number
    // they gave. sendSms answers success: false when Twilio is not set up.
    if (phoneOnly && phone) {
      const baseUrl = getEmailBaseUrl();
      const runUrl = ownerKey
        ? `${baseUrl}/api/mission/${encodeURIComponent(report.caseNumber)}/own?k=${ownerKey.key}`
        : `${baseUrl}/cases/${report.caseNumber}`;
      linkText = sendSms(
        phone,
        `ReunitePets: ${petName}'s report is live. This link runs the search, so keep it to yourself: ${runUrl} We text you here when someone reports seeing ${petName}.`,
        { userId: user.id, messageType: 'CASE_LINK' }
      ).then((res) => {
        if (!res?.success) {
          logEvent({ event_type: 'sms.send_failed', correlation_id: correlationId, resource_type: 'sms', action: 'create', result: 'failure', error_message: res?.error || 'unknown' }).catch(() => {});
        }
        return res;
      }, (err) => {
        logEvent({ event_type: 'sms.send_failed', correlation_id: correlationId, resource_type: 'sms', action: 'create', result: 'failure', error_message: err.message }).catch(() => {});
        return { success: false };
      });
    }

    // What went, for the success screen, which says only this. Waited for a
    // few seconds at most: a send still going then is said to be going.
    const [emailOutcome, textOutcome] = await Promise.all([
      linkEmail ? outcome(linkEmail) : null,
      linkText ? outcome(linkText) : null,
    ]);

    // Fire the report-time action cascade FIRE-AND-FORGET, now that the patrol
    // Alert rows and rescue-force CaseAssignment rows exist. The reporter's
    // response is never blocked - the cascade runs on the next tick.
    enqueueCascade(report.id, { correlationId });

    // The streets round the search, fetched now so the areas of its ground are
    // already named by them when the first helper opens the map
    // (app/lib/searchBoard.js, app/lib/searchZones.js). The areas themselves
    // need no map server. Never blocks or fails the report.
    if (report.reportType !== 'FOUND') {
      ensureStreets(report.id, { correlationId }).catch(() => {});
    }

    const answer = NextResponse.json({
      success: true,
      reportId: report.id,
      caseNumber: report.caseNumber,
      // Where the search is run, for the last screen's button (app/lib/searchHome.js).
      searchUrl: searchHome(report),
      petName: report.petName,
      petSpecies: report.petSpecies,
      petBreed: report.petBreed,
      petColor: report.petColor,
      petPhotoUrl: report.petPhotoUrl,
      // The questionnaire, and a day-long token so the success screen can
      // add to it before there is a session (app/lib/detailsToken.js).
      details: answers,
      hasReward: wantsReward,
      rewardAmount: rewardValue,
      detailsToken: signDetailsToken(report.id),
      activation: activationSnapshot,
      accountCreated,
      patrolAlerted: nearbyPatrol.length,
      assignedSquad,
      squadsNotified: assignedSquads.length,
      allAssignedSquads: assignedSquads,
      // Who was told about the report and how, as it happened: the success
      // screen says this and nothing more (app/components/report/successWords.js).
      told: {
        email: emailOutcome, // the link, to a guest who gave an email: 'sent' | 'failed' | 'sending' | null
        text: textOutcome, // the link, to a guest who gave only a phone
        forces: assignedSquads.map(({ id, name, setUpNow, nearby }) => ({ id, name, setUpNow, nearby })),
        forceMembers: forceAlerted.bell, // people alerted in the app through the forces
        forceMembersPushed: forceAlerted.pushed, // of those, reached on their phone
        neighbors: nearbyPatrol.length, // neighbors watching the area, alerted in the app and on their phone
      },
      locations: {
        lastSeen: { lat: center[0], lng: center[1] },
        reporter: reporterLocation ? { lat: reporterLocation[0], lng: reporterLocation[1] } : null,
        distanceMiles: reporterToLastSeenMiles !== null ? parseFloat(reporterToLastSeenMiles.toFixed(2)) : null,
      },
    });
    if (ownerKey) {
      // The browser that sent the report keeps the key to it, where no script can read it: from this moment it is
      // the owner of this search, with no password and no email to wait for.
      const kept = ownerCookie(report.id, ownerKey.key);
      answer.cookies.set(kept.name, kept.value, kept.options);
      // And that this browser made the report, which is what its one-search-at-a-time limit counts.
      const made = madeCookie(report.id);
      answer.cookies.set(made.name, made.value, made.options);
    }
    return answer;

  } catch (error) {
    // Handle phone conflict thrown from inside transaction
    // An anonymous submission naming a real account. Say so plainly and point
    // at the one action that resolves it; never hint at whether the report
    // would otherwise have succeeded.
    if (error.message === 'ACCOUNT_EXISTS') {
      return NextResponse.json(
        {
          error: 'That email already has a ReunitePets account. Sign in and your report will be filed to it, or use a different email.',
          code: 'ACCOUNT_EXISTS',
          signInUrl: '/login?callbackUrl=%2Freport%2Fnew'
        },
        { status: 409 }
      );
    }

    // The account this report would be filed to already has as many open searches as it may. Said without naming
    // the pet or its page: someone who typed another person's address learns nothing about them from this.
    if (error.message === 'OPEN_REPORT_EXISTS') {
      const signedIn = Boolean((await getServerSession(authOptions).catch(() => null))?.user);
      // Someone who reported with only a phone has no inbox and no password: they are told about the number,
      // and not sent to sign in.
      if (!signedIn && error.phoneOnly) {
        return NextResponse.json(
          {
            error: 'There is already a search open under this phone number. Mark that pet found or close its search before reporting another pet.',
            code: 'OPEN_REPORT_EXISTS',
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error: signedIn
            ? `You have ${MAX_OPEN_SEARCHES_SIGNED_IN} searches open, which is the most one account can have at once. Mark a pet found or close a search before reporting another.`
            : 'There is already a search open under this email. The link to it is in that inbox. Mark that pet found or close the search before reporting another pet, or sign in to report a second one.',
          code: 'OPEN_REPORT_EXISTS',
          signInUrl: '/login?callbackUrl=%2Freport%2Fnew',
        },
        { status: 409 }
      );
    }

    // The pet picked is already missing. Only its owner can pick it, so the answer names the open search and
    // sends them to it (the wizard shows openUrl as "Open that search").
    if (error.message === 'PET_ALREADY_MISSING') {
      const open = error.open || {};
      return NextResponse.json(
        {
          error: `${open.petName || 'This pet'} already has a search open. Add anything new to that search instead of starting a second one.`,
          code: 'OPEN_REPORT_EXISTS',
          reason: 'PET_ALREADY_MISSING',
          caseNumber: open.caseNumber,
          openUrl: searchHome(open),
        },
        { status: 409 }
      );
    }

    if (error.message?.startsWith('PHONE_CONFLICT:')) {
      const maskedEmail = error.message.split('PHONE_CONFLICT:')[1];
      return NextResponse.json(
        {
          error: 'That phone number already has a ReunitePets account. Sign in and your report will be filed to it, or use another number.',
          code: 'PHONE_EXISTS',
          signInUrl: '/login?callbackUrl=%2Freport%2Fnew',
          existingEmail: maskedEmail
        },
        { status: 409 }
      );
    }

    await logEvent({
      event_type: 'case.create_failed',
      correlation_id: correlationId,
      resource_type: 'mission',
      action: 'create',
      result: 'failure',
      error_code: 'INTERNAL_ERROR',
      error_message: error.message
    });

    return NextResponse.json({ error: 'Your report did not go through. Try again in a moment.' }, { status: 500 });
  }
}

/** A refusal raised inside the transaction, carrying what the answer needs. */
function refusal(code, extra = {}) {
  return Object.assign(new Error(code), extra);
}

/**
 * Wait for a send, but not past `ms`: 'sent', 'failed', or 'sending' when
 * it is still going. The success screen says only what this returns.
 */
async function outcome(promise, ms = 6000) {
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve('sending'), ms);
  });
  try {
    return await Promise.race([promise.then((res) => (res?.success ? 'sent' : 'failed'), () => 'failed'), late]);
  } finally {
    clearTimeout(timer);
  }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 3959;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function buildWelcomeEmail(firstName, petName, email, tempPassword, patrolCount) {
  const baseUrl = getEmailBaseUrl();
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc2626;">Lost Pet Alert Created</h2>
      <p>Hi ${firstName},</p>
      <p>Your lost pet alert for <strong>${petName}</strong> has been created and ${patrolCount} patrol member${patrolCount !== 1 ? 's' : ''} in your area ${patrolCount !== 1 ? 'have' : 'has'} been notified.</p>

      <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0;">
        <h3 style="margin-top: 0;">Your Account</h3>
        <p>We've created an account for you:</p>
        <p><strong>Email:</strong> ${email}<br/>
        <strong>Temporary Password:</strong> <code style="background: #fee2e2; padding: 2px 6px; border-radius: 3px;">${tempPassword}</code></p>
      </div>

      <p><a href="${baseUrl}/login" style="display: inline-block; background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Login to Dashboard</a></p>

      <p><small style="color: #6b7280;">We recommend changing your password after logging in.</small></p>
    </div>
  `;
}
