'use client';

/**
 * "Seen": post an animal you saw and do not have (founder, 2026-12-29:
 * "Build Seen", of the drawing; app/lib/seenWords.js has his words).
 *
 * One screen: a photo, what it looks like, where, when, and one slide.
 * Nothing about the person is asked. Then the lost pets nearby it could be,
 * with "Is it this one?", and who was told.
 *
 * `?again=<id>`: the same animal seen somewhere else. Only where and when.
 *
 * The report layout covers the screen, so the way out is at the top.
 */
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Camera, ChevronLeft, Loader2 } from 'lucide-react';
import LocationPicker from '@/app/components/report/LocationPicker';
import { compressImage } from '@/app/components/report/PhotoStep';
import { Ghost, Slide } from '@/app/rescue-forces/[id]/(tabs)/kit';
import { captchaHeaders } from '@/app/lib/captchaClient';
import { WHEN } from '@/app/lib/sightingWords';
import { COLORS, KINDS, MAX_COLORS, SEEN_DAYS, WHAT_SHOWS, seenTitle, toldWords } from '@/app/lib/seenWords';
import '@/app/rescue-forces/[id]/(tabs)/force.css';

const FAILED = 'That did not post. Check your connection and try again.';
const chip = (on) =>
  `inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-bold ${on ? 'border-midnight-900 bg-midnight-900 text-white' : 'border-midnight-200 bg-white text-midnight-800 hover:border-midnight-400'}`;
const LABEL = 'text-[15px] font-bold leading-[21px] text-midnight-900';

async function post(url, body) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await captchaHeaders('seen_post')) }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { error: data.error || FAILED };
  } catch {
    return { error: FAILED };
  }
}

function Frame({ title, onBack = null, right = null, children }) {
  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-midnight-200 px-3 pt-[env(safe-area-inset-top)]">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full text-midnight-700 hover:bg-midnight-100">
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
        <h1 className={`min-w-0 flex-1 truncate text-[17px] font-extrabold text-midnight-900 ${onBack ? '' : 'pl-2'}`}>{title}</h1>
        {right}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-lg flex-col gap-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </div>
  );
}

/** One photo, drawn again before it is sent, so nothing but the picture goes with it (PhotoStep.js, `redraw`). */
function PhotoTile({ photo, setPhoto, setProblem }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw) return;
    setBusy(true);
    setProblem('');
    try {
      const file = await compressImage(raw, { redraw: true });
      if (!file) throw new Error('That photo could not be opened. Try another one, or post without it.');
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'The photo did not upload. Try again, or post without it.');
      setPhoto(data.url);
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <input ref={input} type="file" accept="image/*" onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="relative flex h-[176px] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-midnight-300 bg-midnight-50 text-midnight-700">
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="The animal you saw" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute bottom-2.5 right-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-3 text-[13px] font-bold text-midnight-900">
              <Camera size={16} aria-hidden="true" /> {busy ? 'Uploading' : 'Change'}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-[15px] font-bold">
            {busy ? <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" /> : <Camera className="h-7 w-7" aria-hidden="true" />}
            {busy ? 'Uploading' : 'Add a photo if you have one'}
          </span>
        )}
      </button>
    </>
  );
}

