/**
 * The front door (docs/LAUNCH_PLAN_2026-12.md).
 *
 * What stands of the first step of that plan. Rescue Forces has a seat of
 * its own in both bars (it had no tab on a phone), the phone's Home tab no
 * longer sends a signed-out person to the sign-in page, there is a page for
 * a person who wants to help, the old global styles can no longer override
 * a utility class, and Node's crypto stays out of the browser. The homepage
 * itself is the founder's own: a redrawn one was built, he rejected it on
 * sight, and it was put back. Static source checks, like the other chrome
 * tests.
 */

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const hrefs = (src) => [...src.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);

describe("the homepage is the founder's own", () => {
  const home = read('app/page.js');

  test('it keeps its two doors, its live numbers and its picture of the search', () => {
    // Founder, 2026-12-26, on the first built redesign of this page: "seems like a massive downgrade",
    // "my home page is better". It was put back as it was. A new one is built only from a design he has
    // seen and picked (CLAUDE.md).
    expect(home).toMatch(/Lost or found a pet\?/);
    expect(home).toMatch(/title="My pet is lost"/);
    expect(home).toMatch(/title="I found a pet"/);
    expect(home).toMatch(/waiting to come home/);
    expect(home).toMatch(/neighbors ready to search/);
    expect(home).toMatch(/src="\/landing\/mission-control\.jpg"/);
  });
});

describe('the page for a person who wants to help', () => {
  test('its list shows every open search, newest first: nothing is hidden for its age, photo or name', () => {
    // Founder, 2026-12-26: "Don't get rid of it just because it's a test count." Today's data is test data.
    expect(read('app/components/home/Town.js')).not.toMatch(/worthShowing|FRESH_DAYS|\/test\|/);
  });

  test('no em dashes in what was written for it', () => {
    for (const file of ['app/volunteer/page.js', 'app/components/home/Town.js', 'app/components/home/MissingCard.js', 'app/components/home/FindYourForce.js']) {
      expect(read(file)).not.toContain('\u2014');
    }
  });
});

describe('Rescue Forces has a seat of its own in both bars, the same for everyone', () => {
  const nav = read('app/components/Navigation.js');
  const tabs = read('app/components/GlobalBottomNav.js');

  test('the top bar: the same five places as before, the search and the helpers first', () => {
    const start = nav.indexOf('const CENTER_LINKS = [');
    // Founder, 2026-12-26, on Rescue Forces moved inside a Volunteer page: "You're trying to add friction?"
    // Rescue Forces is one tap from every page. Nothing that was in the bar has been put a tap further away.
    expect(hrefs(nav.slice(start, nav.indexOf('];', start)))).toEqual(['/lost-and-found', '/rescue-forces', '/shelters', '/care', '/hub']);
  });

  test('the tab bar: Rescue Forces has a tab', () => {
    const start = tabs.indexOf('const LEFT_TABS = [');
    expect(hrefs(tabs.slice(start, tabs.indexOf('export default function')))).toEqual(['/home', '/lost-and-found', '/rescue-forces', '/care']);
  });

  test('Home is the dashboard for a member and the homepage for a visitor, never a sign-in wall', () => {
    const route = read('app/home/route.js');
    expect(route).toMatch(/token \? '\/dashboard' : '\/'/);
    // The address is the built-in one (CLAUDE.md, "The site's address is built in").
    expect(route).toMatch(/const base = getBaseUrl\(\);/);
    expect(route).not.toMatch(/request\.url|NEXTAUTH_URL/);
    // The tab lights up on either page it can land on.
    expect(tabs).toMatch(/href: '\/home', icon: Home, label: 'Home', match: \['\/', '\/dashboard'\]/);
  });
});

describe('the Volunteer page', () => {
  test('has its own link preview', () => {
    expect(read('app/volunteer/layout.js')).toMatch(/export const metadata = buildShareMetadata\(/);
  });

  test('leads with the pets missing nearby, then being told next time, then the force', () => {
    const page = read('app/volunteer/page.js');
    const order = ['<MissingCard', 'id="tell-me"', '<FindYourForce'].map((mark) => page.indexOf(mark));
    expect(order.every((i) => i > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});

describe('the global stylesheet cannot override a utility class', () => {
  const css = read('app/globals.css');

  test('the old rules are defaults with no specificity', () => {
    // ".grid { gap: 1rem }" forced 16px on every grid whatever gap-N it declared (measured on live, 2026-12-26).
    expect(css).not.toMatch(/^\.grid \{/m);
    expect(css).toMatch(/:where\(\.grid\) \{\s*gap: 1rem;/);
    // "input[type=text] { border-radius: 8px; border: ... }" beat every single class on an input.
    expect(css).not.toMatch(/^input\[type="text"\],/m);
    expect(css).not.toMatch(/^input:focus,/m);
  });

  test('no purple focus ring and no Squad Hub styles', () => {
    expect(css).not.toMatch(/#667eea/i);
    expect(css).not.toMatch(/\.squad-hub|--hub-|\.hub-/);
  });
});

describe("Node's crypto stays out of the browser", () => {
  test('the client component reads the header name from a file that imports nothing', () => {
    expect(read('app/components/report/lost/DetailsHub.js')).toMatch(/from '@\/app\/lib\/detailsTokenHeader'/);
    expect(read('app/lib/detailsTokenHeader.js')).not.toMatch(/^import |require\(/m);
    expect(read('app/lib/detailsToken.js')).toMatch(/export \{ DETAILS_TOKEN_HEADER \} from '\.\/detailsTokenHeader';/);
  });
});
