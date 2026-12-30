/**
 * The words on a flyer, from the report and the owner's answers. Nothing is
 * invented to fill a box. Pure, and small enough for a browser: the preview
 * in the report form asks this file for the same words the printer gets
 * (app/components/report/FlyerPreview.js). The layout keeps as many as fit
 * (./sheets.js).
 */

import { SPECIES_WORD } from './theme';
import { isPlaceholderEmail } from '@/app/lib/placeholderEmail';
import { caseShortLabel } from '@/app/lib/caseShortLink';
import { answerOf } from '@/app/lib/lastSeenAnswer';
import { missionPlace, placeOnly } from '@/app/lib/placeLabel';
import { isNoPlace } from '@/app/lib/maps/reverseLabel';
import { known } from '@/app/lib/caseLabels';
import { approachLine, healthLine, needsMedication, lookForBits, factsBits, lureLine, knownSize } from '@/app/lib/caseDetails';

function cap(str, n) {
  const t = String(str || '').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

const upper1 = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const sentence = (s) => {
  const t = upper1(String(s || '').trim().replace(/\s+/g, ' '));
  return !t || /[.!?]$/.test(t) ? t : `${t}.`;
};
/** Each sentence from a capital, for a line that may open with "this dog". */
const sentences = (s) => String(s || '').replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());

/**
 * The collar, the leash and the markings from the questionnaire
 * (app/lib/caseDetails.js), or, for a report made before it asked, the
 * owner's words from the Pet row, or failing those the report's description.
 */
function wearsAndMarks(caseData, pet, color) {
  const answered = caseData.details ? lookForBits(caseData.details) : [];
  if (answered.length) return answered;
  const marks = cap(caseData.distinctiveMarks || pet?.distinctiveMarks, 160);
  const collar = cap(pet?.collarInfo, 80);
  if (marks || collar) return [marks, collar && !/collar|harness|tag/i.test(collar) ? `${collar} collar` : collar];
  // "White, brown, tabby Dog" says nothing the color did not: a description made of the color and the species is left out.
  const desc = cap(caseData.petDescription, 180);
  const said = color.toLowerCase();
  const fresh = desc
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .some((w) => w && !/^(dog|cat|bird|rabbit|pet|a|an|the|and|with|is|very)$/.test(w) && !said.includes(w));
  return fresh ? [desc] : [];
}

