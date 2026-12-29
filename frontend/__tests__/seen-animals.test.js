/**
 * "Seen": an animal someone saw and does not have, the third kind of report.
 *
 * Founder, 2026-12-29: "I just found a cat running around and I could not
 * catch it, how do I post about it? Should there be a third category of
 * "seen" but IDk whos cat it is it would not be approproate to make a full
 * report and have people call me". He picked the drawing with "Build Seen".
 * What is held here: nothing about the person who posts is asked for, kept
 * where anyone can read it, or shown; the public place is a street and a
 * rounded point; only the poster or the pet's owner can say which lost pet
 * it is; and a post is over in days.
 */
import fs from 'fs';
import path from 'path';

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: {
    seenAnimal: { count: jest.fn(async () => 0), create: jest.fn(async ({ data }) => ({ id: 'seen1234567890', createdAt: new Date(), ...data })), findUnique: jest.fn(), update: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    seenAnimalSight: { create: jest.fn(async () => ({})), update: jest.fn(async () => ({})) },
    case: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
    notification: { create: jest.fn(async () => ({})) },
  },
}));
jest.mock('@/app/lib/push', () => ({ isPushConfigured: () => false, sendPushToUser: jest.fn(async () => ({ sent: 0 })) }));
jest.mock('@/app/lib/forceCoverage', () => ({ forcesCovering: jest.fn(async () => []) }));
jest.mock('@/app/lib/wake', () => ({ wakeForces: jest.fn(async () => ({ bell: 0, pushed: 0 })), WAKE_KINDS: { SEEN: 'FORCE_SEEN' } }));

import mockDb from '@/app/lib/prisma';
import { addSight, checkSeen, createSeen, isPoster, ownPhoto, publicSeen, rankLost, readSeen, seenAsPet, seenCookieName, streetOf } from '@/app/lib/seenAnimals';
import { hashOwnerKey } from '@/app/lib/ownerKey';
import { forcesCovering } from '@/app/lib/forceCoverage';
import { wakeForces } from '@/app/lib/wake';
import { SEEN_DAYS, endsWords, seenTitle, toldWords } from '@/app/lib/seenWords';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const NOW = new Date('2026-12-29T19:00:00Z');
const DAY = 86400000;
const PORCH = { lat: 42.12899124, lng: -88.32320451 };
const good = (over = {}) => ({ species: 'CAT', colors: ['Gray'], ...PORCH, address: '6409, Grassmere Lane, Carpentersville, Kane County, Illinois, 60110, United States', minutesAgo: 30, ...over });
const lost = (over = {}) => ({ id: 'c1', caseNumber: 'CAR-1', reporterId: 'u1', petName: 'Smokey', petSpecies: 'CAT', petColor: 'gray', petPhotoUrl: '/p.jpg', lastSeenAddress: 'x', lastSeenLatitude: 42.13, lastSeenLongitude: -88.32, lastSeenAt: new Date(NOW - 5 * DAY), createdAt: new Date(NOW - 5 * DAY), ...over });
const asking = (cookie = '') => new Request('http://x/', { headers: cookie ? { cookie } : {} });

beforeEach(() => jest.clearAllMocks());

