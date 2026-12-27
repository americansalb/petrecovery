# Redesign directions, 2026-12

Four designers were each given the same brief (docs/LAUNCH_PLAN_2026-12.md,
section 3) and a different angle, and each drew the same five screens as
static HTML: the homepage, the helper's door in a busy town and in a quiet
one, a lost pet's page, and a member's home.

| folder | angle |
|---|---|
| `instrument/` | the daylight sibling of the control room: hairlines, small corners, a chart-like map |
| `neighbor/` | warm and local: the town's headline, large photos, first names |
| `verbs/` | three verbs and almost nothing else: I lost a pet, I found a pet, I want to help |
| `town/` | your town as a live board: the map, each search's dial, what needs doing in the next hour |

All four arrived at the same first screen on their own: the visitor's town,
and three doors. That is what was built first (`frontend/app/page.js`,
`frontend/app/volunteer/page.js`). The rest of each direction is material
for the screens still to come: the dial on a pet's card, the featured
search with who is out, the list of jobs for the next hour, the two-column
pet page.

Each folder holds the renders (`*.jpg`; phone at 390 px, computer at
1440 px) and the source under `src/`. The sources point at sample photos
and fonts by an absolute path on the machine they were drawn on, so they
show without pictures elsewhere; the fonts are the ones in
`frontend/app/fonts/files`. The pets, people and places in them are
invented.
