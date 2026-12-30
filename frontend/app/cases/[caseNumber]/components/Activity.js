'use client';

/**
 * "What happened" on the pet's page: sightings, the owner's updates, needs
 * members finished, and the day the pet went missing (or was found, or came
 * home), newest first. Three at first, then "Show all".
 *
 * `bare`: it stands under a line of the page that already says "What
 * happened" (the page of someone running a search), so it has no heading
 * and no frame of its own.
 */

import { useState } from 'react';
import { Eye, MessageSquare, Camera, Check, Megaphone, MapPin } from 'lucide-react';
import { timeAgo, shortDate } from '@/app/lib/caseLabels';
import { isNoPlace } from '@/app/lib/maps/reverseLabel';
import { ageShort, placeShort } from '@/app/lib/glance';

const SHOWN_AT_FIRST = 3;

// Sighting.certaintyLevel, 1 to 5, as the reporter chose it.
const CERTAINTY = { 5: 'Very sure', 4: 'Likely', 3: 'Possible', 2: 'Not sure', 1: 'Unlikely' };

function photoCount(photoUrls) {
  try {
    const list = typeof photoUrls === 'string' ? JSON.parse(photoUrls || '[]') : photoUrls;
    return Array.isArray(list) ? list.length : 0;
  } catch {
    return 0;
  }
}

/** The first part of an address ("Zilker Park"), never a pair of coordinates or words that say there is no place. */
function nearWhat(address) {
  if (isNoPlace(address)) return '';
  // Reporters often type "Near the park" themselves; don't print "near Near".
  return address.split(',')[0].trim().replace(/^near\s+/i, '');
}

function Sighting({ s }) {
  const where = nearWhat(s.address);
  const photos = photoCount(s.photoUrls);
  const details = [timeAgo(s.sightedAt), s.reporterName && `reported by ${s.reporterName}`, CERTAINTY[s.certaintyLevel]]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex gap-3">
      {/* Orange, the sighting color of app/lib/petColors.js, as on the map above. */}
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-700">
        <Eye size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-medium text-midnight-900">Sighting{where ? ` near ${where}` : ''}</p>
        <p className="text-sm text-midnight-500">{details}</p>
        {s.description && <p className="mt-1 whitespace-pre-line break-words text-midnight-700">{s.description}</p>}
        {photos > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-midnight-500">
            <Camera size={14} aria-hidden="true" />
            {photos === 1 ? 'Photo attached' : `${photos} photos attached`}
          </p>
        )}
      </div>
    </div>
  );
}

function Update({ u }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-midnight-100 text-midnight-600">
        <MessageSquare size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-medium text-midnight-900">Update</p>
        <p className="text-sm text-midnight-500">{timeAgo(u.createdAt)}</p>
        {u.content && <p className="mt-1 whitespace-pre-line break-words text-midnight-700">{u.content}</p>}
      </div>
    </div>
  );
}

/** How sure the person was, as bars: five for "Very sure". */
function Sure({ level }) {
  if (!CERTAINTY[level]) return null;
  return (
    <span title={CERTAINTY[level]} className="inline-flex items-end gap-[2px]">
      <span className="sr-only">{CERTAINTY[level]}</span>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden="true" className={`w-[4px] rounded-sm ${n <= level ? 'bg-orange-500' : 'bg-midnight-200'}`} style={{ height: 4 + n * 2 }} />
      ))}
    </span>
  );
}

/** The same lines for a page read at a glance: a symbol, how long ago, where. What a person wrote is their own words. */
function Glance({ icon: Icon, tint, at, place = '', say, sure = 0, photos = 0, text = '' }) {
  return (
    <div className="flex gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tint}`}>
        <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 self-center">
        <p title={say} className="flex items-center gap-2 text-[15px] font-bold leading-5 text-midnight-900">
          <span className="sr-only">{say}</span>
          <span aria-hidden="true" className="w-9 shrink-0 tabular-nums">{ageShort(at)}</span>
          <span aria-hidden="true" className="min-w-0 truncate">{place}</span>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {photos > 0 && <Camera size={16} className="text-midnight-500" aria-label={photos === 1 ? 'Photo attached' : `${photos} photos attached`} />}
            <Sure level={sure} />
          </span>
        </p>
        {text && <p className="mt-0.5 line-clamp-2 break-words pl-11 text-[13px] font-medium leading-[18px] text-midnight-600">{text}</p>}
      </div>
    </div>
  );
}