/** "brown, white" as a person says it: "Brown and white". */
function colorWords(color) {
  const parts = String(color || '').split(/\s*,\s*/).map((c) => c.trim().toLowerCase()).filter((c) => c && c !== 'unknown');
  const said = [...new Set(parts)];
  const text = said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}` : said[0] || '';
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

/**
 * What the pet looks like, in the order a stranger can use it: the breed and
 * the size, the color, what it wears and its marks, then the facts nobody
 * sees from across a street. The layout keeps as many of these sentences as
 * the sheet has room for, from the front.
 */
function looks(caseData, pet, word) {
  const color = colorWords(caseData.petColor);
  const rest = wearsAndMarks(caseData, pet, color);
  const breed = known(caseData.petBreed);
  const size = knownSize(caseData).toLowerCase();
  const age = Number(pet?.age);
  const facts = [
    ...(caseData.details ? factsBits(caseData.details, { species: caseData.petSpecies }) : []),
    !caseData.details?.ageBand && Number.isFinite(age) && age > 0 ? `${age} ${age === 1 ? 'year' : 'years'} old` : '',
  ];
  const chipped = pet?.microchipId || caseData.microchipId || caseData.details?.microchip === 'YES';
  return [...(breed ? [`${breed}${size ? `, ${size}` : ''}`, color] : [color && size ? `${color}, ${size}` : color ? `${color} ${word}` : size]), ...rest, ...facts, chipped ? 'Microchipped' : '']
    .map((t) => sentence(t))
    .filter(Boolean)
    .join(' ');
}

/**
 * The street and the town, never a house number, which is often the owner's
 * own home. `label` is a place looked up for a report that has only a point.
 */
export function flyerPlace(address, label = '') {
  // A map lookup writes the house number as a part of its own: "700, Sleepy Hollow Road, ...".
  const from = String((isNoPlace(address) ? label : address) || '').replace(/^\s*\d+[a-z]?\s*,\s*/i, '');
  const area = missionPlace(from);
  const town = area.replace(/,\s*[A-Z]{2}$/, '');
  const first = placeOnly(from).slice(0, 60);
  const street = first && first !== town && first !== area ? first : '';
  return { street, town, place: street && town ? `${street}, ${town}` : street || area };
}

/** A US number as it is read out and dialed, 847-555-0142; any other as it was written. */
export function flyerPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  const us = d.length === 10 ? d : d.length === 11 && d[0] === '1' ? d.slice(1) : '';
  return us ? `${us.slice(0, 3)}-${us.slice(3, 6)}-${us.slice(6)}` : String(phone || '').trim();
}

/**
 * When: "July 6", and with the weekday where there is room. The date is the
 * local one where the pet was lost (`zone`), and never a clock time: the form
 * asks how long ago in bands and stores the band's middle, so "5:45 pm" would
 * be an invention. A band of days ("a day or two") has no one date: the sheet
 * says "about", or "before" for more than a week, the latest day it can have
 * been (app/lib/lastSeenAnswer.js).
 */
function when(caseData, zone) {
  const none = { day: '', dayLong: '', dayWord: '' };
  const at = caseData.lastSeenAt ? new Date(caseData.lastSeenAt) : null;
  if (!at || Number.isNaN(at.getTime())) return none;
  const say = (o) => new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'long', day: 'numeric', ...o }).format(at);
  try {
    const band = answerOf(caseData);
    if (band?.days) return { day: say(), dayLong: say(), dayWord: band.atLeast ? 'before' : 'about' };
    return { day: say(), dayLong: say({ weekday: 'long' }), dayWord: '' };
  } catch {
    return none;
  }
}

/**
 * @param {object} caseData a Case row (+ pet), or the same fields from the report form
 * @param {{zone?:string, placeLabel?:string, photo?:boolean, qr?:boolean, map?:boolean}} have
 */
export function flyerFacts(caseData, { zone, placeLabel = '', photo = false, qr = false, map = false } = {}) {
  const found = caseData.reportType === 'FOUND';
  const word = SPECIES_WORD[caseData.petSpecies] || 'pet';
  // A found report holds "Dark brown dog" where a name would be: nobody knows its name.
  const name = found ? '' : known(caseData.petName);
  // In a sentence a very long name takes the room of what it says.
  const said = name && name.length <= 20 ? name : `this ${word}`;
  const details = caseData.details || {};
  const act = found ? '' : sentences(approachLine(details, { name: said, species: caseData.petSpecies }));
  const phone = caseData.ownerPhone && caseData.ownerPhone !== 'Not provided' ? flyerPhone(caseData.ownerPhone) : '';
  const email = String(caseData.ownerEmail || '').trim();
  return {
    found,
    word,
    name,
    reward: caseData.hasReward ? (caseData.rewardAmount ? `$${Number(caseData.rewardAmount).toLocaleString('en-US')} reward` : 'Reward') : '',
    medication: Boolean(caseData.needsMedication) || needsMedication(details),
    look: [looks(caseData, caseData.pet || null, word), lureLine(details)].filter(Boolean).join(' '),
    health: sentences(healthLine(details, { name: said })),
    act,
    // The door knock asks people to check their own ground (app/lib/searchPlan.js, DOORS).
    door: found ? '' : 'Please check your yard, shed and garage, and under your deck.',
    // Only where that is the advice: an owner may have written "Call their name" for a friendly dog.
    short: /\b(don.?t|do not|never) chase/i.test(act) ? 'Do not chase' : '',
    ...when(caseData, zone),
    ...flyerPlace(caseData.lastSeenAddress, placeLabel),
    phone,
    email: email && email !== 'Not provided' && !isPlaceholderEmail(email) ? email : '',
    // The line a stranger types: reunitepets.org/p/HF27J2. The QR code carries the pet's page.
    link: caseShortLabel(caseData.caseNumber),
    photo,
    qr,
    map,
  };
}