/** Posted: who was told, and the lost pets nearby it could be, one at a time. */
function Posted({ id, look, photo, told, matches }) {
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState(null);
  const [problem, setProblem] = useState('');
  const page = `/seen/${id}`;
  const pet = matches[at] || null;
  const itIs = async () => {
    setProblem('');
    const result = await post(`/api/seen/${id}/match`, { caseNumber: pet.caseNumber });
    if (result.error) {
      setProblem(result.error);
      return false;
    }
    setSent({ name: pet.name, caseNumber: pet.caseNumber });
    return true;
  };
  return (
    <Frame title="Posted" right={<Link href={page} className="flex min-h-[44px] items-center px-3 text-sm font-bold text-midnight-800">Done</Link>}>
      <Link href={page} className="flex items-center gap-3 rounded-2xl bg-orange-50 p-3 ring-1 ring-orange-200">
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        )}
        <span className="min-w-0">
          <span className="block text-[17px] font-extrabold leading-6 text-midnight-900">{seenTitle(look)}</span>
          <span className="block text-sm font-medium leading-5 text-midnight-700">
            On the map for {SEEN_DAYS} days. {toldWords(told)}
          </span>
        </span>
      </Link>
      {sent ? (
        <div role="status" className="flex flex-col gap-3">
          <h2 className="text-[20px] font-extrabold leading-7 text-midnight-900">Sent to {sent.name}&apos;s owner</h2>
          <p className="text-[15px] leading-[23px] text-midnight-700">They have the place, the time and the photo. Not your name or a number.</p>
          <Ghost href={`/cases/${encodeURIComponent(sent.caseNumber)}`} tint="plain" dark={false}>
            Open {sent.name}&apos;s page
          </Ghost>
        </div>
      ) : pet ? (
        <>
          <h2 className="text-[20px] font-extrabold leading-7 text-midnight-900">Is it this one?</h2>
          <div key={pet.caseNumber} className="overflow-hidden rounded-2xl ring-1 ring-midnight-200">
            <div className="relative flex h-[230px] items-center justify-center bg-midnight-100 text-sm font-semibold text-midnight-500">
              {pet.photo ? (
                // The whole photo, never cut: it is what tells one animal from another.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pet.photo} alt={pet.name} className="h-full w-full object-contain" />
              ) : (
                'No photo of this pet'
              )}
              <span className="absolute left-3 top-3 rounded-md bg-red-600 px-2.5 py-1 text-xs font-black uppercase tracking-[0.18em] text-white">Lost</span>
            </div>
            <div className="flex flex-col gap-3 p-4">
              <div>
                <p className="text-xl font-extrabold leading-7 text-midnight-900">{pet.name}</p>
                <p className="text-sm font-medium leading-5 text-midnight-600">
                  {[pet.color, pet.lost && `lost ${pet.lost}`, pet.away && `${pet.away} from where you saw it`].filter(Boolean).join(', ')}.
                </p>
              </div>
              <Slide idle={`Slide if it is ${pet.name}`} done="Sent to the owner" tone="orange" mark="eye" dark={false} size="md" onDone={itIs} />
              {problem && <p role="alert" className="text-sm font-semibold text-red-700">{problem}</p>}
              <Ghost onClick={() => { setProblem(''); setAt(at + 1); }} tint="plain" dark={false}>
                Not this one
              </Ghost>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] leading-[23px] text-midnight-700">{matches.length ? 'Thank you for looking. Anyone missing a pet can find this post on the map.' : 'No lost pet reported near there looks like it. Anyone who loses one can find this post on the map.'}</p>
          <Ghost href={page} tint="plain" dark={false}>
            See the post
          </Ghost>
        </div>
      )}
    </Frame>
  );
}

