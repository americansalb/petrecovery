'use client';

/**
 * "Seen": post an animal you saw and do not have (founder, 2026-12-29:
 * "Build Seen", of the drawing; app/lib/seenWords.js has his words).
 *
 * One screen: a photo, what it looks like, where, when, and one button.
 * Nothing about the person is asked. Then the lost pets nearby it could be,
 * with "Is it this one?", and who was told.
 *
 * `?again=<id>`: the same animal seen somewhere else. Only where and when.
 *
 * The report layout covers the screen, so the way out is at the top. It is
 * midnight and flash yellow, as the home page is (founder, 2026-12-29:
 * "our theme of midghtnight blue and flashlight yelllow").
 */
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Camera, Check, Loader2, X } from 'lucide-react';
import { SARAMA_AVATAR_LARGE } from '@/lib/brandAssets';
import LocationPicker from '@/app/components/report/LocationPicker';
import { compressImage } from '@/app/components/report/PhotoStep';
import { SPECIES_ICONS } from '@/app/components/report/wizardTheme';
import { captchaHeaders } from '@/app/lib/captchaClient';
import { WHEN } from '@/app/lib/sightingWords';
import { COLORS, KINDS, MAX_COLORS, SEEN_DAYS, WHAT_SHOWS, seenTitle, toldWords } from '@/app/lib/seenWords';

const FAILED = 'That did not post. Check your connection and try again.';
// Solid yellow is the one button that posts. What someone picked has a yellow edge and a check instead, and each
// question has its own kind of control: cards, round swatches, one bar (founder, 2026-12-29: "The different
// buttons should be diffenettiated in some way").
const PICKED = 'bg-flash-400/15 text-white ring-2 ring-inset ring-flash-400';
const OPEN = 'bg-midnight-800 text-white ring-1 ring-inset ring-white/15 hover:ring-white/40';
const Tick = ({ className }) => (
  <span className={`flex h-5 w-5 items-center justify-center rounded-full bg-flash-400 text-midnight-900 ${className}`} aria-hidden="true">
    <Check size={13} strokeWidth={3.5} />
  </span>
);
const HEAD = 'text-[1.7rem] font-extrabold leading-tight tracking-tight text-white lg:text-[2.2rem]';
const LIT = 'shadow-[inset_0_-0.22em_0_#facc15]'; // the home page's yellow line under a word, on midnight

/** The home page's streets at night, with its dotted trail and its ring of light. */
function Night() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 390 760" preserveAspectRatio="none" aria-hidden="true">
      <g stroke="#1e293b" strokeLinecap="round" fill="none" strokeOpacity="0.45">
        <path d="M-20 92 L410 66" strokeWidth="8" vectorEffect="non-scaling-stroke" />
        <path d="M-20 300 L410 282" strokeWidth="8" vectorEffect="non-scaling-stroke" />
        <path d="M-20 530 L410 518" strokeWidth="6" vectorEffect="non-scaling-stroke" />
        <path d="M62 -20 L50 780" strokeWidth="8" vectorEffect="non-scaling-stroke" />
        <path d="M180 -20 L172 780" strokeWidth="6" vectorEffect="non-scaling-stroke" />
        <path d="M300 -20 L322 780" strokeWidth="10" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

function Shell({ closeHref = '/', foot, children }) {
  return (
    <div className="relative flex h-full flex-col bg-midnight-950 text-white">
      <header className="relative z-10 shrink-0 border-b border-white/10 bg-midnight-900 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2.5 px-4 lg:px-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SARAMA_AVATAR_LARGE} alt="" className="h-12 w-12 object-contain" />
          <span className="text-lg font-extrabold tracking-tight">
            Reunite<span className="text-flash-400">Pets</span>
          </span>
          <Link href={closeHref} aria-label="Close" className="ml-auto flex h-11 w-11 items-center justify-center rounded-xl bg-midnight-800 text-white hover:bg-midnight-700">
            <X size={20} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <Night />
        <div className="relative h-full overflow-y-auto overscroll-contain">
          <div className="mx-auto flex min-h-full max-w-lg flex-col px-5 pb-6 pt-5 lg:max-w-5xl lg:px-8 lg:pt-7">{children}</div>
        </div>
      </div>
      <footer className="relative z-10 shrink-0 border-t border-white/10 bg-midnight-900 px-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-lg">{foot}</div>
      </footer>
    </div>
  );
}

const Yellow = ({ children, off = false, busy = '', ...rest }) => (
  <button type="button" disabled={off || Boolean(busy)} className={`flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-extrabold transition-all active:scale-[0.985] ${off ? 'bg-midnight-800 text-midnight-400' : 'bg-gradient-to-b from-flash-300 to-flash-400 text-midnight-900 hover:from-flash-400 hover:to-flash-500'}`} {...rest}>
    {busy ? <Loader2 size={19} className="animate-spin" aria-hidden="true" /> : null}
    {busy || children}
    {!busy && !off && <ArrowRight size={19} aria-hidden="true" />}
  </button>
);
const Quiet = ({ children, ...rest }) => (
  <button type="button" className="min-h-[54px] shrink-0 rounded-2xl px-4 text-[15px] font-bold text-white ring-2 ring-inset ring-white/25 hover:ring-white/60" {...rest}>
    {children}
  </button>
);

