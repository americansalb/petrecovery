/**
 * Link-preview (share card) metadata builders.
 *
 * Every publicly shareable route exports generateMetadata from a SERVER
 * page.js built on these helpers, so iMessage/WhatsApp/Slack/Facebook
 * unfurl the actual pet / mission / squad / thread instead of the
 * site-wide logo card from the root layout.
 *
 * The rule, the recipe, and the route checklist live in
 * docs/LINK_PREVIEWS.md and are enforced by
 * frontend/__tests__/link-previews.test.js.
 */

import { normalizePhotoUrl } from '@/app/lib/utils';
import { getBaseUrl } from '@/app/lib/config';
import { wholeDays } from '@/app/lib/elapsed';
import { missionPlace } from '@/app/lib/placeLabel';
import { zoneFor } from '@/app/lib/caseZone';
import { flyerFacts } from '@/app/lib/cascade/render/flyers/facts';
import { known, caseStatus } from '@/app/lib/caseLabels';
import { speciesLabel } from '@/app/lib/species';

export const SITE_NAME = 'ReunitePets';

// Sarama standing, served by the site itself (public/brand): the fallback
// when an entity has no photo, the same drawing as before, 185 KB instead of
// the CDN's 1.9 MB. A path here; fallbackShareImage() makes it absolute.
export const FALLBACK_SHARE_IMAGE = '/brand/sarama-1024.png';
export function fallbackShareImage() {
  return new URL(FALLBACK_SHARE_IMAGE, getBaseUrl()).toString();
}

/**
 * Absolute base for canonical URLs and relative images (messengers require
 * an absolute og:image). The built-in address from config.js: this used to
 * read NEXT_PUBLIC_BASE_URL, which production never set, so every case
 * page's canonical tag said http://localhost:3000.
 */
export function shareMetadataBase() {
  return new URL(getBaseUrl());
}

/** Entity photo → preview-safe URL (protocol fixed, logo fallback). */
export function shareImage(url) {
  return normalizePhotoUrl(url) || fallbackShareImage();
}

/**
 * The one card shape every route uses.
 *
 * index defaults to false: most shared links (tokenized pages, alert
 * permalinks, legacy redirect routes) should preview richly but stay
 * out of search engines. Pages meant to rank pass index: true.
 */
export function buildShareMetadata({
  title,
  description,
  image,
  imageAlt,
  canonical,
  index = false,
  keywords,
  // Optional per-surface copy; defaults keep all three in sync
  ogTitle,
  twitterTitle,
  twitterDescription,
}) {
  const imageUrl = image || fallbackShareImage();
  return {
    metadataBase: shareMetadataBase(),
    title,
    description,
    ...(keywords ? { keywords } : {}),
    openGraph: {
      title: ogTitle || title,
      description,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: imageAlt || title }],
      type: 'website',
      siteName: SITE_NAME,
    },
    twitter: {
      card: 'summary_large_image',
      title: twitterTitle || ogTitle || title,
      description: twitterDescription || description,
      images: [imageUrl],
    },
    robots: { index, follow: index },
    ...(canonical ? { alternates: { canonical } } : {}),
  };
}

/** Not-found / invalid-token card: generic, never leaks whether the entity exists. */
export function genericShareMetadata(
  title = `Lost Pet Recovery | ${SITE_NAME}`,
  description = 'Community-powered pet recovery. Help reunite lost pets with their families.'
) {
  return buildShareMetadata({ title, description });
}

// ---------------------------------------------------------------------------
// Shelters - public shelter pages (/shelters/[id])
// ---------------------------------------------------------------------------

/**
 * Shelter share card. These pages should rank (index: true): a shelter's
 * ReunitePets page is often the only website it has.
 */
export function shelterShareMetadata(shelter, profile, { canonicalPath } = {}) {
  const place = [shelter.city, shelter.state].filter(Boolean).join(', ');
  const title = `${shelter.name} | Animal Shelter in ${place}`;
  const source = profile?.mission || profile?.about || '';
  const description = source
    ? `${source.substring(0, 150)}${source.length > 150 ? '...' : ''}`
    : `${shelter.name} in ${place}: adoptable animals, contact info, and hours on ${SITE_NAME}.`;

  return buildShareMetadata({
    title,
    description,
    image: shareImage(profile?.logoUrl || profile?.coverPhotoUrl),
    imageAlt: shelter.name,
    canonical: canonicalPath,
    index: true,
    keywords: ['animal shelter', 'pet adoption', shelter.name, shelter.city, shelter.state, 'adoptable pets'].filter(Boolean),
  });
}