describe('what a post is made of', () => {
  test('a kind, a place and a time; the street without its house number', () => {
    const { value } = checkSeen(good(), NOW.getTime());
    expect(value).toMatchObject({ species: 'CAT', colors: 'Gray', place: 'Grassmere Lane', photo: null });
    expect(value.at.toISOString()).toBe('2026-12-29T18:30:00.000Z');
    for (const [address, street] of [['6409 Grassmere Ln, Carpentersville, IL', 'Grassmere Ln'], ['700, Brazos Street, Downtown, Austin', 'Brazos Street'], ['', ''], ['42.12, -88.32', '']]) expect(streetOf(address)).toBe(street);
  });

  test('without a kind or a place it is refused, in words', () => {
    expect(checkSeen(good({ species: 'dragon' })).error).toBe('Say what kind of animal it is.');
    for (const bad of [{ lat: null }, { lng: 'x' }, { lat: 91 }, { lat: undefined, lng: undefined }]) expect(checkSeen(good(bad)).error).toBe('Mark where you saw it on the map.');
  });

  test('a name, a number or an email sent with it is not read, and the screen asks for none', async () => {
    const { value } = checkSeen(good({ name: 'Dana', phone: '555', email: 'a@b.c', note: 'call me' }));
    expect(JSON.stringify(value)).not.toMatch(/Dana|555|a@b|call me/);
    const screen = read('app/report/seen/page.js');
    expect(screen).not.toMatch(/type="(tel|email)"|ContactFields|firstName|<textarea/);
    expect(screen).toMatch(/WHAT_SHOWS/);
    expect(read('app/lib/seenWords.js')).toContain('It does not show your name or a number.');
  });

  test('only a photo the site itself stored is shown', () => {
    const before = process.env.BUNNY_CDN_URL;
    process.env.BUNNY_CDN_URL = 'https://cdn.example.net';
    expect(ownPhoto('https://cdn.example.net/pets/1.jpg')).toBe('https://cdn.example.net/pets/1.jpg');
    for (const bad of ['https://evil.example/1.jpg', 'http://cdn.example.net/1.jpg', 'javascript:alert(1)', 'https://cdn.example.net.evil.example/1.jpg', '//evil.example/x', 5, null]) expect(ownPhoto(bad)).toBeNull();
    process.env.BUNNY_CDN_URL = before;
  });

  test('the photo is drawn again before it is sent: a phone\'s file can carry the exact spot it was taken', () => {
    expect(read('app/report/seen/page.js')).toMatch(/await compressImage\(raw, \{ redraw: true \}\);\s*if \(!file\) throw/);
    const step = read('app/components/report/PhotoStep.js');
    expect(step).toMatch(/const mustConvert = redraw \|\| /);
    expect(step.match(/return redraw \? null : file;/g)).toHaveLength(2);
  });
});

