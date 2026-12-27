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

  test('the tab bar: Home, Lost & Found, Report, Rescue Forces, Pet Care', () => {
    // Founder, 2026-12-27: "in the phone in the bottom, I think rescue forces needs to be more visible, because
    // right now it takes way too many clicks to get to the rescue forces page." The bar holds four tabs, so
    // Shelters is in the menu on a phone (it lists the same five links as the top bar) and in the top bar.
    const start = tabs.indexOf('const LEFT_TABS = [');
    expect(hrefs(tabs.slice(start, tabs.indexOf('export default function')))).toEqual(['/home', '/lost-and-found', '/rescue-forces/mine', '/care']);
    expect(tabs).toMatch(/Report: the one action that matters most/);
    // The tab stays lit on a pet's page, which is its force's page flown in to the pet (founder, 2026-12-27).
    expect(tabs).toMatch(/href: '\/rescue-forces\/mine', icon: Shield, label: 'Rescue Forces', alsoActive: \['\/rescue-forces', '\/divisions', '\/cases'\]/);
    expect(tabs).toMatch(/\{ href: '\/lost-and-found', icon: Search, label: 'Lost & Found' \},/);
    expect(nav).toMatch(/href: '\/rescue-forces', label: 'Rescue Forces', icon: Shield, activePrefixes: \['\/rescue-forces', '\/divisions', '\/cases'\]/);
    // Shelters is still one of the five links the phone's menu lists.
    expect(nav).toMatch(/\{CENTER_LINKS\.map\(\(\{ href, label, icon, activePrefixes \}\) => \(\s*<MobileNavLink/);
  });

  test('the Rescue Forces tab lands on your own force, or on the list', () => {
    const route = read('app/rescue-forces/mine/route.js');
    expect(route).toMatch(/forceId \? `\/rescue-forces\/\$\{encodeURIComponent\(forceId\)\}` : '\/rescue-forces'/);
    expect(route).toMatch(/const base = getBaseUrl\(\);/);
    expect(route).not.toMatch(/request\.url|NEXTAUTH_URL/);
    // It only reads, and a read that fails still lands on the list.
    expect(route.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/\.(create|update|upsert|delete)\w*\(/);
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
