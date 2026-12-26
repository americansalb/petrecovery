/**
 * The front door (docs/LAUNCH_PLAN_2026-12.md).
 *
 * The site exists to connect people who need help with people who want to
 * help. Until 2026-12 the first screen had two doors (lost, found), the
 * person who wanted to help had none, neither bar had a seat for helping,
 * and the phone's Home tab sent a signed-out person to the sign-in page.
 * These checks hold the three doors, the seat, and the plumbing that came
 * with them. Static source checks, like the other chrome tests.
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

  test('it shows the visitor their own town and shows off no small numbers', () => {
    expect(home).toMatch(/<TownLine /);
    expect(home).toMatch(/<NearYou /);
    expect(home).not.toMatch(/open_cases|total_volunteers|waiting to come home|neighbors ready/);
  });

  test('no em dashes in what was written for it', () => {
    for (const file of ['app/page.js', 'app/volunteer/page.js', 'app/components/home/Town.js', 'app/components/home/MissingCard.js', 'app/components/home/FindYourForce.js']) {
      expect(read(file)).not.toContain('\u2014');
    }
  });
});

describe('helping has a seat in both bars, the same for everyone', () => {
  const nav = read('app/components/Navigation.js');
  const tabs = read('app/components/GlobalBottomNav.js');

  test('the top bar: the search first, then helping', () => {
    const start = nav.indexOf('const CENTER_LINKS = [');
    expect(hrefs(nav.slice(start, nav.indexOf('];', start)))).toEqual(['/lost-and-found', '/volunteer', '/shelters', '/care']);
  });

  test('the tab bar: Home is the homepage, never a sign-in wall', () => {
    const start = tabs.indexOf('const LEFT_TABS = [');
    expect(hrefs(tabs.slice(start, tabs.indexOf('export default function')))).toEqual(['/', '/lost-and-found', '/volunteer', '/care']);
    expect(tabs).not.toMatch(/'\/dashboard'/);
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