async function post(url, body) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await captchaHeaders('seen_post')) }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { error: data.error || FAILED };
  } catch {
    return { error: FAILED };
  }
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
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className={`relative flex h-[190px] w-full items-center justify-center overflow-hidden rounded-[22px] text-white transition-all lg:h-[210px] lg:[@media(max-height:800px)]:h-[150px] ${photo ? 'ring-2 ring-inset ring-flash-400' : 'border-2 border-dashed border-midnight-600 bg-midnight-900 hover:border-flash-400'}`}>
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="The animal you saw" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute bottom-2.5 right-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-3 text-[13px] font-bold text-midnight-900">
              <Camera size={16} aria-hidden="true" /> {busy ? 'Uploading' : 'Change'}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center text-center">
            <span className="mb-3 flex h-[52px] w-[52px] items-center justify-center rounded-[15px] bg-flash-400 text-midnight-900 lg:[@media(max-height:800px)]:mb-2">
              {busy ? <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" /> : <Camera className="h-7 w-7" aria-hidden="true" />}
            </span>
            <span className="text-lg font-bold leading-6">{busy ? 'Uploading' : 'Tap to add a photo'}</span>
            {!busy && <span className="mt-1 text-[15px] text-midnight-300">If you have one</span>}
          </span>
        )}
      </button>
    </>
  );
}

