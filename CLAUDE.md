# PetRecovery / ReunitePets

Next.js 14 app-router app in `frontend/` (JavaScript, Prisma + PostgreSQL,
NextAuth, Tailwind, Leaflet). Naming history: Case = Mission = lost-pet report;
RescueSquad → RescueForce; the forum is "the Hub" (`ForumThread` etc.);
`/communities/*` is legacy and redirected in `frontend/next.config.js`.

Orientation: `docs/APP_MAP.md` maps every route, API domain, data model,
auth layer, and open gap; `screenshots/README.md` indexes full-page captures
of every route (regenerate with `frontend/scripts/gallery-sweep.js`).

## Rules

### Link previews are mandatory on shareable routes

Any route a user might paste into a chat must serve entity-specific
OpenGraph tags (the pet's photo, not the site logo). Preview bots don't run
JS, so `'use client'` pages can't do this — shareable routes need a server
`page.js` with `generateMetadata` (entity pages) or a server `layout.js`
with `metadata` (static segments), built on the helpers in
`frontend/app/lib/shareMetadata.js`.

Full recipe and house rules: `docs/LINK_PREVIEWS.md`.
Enforced by `frontend/__tests__/link-previews.test.js` — it fails CI on any
new dynamic route that lacks metadata and isn't explicitly listed as private.

### The universal navbar never changes between pages

The global chrome (top bar + mobile tab bar) is identical for EVERY
PERSON on EVERY ROUTE: same height, same CTA, same links, rendered from
the frozen `CENTER_LINKS` array. It never varies by route, by sign-in
state, by shelter membership, or by anything else; the only
session-dependent slot is Sign in/Join vs the account menu, and
anything person-specific belongs in that menu. A bar that rearranges
itself as the user moves around reads as broken (founder rule,
2026-07-27: the Owner/Searcher "hat" chrome was deleted for exactly
this reason - do not reintroduce it in any form).

Two permitted variations: pages may add SUBTABS below the bar
(`sticky top-16`, never their own `sticky top-0` bar), and the whole
bar may be removed inside an immersive takeover - but every immersive
route must ship a visible way back out. That list lives in ONE place:
`frontend/app/lib/navChrome.js`. Full policy: `docs/APP_MAP.md` §8.2.
Enforced by `frontend/__tests__/global-chrome.test.js`.

One takeover is a view of a page and not a section of the site: a pet's
search view, `/cases/<caseNumber>/search` (founder, 2026-12-29: "Build
search view"; "Out on an area, the map is the screen", below). It is
matched against the whole address (`IMMERSIVE_VIEWS`, in the same file),
so the pet's page itself keeps the bar. Its way back out is the pill on
the map that names the pet's page, and the browser's Back. A takeover is
still an address on that list and nothing else: never a switch that a
page flips to hide the bar.

One approved exception sits UNDER the bar, never in it. Founder,
2026-11-17, saying yes to: "show a slim '<Pet>'s search' banner under
the top bar on every page, only in the browser that reported it. ...
The bar itself stays identical; a strip below it links to their
search." That strip is `frontend/app/components/OwnerSearchStrip.js`,
mounted in the root layout right after `<Navigation />`: "Rufus's search
· Missing 3 days", linking to the pet's own page (`/cases/<caseNumber>`),
where their search is run (founder, 2026-12-28: "Pet page links", below).
It shows only to a browser that is signed out and holds the owner's key
to an open lost search it reported itself, from the answer of
`GET /api/owner/open-search` for that browser's own cookies; never on an
immersive route, and not on the pet's own page, where it would be a link
to the page it is on. It is the only addition: the bar's code does not know
it exists, nothing else person-specific goes beside it, and a signed-in
owner reaches their search from the account menu instead. Enforced by
the same test and `frontend/__tests__/owner-search-strip.test.js`.

Related trap: `overflow-x` on `html`/`body` must stay `clip` — `hidden`
silently breaks `position: sticky` site-wide, including the navbar.

### A redesign is shown before it is built, and test data is no reason to remove anything

Founder, 2026-12-26, on a redesign that had moved Rescue Forces inside a new
Volunteer page, taken the counts off the homepage and redrawn the homepage as
a white page with a list: "Rescue force is just sitting inside of volunteer
is a ... place for it to sit. You're trying to add friction?", "Don't get
rid of it just because it's a test count", and on seeing the homepage,
"seems like a massive downgrade", "my home page is better". All of it was
taken back out. Rescue Forces stays a link of its own in the top bar; moving
anything a person reaches in one tap to where it takes two is adding
friction. The site is still being tested, so the searches, the counts and
the forum on the live site are test data: judge a feature by what it does
once real people use it, never by how today's data makes it look ("unless
you think it's actually worth getting rid of"). Show a design to him as
screenshots or mockups (he asks for Claude Design) and get his pick before
building or merging any change to how a page looks, and never ship a page
with less on it than the one it replaces. The bars, the type and the colors
are fixed by the ReunitePets design system in Claude Design, and the display
face is for the homepage alone. The phone's tab bar is Home, Lost & Found,
Report, Rescue Forces, Pet Care. Rescue Forces took its tab on 2026-12-27
(founder: "in the phone in the bottom, I think rescue forces needs to be
more visible, because right now it takes way too many clicks to get to the
rescue forces page"); the bar holds four, so Shelters is in the phone's menu
and in the top bar. The tab goes to `/rescue-forces/mine`, which lands a
member on their own force's page and anyone else on the list. Enforced by
`frontend/__tests__/front-door.test.js`.

The first page built this way is a Rescue Force's own (`/rescue-forces/[id]`,
the Pets tab). He asked for it to "feel like an EXPERIENCE"; the canvas is
"Rescue Force page redesign" in Claude Design, and on 2026-12-26 he said of
it "Oh wow, now we are talking!", then "start replacing the rescue forces
with this design, I love it". The map is the page, and what a member can do
today floats over it (`frontend/app/rescue-forces/[id]/(tabs)/PetsTab.js`,
`docs/APP_MAP.md`). The main action of a search on these pages
(`frontend/app/rescue-forces/[id]/(tabs)/kit.js`, `force.css`) was a
button four times and is not one now. A flat yellow slab, which he called
"clip-art looking" beside the rest ("it should look more..
Interactive/futuristic"). Dark glass with a lit edge, lit harder at his
word ("I like the button but make it more highlighted"), of which he then
said, using the built page on 2026-12-27: "a little too highlighted. It's
hard to read almost. I like the tracking of the mouse and all that", and
"the arrow still looks like clip art". Solid with depth, yellow on the
navy card, of which he said on the live page that evening: "now the clip
art yellow thing is back. I don't know why you keep using this clip art
yellow design. Adding a little highlight thing doesn't fix it". And of
every button then drawn: "you keep making the same types of buttons with
different colors, and I think you need to get out of that mindset of
button".

So it is a slide (`Slide`): a track and a thumb, drawn on the canvas
beside two other kinds of control and picked with "Build one page" on
2026-12-28. Sliding it takes an area (teal), says the area was searched
(green) or sends a sighting (orange), the colour each has on the map.

- A tap, a click, Enter and Space run the thumb across too: nobody is
  stopped by a gesture they cannot make. It stays across only when the
  thing was done, so an area that could not be taken never reads as taken.
- Its words are never cut. They wrap to a second line, and a narrow slide
  drops its arrows before its words.
- A step's own confirmation ("I agree", "I understand. Give me my area",
  "Call the finder") is a plain button, white on navy and navy on white,
  lit only under a pointer (`Lit`). A main action with nothing to slide
  for is a quiet pill ("See the found dog", "Help search for Max" before
  a search has its areas).
- No main action is filled yellow in any form, nothing glows behind a
  control's words, and no icon sits in a coloured disc on one. When he
  turns a control down, change its kind, not its colour.

That is these pages'; Report Pet in the top bar and the phone's Report
button are the design system's and were not changed. Yellow fills are
still on older panels of these pages that were not redrawn (a need's "I
will do it" and a search party's "I am going", the found-pet reporter's
panel, the panel that joins a force, the members' sheet): each is a
change to show him first.
Enforced by `frontend/__tests__/force-today.test.js`.

A pet's page is that same page flown in to the pet. Founder, 2026-12-27:
"the rescue forces page and the individual pet page have to be integrated
into a single thing. It has to be a seamless experience. They have to be
like a part of one." He picked the design on the same canvas ("New: the
force and the pet are one page") with "Build as drawn". So there is one
screen, and which pet is open is the address:

- `/cases/[caseNumber]` renders the pet's force's page around the pet
  (`frontend/app/cases/[caseNumber]/page.js` asks `findPetForce` in
  `frontend/app/lib/petRoom.js`, then renders the same `ForceShell` and
  `PetsTab`). The link preview stays the pet's own.
- From the force's page a pet opens in place: the address changes with
  `history.pushState` (`pet.open` in `ForceShell.js`), nothing is loaded,
  the same map flies in and the panels become the pet's (`usePetView` in
  `CasePageClient.js`, on the shared `Stage.js`). "The whole area", the
  force's name and the browser's Back fly out. Never send the browser to a
  pet's page from the force's page with `router.push` or a plain link.
- The Pets tab, the top bar's Rescue Forces link and the phone's Rescue
  Forces tab stay lit through both.
- A pet no force has yet is the same screen on its own, with the way back
  to Lost & Found.
- Everything the pet's page had is in it, and the owner's number is always
  digits (eight of ten people in the 2026-11-09 walks looked for the digits
  and found an icon). A member's way to a lost pet's search is still one
  step: the slide on its card and the search button on its row, and the
  search they open is on the pet's page (below).

Enforced by `frontend/__tests__/pet-in-force.test.js` and
`frontend/__tests__/pet-page-phone.test.js`.

The map draws one search at a time, and pets on one spot are one pin.
Founder, 2026-12-27, of six pets lost on one street: "the circles, when we
have pets overlapping, the circles are extremely confusing. I don't know
what's going on there. You have to have a more elegant way to display it",
and of the live map with four searches drawn across each other, "thsi is
unnaceptable". So the ground drawn is the open pet's, or else the pet the
card is about, never every search at once. And pins that would cover each
other at the zoom the map is at are one pin with a count
(`frontend/app/lib/pinStacks.js`): on a computer a click lists the pets
and a row opens one in place, on a phone a tap opens the pet that leads
the stack. Those six are test pets, but two pets lost from one home share
a spot for real. Up to two of the others show behind the pin, to the east
of it. The words on a search's ground keep clear of a pin, and that is
wider than one: on the live page of 2026-12-27 a phone's east side read
"lot searched yet" under them. So where those words need the room the pets
behind are put away and the count stays on the pin (`stackParts`, and
`foldStacks` in `ForceMap.js`); with room, as on a computer, nothing
changes. Built without a drawing, as a fix to words that could not be
read. The middle of a search carries no words on the map at all: its
heart is the pet's own pin, and on 2026-12-29 the pin lay across "Taken
just now" and left "Tak ow". The middle's row in "The search for Max"
says it is taken and how long ago. Enforced by `frontend/__tests__/lib/pin-stacks.test.js`,
`frontend/__tests__/lib/ground-labels.test.js` and
`frontend/__tests__/search-view.test.js`.

The forces around a force are on its map, and the page says where to
search next. Founder, 2026-12-27: "we should be showing adjacent rescue
forces as well when people are looking at this, but highlighting ours ...
since pets don't respect boundaries, of course, and some boundaries are
quite bordering, we should show all of them", and of the page as a whole,
"where recommended searches are". He picked both on the canvas ("Build as
drawn").

- A neighbour is an active force whose area comes within a few miles of
  ours (`frontend/app/lib/forceAround.js`). Its ground is drawn in a quiet
  line under our yellow one, and its name, with how many lost pets it is
  looking for, is a link to its page. What is read of a neighbour is what
  the directory shows anyone: never its members or its searches.
- On a computer the name is on the map, kept to the room the panels
  leave, on the side its force is on (`frontend/app/lib/nearNames.js`). A
  phone's map is too small to hold names clear of our own area and the
  pets' pins, so a phone lists the forces under the map and draws only
  their ground. That is the one place the build leaves the drawing.
- "Where to search next" is one row a lost pet, the area that most needs
  someone first (`whereNext` in `frontend/app/lib/forceToday.js`): a place
  the pet was seen lately that nobody has gone to, then a pet nobody has
  searched for, then ground nobody has searched, then the ground searched
  longest ago. The area is the one the search's own order gives next
  (`next` in `frontend/app/lib/forceGround.js`), so a row opens the card
  it names, on the pet's page.
- The card's slide names that area too ("Slide to search the south
  side"). Where the search has no areas yet there is nothing to slide
  for, and a quiet pill says "Help search for Max".

Enforced by `frontend/__tests__/lib/force-around.test.js`,
`frontend/__tests__/lib/near-names.test.js`,
`frontend/__tests__/lib/force-ground.test.js` and
`frontend/__tests__/force-today.test.js`.

Each thing is said once on these pages. Founder, 2026-12-27: "there's
also some redundancy ... at the top I see needs and discussion", and on
2026-12-29, of the live page after the search view was built: "I still see
needs, disccusionm cuttered page, lots of overlap seems unfocused, the
photo is not centeerd , Sarama is not same as logo seems like another dog
... idont see any cahngess". He was looking at a laptop, where the cards
left a strip of map and a pet's slide lay under the first screen. So:

- What is needed and the discussion are the two tabs beside Pets and are
  said there alone. Their cards are off the Pets tab; a search party,
  which has a day and an hour, stays on it.
- "Where to search next" is one line that opens in place. The card the
  page leads with already names the first of those areas.
- The card the page leads with says how a search stands once: where
  Sarama speaks under it she says it, and the count is on the pet's row
  of the list below. A pet's card leaves the count of areas to "The
  search for Max" beside the map.
- A pet's photo is shown whole, in the middle of its room, over the same
  photo out of focus: a photo cut to fill the room lost a dog's head. On
  a window under 800 pixels tall the photo gives up height, so the slide
  is on a laptop's first screen. Check these pages at a laptop's size
  (about 1366 by 660), not only at 1440 by 900.
- Sarama is the dog in the logo (below).

Shown to him as before and after pictures of the built page: what he
thinks of it was not known when this was written.

The pet's page beside the map, for someone helping, is the search and then
one line each: "Other ways to help" (it says what is needed and whether
there is a search party, and those come first when it opens, then the job
picker, adding a need and the ways that need no account) and "What
happened". It was four screens long on a laptop, with 21 buttons, and the
page of whoever runs the search was already folded this way. A page with
no search to run keeps them open. "Give me a job" is navy, not yellow.
Shown to him as before and after pictures. Enforced by
`frontend/__tests__/force-today.test.js` and
`frontend/__tests__/said-once.test.js`.

Searching happens on the pet's page, never on another screen. Founder,
2026-12-27, having tapped "Help search" on the live site: "It feels too
much like I'm going onto a different platform when I begin searching for a
single pet. I don't understand why I can't just do it within the carpenter
pet rescue", "I don't even know how to mark it as search ... It should be
simple. I thought you made this simple, like I can click here", and when
the map had been fixed and the button had not: "it still seems to take us
to a different page when I try to help for a dog". He picked the design on
the canvas ("Next, not built yet: search without leaving the page") with "Build as
drawn", and of the first card drawn for someone out searching: "I feel
this is a bit too cluttered", "when actively sarchign it needs to be
simple with option for more info", "i just need quick access to my
controls and see my location etc". So:

- The slide of a lost pet names the area to search next ("Slide to search
  the south side") and takes it. Someone who has not agreed is shown the
  tick first, and someone who agreed without "Before you go out" is shown
  that: each ends by giving them the area. An area tapped on the map, or
  its row in "The search for Max", opens that area's card in place, with
  its own slide.
- The slide on the force's page opens the pet in place and takes the area
  there. That it was slid is kept in memory for a moment and never put in
  the address (`askTake` in `forceContext.js`): `?search=<area>` in a link
  someone was sent opens the card and takes nothing.
- A slide gives the area it names, or none. Found on 2026-12-28 while
  driving the page: the force's page named the circle round a sighting the
  search no longer had, and the pet's page, not finding it, took the next
  area instead. So the force's page keeps a sighting's circle by the
  search's own rule (`freshOf` and `circleSightings` in
  `frontend/app/lib/searchZones.js`). And where the search does not have
  the area a slide, a tap or a link named, nothing is taken: the card of
  the area to search next opens and says so in one line ("That sighting is
  no longer part of this search."). Only the search as it stands now says
  an area is gone: a page that has been open a while asks it again first,
  so the circle of a sighting sent since is found and taken. Built without
  a drawing, as a fix.
- An area's card is its name, how it stands, what the map shows in it,
  and one slide. Where it is and where to look are folded under it.
- Someone out on an area has two controls: the green slide, "Slide when
  you have searched it", and "I've seen Max". Where to look, the owner's
  number, the flyer and "I can't go after all" are under More.
- It is the search's own board (`/api/mission/[id]/board`), so an area
  taken here is taken on the search screen too, and someone who joined
  there is known here (`frontend/app/lib/areaSearch.js`,
  `frontend/app/cases/[caseNumber]/components/useAreaSearch.js`,
  `AreaSteps.js`).
- Nothing the search asks of everyone was made simpler away: the tick in
  the waiver's own sentence with the text one tap away, "Before you go
  out" after it with one button (and before the first area of anyone who
  agreed without it, which the search's picture says: the board never
  reads the training), the one caution from the map on the card that
  gives an area, and the debrief after the green slide. The caution is
  above the slide that takes the area. The force's own card keeps one
  height and has no room for it, so when the slide was there the card
  that says the area is theirs says the caution in the open, not under
  More (`unwarned` in `useAreaSearch.js`). The rules below on the waiver,
  on danger and on "searched" hold on this card as they do on the search
  screen.
- Looking at a pet's page starts nothing. A search that has its areas is
  read when the page opens, to name the area to search next. A search
  nobody has opened is set out by its first read (its areas are made, and
  the map server is asked once for its streets), so that read waits for
  someone to ask to search: a visitor or a crawler must not start it.
- Whoever runs the search runs it from this page too (below). Do not add
  a new link from a helper's button to `/mission-control`.
- On a phone the pinned bar carries both things to do, for everyone: the
  area to search next and "I've seen". Before 2026-12-27 someone not signed
  in was given "I've seen" alone, and on a first screen it lay across the
  search button. The bar leaves out its own search button while the card's
  is on the screen above it, and says a sighting's circle shortly ("Go to
  the sighting"). Built without a drawing and shown to him as a before and
  after picture: what he thinks of it was not known when this was written.

"Join to help" is "Join the force", and quiet beside the main action: he
could not tell the two apart ("Now, how do I help? Do I join that, or do I
click the help button"). Enforced by `frontend/__tests__/area-search.test.js`,
`frontend/__tests__/lib/area-search.test.js` and
`frontend/__tests__/slide-gives-its-area.test.js`.

A sighting is sent from the pet's page too. Asked on 2026-12-27 what to
build next, he answered "Sighting in page": until then "I've seen Max"
opened a sheet whose way to send one was a link to the search screen. The
card stands where the search's cards stand
(`frontend/app/cases/[caseNumber]/components/SeenSteps.js`,
`useSighting.js`, words in `frontend/app/lib/sightingWords.js`). He chose
it as the next thing to build and was not shown a drawing of it first: it
is built in the search card's own language, and what he thinks of it was
not known when this was written.

- Where is a tap on the page's map, and the pin can be dragged. On a phone
  the phone's own reading can be the place, when its owner asks for it
  ("Use where I am"), held to the search's rule on a rough one. A street
  can be typed instead. A computer's position is never asked for.
- When is the search screen's four choices. One slide sends it, in a
  sighting's orange, to the route that screen's form sends to, and the
  card says what goes: the place and the time, never a number. The slide
  cannot be worked until there is a place.
- A street is named by its street, never by a house number. What the
  owner did about a sighting is said as what they did and when ("Avery
  said they are going, at 3:45 pm"), never as where they are.
- The card writes no advice. How to behave near a pet is the owner's own
  answer, shown on the page as "If you see Max".
- "I've seen" on the force's page opens the pet in place with the card
  (`?seen=1`). Where a page has no map to tap (a found pet, a report with
  no place) the older sheet still leads to the search screen's form.

Enforced by `frontend/__tests__/sighting-in-page.test.js` and
`frontend/__tests__/lib/sighting-words.test.js`.

Whoever runs a search runs it from the pet's page. Founder, 2026-12-27,
having tapped a pet on his force's page and then "Open Tiffany's search":
"it takes me to another page. I feel like I mentioned this multiple times
that I don't want to have to go to another page. I should be able to do
everything I need to from this as a rescuer, from this page." The site
knows him as the owner of the live test pets, and the search on a pet's
page was switched off for its owner, so he had never been shown it. Of the
page then drawn for an owner: "I want to know if I'm able to communicate
with other people that are in the search actively right now. I want to
know who is my total search team, who is active right now, how I can
delegate tasks", "I'm not that big of a fan of the phone layout", and
"Where can they see all of the tasks that may be necessary? Where can they
get suggestions on what to do next? And where can they see their AI
companion that helps them through every step?" And of all of it: "a
cluttered design is a poor design ... I don't want to necessarily remove
features. I want to make sure that things are clean, they're elegant, and
they're intuitive, and the eyes are guided in the right direction". He
picked the drawing on the canvas ("one page. Nothing opens another
screen") with "Build one page" on 2026-12-28. So:

- The owner of a lost pet with a place on the map has the page everyone
  has, marked "Your pet", with the same slide (`ownSearch` in
  `CasePageClient.js`). Who the owner is comes with the page's data, which
  the server decides from their account or the owner's key.
- Beside the slide are three things
  (`frontend/app/cases/[caseNumber]/components/OwnerDesk.js`,
  `useSearchDesk.js`, every sentence in `frontend/app/lib/searchDesk.js`).
  Sarama, with the one thing she would do next and the button that does
  it. The plan, one line that opens to every task in the plan's order for
  the animal, with what the site made for each. "Your team": who has an
  area now and when they took it, everyone else one tap under, a word to
  one person, a word to everyone, and asking a person to search the area
  that needs someone. On a phone they are two lines of the sheet,
  Sarama's and the team's, each opening in place.
- One thing in front, the rest folded, nothing taken away. Their report,
  the search area by area, what happened and how people can help are one
  line each that opens in place. Count the cards and the buttons on a
  screen before showing it, and fold before he has to ask.
- These are the search's own routes (`/api/mission/[id]/plan`, `picture`,
  `board`, `message`, `/api/missions/[id]/notes`). No route was added, and
  each still decides for itself who is asking. A visitor's page asks for
  none of it.
- "Tell everyone helping" is the owner's update, shown on the pet's page
  to anyone who opens it, and the box says so before it is sent. A word
  to one person is read by that person and whoever runs the search.
- Nobody on the team is said to be anywhere and nobody is put on the map:
  "Have an area now", "Took the north side 12 minutes ago". The search
  screen's older words for the same people are not brought here.
- "Has seen the ask" is said about a person, so the page of the person
  asked says it only when the ask was in front of them: the tab they are
  looking at, the ask on the screen, and nothing lying over it
  (`frontend/app/cases/[caseNumber]/components/useShown.js`). On a phone's
  first screen the ask lies under the pinned bar, inside the screen's
  edges, and that is not seen. The words written to a person are held to
  the same.
- The owner takes an area as the search has always let them, without the
  tick or "Before you go out": those are asked of the people helping.
  Nothing cheers for them: no paw prints, and no thanks on the debrief.
- "I've seen" is off for the owner. The route a sighting goes to tells
  the owner, and theirs would be sent to themself.
- Nothing they do is left on the search screen. Until 2026-12-29 one quiet
  line at the foot of their page led there, for putting an area first,
  widening the search and the photo from above. Founder, that day, told
  what still led to that screen: "make it 100%". So each is folded into
  the part of the page it belongs to
  (`frontend/app/cases/[caseNumber]/components/SearchControls.js`): in an
  area's card, "Send helpers here, or mark it searched" and the record of
  its searches; under the list of areas, the ring the search can still
  take in, another look at every area, and what a study found; over "What
  happened", what the sightings have in common; in the plan, the site's
  advice for the pet. The photo from above is a button on the map, an icon
  alone on a phone. The search screen itself (`/mission-control`) was not
  changed. What is sent to them about their search opens this page (next).
- The owner of a report this page cannot search (a found pet's, a lost
  pet with no place on the map) keeps the older page, and its "Open Max's
  search".

Enforced by `frontend/__tests__/one-page.test.js`,
`frontend/__tests__/owner-controls.test.js`,
`frontend/__tests__/lib/search-desk.test.js`,
`frontend/__tests__/shown-on-screen.test.js` and
`frontend/__tests__/pet-page-phone.test.js`.

A link to a search opens the pet's page. Asked on 2026-12-28 "Should the
emailed owner's link and the strip under the bar open the pet's page
instead of the search screen?", he answered "Pet page links". The question
named two links and about twenty places built one. His answer was read as
all of those that are sent to a person about an open lost search: that
reading is not his words. So where a search is run is one function, and
everything that sends someone to a search asks it (`searchHome` in
`frontend/app/lib/searchHome.js`):

- An open lost pet with a place on the map opens the pet's page, on what
  the link is about. A found pet, and a search that is over, open the
  pet's page as it stands: the search screen had one card for these, and
  it led there. Only an old report with no place on the map opens the
  search screen, because the pet's page has no ground to give for it (new
  reports are refused without a place). The rule reads the report and
  nothing about the person, and the pet's page asks the same function
  whether it runs the search (`canSearch`), so a link and the page cannot
  come apart.
- What asks it: the owner's link in both emails and the text (through
  `GET /api/mission/[missionId]/own`, which still answers a wrong link
  exactly as a good one), the bell and the push about a sighting to the
  owner and to the force's members, the bell of a word, the bell of a
  person asked for an area, the strip under the bar, the report form's
  notice and its refusal of a second search, and the dashboard's "Open
  search".
- A link opens on what it is about: nobody is sent to a page to go and
  find the thing they were told of. An ask opens that area's card
  (`?search=<area>`, which takes nothing). A word opens with the talk on
  the screen (`?talk=1`: under the slide for someone helping, in "Your
  team" for whoever runs the search), because on a phone the talk is
  otherwise a scroll below the first screen. A sighting is the first thing
  Sarama says to the owner (next).
- An owner who comes from the email that says their pet was seen has the
  way there on this page, as the search screen's card had. Sarama's card
  leads with where and when, then what came with the sighting (what the
  person who saw the pet wrote, or else who sent it), the advice engine's
  first line under "ReunitePets advice." and
  "Directions" (`newsSighting` and `deskTips` in `searchDesk.js`,
  `directionsTo` in `sightingWords.js`). Directions is a link to a map's
  directions to the sighting's place with no start given, so no position
  is read. It tells the person who saw the pet that the owner is coming,
  once, and the card says so before it is tapped. "Has seen it" is sent
  only when her sentence was on the owner's screen (`useShown`). For the
  owner the page's own "Seen 5 minutes ago" card is hers, so a sighting is
  said once. On a phone Directions is on her line, and while a sighting
  leads that line and the page is as it opened, the line is brought clear
  of the bars with what Directions also does under it (a caution over the
  slide, or a short phone, would leave it under the tab bar). Once its
  reader touches the screen nothing moves it.
  Built without a drawing, as the search screen's card moved to this page:
  what he thinks of it was not known when this was written.
- An email or a text that carries the owner's link says "search" for
  where it goes ("Run Max's search", "opens Max's search as you"), never
  the name of a screen: the same words are true of this page and of the
  search screen.
- Every link, since 2026-12-29. Asked "did you make it so its not a
  disconnected experience", he was told that the share link people join
  from, the flyer's "I saw this pet" link, the last screen of the report
  form and a force's post still opened the search screen, and answered
  "make it 100%". So those open the pet's page too (`?action=sighting` on
  the share link, the flyer's link and "I've seen Max" on a post open the
  sighting's card, `?seen=1`), and so do the older notices. The report
  form's last screen has one button, because the search and the pet's page
  are one address. Two ways to the search screen are left and named in
  the test: the page of an old report with no place on the map, and the
  dashboard's banner of a walk being recorded there, which only that
  screen can stop. A new link to a search is built with `searchHome`,
  never written out.

Enforced by `frontend/__tests__/lib/search-home.test.js`,
`frontend/__tests__/one-page.test.js`,
`frontend/__tests__/lib/search-desk.test.js`,
`frontend/__tests__/owner-search-strip.test.js` and
`frontend/__tests__/api/mission-own.test.js`.

Out on an area, the map is the screen. Founder, 2026-12-28, of the pet's
page with every panel still on it: "i dont understand there are stil la
lot of distrcting text is this the immersigve sarch view". There was no
such view. He was shown one as before and after pictures, of a phone and
of a computer, and picked it on 2026-12-29 with "Build search view". So:

- Taking an area on a pet's page makes the map the whole screen. One card
  is left over it, at the foot of a phone's screen and in the corner of a
  computer's: the pet in one line, then the page's own card for someone
  out on an area (the area, the green slide, "I've seen Max", More), and
  after the green slide the debrief. No step was written for the view and
  none is left out of it: the tick, "Before you go out" and the caution
  come before it, on the page, as they did.
- The site's bars step aside, which the navbar rule allows only inside a
  takeover on its one list. So the view is an address,
  `/cases/<caseNumber>/search`, on that list (`IMMERSIVE_VIEWS` in
  `frontend/app/lib/navChrome.js`), and nothing else decides whether a
  bar is drawn: the top bar, the phone's tab bar, the footer and the
  owner's strip read the list as they always did and do not know the view
  exists. The preview he was shown kept a switch of its own beside the
  list. The build has none.
- The way out is a pill on the map that names the pet's page ("Max's
  page"), there from the view's first moment. The browser's Back is the
  same way out: the page puts the address in place with
  `history.pushState`, so nothing is loaded and the map is the same map.
  Saying the area was searched (once the debrief is answered) and giving
  the area back end the view too.
- The pet's page outside the view is as it was: every panel, and every
  area's words on its map. Cutting the text of the page itself is a
  change to show him first.
- On the view's map the words are on the reader's own area and nowhere
  else. The rest of the ground is drawn quietly, still green by how
  lately it was searched. The map goes to their area. On a phone one
  finger moves it, because there is no page under it to scroll.
- The address holds only for someone out on an area. Anyone else who
  opens it (a link someone copied, an area since searched) is put on the
  pet's page, with its bars, as soon as the page has read the search.
  Nothing links to the address and `searchHome` never builds it. Its link
  preview is the pet's own, with the pet's page as its canonical address,
  and it is kept out of search engines.
- A page opened by someone who already has an area stays the page, with a
  "Search view" pill on its map: a link opens on what it is about
  (above).
- A row of the card that leads to a part of the pet's page brings the
  page back opened on that part. Under More that is "Flyer" (`leaveTo`).
  In the view a link to a part of the page would go nowhere.
- Built without a drawing of their own: the "Search view" pill, a
  sighting's card kept to the lower half of a phone's screen so there is
  map to tap, the one line shown while the search is read ("Reading the
  areas of this search."), and how quietly the other ground is drawn.
  What he thinks of the built view was not known when this was written.

When the view opens and closes is one hook,
`frontend/app/cases/[caseNumber]/components/useSearchView.js`. The address
is answered by `frontend/app/cases/[caseNumber]/search/page.js` with the
pet's page, which decides who has the view. `Stage.js` and `ForceMap.js`
draw it (`screen`). Enforced by `frontend/__tests__/search-view.test.js`,
`frontend/__tests__/global-chrome.test.js`,
`frontend/__tests__/pet-in-force.test.js` and
`frontend/__tests__/owner-search-strip.test.js`.

### "Seen" is the third report, and it asks nothing about the person

Founder, 2026-12-29, with a gray cat on the porch: "I just found a cat
running around and I could not catch it, how do I post about it? Should
there be a third category of "seen" but IDk whos cat it is it would not be
approproate to make a full report and have people call me". The cat had
been posted as Lost, with a phone number on it, because nothing else fit.
He picked the drawing (four phone screens) with "Build Seen". So:

- Report offers three things: Lost, Found ("It is with me") and Seen ("I
  saw one, it got away"), in the phone's sheet, the top bar's menu, the
  phone's menu and the footer.
- `/report/seen` is one screen: a photo, the kind and colors, where, when,
  and one button. Never add a name, a number, an email or a note to it. The
  photo is drawn again in the browser before it is sent (`redraw` in
  `frontend/app/components/report/PhotoStep.js`), because a phone's file
  can carry the exact spot it was taken.
- People post from their own porch. The public is given the street without
  its house number and a point rounded to about a block (`publicPoint` in
  `frontend/app/lib/seenAnimals.js`), drawn with a ring. The exact spot
  goes only to the owner of the pet it turns out to be.
- Whoever posted it is known by their browser alone (a key in a cookie,
  its hash kept) or the account they posted from, and is never shown. They
  can take it down and say which lost pet it is. The pet's owner can say
  that too. Nobody else can. It becomes a sighting on that pet's search
  (`frontend/app/lib/witness.js`), with the photo and with no name.
- After posting, up to three lost pets nearby of the same kind and a like
  color are shown, one at a time: "Is it this one?". Owners of a pet like
  it close by are told to look at the photo, never that it is theirs, and
  the members of the Rescue Force are told. "Posted" says who was told, as
  it happened, and nothing where nobody was.
- It is nobody's case: no owner, no search, no flyer. It has its own page
  (`/seen/[id]`), an orange pin with a broken line on the force's map, a
  "Seen" filter there while there is one, and a tab in Lost & Found. It
  comes off the map three days after it was last seen.

Its screens are midnight blue and flash yellow on white. Founder, the same
day, of the first ones (white, with orange tags and slides): "why you
changing the deisgn from whats on the gome page", "i am saying that is not
in our theme of midghtnight blue and flashlight yelllow". He picked ones
drawn on a midnight ground with "Build midnight look", then: "The different
buttons should be diffenettiated in some way", and once they were live:
"make the background white not blue". So:

- A new screen of the pet site has a white ground, the site's midnight bar,
  midnight words, and yellow and midnight for what is tapped. It is held
  beside the home page before he is shown it.
- Buttons on one screen differ by kind, not by words alone. On the phone's
  Report sheet lost is solid yellow, found solid midnight (the home page's
  two doors) and seen has a broken line, as its pin has. On the form solid
  yellow is only the button that posts: an answer that was picked has a
  yellow edge and a check, and the kinds are cards, the colors round
  swatches, the times one bar. On the post the three things to do are a
  slide, an outline and a solid midnight button.
- Where lost, found and seen are on one map or in one list, each keeps its
  color (`frontend/app/lib/petColors.js`): red, blue and orange are how they
  are told apart. An animal's own page has nothing to tell it from, so its
  pin is yellow there (`tint`, in `ForceMap.js`), and so is its slide. The
  slide of a search is still never yellow.

Built past the drawing, and said in the pull request: the slide on its page
adds a sight at the same place, just now ("Slide if you saw it here too"),
and "I saw it somewhere else" is the posting screen with only where and
when. Enforced by `frontend/__tests__/seen-animals.test.js`.

### Nobody is said to be somewhere unless the site is tracking them

Founder, 2026-12-26, on a Rescue Force page drawn with "Dana is here now"
and "Sarah is there now" on its map: "Don't say they are there now FYI
unless we are literally tracking its gps". The site tracks nobody. Mission
Control takes one reading of a phone's place when a searcher asks for the
nearest area (`frontend/app/mission-control/hooks/useSearch.js`) and keeps
nothing running. What it knows about a person is that they took an area and
when, that they finished one, and that they said they are going to a search
party. So say that: "Dana took it 12 minutes ago", "Taken 12 minutes ago"
to someone who is not a member, "2 areas taken". Never "is there", "is here
now", "is out" or "is searching it", and never another person's face or dot
at a place on a map: a map marks pets, sightings and areas. The force's page
reads its ground from `frontend/app/lib/forceGround.js`, which has no place
for a person in it.
Mission Control's own words from before this rule
("is searching it", "is there", "out looking") are that screen's to change.
A pet's page follows the rule too: an area was searched or taken so long
ago, people are counted by the areas they took, and what the owner last
said they were doing is given as what they said and when ("Avery, 2 hours
ago: going out to search"). So does the team on the page of whoever runs
the search (`frontend/app/lib/searchDesk.js`): "who is active right now"
is who has an area now, and a person's line is what they did and when
("Took the north side 12 minutes ago", "Asked for the south side 4
minutes ago. Has seen the ask").

One dot on a map is a person, and it is the reader's own. Founder,
2026-12-27, of the screen someone has while they are out on an area: "i
just need quick access to my controls and see my location etc". So someone
who has taken an area can see where they are on that pet's map: their own
browser's reading, drawn on their own screen while they hold the area and
no longer, sent nowhere and kept nowhere
(`frontend/app/cases/[caseNumber]/components/useMyPlace.js`, which makes no
request and writes to no storage; `ForceMap.js` draws the dot it is handed
and reads no position). The card says "The blue dot is you. Only you see
it." That is all it changes: the site still tracks nobody, nobody else's
place is shown to anyone, and nothing says where a person is. Enforced by
`frontend/__tests__/area-search.test.js`.

The rule itself is enforced on the force's page and the pet's by
`frontend/__tests__/force-today.test.js` and
`frontend/__tests__/lib/force-ground.test.js`.

### Site copy is written plain, never "AI slop"

Founder rule. Headlines name the thing ("Medical records"); bodies say
concretely what it does, in ordinary sentences. Banned: comma-quip titles
("Stray holds, tracked"), metaphors that need decoding ("a desk that
catches things"), anthropomorphized product ("the portal tells you"),
adverb varnish ("quietly", "seamlessly"), fragment-chain rhythm, and any
claim we can't back ("it ranks on Google"). No em dashes in frontend
source. When in doubt, write it the way a shelter director would say it
to a coworker.

Copy states facts, never constraints on the business. Say what the
product does and what it costs today. NEVER volunteer what the company
will never do: no "always/forever free", no "no ads", no "we don't sell
your data", no "there is no paid tier", no promise about what future
charges may look like. Those bind the founder from a marketing page,
and he has not asked for a single one of them (rule hardened
2026-07-27, after invented no-ads and free-forever promises shipped
live and were then cited back as policy in `MONETIZATION.md`).
Pricing claims are present tense: "free, no card", "what shelters pay:
$0". This binds the Terms of Service too, where such a promise would
actually be enforceable, and it binds `MONETIZATION.md`: record what
the founder decided, never a guardrail invented while writing.
Commitments the company genuinely makes live in `/privacy` and
`/legal/terms`, deliberately, not scattered through marketing copy.

The same law governs form and volume: nobody reads feature prose. Show
the actual product (a real screen, not icons), keep lists scannable (a
few words per line), and spend full sentences only where trust demands
them. Grids of interchangeable icon-badge cards are slop furniture; do
not build them.

### A search is ground in areas, never a list of streets

Founder rule, 2026-11-12, on the street board: "Shouldn't it be a RADIUS
not streets? pets don't tend to follow infrastructure seems like a
fundemental misunderstanding". A lost pet can be in a yard, under a deck,
in a shed or on a creek bank, so the search is a circle of ground around
where the pet was lost, cut into areas (`frontend/app/lib/searchCircle.js`,
`frontend/app/lib/searchZones.js`). Streets are landmarks for finding an
area and for naming a sighting's corner. Do not hand out streets to walk,
count streets walked as progress, or call ground "done": an area is
searched once, twice, and so on, by whoever was on it. Several people can
search one area; the one exception is the circle round a sighting, which
one person goes to. Full description: `docs/APP_MAP.md`, the
`/mission-control` row and the board route.

### "Searched" is a record, and it fades

Founder, 2026-11-13: "You can mark an area as searched but never know when
it was searched etc? does it not fade over time?" and "A real search and
rescue team would find this superficial and comical ... You are not trying
hard enough to put yourselves in the shoes of the complex S&R team". Think
as the person running the search: for every search of every area they need
when, who, how long, how much of it was covered and what could not be
reached, and ground a pet can walk back onto does not stay searched. So
every search is kept (`SearchZoneVisit`, outcome SEARCHED or MARKED), the
helper is asked for a debrief on the card that says thank you, the area's
card lists its searches, and the green everywhere is drawn from
`searchStrength` in `frontend/app/mission-control/lib/ground.js`: it falls
to nothing over 24 hours and is less for a short or partial search. Never
show a bare "searched" without its age, never draw a search as permanent,
and never show the estimate as a number or a probability. Before adding a
feature to Mission Control, ask what a search manager would need to decide
the next move, not what looks complete. Enforced by
`frontend/__tests__/lib/searchRecord.test.js`.

### The plan follows the animal

Founder, 2026-11-13: "put yourselves in the shoes of the complex S&R team".
A team does not run the same search for every subject. The report asks the
species and how the pet is with people, and the search uses the answer:
`frontend/app/lib/brief.js` tells a helper not to call a dog unless the
owner called it friendly, and `frontend/app/lib/searchPlan.js` puts the
tasks that suit the animal first (a wary dog: sightings, a feeding station,
a camera, a trap, few people on foot; a cat: the nearest yards). Tasks are
`SearchTask` rows of the search itself, shown on the desk's Tasks tab.
Where a station or a trap is goes only to whoever runs the search and a
force looking for the pet. New advice for a search is added to those two
files with its source, never written into a screen, and no tactic is said
to work. A task comes with what the site already made for the pet
(founder, 2026-11-13: "Door to door people need to give the flyer, no? Why
are we acting as though all these assets cannot assist in the mission
control"): `gearFor` in `searchPlan.js` puts the kit's flyers, share
pictures, post words, shelters and local groups (`frontend/app/lib/searchKit.js`)
on the task that uses them, and the place is asked in the task's own words
("Which streets", never "Where it is" for door to door). Before adding a
task or a step to Mission Control, look for what the site already has for
it and put it on the task. Flyers, posts and door to door are shown to the
people helping, with the same files, once they are on the list. Enforced by `frontend/__tests__/lib/searchPlan.test.js` and
`frontend/__tests__/lib/jobs.test.js`.

### Sarama guides, and helping is a game

Founder, 2026-11-13: "one of the things we are missing is our mascot
Sarama, beautifully guiding everyone. This has to feel like a fun game and
drive engagement, not feel like a chore." Sarama, the search dog, is the
one voice on the search screen that speaks as "I" (the rule against a
talking product does not cover her). She is small (36 px, a few lines),
sits under a card's own heading, and appears only where she says
something the card does not (founder, 2026-11-17, on the phone:
"saRama keeps getting in the way"): never a greeting, never what the
heading or the map already says, not on joining or "Before you go out". Her
lines are all in `frontend/app/mission-control/lib/sarama.js`, the ones
she says on a Rescue Force's page in `frontend/app/lib/forceGuide.js`, and
the ones she says to whoever runs a search from the pet's page in
`frontend/app/lib/searchDesk.js`: short,
warm and plain, no puns, no promise that a search works, nobody hurried. What
she says must be useful (founder, 2026-11-13: "seems like you designed her
to get in the way ... make the text actually useful and teaches people
where to look"): to a newcomer their own home first and what to do on
seeing the pet, to a helper on an area where to look and whether to call,
all of it the brief's own words. To whoever runs the search she says the
next step from the plan, and never "nothing is waiting for you": their pet
is still missing. She does not greet a desk. How to search stays the
brief's and the training's. The game is
`frontend/app/lib/trail.js`: paw prints for an area searched and for its
debrief, ranks, and one goal the whole team sees, keeping the map green.
It pays only for what helps a search: nothing for speed, for the answer
given in a debrief, or for going near the animal, and there is no board of
who has the most. The game is on the pet's page too, since the search moved onto it
(2026-12-27): the debrief card shows the prints a search left and the one
its debrief adds, and "The search for Max" says the reader's own count and
rank and the team's, in the search screen's words (`pawsLeft`,
`myTrailLine` and `teamTrailLine` in `frontend/app/lib/areaSearch.js`,
from the board's own count). A force's page says a signed-in reader's
own prints in its goal card, as the canvas drew it ("Your paw prints: 12.
Tracker on Maximilian's search": `myPrints` in
`frontend/app/lib/forceToday.js`), counted the way the board counts them
(`leftNoPrints` in `frontend/app/lib/searchZones.js`). To the person running the search she is calm and nothing
cheers, because their pet is missing. She is drawn in poses, one for each thing she does
(`frontend/app/mission-control/lib/saramaArt.js`; founder, 2026-11-13: "You
can redraw her using claude design and make dynamic images"): sitting when
she talks, head tilted when she asks, a paw lifted when she sends someone
somewhere, nose down when she says where to look, paws up when something is
done. A new pose is added there and to the canvas "Sarama, redrawn", with
the same vest and headlamp. Those poses are the search screen's. On a
Rescue Force's page, a pet's page and the box to ask her she is the logo's
own picture (`frontend/app/components/SaramaFace.js`, the file the top bar
shows), because he said of the posed drawing there, on 2026-12-29: "Sarama
is not same as logo seems like another dog". Never draw a second dog for
her on those pages; a pose that is wanted there is drawn from the logo's
dog and shown to him first. The brand picture on the rest of the site is
still `frontend/public/brand/sarama-480.png`. Enforced by
`frontend/__tests__/lib/trail.test.js` and
`frontend/__tests__/said-once.test.js`.

### Sarama answers questions on Haiku, inside a limit each person is given

Founder, 2026-12-27, of the page drawn for someone running a search: "where
can they see their AI companion that helps them through every step?", and,
asked whether Sarama should answer questions as an AI: "Haiku with a limit
we can give to people. Keep it $10 limit for me right nnow as a dev". So an
open lost pet's page has a box to ask her
(`frontend/app/components/AskSarama.js`, `POST /api/sarama/companion`).

- The model is Claude Haiku, the current one (`SARAMA_MODEL` in
  `frontend/app/lib/sarama/budget.js`), called through Anthropic's SDK. Its
  prices are written in that file with the day they were read: a change of
  model or of price is a change there and to its test.
- Every person has a limit in dollars, and an admin gives it, one person at
  a time, on that person's admin page (`User.saramaLimitCents`). The ADMIN
  role has $10 without being given one, which is how "me ... as a dev" was
  read. Everyone else has none: to them the box is not drawn, the route
  answers 403, and the page is as it was.
- The limit is a total. It does not come back each month, because nobody
  asked for that: an admin raises it.
- Every answer is written down with what it cost (`SaramaUsage`: token
  counts and a cost, never the question or the answer). The row is written
  before the model is asked, at the most the answer can cost, so two
  questions sent at once cannot both pass under the limit, and a question
  past the limit never reaches the model.
- She answers from the site's own words and nothing else
  (`frontend/app/lib/sarama/companion.js`): the plan for the animal, the
  brief, the training, what the owner wrote for someone who sees the pet,
  and how the search stands. The rules of this file are in what she is
  told: no tactic said to work, no ground called safe, nobody sent onto
  private property, a road, a rail line or into water, nobody said to be
  anywhere. New advice still goes in `searchPlan.js` and `brief.js` with
  its source, never into her instructions.
- Nothing the site knows about a person is handed to the model: no name,
  no phone number, and a place by its street. Someone helping is told of
  the tasks helpers are shown, and no task's place or note goes to the
  model for anyone.
- These are instructions to a model, and a model can break them. The tests
  hold what she is told and what the limit does, not what she answers: read
  her answers on the live site before giving a limit to members.
- For whoever runs the search the box is inside Sarama's card on their
  page (`OwnerDesk.js`), where the canvas drew it. For anyone else who
  has a limit it is on the pet's own card on a computer and in the sheet
  on a phone, which was built without a drawing of its own.

Enforced by `frontend/__tests__/lib/sarama-budget.test.js`,
`frontend/__tests__/lib/sarama-companion.test.js` and
`frontend/__tests__/api/sarama-companion.test.js`.

### The desk is a control room

Founder, 2026-11-13, on the desk: "Something about this interface feels
cartoonish and clucky. The color scheme, the vibe, it does not scream
professional S&R interface mission control. Sattelite maps would be nice
too". The desk (`frontend/app/mission-control/desktop/*`) carries
`mc-console` on its root, and `frontend/app/globals.css` gives that class
its look in one place: a neutral near-black ground, hairline edges, corners
of a few pixels, type a step lighter, figures in columns. On the desk the
map opens on the photo from above and its lines are thin; the case number
and the lost point's coordinates are in the top bar. Do not bring back
large round corners, heavy type, thick outlines or a mascot's picture
there: Sarama's picture is for the people helping, and on the desk her
next step is words. On a phone the search screen is light, the same look
as the pet's page it is opened from (founder, 2026-11-17: "Light on
phones"); the dark control room is the desk's alone. Enforced by
`frontend/__tests__/search-colors.test.js`.

### The search never sends anyone into danger without saying so

Founder rule, 2026-11-12: "Are we inadvertantly telling people to search in
ponds, or dangerous neighborhoods, near the highway, distracting them from
traffic? We need to be careful about that". An area is cut by distance and
direction, so it can hold a highway, a rail line or a creek. The site reads
main roads, rail lines and water from the map
(`frontend/app/lib/searchHazards.js`) and the card that gives someone an
area names them with what to do. That is the only caution a card carries,
and only where the map shows something (founder, 2026-11-13: "If you put
too many warnings you are putting the idea in people's heads. That is part
of the reason you put it kinda tucked away in waiver no one reads"). Do not
add a standing caution or a disclaimer to a card: how to search is said
once in the training, and what the site is not is said in the waiver.
Words that say where to look send people to public ground: the
sidewalk, a path, and a yard, shed or garage only after asking at the door.
Never write copy that sends a stranger onto private property, into water,
onto a road or a rail line, or that asks them to look at the phone while
moving. Never say or imply that ground is safe, and never say the map shows
nothing in an area: the map can be wrong, and the waiver is where that is
said (founder, 2026-11-13: "Now we are liable for having accurate info?").
Do not rate neighbourhoods. Enforced by
`frontend/__tests__/lib/searchHazards.test.js`.

### The waiver is asked for the text as it reads today, and the training is never called optional

Founder, 2026-11-12: "We need to find a stronger way to remove any
liability. I know the waiver and maybe a bit of optional training on
rescue? but not say its optional". The waiver is
`frontend/prisma/legal/liability-waiver.js`; change its text only with a
version bump, which asks everyone again (`frontend/app/lib/waiverVersion.js`).
Every agreement writes a `WaiverAcceptance` row and that table is proof:
never edit or delete rows. The join card carries the tick, the text one
tap away and the button; it does not print the release on the card
(founder, 2026-11-13, the words above). "Before you go out" follows the tick as a step everyone passes
through: no "optional", "skip" or "later" on it, and nothing on the server
refuses a search for want of it. No wording here has been reviewed by a
lawyer; do not tell anyone it removes liability. Enforced by
`frontend/__tests__/lib/waiver-strength.test.js`.

### A flyer is the pet, two words and a number, and the preview is the flyer

Founder, 2026-12-30: "the flyers need much improvement they are TERRIBLE
need total redisn i would say", "yeah and pet photo is tiny af especially in
previews", "and the link preview is terrible", and of the redraw "really good
but what about address?". Shown the head in yellow and in midnight he said
"i like both idk.. Maube yellow background", so it is midnight letters on
yellow with the number in yellow on midnight. Both pairs are one constant
(`COLORS` in `frontend/app/lib/cascade/render/flyers/sheets.js`): to turn the
set round, swap them there and nowhere else. So:

- Each piece does one job. The flyer goes on a pole (LOST DOG, the pet, the
  street, the number, tabs to tear off); the poster is read from a car and
  has nothing small on it; the handout is given at a door and is the only
  one with what to do and a map; a link in a chat is the photo and one bar
  ("LOST DOG", the name). Before adding a line to a piece, say which job it
  does there.
- The pet's photo is the largest thing on every piece and nothing is drawn
  over it. A tall photo in a wide picture is not cut to a strip.
- The street and the town are large on every piece that has room, without
  the house number, which is often the owner's own home (he was told so and
  can ask for it). A report that holds only a point has its street looked
  up; two numbers are never printed as a place.
- The words come from the report (`facts.js`), the places from `sheets.js`,
  and the preview in the report form draws the same boxes. Never draw a
  flyer a second way.
- The words under a link are what, where, what it looks like and when
  ("Lost dog in Carpentersville: Tiffany", "Brown and white, tiny. Last seen
  July 6 near Sleepy Hollow Road."), in `shareMetadata.js`.

Enforced by `frontend/__tests__/lib/flyer-fit.test.js`,
`frontend/__tests__/lib/flyer-layout.test.js`,
`frontend/__tests__/lib/flyer-draw.test.js` and
`frontend/__tests__/lib/share-card.test.js`.

### On a flyer, a line that has to be read whole always fits its box

Founder, 2026-11-13, holding a flyer whose email ran across the QR code:
"do I need to individually inspect every PDF this should not even be
possible". Nobody inspects each PDF, so the layout has to make it
impossible. A phone number, an email or a link is one word: it cannot wrap
and must not be cut, so its size has no floor (`whole` in
`frontend/app/lib/cascade/render/flyers/measure.js`, used by every sheet,
picture and preview alike). Never give such a line a minimum size, and never
size one from a guessed letter width: the widths come from the font files.
Enforced by `frontend/__tests__/lib/flyer-fit.test.js`, which measures the
real fonts and looks at every line of every piece for a few thousand awkward
reports: whole, inside its box, touching nothing else.

### Flyers are never redrawn all at once

Redrawing every open search's flyers back to back ran the 512 MB server
out of memory and took the site down on 2026-11-05 and again for most of an
hour on 2026-11-13 (founder: "I got badgateway a couple times ... now blank
white", "Fix asap"). The job that did it at boot is off unless
`CASCADE_REFRESH_ON_BOOT=1`, and must stay off. Bump `RENDERER_VERSION`
when the drawing changes; a search is then redrawn when the person running
it opens it (`frontend/app/lib/cascade/redrawOnOpen.js`): one search at a
time, with a rest between two, only with memory to spare, and once per
version, with the attempt written down before the drawing starts so a
redraw that kills the server is not started again. Do not add anything
that draws kits in a loop, at boot, on a timer, or from a route a visitor
or a crawler can reach. Enforced by
`frontend/__tests__/lib/redraw-on-open.test.js` and
`frontend/__tests__/lib/kit-refresh.test.js`.

### An owner is known by what was sent to them, never by what they type

Founder, 2026-12-27, having opened his search from the email that said
his pet was seen: "it's asking me to sign in and things like that.
Shouldn't it recognize the email that I'm the owner? ... Even if I'm not
signed in, it should know that." Someone who reports a pet without
signing in runs their search by the owner's key
(`frontend/app/lib/ownerKey.js`): a cookie in the browser that made the
report, and a link in the first email. Only the key's hash is kept, so a
later email cannot repeat it, and the email about a sighting sent the
owner to their own search as a visitor.

That email, and the text to an owner who asked for texts, now carry a
link of their own (`mintOwnerLink`,
`GET /api/mission/[missionId]/own?t=`): the case, a date seven days
ahead and a signature made with the site's secret, with nothing stored.
Opened, it does what the key does: that one search, as its owner, on any
phone or computer, until its date. An owner with an account is known the
same way on a browser they are not signed in on. It opens nothing else of
the account. It lands where the search is run, which for an open lost pet
is the pet's own page (`searchHome`, above). Where it lands is decided by
the report alone, never by the key or the link.

- It goes to the address and the number on the report and nowhere else:
  never into a page, a push, the bell, a post or a link anyone else is
  sent.
- An owner's link, a key or an email address is never accepted from a
  form. Typing an owner's address proves nothing and must open nothing.
- A wrong, changed or old link is answered exactly as a good one is.
- A new email or text to an owner about their search should carry
  `mintOwnerLink` the same way.

Enforced by `frontend/__tests__/lib/ownerKey.test.js`,
`frontend/__tests__/api/mission-own.test.js` and
`frontend/__tests__/api/witness-sighting.test.js`.

### The site's address is built in, never configured

Every absolute URL the pet site produces (email and SMS links, flyer QR
codes, canonical and OpenGraph tags, the sitemap, NextAuth's redirects and
cookies) comes from `getBaseUrl()` in `frontend/app/lib/config.js`: `SITE_URL`
from `frontend/app/lib/brand.js` everywhere except `next dev`. Never read it
from `NEXTAUTH_URL`, `NEXT_PUBLIC_BASE_URL`, `RENDER_EXTERNAL_URL` or any other
setting, and never fall back to localhost. Before launch, `NEXTAUTH_URL`
named the Render hostname (every reset link and QR code went to
petrecovery.onrender.com) and an unset `NEXT_PUBLIC_BASE_URL` put localhost
in every canonical tag. `auth.js` hands the address to NextAuth; the game has
its own built-in domain in `app/lib/geo/meta.js`. Enforced by
`frontend/__tests__/site-address.test.js`.

### Other conventions

- A photo is stored with nothing in its file but the picture
  (`stripPhoto` in `frontend/app/lib/photoMetadata.js`, called by
  `POST /api/upload`, which every form's photo goes through). A phone
  writes the exact spot into the file, and a pet's photo is mostly taken
  at home. It is done without decoding the photo, because the server has
  512 MB. A new way to store a person's photo calls it too. Enforced by
  `frontend/__tests__/lib/photo-metadata.test.js` and
  `frontend/__tests__/api/upload-photo.test.js`.
- An admin deletes a report for good at `/admin/missions`, one or several
  (`frontend/app/lib/deleteReports.js`; founder, 2026-12-29: "AS THE DEV i
  AM TRYING TO DELETE TEST ONES AND i AM UNABLE TO"). A new table that
  writes a report's id down is added to one of the lists in that file:
  gone with the report, unlinked, or kept. `WaiverAcceptance` is kept.
  A filter on that page never takes the page away while it is typed (the
  same day: "i cxant use filterws"). Enforced by
  `frontend/__tests__/delete-reports.test.js` and
  `frontend/__tests__/admin-missions.test.js`.
- Tests: `cd frontend && npm test` (Jest, node env). CI runs on `pet_main`.
- Merge policy (founder instruction, 2026-08-31: "always merge"): when a
  branch's work is complete and CI is green, merge its pull request into
  `pet_main` without waiting for a second go-ahead.
- Dev DB: local Postgres via `DATABASE_URL` in `frontend/.env` /
  `.env.local`; `frontend/prisma/seed-sample-data.js` creates a local admin
  (`admin@localdev.test`) and demo entities for every page.
- Seeded prod admins are auth-blocked (SEC-18) in `frontend/app/lib/auth.js`;
  don't "fix" that, and never seed literal credentials.
