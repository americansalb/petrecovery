'use client';

/**
 * "I've seen Max", on the pet's own page: where and when with one slide to
 * send it, then what was sent.
 *
 * Founder, 2026-12-27, asked what to build once searching had been moved
 * onto the page: "Sighting in page". The button used to open a sheet whose
 * way to send a sighting was a link to the search screen. Now the card is
 * here, in the place the search's cards take (./AreaSteps.js), and the
 * map above it is where the place is put: a tap on it is the place ("like
 * I can click here"), and the pin can be dragged. On a phone the phone's
 * own reading can be the place, when its owner asks for that. A street can
 * be typed instead, with the picker the reports use.
 *
 * It asks what the search screen's form asks and sends it to the same
 * route (./useSighting.js). The card writes no advice of its own: how to
 * behave near this pet is the owner's answer, shown on the page as "If you
 * see Max".
 */
import { useRef, useState } from 'react';
import { Check, Eye, LocateFixed, MapPin, MousePointerClick, Phone, Search } from 'lucide-react';
import LocationPicker from '@/app/components/report/LocationPicker';
import { SIGHTING_ACCURACY_METERS } from '@/app/lib/sightingLimits';
import { WHEN, placedWords, sendSlide, sentWords, whatIsSent } from '@/app/lib/sightingWords';
import { Ghost, Lit, Slide } from '@/app/rescue-forces/[id]/(tabs)/kit';
import { EYEBROW, TITLE, TONES, Problem, Back } from './stepKit';

/** The card's own send button, by which the page knows whether to pin one like it on a phone. */
export const SEEN_SEND_ID = 'rf-seen-send';