/** Posted: who was told, and the lost pets nearby it could be, one at a time. */
function Posted({ id, look, photo, told, matches }) {
  const router = useRouter();
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');
  const page = `/seen/${id}`;
  const pet = matches[at] || null;
  const itIs = async () => {
    setProblem('');
    setSending(true);
    const result = await post(`/api/seen/${id}/match`, { caseNumber: pet.caseNumber });
    setSending(false);
    if (result.error) setProblem(result.error);
    else setSent({ name: pet.name, caseNumber: pet.caseNumber });
  };
  const NoPhoto = SPECIES_ICONS[look.species.toLowerCase()] || SPECIES_ICONS.other;
  const note = (
    <div className="flex items-center gap-3 rounded-2xl bg-midnight-900 p-3 ring-1 ring-inset ring-white/10">
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
      )}
      <span className="min-w-0">
        <span className="block text-[16px] font-extrabold leading-6">{seenTitle(look)}, posted</span>
        <span className="block text-[15px] leading-[21px] text-midnight-300">
          On the map for {SEEN_DAYS} days. {toldWords(told)}
        </span>
      </span>
    </div>
  );
  if (pet && !sent)
    return (
      <Shell closeHref={page} foot={<div className="flex gap-2.5"><Quiet onClick={() => { setProblem(''); setAt(at + 1); }}>Not this one</Quiet><Yellow onClick={itIs} busy={sending ? 'Telling the owner' : ''}>Yes, it is {pet.name}</Yellow></div>}>
        <div className="flex flex-col gap-4 lg:mx-auto lg:w-full lg:max-w-lg">
          <h1 className={HEAD}>Is it <span className={LIT}>this one?</span></h1>
          <div className="overflow-hidden rounded-[22px] bg-midnight-900 ring-1 ring-inset ring-white/10">
            <div className={`relative flex items-center justify-center bg-midnight-800 text-[15px] font-semibold text-midnight-300 ${pet.photo ? 'h-[250px]' : 'h-[180px]'}`}>
              {pet.photo ? (
                // The whole photo, never cut: it is what tells one animal from another.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pet.photo} alt={pet.name} className="h-full w-full object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-2">
                  <NoPhoto size={44} className="text-flash-400" aria-hidden="true" />
                  No photo of this pet
                </span>
              )}
              <span className="absolute left-3 top-3 rounded-md bg-flash-400 px-2.5 py-1 text-xs font-black uppercase tracking-[0.18em] text-midnight-900">Lost</span>
            </div>
            <div className="p-4">
              <p className="text-xl font-extrabold leading-7 tracking-tight">{pet.name}</p>
              <p className="text-[15px] leading-[22px] text-midnight-300">{[pet.color, pet.lost && `lost ${pet.lost}`, pet.away && `${pet.away} from where you saw it`].filter(Boolean).join(', ')}.</p>
            </div>
          </div>
          {problem && <p role="alert" className="text-[15px] font-semibold text-flash-300">{problem}</p>}
          {note}
        </div>
      </Shell>
    );
  return (
    <Shell closeHref={page} foot={<div className="flex gap-2.5">{sent && <Quiet onClick={() => router.push(`/cases/${encodeURIComponent(sent.caseNumber)}`)}>{sent.name}&apos;s page</Quiet>}<Yellow onClick={() => router.push(page)}>See your post</Yellow></div>}>
      <div className="my-auto flex flex-col gap-4 lg:mx-auto lg:w-full lg:max-w-lg">
        <h1 className={HEAD}>{sent ? `Sent to ${sent.name}'s owner` : 'It is posted'}</h1>
        <p className="text-[16px] leading-relaxed text-midnight-200">{sent ? 'They have the place, the time and the photo. Not your name or a number.' : matches.length ? 'Thank you for looking. Anyone missing a pet can find this post on the map.' : 'No lost pet reported near there looks like it. Anyone who loses one can find this post on the map.'}</p>
        {note}
      </div>
    </Shell>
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
  const [sending, setSending] = useState(false);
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
  const Heading = again ? 'h1' : 'h2'; // for another sight it is the screen's only one
  const submit = async () => {
    setSending(true);
    if (!(await send())) setSending(false);
  };

  return (
    <Shell
      closeHref={again ? `/seen/${encodeURIComponent(again)}` : '/'}
      foot={
        <>
          {problem && <p role="alert" className="mb-2.5 text-[15px] font-semibold leading-5 text-flash-300">{problem}</p>}
          <div className="flex">
            <Yellow onClick={submit} off={!ready} busy={sending ? 'Posting' : ''}>{again ? 'Add it' : 'Post it'}</Yellow>
          </div>
          <p className="mt-2 text-center text-[14px] leading-snug text-midnight-300">{missing || (again ? 'It adds the street and the time. It does not show your name or a number.' : WHAT_SHOWS)}</p>
        </>
      }
    >
      <div className={again ? 'flex flex-col gap-6' : 'grid gap-8 lg:grid-cols-2 lg:gap-10'}>
        {!again && (
          <div className="flex min-w-0 flex-col gap-4">
            <h1 className={HEAD}>What animal did you <span className={LIT}>see?</span></h1>
            <PhotoTile photo={photo} setPhoto={setPhoto} setProblem={setProblem} />
            <div role="radiogroup" aria-label="What kind of animal" className="grid grid-cols-3 gap-2.5">
              {KINDS.map((k) => {
                const on = species === k.id;
                const Icon = SPECIES_ICONS[k.id.toLowerCase()] || SPECIES_ICONS.other;
                return (
                  <button key={k.id} type="button" role="radio" aria-checked={on} onClick={() => setSpecies(k.id)} className={`relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[18px] text-[17px] font-extrabold transition-all active:scale-[0.98] ${on ? PICKED : OPEN}`}>
                    {on && <Tick className="absolute right-2 top-2" />}
                    <Icon size={28} className="text-flash-400" aria-hidden="true" />
                    {k.label}
                  </button>
                );
              })}
            </div>
            <div role="group" aria-label="Its colors, up to three" className="grid grid-cols-6">
              {COLORS.map((c) => {
                const on = colors.includes(c.id);
                return (
                  <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} className="group flex min-h-[72px] !min-w-0 flex-col items-center gap-1.5 rounded-xl !px-0 pt-1">
                    <span className={`relative h-9 w-9 rounded-full transition-all min-[360px]:h-10 min-[360px]:w-10 group-active:scale-95 ${on ? 'ring-[3px] ring-flash-400 ring-offset-[3px] ring-offset-midnight-950' : 'ring-1 ring-white/40 group-hover:ring-white/80'}`} style={{ background: c.hex }} aria-hidden="true">
                      {on && <Tick className="absolute -right-2 -top-2" />}
                    </span>
                    <span className={`text-[12px] leading-4 min-[360px]:text-[13px] ${on ? 'font-extrabold text-white' : 'font-semibold text-midnight-300'}`}>{c.id}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-4">
          <Heading className={HEAD}>{again && animal ? `Where did you see the ${animal.title.toLowerCase()}?` : <>Where did you <span className={LIT}>see it?</span></>}</Heading>
          <div className={`flex flex-col ${where ? 'h-[400px]' : 'h-[340px] lg:h-[312px]'}`}>
            {again && !animal ? (
              <div className="flex-1 animate-pulse rounded-2xl bg-midnight-800" />
            ) : (
              <LocationPicker variant="seen" value={where} onChange={setWhere} onLocated={setWhere} controlRef={locate} near={animal ? { lat: animal.lat, lng: animal.lng } : null} />
            )}
          </div>
          <div role="radiogroup" aria-label="When" className="grid grid-cols-2 gap-1 min-[360px]:grid-cols-4 rounded-2xl bg-midnight-800 p-1 ring-1 ring-inset ring-white/15">
            {WHEN.map((w) => {
              const on = minutes === w.minutes;
              return (
                <button key={w.minutes} type="button" role="radio" aria-checked={on} onClick={() => setMinutes(w.minutes)} className={`min-h-[44px] whitespace-nowrap rounded-xl text-[14px] font-bold transition-all sm:text-[15px] ${on ? PICKED : 'text-midnight-200 hover:text-white'}`}>
                  {w.label}
                </button>
              );
            })}
          </div>
          {!again && (
            <p className="text-center text-[15px] leading-[23px] text-midnight-300">
              Is it with you now?{' '}
              <Link href="/report/found" className="font-bold text-flash-400 underline underline-offset-4">
                Report a found pet
              </Link>
            </p>
          )}
        </div>
      </div>
    </Shell>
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
