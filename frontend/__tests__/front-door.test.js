/**
 * The front door (docs/LAUNCH_PLAN_2026-12.md).
 *
 * The site exists to connect people who need help with people who want to
 * help. Until 2026-12 the first screen had two doors (lost, found), the
 * person who wanted to help had none, Rescue Forces had no tab on a phone,
 * and the phone's Home tab sent a signed-out person to the sign-in page.
 * These checks hold the three doors, Rescue Forces' own seat in both bars,
 * the live numbers, and the plumbing that came with them. Static source
 * checks, like the other chrome tests.
 */

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const hrefs = (src) => [...src.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);

describe('the homepage offers three doors', () => {
  const home = read('app/page.js');

  test('lost, found and help, in that order, and only the first is yellow', () => {
    const doors = home.slice(home.indexOf('const DOORS = ['), home.indexOf('function Doors('));
    expect(hrefs(doors)).toEqual(['/report/new', '/report/found', '/volunteer']);
    // One yellow thing on a screen, and it is the next step for the person in the most trouble.
    expect(doors.match(/primary: true/g)).toHaveLength(1);
    expect(doors.indexOf('primary: true')).toBeLessThan(doors.indexOf("'/report/found'"));
  });

  test('it shows the visitor their own town and keeps its live numbers', () => {
    expect(home).toMatch(/<TownLine /);
    expect(home).toMatch(/<NearYou /);
    // Founder, 2026-12-26: "Don't get rid of it just because it's a test count." The site is still being
    // tested, so today's numbers are test numbers; the count of pets waiting and of neighbors ready stay.
    expect(home).toMatch(/fetch\('\/api\/public\/metrics'\)/);
    expect(home).toMatch(/waiting to come home/);
    expect(home).toMatch(/neighbors ready to search/);
    // The town's list shows every open search, newest first: nothing is hidden for having no photo or for its age.
    expect(read('app/components/home/Town.js')).not.toMatch(/worthShowing|FRESH_DAYS|\/test\|/);
  });

  test('no em dashes in what was written for it', () => {
    for (const file of ['app/page.js', 'app/volunteer/page.js', 'app/components/home/Town.js', 'app/components/home/MissingCard.js', 'app/components/home/FindYourForce.js']) {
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