// ---------------------------------------------------------------------------
// Missions (Case records) - shared by /cases, /missions, /reports, /alerts, /join
// ---------------------------------------------------------------------------

/** Mission routes accept a case number OR a raw id (UUID/CUID), like the API. */
export function missionWhere(param) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(param);
  const isCuid = /^c[a-z0-9]{24}$/i.test(param);
  return isUuid || isCuid ? { id: param } : { caseNumber: param };
}

/** Exactly the fields the mission card needs - keep lookups cheap. */
export const missionShareSelect = {
  caseNumber: true,
  reportType: true,
  petName: true,
  petSpecies: true,
  petBreed: true,
  petPhotoUrl: true,
  petDescription: true,
  petColor: true,
  petSize: true,
  details: true,
  lastSeenAddress: true,
  lastSeenLatitude: true,
  lastSeenLongitude: true,
  lastSeenAt: true,
  createdAt: true,
  status: true,
  // With `status`, whether the pet is home: a search can be closed with "came home" as its reason.
  resolution: true,
  // The kit's link-preview image (SOCIAL_OG, 1200×630: the photo, LOST DOG and the
  // name), once the cascade has drawn it.
  activation: {
    select: {
      assets: { where: { kind: 'SOCIAL_OG', status: 'ready' }, select: { url: true, meta: true }, take: 1 },
    },
  },
};

/** The kit's link-preview image for a mission, or null until the cascade has drawn one. */
export function missionShareCard(mission) {
  const asset = (mission?.activation?.assets || []).find((a) => a && a.url);
  return asset ? asset.url : null;
}

// Where it was, as a card names it (./placeLabel.js).
export { missionPlace };

/**
 * The kind of animal, as a card says it: "Golden Retriever dog", or "cat"
 * when the report names no breed. The report form does not ask for a breed,
 * so most reports store "Unknown", which is a database value and never
 * shown ("a lost Unknown cat").
 */
export function missionKind(mission) {
  const species = speciesLabel(mission?.petSpecies).toLowerCase();
  const breed = known(mission?.petBreed);
  return breed ? `${breed} ${species}` : species;
}

/** "today", "yesterday", "3 days ago", or '' with no date. */
function missionTimeMissing(lastSeenAt) {
  if (!lastSeenAt) return '';
  // Whole days, as the pet's page counts them (app/lib/elapsed.js).
  const days = wholeDays(Date.now() - new Date(lastSeenAt).getTime());
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

const anOrA = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
/** The reporter's words, cut at 150 letters, ending as a sentence so the next one reads on. */
const clip = (text) => {
  const cut = text.length > 150 ? `${text.substring(0, 150).trimEnd()}...` : text;
  return /[.!?)]$/.test(cut) ? cut : `${cut}.`;
};

/** As many whole sentences as fit in `room` letters; a first one longer than that is cut. */
function firstSentences(text, room) {
  let out = '';
  for (const part of String(text || '').match(/[^.!?]+[.!?]+/g) || []) {
    const next = `${out} ${part.trim()}`.trim();
    if (next.length > room) break;
    out = next;
  }
  return out || (text ? clip(text) : '');
}

/**
 * Mission share card. variant:
 *  - 'lost'/'found' picked from reportType automatically
 *  - 'join' frames the same data as a volunteer ask ("Join the search…")
 */
