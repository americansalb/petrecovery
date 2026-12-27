# ReunitePets launch plan, 2026-12-26

The founder's brief: get reunitepets.org launch ready with a true redesign, because
"people WANT to help and people NEED help but none of them are easily able to
connect nor do they know what to do."

## 0. Status, 2026-12-26

A first step was built from section 4 and shown to the founder the same day.
He rejected what it looked like, and every visible part was taken back out.

- **The homepage** ("seems like a massive downgrade", "my home page is
  better"): his is back as it was.
- **Rescue Forces inside a Volunteer page**: rejected as added friction. The
  Volunteer page is gone and the bars are his.
- **Removing the homepage's counts**: rejected. Today's numbers are test
  numbers because the site is being tested.
- **One heading face on every page, and the stylesheet fix**: taken out too.
  The first contradicts the ReunitePets design system (the display face is for
  the homepage alone) and the second changes spacing on pages he is happy with.
  The stylesheet finding in section 3 stands and is still worth fixing, with
  before-and-after pictures.
- **What stands (nothing anyone sees):** the phone's Home tab no longer lands
  a signed-out person on the sign-in page, the dependency audit passes again,
  the crypto library is out of the browser, the app manifest names files that
  exist, and the bar's links no longer prefetch.

His direction after that: most pages are fine as they are. The work is the
Rescue Force page, then a community page that takes in the forces'
discussions, larger rescue groups and a forum. Both are drawn in Claude
Design first and built only from a design he has picked. Mission Control is
being redesigned in another session.

The Rescue Force page was drawn that way the same day (the canvas "Rescue
Force page redesign" in Claude Design), he picked it ("start replacing the
rescue forces with this design, I love it"), and its Pets tab is built from
it: `frontend/app/rescue-forces/[id]/(tabs)/PetsTab.js`, described in
`docs/APP_MAP.md`.

Sections 3 to 7 are the analysis and the proposal as first written. Section 4
was not adopted.

## 1. What this plan rests on

- A first-hand review of the live site on a phone (390 px) and a computer (1440 px):
  home, Lost & Found, the report form, Rescue Forces, shelters, Pet Care, the Hub,
  sign-in, real pet pages and their search screens, a city page.
- A read of the global chrome, the homepage, the global stylesheet and the code
  that runs when a pet is reported.
- One completed specialist audit, architecture and performance, measured on the
  live site: `docs/analysis/launch-audit-2026-12/perf-arch.json`.
- Four independent redesign directions drawn as real screens:
  `docs/design/redesign-2026-12/` (instrument, neighbor, verbs, town; each has
  home, the helper's door in a busy and a quiet town, the pet page and a member
  home, with the HTML and CSS under `src/`).

Twenty more audit tracks (journeys, accessibility, growth, copy, launch
operations and others) were started and cut off by the usage limit before they
reported. They are not in this plan. Section 6 lists what still has to be checked.

## 2. What is good and stays

- The search itself: a circle of ground in areas, one area to a helper, a debrief,
  searches that fade over a day, sightings on the map, the plan that follows the
  animal. Nobody else has this.
- The phone search screen's rules: one yellow button to a screen and it is the next
  step, one meaning per color, nothing under 13 px, plain words.
- The dark control-room desk, the flyer and share kit, Sarama, the report with no
  account, link previews with the pet's own photo.
- Rules held by tests. The redesign keeps them and adds its own.

## 3. What is wrong

### Logic

1. **The person who wants to help has no door.** The first screen offers "My pet
   is lost" and "I found a pet". Helping is the fourth section down. That is half
   of the vision missing from the first screen.
2. **The best seats go to side products.** Top bar: Pet Care, Lost & Found, Rescue
   Forces, Shelters, Hub. Phone tab bar: Home, Pet Care, Report, Lost & Found,
   Shelters. Helping has no tab. The Home tab sends a signed-out person to sign in.
3. **Nothing is local.** The homepage shows three pets from anywhere (a cat in
   England, a dog in Florida). Both directories open on a map of the world.
4. **Helpers are barely told.** When a pet is reported, members of the town's
   force get a bell notification on the site, and a push only if they are on duty
   and have turned push on. Nobody gets an email. A helper who is not looking at
   the site does not find out. There is no simple "tell me when a pet is lost near
   me". Push itself cannot be turned on today (section 3, Speed, item 6).
5. **A member has no home.** Their things are spread over dashboard, alerts, my
   alerts, notifications, messages, profile and settings.
6. **The live data is test data**, because the platform is still being tested:
   test searches, searches left open for months, a forum with no threads. That
   is expected and is not a reason to change or remove any feature (founder,
   2026-12-26). It has to be cleared before launch (section 6).

### Look

1. **Every section looks like a different product.** A map hero with a display
   face on the homepage only, plain white list pages, dark header bands on the
   directories, a phpBB-style forum, a centered marketing page for the Health
   Book, a generic "Welcome Back" card.
2. **Old global CSS overrides what pages ask for** (measured on live): every
   `grid` is forced to a 16 px gap whatever `gap-N` it declares, every text input
   gets an 8 px radius and a pale border whatever its classes say, and the focus
   ring is a purple that is in no palette of the site.
3. **Yellow is spent on several things at once**, corners are large and soft
   everywhere, and on a computer the pet page is a narrow column in white space.

### Speed and stability (from the performance audit)

1. **The live server went down for about a minute during the audit** (502 at
   06:33 UTC) with roughly a dozen browsers on it. One small Node process serves
   every byte and nothing is cached in front of it. A local news story would take
   the site down.
2. **Flyers are drawn inside the web server with no retry.** Two of the three
   newest live reports have no flyers: their kits have said "running" for 21 and
   33 days.
3. **The pet page sends no pet in its HTML.** On slow 4G the name shows at 5.3 s
   and the photo at 6.5 s. The report form shows three loading screens and its
   first question at 5.4 s.
4. **Photos are served as uploaded**: 6.7 MB of thumbnails on the board, 9.5 MB on
   Rescue Forces.
5. **A 125 kB Node crypto library ships to the browser** on the pet page and the
   report form because a client file imports one constant from a server file.
6. **The service worker has never installed on live** (it precaches two icons that
   do not exist), so there is no offline page and turning notifications on hangs.
7. `/shelters` renders 307 shelters into 626 kB on every request. Every map uses
   OpenStreetMap's volunteer tile server with no key or contract.

## 4. The redesign

### What ReunitePets is when you open it

**Three doors and your town.** The first screen says where you are and offers
three things a person can say: *My pet is lost*, *I found a pet*, *I want to
help*. Beside them is your town right now: who is missing near you, or, when
nobody is, one line that says so and a way to be told next time. The four design
explorations were drawn separately and all four arrived at this, which is the
strongest argument for it.

### Navigation (one bar, identical for everyone, as the standing rule requires)

- **Top bar:** Lost & Found · Rescue Forces · Shelters · Pet Care · Hub, then
  "Report a pet" and the sign-in slot. The same five places as before, with the
  search and the helpers first. A first draft put Rescue Forces inside a new
  Volunteer page; the founder rejected that the same day as added friction
  (2026-12-26), and Rescue Forces keeps a seat of its own.
- **Phone tab bar:** Home · Lost & Found · Report · Rescue Forces · Pet Care.
  Rescue Forces had no tab; it takes the one Shelters had, and Shelters is in
  the menu. Home sends a signed-in person to their dashboard, as before, and a
  signed-out person to the homepage instead of the sign-in page (`/home`).
- **"I want to help" (`/volunteer`, new):** where the third door goes. The pets
  missing near you with "Help search" and "I've seen"; "Tell me when a pet is
  lost near me"; your town's Rescue Force. It is a page, not a place in the bar.

### The look: one system, taken from the search screen

- The search screen's discipline becomes the whole site's: **one yellow thing on a
  screen and it is the next step**; red lost, blue found, green home with a
  check, orange seen; nothing under 13 px.
- **Type:** Bricolage Grotesque for headings on every page (it was on the homepage
  only), Inter for text, JetBrains Mono for the facts a searcher reads (times,
  distances, case numbers).
- **Shape:** hairlines before shadows, corners of 8 to 12 px on controls and 16 px
  on cards, pills only for status chips and filters.
- **The signature:** the search circle. The dial of a search (its areas, which are
  searched today, who is out) is the picture of the product, so it appears
  wherever a search is shown: the home page, pet cards, the pet page.
- **Photos first.** A pet's photo is the picture on every card. A pet with no
  photo gets a drawn placeholder in its status color, never a grey box.
- **Quiet towns are designed, not empty.** A town with nobody missing says so and
  asks for the one thing that helps: be told next time. The homepage's live
  numbers stay (pets waiting to come home; neighbors ready to search once that
  is 25 or more).

### Engineering rules that come with it

- Legacy global CSS can no longer override a utility class (base layer, zero
  specificity). New pages are composed from shared primitives.
- Public pages carry their content in the HTML (server components with cached
  data); only what moves is fetched in the browser.
- One image component with sized copies; one map component that shows a still
  picture first.

## 5. Phases

**Phase 1, the front door (this branch):** fix the global stylesheet; the display
face site-wide; the reordered top bar and a tab for Rescue Forces; the homepage
with three doors and the local panel; the "I want to help" page; the manifest's
dead shortcuts; the crypto library out of the browser.

**Phase 2, the core journeys:** the pet page rendered on the server with a
two-column computer layout; the report form's first question at first paint;
the Lost & Found board and the two directories on the visitor's own area with
the shared card and header; a member home that answers "what needs me now";
sign-in and sign-up as one short screen.

**Phase 3, the connection (the vision):** "pet lost near you" to people who asked
for it, by email first and push second, with a daily cap, quiet hours and one-tap
unsubscribe; following one search; the service worker fixed so push can be turned
on; an owner check-in that closes searches nobody is running; the lightest
possible sign-up for a helper (a place and an email).

**Phase 4, standing up to traffic:** a CDN in front of static files and cached
HTML for anonymous visitors; flyers on a worker with retries (and the two stuck
live kits repaired); sized photos; a tile provider with a key; `/shelters` paged;
the game and the letter tool on their own deployments; a load test of 50,000
visits to one pet page in an hour.

**Phase 5, the rest:** Pet Care, the shelter pages, the Hub, advice, about,
contact, legal, error and offline pages on the one system; city pages with
content in the HTML and structured data; analytics for the funnel (report
started, posted, shared, first helper, sighting, home); error tracking; a
launch-day runbook.

## 6. Decisions and checks only the founder can make

1. **Clear the test data when testing ends**: the test searches, accounts and
   forces on the live site (a list is one query away; nothing was changed on
   production).
2. **Hosting**: instance size and count on Render, a CDN or proxy in front, and
   whether the game and the letter tool move to their own services.
3. **A map tile provider** with a key and terms that allow this use.
4. **Email to helpers**: yes or no to "pet lost near you" emails for people who
   opt in, and the daily cap.
5. **The phone's tab bar** gives Shelters' seat to Rescue Forces (section 4).
   Swapping them back is one line.
6. Still open from earlier handoffs: rotate the two seeded admin passwords and set
   `SEC18_ROTATED`, and a lawyer's read of the terms, privacy policy and waiver.
7. Not yet audited in this round: accessibility at every width, the full owner,
   finder and helper journeys end to end, sign-up friction, copy across every
   page, sharing and search-engine pages, the installed app.

## 7. Launch gates

- The test data is cleared from the live site.
- A report made on a phone reaches people who asked to be told, within minutes.
- The pet page shows the pet in under 2.5 s on slow 4G, and the site survives the
  load test.
- Every new report gets its flyers, or says plainly that it did not and offers a
  retry.
- One look on every public page; the bar and the tab bar identical everywhere.
- Notifications can be turned on.