/** A line with an icon: a need done, or where the story starts or ends. */
function Event({ icon: Icon, tint, text, at }) {
  return (
    <div className="flex gap-3">
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tint}`}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-medium text-midnight-900">{text}</p>
        <p className="text-sm text-midnight-500">{timeAgo(at) || shortDate(at)}</p>
      </div>
    </div>
  );
}

// The pet colors of app/lib/petColors.js; green comes with a check mark.
const MARK = {
  lost: { icon: Megaphone, tint: 'bg-red-100 text-red-700' },
  found: { icon: MapPin, tint: 'bg-sky-100 text-sky-700' },
  home: { icon: Check, tint: 'bg-emerald-100 text-emerald-700' },
};

/**
 * `done` is the force's finished needs for this pet ({ id, text, at });
 * `marks` the story's ends ({ kind: 'lost' | 'found' | 'home', text, at }).
 */
export default function Activity({ sightings = [], updates = [], done = [], marks = [], emptyText, bare = false, glance = false }) {
  const [showAll, setShowAll] = useState(false);

  const items = [
    ...sightings.map((s) => ({ key: `s-${s.id}`, at: s.sightedAt, node: glance ? <Glance icon={Eye} tint="bg-orange-100 text-orange-700" at={s.sightedAt} place={placeShort(nearWhat(s.address)) || 'Seen'} say={`Sighting${nearWhat(s.address) ? ` near ${nearWhat(s.address)}` : ''}, ${timeAgo(s.sightedAt)}`} sure={s.certaintyLevel} photos={photoCount(s.photoUrls)} text={/^Seen by /.test(s.description || '') ? '' : s.description} /> : <Sighting s={s} /> })),
    ...updates.map((u) => ({ key: `u-${u.id}`, at: u.createdAt, node: glance ? <Glance icon={MessageSquare} tint="bg-midnight-100 text-midnight-700" at={u.createdAt} say={`Update, ${timeAgo(u.createdAt)}`} text={u.content} /> : <Update u={u} /> })),
    ...done.map((d) => ({
      key: `d-${d.id}`,
      at: d.at,
      node: glance ? <Glance icon={Check} tint="bg-emerald-100 text-emerald-700" at={d.at} say={`${d.text}, ${timeAgo(d.at)}`} text={d.text} /> : <Event icon={Check} tint="bg-midnight-100 text-midnight-700" text={d.text} at={d.at} />,
    })),
    ...marks
      .filter((m) => m.at)
      .map((m) => ({ key: `m-${m.kind}`, at: m.at, node: glance ? <Glance {...MARK[m.kind]} at={m.at} place={{ lost: 'Lost', found: 'Found', home: 'Home' }[m.kind]} say={`${m.text}, ${timeAgo(m.at)}`} /> : <Event {...MARK[m.kind]} text={m.text} at={m.at} /> })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  const shown = showAll ? items : items.slice(0, SHOWN_AT_FIRST);

  return (
    <section aria-labelledby={bare ? undefined : 'activity-heading'} aria-label={bare ? 'What happened' : undefined} className={bare ? 'px-2 pb-2' : 'rounded-2xl bg-white p-5 ring-1 ring-midnight-200 max-sm:p-4 sm:p-6'}>
      {!bare && (
        <h2 id="activity-heading" className="text-lg font-semibold text-midnight-900">
          What happened
        </h2>
      )}

      {items.length === 0 ? (
        <p className={`${bare ? '' : 'mt-2'} text-midnight-500`}>{emptyText}</p>
      ) : (
        <ol className={`${bare ? 'space-y-4' : 'mt-4 space-y-5 max-md:mt-3 max-md:space-y-4'}`}>
          {shown.map((item) => (
            <li key={item.key}>{item.node}</li>
          ))}
        </ol>
      )}

      {items.length > SHOWN_AT_FIRST && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-4 text-sm font-semibold text-midnight-700 underline-offset-4 hover:text-midnight-900 hover:underline"
        >
          {glance ? (showAll ? 'Fewer' : `All ${items.length}`) : showAll ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
}