/** Where and when, and the slide that sends it. */
function SeenStep({ seeing, t, dark, name, ownerName, signedIn, phone, callWho, near, narrow }) {
  // A street is typed only when asked for: the map is the first way, and on a phone the phone's own reading the second.
  const [typing, setTyping] = useState(false);
  // Whether the phone's own reading can still be asked for: false once the browser has said no.
  const [offer, setOffer] = useState(true);
  const picker = useRef(null);
  const where = seeing.where;
  const words = placedWords(where, { name, unpicked: seeing.unpicked });

  const way = `flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold ${t.quiet}`;
  return (
    <section aria-label={`Where did you see ${name}?`} className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <h2 className={`${TITLE} ${t.head}`}>Where did you see {name}?</h2>
        <Back onClick={seeing.close} t={t} />
      </div>
      <div className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 ring-1 ${t.seen}`} aria-live="polite">
        {words.placed ? <MapPin className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${t.seenIcon}`} aria-hidden="true" /> : <MousePointerClick className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${t.seenIcon}`} aria-hidden="true" />}
        <div className="min-w-0">
          <p className="break-words text-[15px] font-bold leading-[21px]">{words.title}</p>
          {words.hint && <p className={`text-[13px] font-medium leading-[18px] ${t.soft}`}>{words.hint}</p>}
        </div>
      </div>
      {(narrow && offer) || !typing ? (
        <div className="flex gap-2">
          {narrow && offer && (
            // Asked for by the person, once: the phone's reading becomes the place they send.
            <button type="button" onClick={() => picker.current?.locate()} className={way}>
              <LocateFixed className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Use where I am
            </button>
          )}
          {!typing && (
            <button type="button" onClick={() => setTyping(true)} className={way}>
              <Search className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              Type a street
            </button>
          )}
        </div>
      ) : null}
      {/* The picker the reports use, without its own map: this page's map is where the pin is. On a phone it is
          kept ready for "Use where I am", and holds that reading to the search's own rule on a rough one
          (app/lib/sightingLimits.js). A computer's position is a guess from the network, and is never asked for. */}
      {(narrow || typing) && (
        <div className={typing && dark ? 'rounded-xl bg-white p-2.5 text-midnight-900' : ''}>
          <LocationPicker
            value={where ? { lat: where.lat, lng: where.lng, address: where.address, city: '' } : null}
            onChange={(spot) => seeing.place(spot, 'typed')}
            onLocated={(spot) => seeing.place(spot, 'here')}
            variant="lost"
            mapless
            search={typing}
            canLocate={narrow}
            near={near}
            maxAccuracy={SIGHTING_ACCURACY_METERS}
            controlRef={picker}
            onLocateOffer={setOffer}
            onQuery={seeing.typed}
          />
        </div>
      )}
      <p id="rf-seen-when" className={`text-[15px] font-bold leading-[21px] ${t.head}`}>
        When?
      </p>
      {/* Four chips on one row; two rows of two where the card is narrow. Flex, not grid: globals.css gives every .grid a 1rem gap. */}
      <div role="radiogroup" aria-labelledby="rf-seen-when" className="flex flex-wrap gap-1.5">
        {WHEN.map((w) => {
          const on = seeing.minutes === w.minutes;
          return (
            <button
              key={w.minutes}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => seeing.setMinutes(w.minutes)}
              className={`min-h-[44px] min-w-0 grow basis-[calc(50%-3px)] whitespace-nowrap rounded-full border px-1 text-sm font-bold leading-5 min-[380px]:basis-0 ${on ? t.picked : t.pick}`}
            >
              {w.label}
            </button>
          );
        })}
      </div>
      <Problem t={t}>{seeing.problem}</Problem>
      {/* A sighting is sent by sliding, in a sighting's own orange, as an area is taken by sliding (kit.js). It
          cannot be slid until there is a place to send. On a phone this slide can be under the fold: the page
          pins one like it above the tab bar until this one is on the screen (SEEN_SEND_ID, CasePageClient.js),
          and each shows the other's send as it goes. */}
      <Slide id={SEEN_SEND_ID} idle={sendSlide(ownerName)} done="Sent" tone="orange" mark="eye" dark={dark} size="md" onDone={seeing.send} disabled={!seeing.ready} busy={seeing.busy} />
      <p className={`text-center text-[13px] font-medium leading-[18px] ${t.soft}`}>{whatIsSent(signedIn)}</p>
      {phone && (
        // The owner's number, in digits: with the pet in sight, a call is quicker than a pin.
        <a href={`tel:${phone.tel}`} aria-label={`Call ${callWho}, ${phone.display}`} className={`flex min-h-[44px] flex-col justify-center rounded-xl border px-3 py-1.5 ${t.quiet}`}>
          <span className="flex items-center gap-2 text-sm font-bold">
            <Phone className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">Call {callWho}</span>
            <span className="ml-auto shrink-0 whitespace-nowrap tabular-nums">{phone.display}</span>
          </span>
          <span className={`pl-[26px] text-[13px] font-medium leading-[18px] ${t.soft}`}>Best if you can see {name} right now.</span>
        </a>
      )}
    </section>
  );
}

/** It is sent: what the owner has done about it, and the two things left to do. */
function SentStep({ seeing, t, dark, seenName, ownerName, signedIn, phone, callWho, timeZone }) {
  const words = sentWords({ ownerName: seeing.sent.ownerName || ownerName, sent: seeing.sent, report: seeing.report, timeZone });
  return (
    <section aria-label="Your sighting" className="flex flex-col gap-2.5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white" aria-hidden="true">
          <Check className="h-[22px] w-[22px]" strokeWidth={3} />
        </span>
        <div className="min-w-0">
          <p className={`${EYEBROW} ${t.seenIcon}`}>{words.eyebrow}</p>
          <h2 className={`${TITLE} ${t.head}`} aria-live="polite">
            {words.title}
          </h2>
        </div>
      </div>
      {words.detail && <p className={`text-[15px] font-medium leading-[21px] ${t.body}`}>{words.detail}</p>}
      {phone && (
        <Lit href={`tel:${phone.tel}`} size="md" tone={dark ? 'pale' : 'ink'} icon={<Phone className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />} aria-label={`Call ${callWho}, ${phone.display}`}>
          <span className="min-w-0 truncate">Call {callWho}</span>
          <span className="shrink-0 whitespace-nowrap tabular-nums">{phone.display}</span>
        </Lit>
      )}
      {/* The pet moved, or is still there: the same send again, from where it is now. */}
      <Ghost onClick={seeing.start} tint="seen" dark={dark} icon={<Eye className={`h-[18px] w-[18px] ${dark ? 'text-orange-400' : 'text-orange-600'}`} aria-hidden="true" />}>
        <span className="truncate">I see {seenName} again</span>
      </Ghost>
      <button type="button" onClick={seeing.close} className={`min-h-[44px] self-center px-6 text-sm font-bold underline underline-offset-4 ${t.link}`}>
        Done
      </button>
      <p className={`text-center text-[13px] font-medium leading-[18px] ${t.soft}`}>
        {seeing.sent.ownerName || ownerName} got the place and the time{signedIn ? ', in your name. Not your number.' : ', not your name or number.'}
      </p>
    </section>
  );
}

/**
 * The sighting's card, in the place the caller gives it: the pet's navy
 * card on a computer (`dark`), the top of the sheet on a phone (`narrow`).
 * `seeing` is useSighting's. `near`: the pet's place, which a typed street
 * is looked for around.
 */
export function SeenCard({ seeing, name, seenName = name, dark = false, narrow = false, signedIn = false, ownerName = 'the owner', phone = null, callWho = 'the owner', near = null, timeZone, className = '' }) {
  if (!seeing.open) return null;
  const t = TONES[dark ? 'dark' : 'light'];
  return (
    <div id="rf-seen-card" className={className}>
      {seeing.sent ? (
        <SentStep seeing={seeing} t={t} dark={dark} seenName={seenName} ownerName={ownerName} signedIn={signedIn} phone={phone} callWho={callWho} timeZone={timeZone} />
      ) : (
        <SeenStep seeing={seeing} t={t} dark={dark} name={name} ownerName={ownerName} signedIn={signedIn} phone={phone} callWho={callWho} near={near} narrow={narrow} />
      )}
    </div>
  );
}
