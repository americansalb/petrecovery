/**
 * Where a search is run from (app/lib/searchHome.js), so every link the
 * site sends about a search opens that place.
 *
 * Founder, 2026-12-27, of the owner's "Open Tiffany's search": "it takes me
 * to another page ... I should be able to do everything I need to from this
 * as a rescuer, from this page". Since 2026-12-28 whoever runs a search runs
 * it from the pet's own page. Asked that day whether the emailed owner's
 * link and the strip under the bar should open the pet's page instead of
 * the search screen, he answered: "Pet page links".
 *
 * So a lost pet whose search is open is run from /cases/<caseNumber>, and
 * a link to its search goes there. Any other report (a found pet's, a
 * search that has ended, one with no place on the map) still opens the
 * search screen: that page does not run those, and sending their people to
 * it would give them a page with a second tap on it.
 */
import fs from 'fs';
import path from 'path';
import { petPage, runsOnPetPage, searchHome, searchScreen, talkAsked } from '@/app/lib/searchHome';

const ROOT = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const MAX = { id: 'case-max', caseNumber: 'AUS-2026-0001', status: 'ACTIVE', resolution: null, reportType: 'LOST', lastSeenLatitude: 30.2672, lastSeenLongitude: -97.7431 };

describe('which searches the pet\'s own page runs', () => {
  test('a lost pet that is still being searched for, at every stage of the search', () => {
    for (const status of ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED']) expect(runsOnPetPage({ ...MAX, status })).toBe(true);
  });

  test('not a found pet, a pet that is home, or a search that was closed', () => {
    expect(runsOnPetPage({ ...MAX, reportType: 'FOUND' })).toBe(false);
    expect(runsOnPetPage({ ...MAX, status: 'REUNITED' })).toBe(false);
    expect(runsOnPetPage({ ...MAX, status: 'CLOSED_OTHER' })).toBe(false);
    // Marked home by its outcome while the status still reads open.
    expect(runsOnPetPage({ ...MAX, resolution: 'REUNITED' })).toBe(false);
  });

  test('not a report with no place on the map: there is no ground to search', () => {
    for (const place of [{ lastSeenLatitude: null }, { lastSeenLongitude: null }, { lastSeenLatitude: undefined, lastSeenLongitude: undefined }, { lastSeenLatitude: 'north' }, { lastSeenLongitude: NaN }]) {
      expect(runsOnPetPage({ ...MAX, ...place })).toBe(false);
    }
    // The equator and the prime meridian are places.
    expect(runsOnPetPage({ ...MAX, lastSeenLatitude: 0, lastSeenLongitude: 0 })).toBe(true);
  });

  test('nothing is not a search', () => {
    for (const none of [null, undefined]) expect(runsOnPetPage(none)).toBe(false);
  });

  test('it asks nothing about who is looking: the owner and a helper are sent to the same page', () => {
    const rule = read('app/lib/searchHome.js');
    expect(rule).not.toMatch(/viewerIsOwner|isOwner|reporterId|session|cookie/);
    // The pet's page asks this rule which pets it searches for, so a link and the page it opens cannot disagree.
    expect(read('app/cases/[caseNumber]/CasePageClient.js')).toMatch(/const canSearch = ready && runsOnPetPage\(c\);/);
  });
});

describe('the address of a search', () => {
  test('an open lost search is the pet\'s own page', () => {
    expect(searchHome(MAX)).toBe('/cases/AUS-2026-0001');
    expect(petPage('AUS-2026-0001')).toBe('/cases/AUS-2026-0001');
  });

  test('with an area, the page opens on that area\'s card', () => {
    // "?search=<area>" opens the card and takes nothing (app/lib/areaSearch.js, searchAsked).
    expect(searchHome(MAX, { area: 'side-w' })).toBe('/cases/AUS-2026-0001?search=side-w');
    expect(searchHome(MAX, { area: 'seen/a b' })).toBe('/cases/AUS-2026-0001?search=seen%2Fa%20b');
    for (const none of ['', null, undefined]) expect(searchHome(MAX, { area: none })).toBe('/cases/AUS-2026-0001');
  });

  test('about a word someone wrote, the page opens on the talk', () => {
    // On a phone what was written to someone is a scroll below the first screen of the pet's page, and the search
    // screen had it on the card in front of them. So the link says what it is about, and the page brings it on.
    expect(searchHome(MAX, { talk: true })).toBe('/cases/AUS-2026-0001?talk=1');
    for (const none of [false, undefined, null, 0, '']) expect(searchHome(MAX, { talk: none })).toBe('/cases/AUS-2026-0001');
    // A link is about one thing. An area's card has no talk on it, so the area is what it opens.
    expect(searchHome(MAX, { area: 'side-w', talk: true })).toBe('/cases/AUS-2026-0001?search=side-w');
    // The page reads it back with the function beside the one that wrote it.
    expect(talkAsked(new URL(searchHome(MAX, { talk: true }), 'https://example.test').search)).toBe(true);
    expect(talkAsked('?talk=1')).toBe(true);
    expect(talkAsked('?seen=1&talk=1')).toBe(true);
    for (const not of ['', '?', '?talk=0', '?talk=true', '?talk=', '?search=1', '?talking=1', undefined]) expect(talkAsked(not)).toBe(false);
    // The search screen has no such address.
    expect(searchHome({ ...MAX, lastSeenLatitude: null }, { talk: true })).toBe('/mission-control?mission=AUS-2026-0001');
  });

  test('for someone who saw the pet, the page opens on the card that sends it', () => {
    expect(searchHome(MAX, { seen: true })).toBe('/cases/AUS-2026-0001?seen=1');
    for (const none of [false, undefined, null]) expect(searchHome(MAX, { seen: none })).toBe('/cases/AUS-2026-0001');
    // The page reads it (CasePageClient.js), and so does the force's own "I've seen".
    expect(read('app/cases/[caseNumber]/CasePageClient.js')).toMatch(/get\('seen'\) !== '1'\) return;/);
    // Where the search screen has the form, its own address for it.
    expect(searchHome({ ...MAX, lastSeenLatitude: null }, { seen: true })).toBe('/mission-control?mission=AUS-2026-0001&action=sighting');
  });

  test('a found pet, or a search that is over, is its page: the search screen had one card for these and it led here', () => {
    const over = [{ ...MAX, reportType: 'FOUND' }, { ...MAX, status: 'REUNITED' }, { ...MAX, status: 'CLOSED_OTHER' }, { ...MAX, status: 'REUNITED', lastSeenLatitude: null }];
    for (const pet of over) {
      expect(runsOnPetPage(pet)).toBe(false);
      // There is no area, no talk and no sighting to open: the page as it stands.
      for (const about of [{}, { area: 'side-w' }, { talk: true }, { seen: true }]) expect(searchHome(pet, about)).toBe('/cases/AUS-2026-0001');
    }
    const screen = read('app/mission-control/SearchScreen.js');
    expect(screen).toMatch(/There is no search to join\. Its page says how to claim it\./);
    expect(screen).toMatch(/if \(!picture\.open\) \{[\s\S]{0,300}<Home picture=\{picture\}[^>]*petHref=\{petHref\}/);
  });

  test('an old report with no place on the map is the one that opens the search screen', () => {
    expect(searchHome({ ...MAX, lastSeenLatitude: null })).toBe('/mission-control?mission=AUS-2026-0001');
    expect(searchHome({ ...MAX, lastSeenLongitude: null })).toBe('/mission-control?mission=AUS-2026-0001');
    // It has no card to open by an address: an area is left off.
    expect(searchHome({ ...MAX, lastSeenLatitude: null }, { area: 'side-w' })).toBe('/mission-control?mission=AUS-2026-0001');
    // A new report is refused without one.
    expect(read('app/api/reports/create/route.js')).toMatch(/lastSeenLatitude: center\[0\],\n\s*lastSeenLongitude: center\[1\],/);
  });

  test('a report with no number is found by its id, on the search screen', () => {
    expect(searchHome({ ...MAX, caseNumber: null })).toBe('/mission-control?mission=case-max');
    expect(searchHome({ ...MAX, caseNumber: '' })).toBe('/mission-control?mission=case-max');
    expect(searchHome(null)).toBe('/mission-control?mission=');
    expect(searchScreen('AUS-2026-0001')).toBe('/mission-control?mission=AUS-2026-0001');
  });

  test('a number is written safely into the address', () => {
    expect(searchHome({ ...MAX, caseNumber: 'A&B 1/2' })).toBe('/cases/A%26B%201%2F2');
    expect(searchScreen('A&B 1')).toBe('/mission-control?mission=A%26B%201');
  });

  test('it is a path on this site, never an address read from anywhere', () => {
    for (const pet of [MAX, { ...MAX, reportType: 'FOUND' }, null]) expect(searchHome(pet).startsWith('/')).toBe(true);
    expect(read('app/lib/searchHome.js')).not.toMatch(/https?:|getBaseUrl|process\.env/);
  });
});

describe('what the site sends about a search goes where the search is run', () => {
  // Each of these reaches a person as a link: an email, a text, the bell, a push, a notice on a page.
  test.each([
    ['the emailed owner\'s link, and the text', 'app/api/mission/[missionId]/own/route.js', /\$\{pet \? searchHome\(pet\) : searchScreen\(missionId\)\}/],
    ['a sighting: the force\'s members, the owner\'s bell and push, the email without a signed link', 'app/lib/witness.js', /const url = searchHome\(pet\);/],
    ['a word to one person or to the owner', 'app/lib/searchTalk.js', /const url = pet \? searchHome\(pet, \{ talk: true \}\) : searchScreen\(caseId\);/],
    ['the bell of a person asked for an area', 'app/api/mission/[missionId]/board/route.js', /const url = searchHome\(pet, \{ area: item\.key \}\);/],
    ['the report form\'s notice of a search this browser has open', 'app/api/owner/open-search/route.js', /url: searchHome\(mine\),/],
    ['the report form\'s refusal of a second search', 'app/api/reports/create/route.js', /openUrl: searchHome\(mine\),[\s\S]*openUrl: searchHome\(open\),/],
    ['the strip under the top bar', 'app/lib/ownerStrip.js', /return petPage\(caseNumber\);/],
    ['the dashboard\'s "Open search"', 'app/dashboard/page.js', /href=\{petPage\(p\.caseNumber\)\}/],
    // Founder, 2026-12-29, of the ones below: "make it 100%".
    ['the share link people join a search from', 'app/join/[missionId]/page.js', /href=\{pet \? searchHome\(pet, \{ seen \}\) : searchScreen\(params\.missionId\)\}/],
    ['the flyer\'s "I saw this pet" link', 'app/sightings/report/route.js', /\$\{base\}\$\{searchHome\(pet, \{ seen: true \}\)\}/],
    ['the last screen of the report form', 'app/api/reports/create/route.js', /searchUrl: searchHome\(report\),/],
    ['the buttons on a force\'s post about a pet', 'app/api/rescue-forces/[id]/posts/route.js', /links: \{ map: searchHome\(pet\), search: searchHome\(pet, \{ area: '1' \}\), seen: searchHome\(pet, \{ seen: true \}\) \},/],
    ['the notice of a freed street', 'app/api/mission/[missionId]/board/route.js', /kind: WAKE_KINDS\.BLOCK_FREE,[\s\S]{0,260}url: searchHome\(pet\),/],
    ['the notice of a freed square', 'app/api/mission/[missionId]/grid/cell/route.js', /kind: WAKE_KINDS\.BLOCK_FREE,[\s\S]{0,260}url: searchHome\(pet \|\| \{ id: missionId \}\),/],
    ['the older sightings route\'s email and push', 'app/api/missions/[missionId]/sightings/route.js', /const missionUrl = `\$\{baseUrl\}\$\{searchHome\(missionData\)\}`;/],
  ])('%s', (_what, file, how) => {
    const source = read(file);
    expect(source).toMatch(/from '@\/app\/lib\/searchHome';/);
    expect(source).toMatch(how);
  });

  test('each of them reads what the rule needs to decide', () => {
    const needed = ['status', 'resolution', 'reportType', 'lastSeenLatitude', 'lastSeenLongitude'];
    const own = read('app/api/mission/[missionId]/own/route.js');
    const held = read('app/lib/ownerKey.js');
    const report = read('app/api/reports/create/route.js');
    const witness = read('app/lib/witness.js');
    const message = read('app/api/mission/[missionId]/message/route.js');
    const board = read('app/api/mission/[missionId]/board/route.js');
    const join = read('app/join/[missionId]/page.js');
    const flyer = read('app/sightings/report/route.js');
    const posts = read('app/api/rescue-forces/[id]/posts/route.js');
    const square = read('app/api/mission/[missionId]/grid/cell/route.js');
    const older = read('app/api/missions/[missionId]/sightings/route.js');
    for (const field of needed) {
      expect(join).toMatch(new RegExp(`select: \\{ id: true,[^}]*\\b${field}: true`));
      expect(flyer).toMatch(new RegExp(`select: \\{ caseNumber: true,[^}]*\\b${field}: true`));
      expect(square).toMatch(new RegExp(`select: \\{ id: true, petName: true,[^}]*\\b${field}: true`));
      expect(posts).toMatch(new RegExp(`\\b${field}: true,`));
      expect(older).toMatch(new RegExp(`\\b${field}: true,`));
      expect(own).toMatch(new RegExp(`select: \\{[^}]*\\b${field}: true`));
      expect(held).toMatch(new RegExp(`select: \\{[^}]*\\b${field}: true`));
      expect(report).toMatch(new RegExp(`select: \\{ caseNumber: true, petName: true,[^}]*\\b${field}: true`));
      expect(witness).toMatch(new RegExp(`\\b${field}: true,`));
      expect(message).toMatch(new RegExp(`const CASE_SELECT = \\{[^}]*\\b${field}: true`));
      expect(board).toMatch(new RegExp(`const CASE_SELECT = \\{[^}]*\\b${field}: true`));
    }
  });

  test('the owner\'s link is still theirs alone: it is in the email and the text, never in the bell, a push or a page', () => {
    const witness = read('app/lib/witness.js');
    // The bell and the push carry the plain address; only the email and the text carry the link that makes them the owner.
    expect(witness).toMatch(/actionUrl: url,/);
    expect(witness).toMatch(/sendPushToUser\(prisma, pet\.reporter\.id, \{ title, body, url \}\)/);
    expect(witness).toMatch(/textOwnerAboutSighting\(\{ caseId: pet\.id, title, place, url: ownUrl \}\)/);
    for (const file of ['app/lib/searchHome.js', 'app/lib/ownerStrip.js', 'app/lib/searchTalk.js', 'app/dashboard/page.js']) {
      expect(read(file)).not.toMatch(/mintOwnerLink|own\?t=|own\?k=/);
    }
  });
});

describe('the links that still open the search screen are known, each for its reason', () => {
  // A new link to the search screen for a search the pet's page runs is the thing he asked to be rid of. So the
  // files that build one are listed here, and a new one fails this test until it is decided.
  const ALLOWED = {
    'app/lib/searchHome.js': 'the rule itself: reports the pet\'s page does not run',
    'app/cases/[caseNumber]/CasePageClient.js': 'the quiet line at the foot of the owner\'s page, and "Open Max\'s search" on the older page of a report this page cannot search',
    'app/dashboard/page.js': 'the banner of a walk that is being recorded on the search screen, which only that screen can stop',
  };

  const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.next') continue;
        walk(full, out);
      } else if (/\.(js|jsx|mjs)$/.test(entry.name)) out.push(full);
    }
    return out;
  };

  test('no other file builds a link to the search screen', () => {
    const found = [];
    for (const dir of ['app', 'lib']) {
      const base = path.join(ROOT, dir);
      if (!fs.existsSync(base)) continue;
      for (const file of walk(base)) {
        const rel = path.relative(ROOT, file).split(path.sep).join('/');
        // The search screen's own files are that screen's.
        if (rel.startsWith('app/mission-control/')) continue;
        if (/mission-control\?/.test(fs.readFileSync(file, 'utf8'))) found.push(rel);
      }
    }
    expect(found.sort()).toEqual(Object.keys(ALLOWED).sort());
  });

  test('the ones that were sent to a person about an open lost search are no longer among them', () => {
    for (const file of ['app/api/mission/[missionId]/own/route.js', 'app/lib/witness.js', 'app/lib/searchTalk.js', 'app/lib/ownerStrip.js', 'app/api/owner/open-search/route.js', 'app/api/reports/create/route.js']) {
      expect(read(file)).not.toMatch(/mission-control\?/);
    }
    // The dashboard keeps one, for the banner of a walk being recorded there.
    expect(read('app/dashboard/page.js').match(/mission-control\?mission=/g)).toHaveLength(1);
  });
});