export function missionShareMetadata(mission, { canonicalPath, index, variant } = {}) {
  const isFound = mission.reportType === 'FOUND';
  const species = speciesLabel(mission.petSpecies).toLowerCase();
  const name = known(mission.petName);
  const breed = known(mission.petBreed);
  const kind = missionKind(mission);
  const place = missionPlace(mission.lastSeenAddress);
  const inPlace = place ? ` in ${place}` : '';
  const timeMissing = missionTimeMissing(mission.lastSeenAt);
  const petDescription = String(mission.petDescription || '').trim();

  let title;
  let description;
  let ogTitle;
  // A pet that is home, or a search that has closed, is not shared as a pet to look for. Until 2026-12-27 the
  // link of a pet that had been home for weeks still read "Help Find Biscuit" in a chat, over the card that
  // carries the family's phone number: people who see that go out looking, and call.
  const state = caseStatus(mission).key;
  const over = state === 'home' || state === 'closed';
  if (state === 'home') {
    const who = name || `this ${species}`;
    const Who = name || `This ${species}`;
    title = `${Who} is back home${inPlace}`;
    ogTitle = name ? `HOME: ${name}${place ? ` - ${place}` : ''}` : `HOME: ${kind}${inPlace}`;
    description = `${Who} is back home. Thank you to everyone who shared.`;
  } else if (state === 'closed') {
    title = `${isFound ? `The report of a found ${species}` : `The search for ${name || `this ${species}`}`}${inPlace} has closed`;
    description = `This ${isFound ? 'report' : 'search'} has closed. Thank you to everyone who shared.`;
  } else if (variant === 'join') {
    const seen = timeMissing ? `, ${isFound ? 'found' : 'last seen'} ${timeMissing}` : '';
    title = `Join the search for ${name || `a ${isFound ? 'found' : 'lost'} ${species}`}${inPlace} | ${SITE_NAME}`;
    description = `${name ? `${name} is a` : 'A'} ${isFound ? 'found' : 'lost'} ${kind}${seen}. Volunteer a few minutes. Every searcher helps bring ${name || 'them'} home.`;
  } else if (isFound) {
    const found = [timeMissing, place && `in ${place}`].filter(Boolean).join(' ');
    title = `Found ${kind}${inPlace} - Is This Your Pet?`;
    ogTitle = `FOUND: ${kind}${inPlace}`;
    description = petDescription
      ? `${clip(petDescription)}${found ? ` Found ${found}.` : ''} Is this your pet?`
      : `${anOrA(kind) === 'an' ? 'An' : 'A'} ${kind} was found${found ? ` ${found}` : ''}. Is this your pet?`;
  } else {
    // The words a chat sets under the picture: what and where in the title, and what the pet looks like and
    // when and where it was last seen in the line below. The page's own title stays as it was, for search.
    // Founder, 2026-12-30: "the link preview is terrible". It read "LOST: Tiffany" and "brown, white DOG. Last
    // seen 176 days ago. Help bring Tiffany home!".
    // A report that has only a point was given its street when the kit was drawn (cascade/actions/social.js).
    const placeLabel = mission.activation?.assets?.[0]?.meta?.place || '';
    const f = flyerFacts(mission, { zone: zoneFor(mission), placeLabel });
    title = `Help Find ${name || `this ${species}`} - Lost ${kind}${inPlace}`;
    ogTitle = `Lost ${f.word}${f.town ? ` in ${f.town}` : ''}${name ? `: ${name}` : ''}`;
    const seen = [f.dayWord, f.day, f.street && `near ${f.street}`].filter(Boolean).join(' ');
    description = [firstSentences(f.look, 140), seen && `Last seen ${seen}.`].filter(Boolean).join(' ') || `${name || `This ${species}`} is lost. Open the page to help.`;
  }

  // The kit's link-preview image when there is one (it is drawn for exactly this,
  // at the size messengers show); the pet's photo until the kit has drawn it.
  // The kit's card says LOST: it is for a pet still being looked for.
  const card = over ? null : missionShareCard(mission);
  return buildShareMetadata({
    title,
    description,
    ogTitle,
    image: card || shareImage(mission.petPhotoUrl),
    imageAlt: over
      ? [name, speciesLabel(mission.petSpecies)].filter(Boolean).join(' - ')
      : [name, `${isFound ? 'Found' : 'Lost'} ${species}`].filter(Boolean).join(' - '),
    canonical: canonicalPath,
    // Only the canonical case page should rank, and only while active
    index: index ?? false,
    keywords: [
      isFound ? 'found pet' : 'lost pet',
      `${isFound ? 'found' : 'lost'} ${species}`,
      name,
      breed,
      place,
      'missing pet',
      'pet finder',
      'pet recovery',
    ].filter(Boolean),
  });
}