describe('what anyone is given', () => {
  const row = { id: 'seen1234567890', species: 'CAT', colors: 'Gray', photoUrl: null, latitude: PORCH.lat, longitude: PORCH.lng, place: 'Grassmere Lane', lastSeenAt: NOW, endsAt: new Date(NOW.getTime() + DAY), posterKeyHash: 'f'.repeat(64), postedById: 'user-9', status: 'ACTIVE' };

  test('a rounded point, and nothing of who posted it', () => {
    const out = publicSeen(row, { sights: [{ id: 's', seenAt: NOW, place: 'Grassmere Lane', latitude: PORCH.lat, longitude: PORCH.lng }] });
    expect(out).toMatchObject({ lat: 42.129, lng: -88.323, title: 'Gray cat', place: 'Grassmere Lane' });
    expect(out.sights[0]).toMatchObject({ lat: 42.129, lng: -88.323 });
    expect(JSON.stringify(out)).not.toMatch(/user-9|ffff|poster|42\.12899|88\.32320/);
    // The force's map and list are given the same.
    expect(JSON.stringify(seenAsPet(row))).not.toMatch(/user-9|42\.12899/);
    expect(seenAsPet(row)).toMatchObject({ status: 'seen', url: '/seen/seen1234567890', near: 'Near Grassmere Lane' });
  });

  test('every answer of the routes goes through that', () => {
    for (const file of ['app/api/seen/route.js', 'app/api/seen/[id]/route.js', 'app/api/seen/[id]/again/route.js', 'app/seen/[id]/page.js']) expect(read(file)).toMatch(/publicSeen\(/);
    expect(read('app/seen/[id]/SeenAnimalClient.js')).not.toMatch(/tel:|mailto:|poster/i);
  });

  test('taken down, it is gone', async () => {
    mockDb.seenAnimal.findUnique.mockResolvedValueOnce({ ...row, status: 'REMOVED' });
    expect(await readSeen(row.id)).toBeNull();
    expect(await readSeen('../etc')).toBeNull();
  });
});

describe('the poster is known by their browser', () => {
  const key = 'k'.repeat(43);
  const animal = { id: 'a1', posterKeyHash: hashOwnerKey(key), postedById: 'u5' };
  test('its key, or the account they posted from, and nothing else', () => {
    expect(isPoster(asking(`${seenCookieName('a1')}=${key}`), animal)).toBe(true);
    expect(isPoster(asking(), animal, 'u5')).toBe(true);
    for (const cookie of ['', `${seenCookieName('a1')}=${'x'.repeat(43)}`, `${seenCookieName('a2')}=${key}`]) expect(isPoster(asking(cookie), animal)).toBe(false);
    expect(isPoster(asking(), { ...animal, postedById: null, posterKeyHash: null }, null)).toBe(false);
  });

  test('only they, or the pet\'s owner, can say which lost pet it is, and they stay unnamed', () => {
    const route = read('app/api/seen/[id]/match/route.js');
    expect(route).toMatch(/if \(!owner && !isPoster\(request, row, userId\)\) return NextResponse\.json\([^\n]*status: 403/);
    expect(route).toMatch(/\{ userId: owner \? pet\.reporterId : null \}/);
    expect(route).toMatch(/name: null,/);
    // Said once: the owner is not rung again.
    expect(route).toMatch(/if \(row\.caseId === pet\.id\) return/);
    expect(read('app/api/seen/[id]/route.js')).toMatch(/if \(!admin && !isPoster\(request, row, userId\)\) return GONE\(\);/);
  });
});

describe('lost pets it could be', () => {
  const seen = { species: 'CAT', colors: 'Gray', ...PORCH, at: NOW };
  test('near, of a like color and lost before it was seen, the likeliest first', () => {
    const found = rankLost(seen, [
      lost({ caseNumber: 'FAR-GRAY', lastSeenLatitude: 42.21 }),
      lost({ caseNumber: 'NEAR-GRAY' }),
      lost({ caseNumber: 'ORANGE', petColor: 'orange' }),
      lost({ caseNumber: 'NOT-SAID', petColor: '' }),
      lost({ caseNumber: 'LATER', lastSeenAt: new Date(NOW.getTime() + DAY) }),
      lost({ caseNumber: 'ANOTHER-STATE', lastSeenLatitude: 40 }),
      lost({ caseNumber: 'YEARS-AGO', lastSeenAt: new Date(NOW - 800 * DAY) }),
    ]).map((m) => m.pet.caseNumber);
    expect(found).toEqual(['NEAR-GRAY', 'FAR-GRAY', 'NOT-SAID']);
  });

  test('an owner\'s word for a coat is met by what a passer-by would call it', () => {
    const dog = { ...seen, species: 'DOG' };
    const named = (colors, petColor) => rankLost({ ...dog, colors }, [lost({ petColor })]).length;
    expect(named('Tan', 'Golden')).toBe(1);
    expect(named('Orange', 'Red')).toBe(1);
    expect(named('Gray', 'Blue merle')).toBe(1);
    expect(named('Black', 'Golden')).toBe(0);
  });

  test('owners of a pet like it nearby are told, without a claim that it is theirs, and never the poster', async () => {
    mockDb.case.findMany.mockResolvedValueOnce([lost(), lost({ id: 'c2', reporterId: 'me', caseNumber: 'MINE' }), lost({ id: 'c3', reporterId: 'u3', petColor: 'orange' })]);
    const out = await createSeen(checkSeen(good(), NOW.getTime()).value, { userId: 'me', now: NOW });
    expect(out.told.owners).toBe(1);
    const note = mockDb.notification.create.mock.calls[0][0].data;
    expect(note).toMatchObject({ userId: 'u1', title: 'Gray cat seen near Grassmere Lane', message: 'It was not caught. Open it and see whether it is Smokey.', actionUrl: '/seen/seen1234567890' });
    expect(out.matches.map((m) => m.caseNumber)).toEqual(['CAR-1']);
    // What is kept of the key is its hash.
    const kept = mockDb.seenAnimal.create.mock.calls[0][0].data;
    expect(kept.posterKeyHash).toBe(hashOwnerKey(out.key));
    expect(JSON.stringify(kept)).not.toContain(out.key);
    expect(kept.endsAt - kept.lastSeenAt).toBe(SEEN_DAYS * DAY);
  });

  test('a flood of posts alerts nobody, and then is refused', async () => {
    forcesCovering.mockResolvedValue([{ id: 'f1', name: 'F', covers: true }]);
    mockDb.seenAnimal.count.mockResolvedValueOnce(12);
    expect((await createSeen(checkSeen(good()).value)).told).toEqual({ members: 0, forces: [], owners: 0 });
    expect(wakeForces).not.toHaveBeenCalled();
    mockDb.seenAnimal.count.mockResolvedValueOnce(40);
    expect(await createSeen(checkSeen(good()).value)).toEqual({ error: 'TOO_MANY' });
    expect(read('middleware.js')).toMatch(/const CAPTCHA_ROUTES = \[[^\]]*'\/api\/seen',/);
  });
});

describe('it is over in days unless it is seen again', () => {
  const at = new Date(NOW - 2 * DAY);
  const row = { id: 'a1', latitude: 42.129, longitude: -88.323, place: 'Grassmere Lane', lastSeenAt: at, sights: [{ id: 's1', seenAt: at, latitude: 42.129, longitude: -88.323 }] };
  test('a new sight moves the pin and starts the days again', async () => {
    await addSight(row, { lat: 42.133, lng: -88.32, place: 'Pine Lane', at: NOW });
    expect(mockDb.seenAnimalSight.create).toHaveBeenCalledTimes(1);
    expect(mockDb.seenAnimal.update.mock.calls[0][0].data).toMatchObject({ latitude: 42.133, place: 'Pine Lane', lastSeenAt: NOW, endsAt: new Date(NOW.getTime() + SEEN_DAYS * DAY) });
  });
  test('one from before the last is kept in the list, and the pin stays', async () => {
    await addSight(row, { lat: 42.14, lng: -88.32, place: 'Oak Lane', at: new Date(at - DAY) });
    expect(mockDb.seenAnimalSight.create).toHaveBeenCalledTimes(1);
    expect(mockDb.seenAnimal.update).not.toHaveBeenCalled();
  });
});

describe('the words', () => {
  test('a title, who was told, and when it ends', () => {
    expect(seenTitle({ species: 'CAT', colors: 'Gray, White' })).toBe('Gray and white cat');
    expect(seenTitle({ species: 'DOG', colors: 'Black, White, Tan' })).toBe('Black, white and tan dog');
    expect(seenTitle({ species: 'OTHER' })).toBe('Animal');
    expect(toldWords({ members: 8, forces: ['Austin Rescue Force'], owners: 1 })).toBe('8 members of Austin Rescue Force were told. So was 1 person missing a pet like it.');
    // Nobody is said to have been told when nobody was.
    expect(toldWords({ members: 0, forces: [], owners: 0 })).toBe('');
    expect(endsWords(new Date(NOW.getTime() + 3 * DAY), NOW.getTime())).toBe('This comes off the map in 3 days unless someone sees it again.');
    expect(endsWords(at0(), NOW.getTime())).toMatch(/off the map\. Seeing it again puts it back\./);
  });
  const at0 = () => new Date(NOW.getTime() - 1);

  test('Report offers it wherever it offers the other two, and Found says the pet is with you', () => {
    for (const file of ['app/components/ReportChooser.js', 'app/components/Navigation.js', 'app/components/SiteFooter.js']) expect(read(file)).toContain('/report/seen');
    expect(read('app/components/Navigation.js').match(/href="\/report\/seen"/g)).toHaveLength(2);
    expect(read('app/components/ReportChooser.js')).toMatch(/I have a pet I found[\s\S]*It is with me\.[\s\S]*I saw one, it got away/);
  });

  test('its screens are midnight and flash yellow on white', () => {
    // "i am saying that is not in our theme of midghtnight blue and flashlight yelllow" (founder, 2026-12-29), of
    // these screens when they had orange tags and orange slides. Then, of the ones built on a midnight ground: "make
    // the background white not blue".
    const form = read('app/report/seen/page.js');
    const post = read('app/seen/[id]/SeenAnimalClient.js');
    const menu = read('app/components/ReportChooser.js');
    expect(form).toMatch(/<div className="relative flex h-full flex-col bg-white text-midnight-900">/);
    expect(post).toMatch(/<div className="seen-page min-h-screen bg-white">/);
    expect(menu).toMatch(/rounded-t-3xl bg-white /);
    for (const screen of [form, post, menu]) expect(screen).not.toMatch(/(bg|border|ring)-(orange|red|sky)-\d|text-(orange|sky)-\d/); // red words are an error's
    // The bar has the logo's dog and not another drawing of it.
    expect(form).toMatch(/src=\{SARAMA_AVATAR_LARGE\}/);
    // The slide of a search keeps its map colors: only this page's is yellow.
    expect(read('app/rescue-forces/[id]/(tabs)/force.css')).toMatch(/\.seen-page \.rf-slide\.is-orange \{\s*--c0: #facc15;/);
    // On a map or a list with lost and found pets an animal someone saw is still orange, which is what tells it from them.
    expect(read('app/lib/petColors.js')).toMatch(/seen: '#ea580c'/);
  });

  test('its buttons are told apart by their kind', () => {
    // "The different buttons should be diffenettiated in some way" (founder, 2026-12-29).
    const menu = read('app/components/ReportChooser.js');
    const cards = [...menu.matchAll(/ card: '([^']+)'/g)].map((m) => m[1]);
    expect(cards).toEqual(['bg-flash-400 text-midnight-900', 'bg-midnight-900 text-white', 'border-2 border-dashed border-midnight-900 bg-white text-midnight-900']);
    // Solid yellow is the one button that acts. An answer that was picked has an edge and a check.
    const form = read('app/report/seen/page.js');
    expect(form).toMatch(/const PICKED = 'bg-flash-100 text-midnight-900 ring-2 ring-inset ring-flash-400';/);
    expect(form.match(/<Tick className=/g)).toHaveLength(2);
    expect(form.match(/from-flash-300 to-flash-400/g)).toHaveLength(1);
    // On the post: a slide, an outline, and solid midnight for the one who knows the animal.
    const post = read('app/seen/[id]/SeenAnimalClient.js');
    expect(post).toMatch(/<Slide idle="Slide if you saw it here too"/);
    expect(post).toMatch(/tint="plain" dark=\{false\} icon=\{<MapPin [^\n]*\n\s*I saw it somewhere else/);
    expect(post).toMatch(/tone="ink" size="md" icon=\{<PawPrint [^\n]*\n\s*This is my/);
  });

  test('on the force\'s page it is a filter only while there is one, and it opens its own page', () => {
    const tab = read('app/rescue-forces/[id]/(tabs)/PetsTab.js');
    expect(tab).toMatch(/CHIPS\.filter\(\(c\) => c\.key !== 'seen' \|\| seen\.length > 0\)/);
    expect(read('app/rescue-forces/[id]/(tabs)/ForceShell.js')).toMatch(/new Set\(\['lost', 'found', 'seen'\]\)/);
    expect(read('app/rescue-forces/[id]/(tabs)/force.css')).toMatch(/\.force-map a\.force-pet-pin\.is-seen \{\s*border-style: dashed;/);
  });
});
