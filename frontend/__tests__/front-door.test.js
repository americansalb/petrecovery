/**
 * What stands of the first step of docs/LAUNCH_PLAN_2026-12.md: three
 * fixes nobody sees. The redesign that came with them was rejected by the
 * founder on sight (2026-12-26) and every visible part of it was taken
 * back out, so the pages, both bars and the stylesheet are his.
 */

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const hrefs = (src) => [...src.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);

describe('the bars are the design system\'s own', () => {
  const nav = read('app/components/Navigation.js');
  const tabs = read('app/components/GlobalBottomNav.js');

  test('the top bar: five links, with Rescue Forces one of them', () => {
    // Founder, 2026-12-26, on Rescue Forces moved inside another page: "You're trying to add friction?"
    const start = nav.indexOf('const CENTER_LINKS = [');
    expect(hrefs(nav.slice(start, nav.indexOf('];', start)))).toEqual(['/care', '/lost-and-found', '/rescue-forces', '/shelters', '/hub']);
  });

  test('the tab bar: Home, Pet Care, Report, Lost & Found, Shelters', () => {
    const start = tabs.indexOf('const LEFT_TABS = [');
    expect(hrefs(tabs.slice(start, tabs.indexOf('export default function')))).toEqual(['/home', '/care', '/lost-and-found', '/shelters']);
    expect(tabs).toMatch(/Report: the one action that matters most/);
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

describe("the homepage is the founder's own", () => {
  test('it is the page he kept: two doors, the live numbers, the picture of the search', () => {
    const home = read('app/page.js');
    expect(home).toMatch(/Lost or found a pet\?/);
    expect(home).toMatch(/title="My pet is lost"/);
    expect(home).toMatch(/title="I found a pet"/);
    expect(home).toMatch(/waiting to come home/);
    expect(home).toMatch(/neighbors ready to search/);
  });
});

describe("Node's crypto stays out of the browser", () => {
  test('the client component reads the header name from a file that imports nothing', () => {
    expect(read('app/components/report/lost/DetailsHub.js')).toMatch(/from '@\/app\/lib\/detailsTokenHeader'/);
    expect(read('app/lib/detailsTokenHeader.js')).not.toMatch(/^import |require\(/m);
    expect(read('app/lib/detailsToken.js')).toMatch(/export \{ DETAILS_TOKEN_HEADER \} from '\.\/detailsTokenHeader';/);
  });
});