function SeenReport() {
  const router = useRouter();
  const again = useSearchParams().get('again') || '';
  const [animal, setAnimal] = useState(null); // the post this is another sight of
  const [species, setSpecies] = useState('');
  const [colors, setColors] = useState([]);
  const [photo, setPhoto] = useState('');
  const [where, setWhere] = useState(null);
  const [minutes, setMinutes] = useState(0);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState(null);
  const locate = useRef(null);

  useEffect(() => {
    if (!again) return undefined;
    let on = true;
    fetch(`/api/seen/${encodeURIComponent(again)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => on && (d?.seen ? setAnimal(d.seen) : router.replace('/report/seen')))
      .catch(() => on && setProblem('That post did not load. Check your connection.'));
    return () => {
      on = false;
    };
  }, [again, router]);

  if (done) return <Posted {...done} />;

  const back = () => (window.history.length > 1 ? router.back() : router.push('/'));
  const toggle = (c) => setColors((list) => (list.includes(c) ? list.filter((x) => x !== c) : list.length < MAX_COLORS ? [...list, c] : list));
  const ready = Boolean(where) && (again ? Boolean(animal) : Boolean(species));
  const send = async () => {
    setProblem('');
    const spot = { lat: where.lat, lng: where.lng, address: where.address || '', minutesAgo: minutes };
    const result = again ? await post(`/api/seen/${encodeURIComponent(again)}/again`, spot) : await post('/api/seen', { ...spot, species, colors, photoUrl: photo || null });
    if (result.error) {
      setProblem(result.error);
      return false;
    }
    if (again) router.replace(`/seen/${encodeURIComponent(again)}`);
    else setDone({ id: result.data.id, matches: result.data.matches || [], told: result.data.told || {}, photo, look: { species, colors } });
    return true;
  };
  const missing = !again && !species ? 'Pick what kind of animal it is.' : !where ? 'Mark where you saw it.' : '';

  return (
    <Frame title={again ? (animal ? `${animal.title}: seen again` : 'Seen again') : 'An animal you saw'} onBack={back}>
      {!again && (
        <>
          <PhotoTile photo={photo} setPhoto={setPhoto} setProblem={setProblem} />
          <div className="flex flex-col gap-2">
            <div role="radiogroup" aria-label="What kind of animal" className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button key={k.id} type="button" role="radio" aria-checked={species === k.id} onClick={() => setSpecies(k.id)} className={chip(species === k.id)}>
                  {k.label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Its colors, up to three" className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button key={c.id} type="button" aria-pressed={colors.includes(c.id)} onClick={() => toggle(c.id)} className={chip(colors.includes(c.id))}>
                  <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/20" style={{ background: c.hex }} aria-hidden="true" />
                  {c.id}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="flex flex-col gap-2">
        <p className={LABEL}>Where?</p>
        {/* The search box, the map and the row that names the place. */}
        <div className={`flex flex-col ${where ? 'h-[400px]' : 'h-[340px]'}`}>
          {/* The map reads where to open once, as it is made: near where the animal was last seen, so it waits for that. */}
          {again && !animal ? (
            <div className="flex-1 animate-pulse rounded-2xl bg-midnight-100" />
          ) : (
          <LocationPicker variant="seen" value={where} onChange={setWhere} onLocated={setWhere} controlRef={locate} near={animal ? { lat: animal.lat, lng: animal.lng } : null} />
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p id="seen-when" className={LABEL}>
          When?
        </p>
        <div role="radiogroup" aria-labelledby="seen-when" className="flex flex-wrap gap-2">
          {WHEN.map((w) => (
            <button key={w.minutes} type="button" role="radio" aria-checked={minutes === w.minutes} onClick={() => setMinutes(w.minutes)} className={`${chip(minutes === w.minutes)} grow basis-[calc(50%-4px)] justify-center whitespace-nowrap !px-1 min-[380px]:basis-0`}>
              {w.label}
            </button>
          ))}
        </div>
      </div>
      {problem && (
        <p role="alert" className="text-sm font-semibold leading-5 text-red-700">
          {problem}
        </p>
      )}
      <Slide idle={again ? 'Slide to add it' : 'Slide to post it'} done={again ? 'Added' : 'Posted'} tone="orange" mark="eye" dark={false} size="lg" onDone={send} disabled={!ready} />
      <p className="-mt-1 text-center text-[13px] font-medium leading-[19px] text-midnight-600">{missing || (again ? 'It adds the street and the time. It does not show your name or a number.' : WHAT_SHOWS)}</p>
      {!again && (
        <p className="text-center text-[15px] leading-[23px] text-midnight-600">
          Is it with you now?{' '}
          <Link href="/report/found" className="font-semibold text-midnight-800 underline underline-offset-2">
            Report a found pet
          </Link>
        </p>
      )}
    </Frame>
  );
}

// useSearchParams needs a Suspense boundary above it or the build refuses to prerender the route.
export default function SeenReportPage() {
  return (
    <Suspense fallback={null}>
      <SeenReport />
    </Suspense>
  );
}
