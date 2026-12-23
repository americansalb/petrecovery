<!--
  Generated 2026-07-03 by a multi-agent deep read of the codebase (8 subsystem
  readers + synthesis), then hand-verified on key claims. Companion artifacts:
  the full-page screenshot gallery in /screenshots (see its README.md) and the
  reproducible capture script frontend/scripts/gallery-sweep.js.
  Keep this file honest: when a route, model, or flow changes, fix the section
  that describes it — stale maps are worse than no maps.
-->

# PetRecovery App Map

Master knowledge map for `/home/user/petrecovery`. Next.js 14 app-router application in `frontend/` (JavaScript with a growing number of TypeScript routes, Prisma + PostgreSQL, NextAuth, Tailwind, Leaflet). Counts verified against the tree: **104 page files** under `frontend/app/**` (excluding `app/api`), **281 API route files** under `frontend/app/api/**`, one Prisma schema (~5,266 lines, 130+ models, 55 enums).

---

## 1. Product & Vision

ReunitePets (née PetRecovery.org) is a community-powered lost-pet recovery platform whose guiding principle is "give away everything that can be free; only monetize where there are real external costs" (`MASTER_VISION.md`, `MONETIZATION.md`). Its differentiator versus PawBoost/HomeAgain is **organized, coordinated physical search**: persistent city-level volunteer teams ("Rescue Forces", one per city, optionally split into neighborhood Divisions) accept Missions (lost-pet cases) and coordinate them through a search-and-rescue-grade Mission Control UI — live map, search-area marking, confidence-scored sightings, case chat, GPS tracking, gamified volunteer levels (`PROGRESS_SUMMARY.md`, `docs/SQUADS_DIVISIONS_AND_MISSIONS_VISION.md`, `REDESIGN_PLAN.md`).

The second strategic leg is the everyday pet profile — **"one record, two lives"**: the same profile that serves daily life (photos, medications, care team, routines — the "Health Book") becomes a pre-built rescue mission on the pet's worst day, a moat no vet app, tracker, or alert site can copy (`PET_PROFILE_DESIGN.md`, `docs/PRODUCT_IA_PLAN.md`, `docs/HEALTH_BOOK_V2_VISION.md`). Reach is amplified by automated, transparently-priced Facebook/Instagram/Google ads built from the profile (`ADFUND_*`, `AD_AUTOMATION_COMPLETE_SPEC.md`), and a Monte Carlo simulation engine predicts where the pet actually is to direct searchers (`EMERGENT_SIMULATION_PLAN.md`). Goal per `MONETIZATION.md`: "permanence, not profit."

**Monetization model** (v3, decided 2026-07-27, `MONETIZATION.md` — supersedes older specs): Free forever — everything that finds a pet (recovery, matching, alerts, community search), medication tracking incl. shared care teams (deliberately free where PetTimely charges $7.99/mo; it's the daily-habit funnel keeping recovery profiles accurate), and **the entire shelter portal** (roster, Health Book, stray-vs-lost matching, stray holds, adoption handoffs, inquiry inbox, team seats, public page — free-for-shelters is both mission and acquisition strategy). Planned paid (nothing built or gated today; payments build scheduled LAST): clearly-labeled **advertising to users** (new in v3 — v2 ruled ads out; no surface is excluded, shelter pages included, and no self-imposed guardrails belong here or in marketing copy unless the founder states them), a **paid shelter CRM tier** on top of the free portal (absorbs v2's $15/mo "Shelter Pro" subdomain/white-label), **AI-boosted lost-pet assistance** (auto-built social posts/ads from the pet's profile, flat $5 fee + ad spend at cost, auto-paused on found), and **paid notification boosts** — with relevance-triggered boosts (e.g. pet spotted near your home base) always free ("never price desperation"). This lineage replaced the earlier "December 2024"-stamped design (`MASTER_VISION.md`, `ADFUND_*`): 15% margin on crowdfunded ad spend ($5 min, $20 launch, LIFO refunds, 70/30 Meta/Google split, Stripe chargeback protection), reunion tips, and a $50–150/mo Shelter CRM projected to $20–65k/mo — fully specified but shelved.

**Built vs planned** (treat `ROADMAP.md` + `HANDOFF.md` as the latest word; note `VISION.md` (Nov 27 2025) says "~45% complete" while `ROADMAP.md` (same date) says "MVP Complete ~95%" — the docs contradict each other, and `MASTER_VISION.md` claims Stripe/push/SMS/GPS "✅ Built" which `ROADMAP.md` lists as future):

- **Built**: admin health dashboard (`/admin/health`), structured `EventLog` logging, ToS/waiver legal gating, roles/permissions, admin QA harness (`/admin/qa`), password reset, error boundaries, rate limiting + input validation + security event logging; mission CRUD + admin UI, public portal, email notifications, lost/found matching algorithm (`app/lib/matching.js` — weighted species/location/breed/color/timing), Bunny.net image upload, pet profiles, mobile responsiveness; Mission Control / coordination UI (squad chat, Leaflet search-area polygons, confidence-scored sightings, participant management); Rescue Force city search/create/join with Haversine radius; Division schema + request/approve/reject APIs + prioritized `my-feed` (UI, notifications, city seeding **not** built); 2026 sessions: cinematic landing page, rebuilt report wizard with working AI photo analysis, WCAG-AA on public pages, `/contact` `/privacy` `/terms`, SEC-18 seeded-admin auth block, medication tracker with AI label parsing, `PetShare` care-team sharing, `requirePetAccess` guard; standalone Monte Carlo simulator through Phase 3 (`frontend/SIMULATOR_PLAN.md`) plus a separate Python engine in `simulation/`.
- **Planned / not built**: all monetization machinery (AdFund crowdfunding, Meta/Google ad automation, post-reunion tips, Reddit bot, flyer PDF, Shelter CRM — `ADFUND_IMPLEMENTATION_PLAN.md` is "Draft – Awaiting Approval"; `LOST_PET_LANDING_PAGE_PLAN.md` flags the case page's $45/$100 ad-fund widget as **hardcoded/fake**); squad-hub/mission-control unification (`REDESIGN_PLAN.md` ends "Awaiting Your Approval"); single-screen Mission Control redesign; Rescue Readiness meter + sitter packet; "one home, two doors" IA; simulation Path B emergent-fields rewrite; simulator↔case calibration pipeline; multi-layer global terrain detection.

**Simulation subsystem purpose**: research-backed Monte Carlo lost-pet behavior simulator predicting *where a lost pet likely is*: thousands of runs generate probability zones/heatmaps, feed species/personality/terrain-aware recovery guidance, and (planned) self-calibrate against actual case outcomes. Two implementations: the JS engine in `frontend/` and a Python package in `simulation/` (based on Weiss 2012, Huang 2018, Kremer 2021, Albrecht protocols). Doctrinal tension to know about: `EMERGENT_SIMULATION_PLAN.md` (Path B) replaces magic probabilities with five interacting fields (population density from OSM, temporal activity, pet visibility, terrain visibility, lighting) with one calibration constant k tuned to Weiss 2012's 26% Good-Samaritan rate, while `SIMULATION_FIX_PLAN.md` *forbids calibrating to targets at all* ("whatever emerges IS the outcome"). Probability zones are already wired into Mission Control maps and radius math, which also underpins the ad-targeting spec.

---

## 2. Naming History

Net result today: **user-facing = ReunitePets / Rescue Forces / Missions / the Hub / Sarama; data layer still = `Case`, `RescueSquad` tables** (three overlapping vocabulary generations coexist).

| When (as documented) | Change | Source |
|---|---|---|
| Early design | Community system (Metro Areas → Counties → Subcommunities) designed, never fully implemented | `archived_legacy_docs/README.md` |
| ~Nov 2025 (schema redesign) | **RecoverySquad → RescueSquad**, **LostReport → Case**, **Sighting → CaseSighting**, **Comment → CaseUpdate**; `Subsquad` removed; new `CaseAssignment`/`CaseParticipant` junctions | `SCHEMA_REDESIGN.md`, `MIGRATION_PLAN.md`, `PROGRESS_SUMMARY.md` |
| 2025-11-20 | **Communities/Subcommunities → Rescue Squads + Divisions**; Community docs archived; legacy Community models kept as schema stubs | `DIVISION_IMPLEMENTATION_SUMMARY.md`, `RESCUE_SQUAD_DIVISION_SYSTEM.md` |
| Nov 25 2025 | Parallel mission vocabulary appears: `LostPetMission` model, `/missions` public portal, mission numbers `{CITY}-{YEAR}-{SEQ}` | `VISION.md`, `ROADMAP.md` |
| 2025-12-12 | **Case → Mission at the application layer only** (routes `/cases/*` → `/missions/*`, `caseId` → `missionId`); Prisma schema deliberately keeps `Case`; mascot **Surumaa → Sarama** (`/about-surumaa` → `/about-sarama`, `sarama@petrecovery.app`) | `docs/NAMING_STRATEGY.md` |
| ~Dec 2025 (docs stamped "December 2024") | Brand shifts **PetRecovery.org → ReunitePets** in specs | `ADFUND_COMPLETE_SPECIFICATION.md`, `DESIGN_PLAN.md` |
| (undated) | Forum becomes **"the Hub"** / Rescue Hub at `/hub` (`ForumThread` etc.); `/communities/*` becomes a legacy redirect | `docs/RESCUE_HUB_VERIFICATION.md`, `frontend/next.config.js`, `CLAUDE.md` |
| 2026-06-10 | **Rescue Squad → Rescue Force(s)** on all user-facing surfaces ("Rescue Squad" is PawBoost's trademark); `/rescue-squads*` 301s to `/rescue-forces*`, `/api/rescue-squads/*` rewrites to `/api/rescue-forces/*`; internal identifiers (DB tables `RescueSquad`, component names) deliberately deferred | `MONETIZATION.md` "Naming note", `frontend/next.config.js` lines 132–206 |

How the renames were physically executed (see §6 Data Model): the LostReport→Case generation was a real refactor; the RescueSquad→RescueForce generation is **Prisma-level only via `@@map`** (`RescueForce` → table `RescueSquad`, `RescueForceMember` → `RescueSquadMember`, enums mapped to `RescueSquadLevel`/`RescueSquadMemberRole`); the Case→Mission generation is a **field-level rename** (`missionId String @map("caseId")` on eight models) plus API/route naming.

---

## 3. Architecture Overview

- **Stack**: Next.js 14 app router in `frontend/`; mostly JavaScript with newer `.ts` API routes (the "Actions Guide" era: mission close/flyers/points/shelters/tips, analytics, users/me/points, webhooks/resend, places/search, simulate). Prisma + PostgreSQL; NextAuth (JWT strategy, no DB sessions); Tailwind; Leaflet 1.9.4 + react-leaflet 4.2.1 (+ leaflet-draw); framer-motion 12.23 (narrow use); recharts 3.6 (one consumer); lucide-react icons; Capacitor 6 native shell.
- **Deploy/runtime reality**: prod boots with `"start": "node scripts/boot.js"`, which runs `prisma db push --skip-generate`, then `prisma/sync-legal-docs.js`, then `next start`, reporting a failed step loudly and starting the server regardless (a destructive-looking schema delta used to take the whole site down through the old `&&` chain). `next start` warns that it "does not work" with `output: 'standalone'` and then serves everything (checked 2026-09-12: pages and API routes all 200). Schema sync is **push-based, no migrate deploy** (a separate unused `db:migrate` script exists). This single fact shapes multiple schema decisions (no new unique constraints on live tables; legacy columns kept so `db push` stays additive). Dev historically shares the **PROD** database (`HANDOFF.md` hazard: never write test users; never run `next build` while the dev server is up — shared `.next` corruption).
- **Middleware** (`frontend/middleware.js`) does: canonical-host 301 (`petrecovery.org` → `https://www.reunitepets.org`), bot-probe 404 fast path, health endpoints, per-IP in-memory API rate limiting, auth gates (`PROTECTED_ROUTES` = `/dashboard`, `/settings`, `/missions/new`, `/missions/edit`, `/rescue-forces/create`, `/admin`; `ADMIN_ROUTES` = `/admin`, `/api/admin` — verified at lines 43–58), CAPTCHA enforcement, and security headers.
- **`next.config.js` legacy 301s**: `/missions` and `/database` → `/lost-and-found`; `/communities` and `/communities/:path*` → `/rescue-forces`; `/rescue-forces/search` → `/rescue-forces` (query kept); `/report` → `/report/new`; `/terms` → `/legal/terms`; `/rescue-squads*` → `/rescue-forces*` (+ API rewrite).
- **Realtime**: SSE with in-memory connection maps in `app/lib/sse/*` (single-instance assumption) — `mission/[missionId]/stream` (public), `realtime/notifications` (session), `simulator/batch/stream`.
- **External integrations**: Anthropic Claude (Sarama chat wizard + `ai/*` vision/parsing on `claude-haiku-4-5`), Stripe (donations/rewards/subscriptions), Twilio (SMS + webhook), Resend (email + Svix-signed webhook, nodemailer/SMTP fallbacks), Bunny.net (uploads/CDN, brand assets on `petrescue.b-cdn.net`), Apple MapKit JS + Apple Maps Server API, Google Maps Platform for the geo game (Street View metadata + Maps JavaScript API, docs/GEO.md), OSM Nominatim/Overpass, CARTO/Esri tiles, Petfinder/RescueGroups, web-push VAPID, reCAPTCHA v2/v3, optional Redis for rate limiting/cache.
- **Mobile**: Capacitor remote-URL shell (`com.reunitepets.app` loads the live site); one mobile-specific endpoint `api/mobile/auth/login` mints a genuine NextAuth JWT so the whole API works unchanged.
- **Naming-driven namespace duplication to expect everywhere**: `missions/*` (Case CRUD/coordination) vs `mission/*` (Mission Control command center) vs `reports/*` (intake) vs legacy `squads/*` and `communities/*`; `push/*` vs `notifications/*`; `email/preferences` vs `user/email-preferences`; `sms/preferences` vs `user/sms-preferences`.

---

## 4. Route Inventory

104 page files under `frontend/app/**/page.{js,jsx,tsx}`. Auth legend: **none** = renders logged out; **logged-in** = redirected to `/login` (client `useSession` push, server `getServerSession` redirect, or middleware `PROTECTED_ROUTES`); **admin** = middleware requires JWT `role === 'ADMIN'` (non-admins get raw 403 JSON, not a redirect). "Server wrapper + client" = server `page.js` with `generateMetadata` rendering a `'use client'` inner component (the link-preview pattern, §10).

### Public / marketing

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/` | Homepage: report → Rescue Force → Mission story, live browse map. The "How a search works" picture (`public/landing/mission-control.jpg`) is a capture of the search screen as it was before 2026-12-23, when that screen was deleted and rebuilt: it shows an interface that no longer exists and is to be retaken from the new screen once the founder has seen it | client | none | — |
| `/about` | "Meet Sarama" mascot/brand page | client | none | — |
| `/about-sarama` | Extended Sarama origin story (framer-motion) | client | none | — |
| `/advice` | Step-by-step lost-pet advice wizard (species/time/scenario → tips) | client | none | — |
| `/care` | Daily-care marketing door pitching the Health Book (signed-in members are redirected to `/pets`, the one dashboard) | server (static) + client gate | none | — |
| `/care/start` | THE add-a-pet wizard (guest-first + members; coat swatches, optional meds, member photo step); `/pets/new` 301s here | client | none | — |
| `/contact` | Contact/support page with quick-action cards | client | none | — |
| `/shelters` | Map-first shelter directory (DB shelters on first paint; filter + wider search via `/api/shelters/search`; near-me sort; claim lane) | server + client island | none | shelter-hat holders get an ADDITIONAL "My Shelter" → `/my-shelter` bar link (Building2) beside the directory link (MapPin); the two doors never merge. Tab bar only: portal takes the 4-slot shelter tab for staff, drawer keeps both rows |
| `/lost-and-found` | The "corkboard": browse lost/found/reunited cases, list or map | client | none | optional query: tab/species/search sync to URL |
| `/lost-pet/[location]` | SEO city landing page: found and missing pets in the town, a shelters link, the local Rescue Force, what to do | server wrapper + client | none | `location` = `city-st` slug, e.g. `austin-tx`; parsed by `formatLocationSlug`, not DB-validated (cities from `app/lib/uscities.full.json`/`CityCache`) |
| `/offline` | PWA offline fallback screen | client | none | — |
| `/simulate` | Monte Carlo lost-pet behavior simulation with full-screen Leaflet map (`page.tsx`) | client | none | — |
| `/simulator` | Standalone Monte Carlo simulator: config, batch runs, playback, charts | client | none | — |

### Auth flows

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/login` | Credentials sign-in; static metadata in `login/layout.js` | client | none | `?callbackUrl=` honored |
| `/register` | Account signup (5-step wizard) | client | none | — |
| `/forgot-password` | Request password-reset email | client | none | — |
| `/reset-password` | Set new password from emailed link | client | none | requires `?token=`; errors without it |
| `/verify-email` | Verify email from emailed link. When the sign-up came from a force's join form, confirming makes the pending membership real, and the page sends the person to `/login?verified=true&callbackUrl=/rescue-forces/<id>&email=` (email prefilled, back to the force) | client | none | requires `?token=`; error state without it |
| `/legal/consent` | Accept ToS + Liability Waiver (`LegalDocument` slugs) | client | logged-in (redirect w/ `returnUrl`) | optional `?returnUrl=` |

### Pets (daily care product)

All `/pets/[id]/*` share the client shell `app/pets/[id]/layout.js` (breadcrumb + identity row + tabs: Overview / Today / Health Book / Care team; the edit and medication-wizard segments render in a "focused mode" with a context bar instead of tabs). The shell mounts `PetProvider` (`app/components/care/PetProvider.js`), which fetches `/api/pets/[id]` once and feeds identity + access to every room. `id` = `Pet.id` (cuid) owned by the session user (or shared via `PetShare` — care-team members browse the same shell since `GET /api/pets/[id]` reads via `requirePetAccess`).

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/pets` | THE pet dashboard (2026-07 care redesign): warm register, Today/Health Book quick chips per card, pending invites, shared-with-me | client | logged-in | — |
| `/pets/new` | **Unreachable**: `next.config.js` 301 → `/care/start` (the one wizard) | n/a | n/a | — |
| `/pets/[id]` | Pet overview tab | client | logged-in (redirect w/ callbackUrl) | `Pet.id` owned/shared |
| `/pets/[id]/edit` | Edit pet profile (weight read-only here; logged in the Health Book) | client | logged-in | `Pet.id` owned |
| `/pets/[id]/health` | Health Book: alert ribbon (medical notes), status band, vaccines, meds record, weight, vet card, unified history | client | logged-in | `Pet.id` owned/shared |
| `/pets/[id]/today` | Today checklist: the ONLY dose-action surface (scheduled + as-needed log/undo/backfill) + care routines | client | logged-in | `Pet.id` owned/shared |
| `/pets/[id]/share` | Care team: caretaker requests, roster, invites, view link (owner manages; caregivers get a read-only note) | client | logged-in | `Pet.id` owned |
| `/pets/[id]/medications/new` | Add/edit a medication (returns to `/health`) | client | logged-in | `Pet.id` owned; `?edit=` = `PetMedication.id` |
| `/pets/[id]/medications` | Redirect stub → `/pets/[id]/health` (management lives in the Book) | server (`redirect()`) | n/a | `Pet.id` |
| `/pets/[id]/care` | Redirect stub → `/pets/[id]/today` | server (`redirect()`) | n/a | `Pet.id` |
| `/pets/view/[token]` | Public read-only care page (share link for vets/sitters) | server wrapper + client | none | `token` = `Pet.publicViewToken` (min 16 chars, `isDeleted: false`) |

### Cases / Missions

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/cases/[caseNumber]` | Canonical public case landing page, and the one place everyone helping with the pet meets (2026-09): back link to the Rescue Force looking for the pet; photo and facts, "Posted by"; I've seen / call / share; **How you can help** (first **HelpIntake** (2026-11): how (on foot / by car / from home / with gear) and when (now 30 min / an hour or more / tonight / the next party), "Give me a job", one job with a brief; on foot or by car the job is "Pick an area to search" and "Show me the areas" opens the search screen on its list of areas (`&action=walk`), because nobody is given an area (founder, 2026-12-22; `job.pick` in `app/lib/jobs.js`), and only an area the owner asked this person to search is named and started here ("I will search it", `/api/mission/[id]/board`); a need is taken or "I am going" is said; someone signed out who picks "on foot" is sent to the search screen's join card (`&action=walk`), which joins them without an account and does not ask again; the brief on the job card is `briefOnPage` (`app/lib/brief.js`): no line about a path being recorded, which is true only in the app; `/api/public/missions/[caseNumber]/job`; a line "Avery is at home, since 2 minutes ago" from the owner panel; then "Search on the map" = Mission Control, with how many people are searching now; it is also the first button at the top of the page for everyone, signed in or not, and in the phone's bottom bar for anyone signed in (a visitor's bottom bar leads with "I've seen {pet}", whose sheet opens the search screen's one-tap sighting, `&action=sighting`); a member's tap on a lost pet in a force's Pets tab lands on the map directly; the force's next search party for the pet with "I am going"; the force's needs for the pet with I will do it / Done; for members, **Add a need** (`app/components/help/AddNeedSheet.js`: ready-made needs from the pet's own places and the nearest shelter, one tap each, or where / when / how many people / a note, or their own); share, check shelters, print a flyer; "Already done"); map; **What happened** (sightings, updates, needs done, went missing / came home; 3 then "Show all"); flyer kit; **Other pets in {force}**; **owner panel** (`OwnerPanel.js`, 2026-11, dark, under the sightings; shown to whoever `/api/public/missions/[caseNumber]` calls the owner (`viewerIsOwner`), by Mission Control's rule: the account the report was filed to, or the owner's key, so a guest owner has it without signing in, 2026-11-16): where they are (Out searching / At home / At a shelter → `/api/mission/[id]/owner`), "Tell everyone helping" (a case update), a better photo and the phone finders call (PATCH `/api/missions/[id]`), **Details that help finders** (the report questionnaire as a checklist, `app/components/report/lost/DetailsHub.js`, same PATCH, one answer at a time; the kit is redrawn a minute after the last change, `app/lib/cascade/redrawLater.js`), the scam note, Mark as reunited. For everyone, **If you see {name}** (`FinderGuide.js`, from `finderGuide` in the public API: the approach line, medication, the reward, what to look for, what the pet comes to, places it may head for). Someone not in the force who taps a need or "I am going" gets the join sheet, and what they tapped goes through once they are in. Data: `/api/public/missions/[caseNumber]` + `.../help` (`app/lib/petRoom.js`). **On a phone** (under md, 2026-11-17, `components/PhoneTop.js`; tablets and computers keep the page above): first screen is the photo (4:3, 200px) with "Lost · 3 days" on it, the name, one line of looks, "Last seen near {the place from the report} · {day and time}" (`placeOnly`, `lastSeenDay`), the newest sighting as one line to the map, then I've seen / Help search (Mission Control) / Share and "Call {first name} {number}" with the whole number; then If you see (`IfYouSee`: the approach line, "More about {name}" for the rest), map, What happened, the flyers folded (`RecoveryKitPanel folded`), other pets. Signed out: no job picker, search card or force needs (signed in keeps How you can help). The owner gets `OwnerTop` (small photo; how long, neighbors alerted (`neighborsAlerted`, sent to the owner alone), sightings, people out now; the newest sighting; Share the link / Open {name}'s search / {name} is home) and then the owner panel, with no finder box, help block, other pets or pinned bar. The pinned bar is one 56px row (`StickyActions compact`) and steps aside for the footer | server wrapper + client | none (owner extras for the account or the owner's key; member details when logged in) | `Case.caseNumber` (e.g. `"CHI-2024-001847"`), or `Case.id` |
| `/mission-control` | **Mission Control: the search for one pet, rebuilt from a blank page on 2026-12-23** (founder: "for the current mission control, I would like you to delete everything we have and start from scratch ... The underlying mechanics and things like that, they can stay, but the interface itself needs to be gone"; what it must do is in `CLAUDE.md`, "Mission Control tells each person what to do"). One screen, for a computer first: a column of words on the left and one map on the right (`Search.js`); under 1024 px the map sits above the column. The column has one place to look, the step to do now, and one yellow button on it. **The owner** (`Owner.js`, whoever `viewer.seesNames`): "Finding {pet}", where the pet was last seen, the facts the steps are worked out from (the report's own answers), then the step to do now with why, the advice engine's words for this pet, "From your report", the published finding behind it with its source, and what the site already made for it (flyers to print, words to copy, shelters' numbers, a directions link); then the steps after it, who is looking and what each did, and "{pet} is home". The steps and their order come from `ownerSteps` in `app/lib/searchSteps.js`: a fresh sighting first, a station, camera or trap that is due a look, getting people looking (one message to copy, `rallyMessage`, whose link is this page), the places the owner named, then the engine's actions and the plan's tasks in the order that suits the animal. Saying a step is done writes a `SearchTask` (or the owner's answer to a sighting). The owner hands out nothing: no control gives a person a task or an area. **A helper** (`Helper.js`, everyone else): "Help find {pet}" with the photo, what to look for, where the pet was last seen and the owner's words on how to approach; "I've seen {pet}" always in reach (a click on the map, when, how sure, a note; `POST /api/public/missions/[caseNumber]/sighting`); then the step to do now from `helperSteps`: their own home first, then searching an area and the other ways to help (flyers, posts, door to door, each with its files and no setting up by the owner), in the order the plan gives for the animal. "Search an area" leads through joining (first name, the tick beside the agreement, the safety rules and the waiver one tap away), "Before you go out", and **the list of every area with who is on it or when it was last searched, from which they pick their own** (`pickList` in `app/lib/searchRecord.js`; nothing is picked for them and the yellow button is there only after the pick); then the area's card with the one sentence of caution (`OWN_DECISION`) and the brief's lines, "I searched it", and a debrief on the card that says thank you. **The map** (`SearchMap.js`) is centered on where the pet was last seen: one large yellow mark there, earlier sightings and the lost point as small marks joined in time order, the areas as outlines with their name and state, ground being searched in yellow and searched ground in a green that fades over 24 hours (`searchStrength`). The base map is grey. Clicking an area opens its record (`AreaRecord.js`: every search, one sentence each); whoever runs the search can put an area down as searched there. **The ground follows the pet** (founder, 2026-12-23: "If they were last seen, why the hell would the circles be ... where they were originally lost?"): once the newest fresh sighting is outside the ground already drawn, four sides are drawn round its circle (`sidesAround`, `ensureZones`), the board sends `focus`, and older ground is marked `earlier` and listed after. The circle, its sizes by species, feet or metres, several people to an area and one to a sighting's circle are as before (`app/lib/searchCircle.js`, `app/lib/searchZones.js`). Not on this screen, though their mechanics are kept: the owner asking a named person to search an area, steering (first, again, widen), messages between the owner and a helper, the paw-print game and Sarama, the dark desk, the GPS walk. Held by `__tests__/mission-control-screen.test.js` and `__tests__/lib/searchSteps.test.js`. Its link back returns to `/cases/…` | server `page.js` with `generateMetadata` (the pet's own preview) + client `Search` | **none**: anyone holding the pet's link sees the ground of the search, the sightings by place and the owner's number, as the pet's page already shows. Ground, not people: how many are on an area is for everyone, and who they are and who reported a sighting go only to the owner and the forces looking for the pet. Setting up tasks is the owner's alone. Starting an area needs a person (a session, or a helper who joined here without an account: `MissionVolunteer`, proven by `x-volunteer-id` + `x-volunteer-key`) and the safety waiver | `?mission=` (or `?caseId=`) = `Case.caseNumber` or `Case.id` |
| `/missions` | Legacy public case browser — **unreachable**: `next.config.js` 301 → `/lost-and-found` | client | none | query filters |
| `/missions/[missionNumber]` | OG permalink (push alerts use it); client immediately redirects → `/cases/…`, the pet's page | server wrapper + redirect client | none | `Case.caseNumber` or `Case.id` (`missionWhere` in `app/lib/shareMetadata.js`) |
| `/missions/[missionNumber]/coordinate` | Deprecated; client redirect → `/missions/[missionNumber]` | client | n/a | `Case.caseNumber` |
| `/missions/report` | Deprecated; server `redirect('/report/new')` | server | n/a | — |
| `/report/new` | Lost-pet report wizard (Apple MapKit location picker; inline account creation via `signIn`). Seven screens (founder, 2026-11-17; `app/components/report/lost/screens.js`): photo; dog or cat and the name; the main colour; when and where (the spot is shown on the map with "Is this where {name} got out?" and one Confirm, never taken from one tap on "Use my location"); how the pet is with people (the search plan and brief follow it); contact (signed in: the phone finders call instead, prefilled from the account and required, since the flyer says to call; 2026-11-16); review with the flyer and a small map of the spot. A signed-in owner with saved pets picks the pet first. Size, the other colours, health and the reward are asked right after posting, first in the checklist below, and the flyer is drawn again once after the answers; a report posted without a size flags `Case.petSize` as a placeholder (`details.sizeUnknown`, `knownSize` in `app/lib/caseDetails.js`) so no flyer prints it. A guest whose browser already has a search open is told so before the first question, with the link to it (`/api/owner/open-search`). The review flyer sets a long name as the printed sheet does (shrunk to 14pt, two lines), never cut to one line. The nine finder questions (collar, microchip, facts, markings, how they got out, what they come to, fears, places, notes) come after posting, one tap each (founder, 2026-11-07: before posting they were too much friction). The shell shows a progress line across the whole report with a count fixed before the first screen ("4 of 7"), one yellow Continue per screen with the skip beside it and no footer on a screen answered by a tap, and the flyer drawn from the answers (`FlyerPreview`) on the review screen only. After posting, the page (`SuccessScreen`, redesigned 2026-11-07, `docs/REPORT_QUESTIONNAIRE.md` §7a) gives the link first, then any found pet reported nearby, then three cards: post it (the share images as the cascade draws them), print the flyer, call the shelters; then the same checklist, saving to the report through the details token from the create response (`app/lib/detailsToken.js`). Answers live in `Case.details` (`app/lib/caseDetails.js`) | client | none | — |
| `/report/found` | Found-pet report wizard, same shell as the lost one (the report drawn as a FOUND card so far); after posting, the link, the lost pets reported nearby (MatchCard) first, then keep them calm, get the chip scanned, share the report | client | none (prefills from session if present) | — |
| `/reports/[id]` | Legacy report permalink; OG tags then client resolves id → `/cases/[caseNumber]` | server wrapper + redirect client | none | `Case.id` (cuid) or `Case.caseNumber` |
| `/p/[code]` | The short link printed on the flyers (2026-11): `reunitepets.org/p/HF27J2` is the domain and the case number's six-character suffix (`app/lib/caseShortLink.js`). A route handler, no page: 302 to `/cases/[caseNumber]` (the open case first when two share a suffix, then the newest), or to `/lost-and-found` for a code nobody has. The QR code beside it on the flyer carries the full case URL | route handler (redirect) | none | suffix of `Case.caseNumber` |
| `/join/[missionId]` | The pet's share link (what the flyer's QR code and "Text the link to neighbors" send). It serves the pet's own link preview and then opens the search screen: `/mission-control?mission=…` (`JoinRedirect.js`), keeping `?action=sighting`. The stranger's two jobs that used to live here (report a sighting, join the search) are the search screen's steps now | server `page.js` with `generateMetadata` + client redirect | none | `Case.id` or `Case.caseNumber` |
| `/sightings/report` | Report a sighting for a case | client | logged-in (redirect) | `?alertId=` = `Case.id` |
| `/database` | Legacy database browser — **unreachable**: 301 → `/lost-and-found` | client | none | — |
| `/found` | Server `redirect('/report/found')` | server | n/a | — |

### Alerts

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/alerts` | Nearby active mission alerts feed (`/api/public/missions`) | client | logged-in (redirect) | — |
| `/alerts/[id]` | Alert permalink (a Case) with details/sightings/updates tabs; OG card for SMS/email links | server wrapper + client (client redirects unauth) | logged-in | `Case.id` or `Case.caseNumber` |
| `/my-alerts` | Manage your own reports: mark found, close | client | logged-in (redirect) | — |

### Rescue Forces

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/rescue-forces` | Directory laid out like `/shelters`: a map of every force's area (town outline from `customBoundary`, thinned in `app/lib/maps/forceArea.js`, or its circle until the outline is looked up: opening the directory or a force page starts a background batch, `app/lib/forceUpkeep.js`, that also gives recent found pets to the forces around them) beside the list (map above it on a phone). Cards show members and the lost pets missing now (count + up to 3 photos; found-pet reports don't count). One town/ZIP search (`TownPicker`; `GET /api/rescue-forces` places the town) and Near me list the forces within 25 mi, the one covering the place first (inside the town line or within a mile of it, `areaCovers`); none gives "No Rescue Force near X yet" + **Start X Rescue Force** in one tap (the create request goes from the card, `app/rescue-forces/startForce.js`; signed out → sign in, waiver not accepted → accept it, and `/rescue-forces/create?…&start=1` starts the force on the way back) | server (`app/lib/forceDirectory.js`) + client `ForceDirectory` / `ForceDirectoryMap` | none | optional `?q=` (homepage deep-link; old `/rescue-forces/search?q=` 308s here) runs the search on arrival |
| `/rescue-forces/create` | Start a Rescue Force: pick the town (`TownPicker`); the API names it "{Town} Rescue Force". The directory sends the town it searched in the URL (`app/rescue-forces/startForce.js`: `?city&state&country&zip&lat&lng`), so nobody types it twice; with `&start=1` (the directory's one-tap Start, and the way back from sign-in or the waiver) the force starts on arrival. Handles the waiver (link to `/legal/consent` with a returnUrl that starts the force after) and an existing force (link to it) | client | logged-in (middleware + client check) | optional `?city=…&start=1` |
| `/rescue-forces/[id]` | A force's page, **Pets** tab. The page is three tabs in the `(tabs)` route group: `layout.js` reads `app/lib/forcePage.js` once per request (React `cache`) and renders `ForceShell`: on a phone the map first (the force's area outlined in yellow with everything outside dimmed, pets as photo pins in their colors, reunited with a check; `ForceMap.js`), then the name, "12 members" (opens `MembersSheet`: what the force is, leaders, members by first name, rules), **Join to help** (signed in: joins in one tap; signed out: `JoinForcePanel` in a sheet, sign-up and join in one form) or **Member** (opens `MemberMenu`: discussion, force chat, and for founders/leaders members, divisions, settings; leave), Share, and the tabs Pets / Needs (open-need count) / Discussion (lock for non-members), `sticky top-16`. Pets: Lost / Found / Reunited filters (reunited off by default; the map follows them), one row per pet (photo, "Lost 18 hours ago", "Near Burnet Rd" (no house number), "2 things needed"; a member's tap on a lost pet opens Mission Control for it, marked with a map icon on the row; anyone else, and a found or reunited pet, opens the pet's page), and "Pet missing near {town}? Report it". On a computer the map sits beside the list. | server (`(tabs)/page.js`, `forceMetadata.js`) + client `ForceShell` / `PetsTab` | none | `RescueForce.id` (cuid, `isDeleted: false`); `?created=true` shows the founder a set-up note |
| `/rescue-forces/[id]/needs` | **Needs** tab (`app/lib/forceNeeds.js`): the force's open `SquadTask`s (not owner-only ones, not for pets no longer missing), most urgent first, with the pet's photo, when asked, who is on it ("Nobody yet, 3 needed", "2 of 4 people"), "Asked by the owner". Members tap **I will do it**, then **Done** or **I can't after all**; a need closes when as many people as it asks for (`peopleNeeded`) have marked it done. **Recent activity** lists finished needs ("Mike finished: …", "You finished: …"). Everyone sees titles; notes are for members; visitors' I will do it opens Join | server (`(tabs)/needs/page.js`) + client `NeedsTab` | none (notes, actions: member) | `RescueForce.id` |
| `/rescue-forces/[id]/discussion` | **Discussion** tab: one feed, like a group (`DiscussionClient`, one column, `max-w-2xl`): what leaders pinned ("Pinned by Sarah C."), search parties **Coming up**, then every post newest first, 20 at a time with "Show older posts". The box at the top (`Composer`) is the post: tap, write, add a photo, post; "About a pet" picks one of the force's pets (a found pet is labeled with its place, so two "Found dog"s tell apart); leaders get **Pin to the top** (that posts an announcement). **Plan a search** (`PlanSearchSheet`) is its own sheet: which pet, when, where to meet, a note. The force's automatic posts about its pets (`app/lib/forceFeed.js`, `SquadPost.kind`: a pet reported LOST or FOUND in its area, a SIGHTING, a pet HOME) are pet cards posted as the force: photo, "Max is missing", "Golden Retriever. Last seen near Zilker Park, 3 days ago", with **Help search** (Mission Control) and **I've seen Max**; a found pet's card offers the report; a sighting is posted as the person who saw the pet with **See on the map**; the card's words come from the pet as it is now, so a card about a pet that is home says so. A member's post is their words and photo with the pet it is about (a chip to the pet's page); a search party shows its date, place and who is going with **I am going** / **I can't go after all**. Under every post: **Helpful**, the latest two comments (older ones a tap away), and the comment box. Non-members get what it is and Join to help (`LockedDiscussion`). `/rescue-forces/[id]/updates` 308s here | server (`(tabs)/discussion/page.js`) + client | member (platform admins may read) | `RescueForce.id` |
| `/rescue-forces/[id]/chat` | Force chat, polled every 8s | server guard + client `ChatClient` | member | `RescueForce.id` |
| `/rescue-forces/[id]/members` | Member list; leaders change role/division and remove; everyone can leave; "Become the leader" on a force with no founder/leader | server guard + client `MembersClient` | member | `RescueForce.id` |
| `/rescue-forces/[id]/settings` | Photo, description, taking new reports (honored by `api/reports/create`), pets, times, equipment | server guard + client `SettingsClient` | founder/leader (`leadersOnly`) | `RescueForce.id` |
| `/rescue-forces/[id]/divisions` | Division list; leaders add/edit/delete and set an area (ZIP centre + radius, `app/lib/zipCenter.js`) | server guard + client `DivisionsClient` | member | `RescueForce.id` |
| `/rescue-forces/[id]/divisions/[divisionId]` | One division: pets matched to its area (`forcePublic` `zoneId`), its members | server | member | `RescueForce.id` + `Division.id` belonging to that force |
| `/rescue-forces/[id]/command-center` | Deprecated; client redirect → `/rescue-forces/[id]` | client | n/a | `RescueForce.id` |
| `/rescue-forces/[id]/mission-control` | Deprecated; client redirect → `/rescue-forces/[id]` | client | n/a | `RescueForce.id` |
| `/divisions/request` | Request a new division for a squad you belong to | client | logged-in (redirect) | — |

### Hub (forum)

Static segment card in `app/hub/layout.js`.

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/hub` | Forum home: categories, stats, who's online (phpBB-style) | client | none | — |
| `/hub/search` | Forum search results | client | none | needs `?q=` (empty otherwise); `?type=` filter |
| `/hub/new` | New thread form | client | logged-in (redirect `/login?redirect=/hub/new`) | optional `?category=` = `ForumCategory.slug` |
| `/hub/c/[slug]` | Category thread listing (`force-dynamic`) | server wrapper + client | none | `ForumCategory.slug` |
| `/hub/thread/[slug]` | Thread view with replies | server wrapper + client | none | `ForumThread.slug` (hidden threads get generic card) |
| `/hub/u/[id]` | Member profile (first name, reputation, posts; noindex) | server wrapper + client | none | `User.id` (= `ForumProfile.userId`) |

### Messaging & notifications

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/messages` | Conversation list (owner ↔ finder matches) | client | logged-in (redirect) | — |
| `/messages/[id]` | Conversation detail: chat, pet comparison, privacy, reunion confirm | client | logged-in (redirect w/ `?redirect=`) | `Conversation.id` where session user is a participant |
| `/notifications` | In-app notification center (`Notification` model) | client | logged-in (redirect) | — |

### Patrol

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/patrol/join` | Become a patrol volunteer: zip + radius map + waiver; inline account creation for guests | client | none | — |
| `/patrol/database` | Client redirect → `/database` (which itself 301s → `/lost-and-found`) | client | n/a | — |

### Dashboard / profile / settings

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/dashboard` | User dashboard: my missing pets first (saved profiles with an open report, and lost reports made with no saved profile), my forces (with pets missing in each area), searches I joined (through a force's assignment, or on the search screen: an area I went out on, or the search I joined from the pet's link signed in, with how many areas I searched), pets missing in my forces' areas ("Help find"), help nearby. Every pet opens its page (`/cases/…`); a missing pet's "Open search" and "Search underway" (a walk being recorded) open Mission Control | client | logged-in (middleware + client) | — |
| `/profile` | User profile view/edit + sign out | client | logged-in (redirect) | — |
| `/settings` | Settings hub with tabs (`force-dynamic`) | client | logged-in (middleware + client) | optional tab query |
| `/settings/accounts` | Linked social accounts (Google/Facebook/Apple) | client | logged-in | — |
| `/settings/integrations` | Manage third-party integrations | client | logged-in | — |
| `/settings/notifications` | Notification preferences | client | logged-in | — |

### Shelter portal

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/my-shelter` (+ `/animals`, `/matches`, `/team`, `/site`) | THE shelter portal: hat-gated immersive takeover with its own sidebar chrome (`PortalShell`), overview stats, roster with intake/status, match review, team seats, public-page editor | **server** layout + pages (`requirePortal`, `force-dynamic`) | shelter hat required (claimer or ACTIVE `ShelterMember`); others redirect to `/shelter/dashboard` | — |
| `/shelter/dashboard` | Pre-portal surface: hat-holders REDIRECT to `/my-shelter`; shows seat-invite accept, application-under-review, or the get-started pitch. All legacy links land here and keep working | **server** (`force-dynamic`) | logged-in (server redirect) | — |
| `/for-shelters` | Public pitch page for free shelter accounts (features, how it works, why free) | server | public | — |
| `/shelter/start` | Shelter onboarding wizard, one decision per step (name, city autocomplete, dedupe pick, kind, role, inline account creation for guests via register `shelterRequest` ride-along); short-circuits to status screens for approved/pending users | server shell + client wizard | public (guests apply without a login wall) | — |
| `/shelter/claim` | Admin-invite accept page (`?token=`, one-time, 7-day expiry; accepting claims + activates the shelter) | server shell + client | logged-in (in-page login prompt with callback) | — |
| `/shelter/request` | REDIRECTS to `/shelter/start` (next.config); the old form is gone. The API `POST/GET /api/shelter/request` remains (wizard backend) | — | — | — |
| `/shelters/[id]` | Public shelter page: about/mission/images/socials (`ShelterProfile`), contact block, adoptable roster animals; only active + claimed shelters; indexed with `generateMetadata` | **server** | public | `id` → `Shelter.id` |
| `/pets/transfer/[token]` | Adoption-handoff accept page (emailed token; accept keyed to invited email) | server shell + client accept | logged-in (401 → in-page login prompt with callback) | `token` → `PetTransfer.token` |

### Rasuwa flood letter tool (2026-08)

| route | purpose | client/server | auth | dynamic params & source |
|---|---|---|---|---|
| `/rasuwa` (aliases `/nepal` + `/action`, next.config redirects; rescueourfamily.org's root and /form REDIRECT to /rasuwa/form, the embedded sign-the-letter page, once that domain is attached to the deployment. Redirects, not rewrites: chrome hides by visible pathname) | Letter tool for families of people missing in the Aug 26, 2026 Rasuwa (Nepal) flood: pick/enter the missing person (57 prefills from the families' Aug 29 letter in `missing-people.json`), enter constituent details, find members of Congress (bundled `congress-directory.json`, refreshed via `scripts/build-congress-directory.js`; district via `/api/rasuwa/district`), generate per-recipient letters + phone script + client-side react-pdf PDF. Deliberately stateless: no DB models, entries never leave the browser (the district lookup address goes to the Census geocoder only). Immersive route (non-pet audience); footer links back to `/` | server layout/page + client tool | public | — |
| `/api/rasuwa/district` | Census geocoder proxy (no CORS upstream): address → `{state, district}`. No logging, no storage; rate-limited in middleware | route handler | public | — |
| `/rasuwa/form` | Sign-the-letter page (embedded Google Form) with context, live signer count, own share card; rescueourfamily.org's default landing | server + client embed | public | — |
| `/rasuwa/letter` (alias `/letter`) | Live mirror of the families' letter Google Doc (ISR 5 min, `jointLetter.js`); the stable address cited in every generated letter | server (ISR) | public | — |
| `/rasuwa/team` (alias `/team`) | Family task force board: pinned updates, needs with atomic "I'll do it" claims, letter coverage wall (letter record × `missing-people.json` + person claims, `?for=<num>` handoff into the wizard), running conversation. Gate: shared code `RASUWA_TEAM_CODE` → HMAC cookie (`teamAuth.js`), typed name, no accounts; 8s single-endpoint poll; noindex; admin remove via `/api/admin/rasuwa-team` | server shell + client board | shared code | — |
| `/api/rasuwa/mp` | Represent (opennorth) proxy: postal code → MP; per-IP + server-wide upstream budget | route handler | public | — |
| `/api/rasuwa/roster-count` | Live signer count (10-min cache) | route handler | public | — |
| `/api/rasuwa/tally` | Anonymous finish-box counters (`RasuwaTally`) | route handler | public | — |
| `/api/rasuwa/letters` | Write-only record of generated letters (`RasuwaLetterRecord`); read via `/api/admin/rasuwa-letters` | route handler | public write | — |
| `/api/rasuwa/team/*` | Board APIs: `join` (code → cookie; durable rate limit), `board` (one read: updates+messages+needs+coverage), `posts`, `needs`, `needs/[id]` (claim/release/done/reopen, conditional updates, 409 carries the row), `people` (person claims) | route handlers | board cookie | — |

### Probably Earth (geo game, 2026-09)

| Route | Purpose | Type | Auth | Data |
|---|---|---|---|---|
| `/geo` | The front door: a turning Natural Earth globe you can spin, one Play button, and a row of four text links (Play with friends, Daily, Rankings, Script). No settings and no choices on the way in - the lobby that asked for imagery, mode, rounds, timer, format and radius was deleted (founder, 2026-09-16) and every mode it carried now lives on `/geo/leaderboard`. Full-screen takeover with its own small header | server layout (static share card) + client page | public | none (localStorage only) |
| `/geo/play?...` | The game. Settings live in the query string (`app/lib/geo/modes.js`), so a link is a whole game and a seed replays the same places. Immersive route; the HUD's X returns to `/geo`. One panorama and one map instance per game | client | public | none |
| `/geo/share?s=<code>` | A finished game as a page: the share code carries every round, so `generateMetadata` and the OG image (`/api/geo/og`) need no database | server | public | none |
| `/geo/script` | The script game's page (docs/GEO.md, "Script"): read a sentence, pin where that language is spoken. Rounds and timer only; every game draws from the one pool, which is never listed or counted | server layout (own share card) + client page | public | none |
| `/geo/script/play?...` | A script game. The answer is a linguistic region rather than a point, so a pin is scored against the language's heartlands and the reveal draws them. No imagery provider and no key, so it never touches the play meter. Immersive route; the X returns to `/geo/script` | client | public | none |
| `/geo/admin/voices?lang=<code>` | Voices (beta): the ElevenLabs voices that read Script rounds aloud. Languages down the left (search; v3, on, voiced, all), one language on the right: its switch, its voices (preview, "Hear it", every sentence with Remake, "Make the rest", on/off, how often, delivery, remove, "How it sounds" reports) and Add a voice (Voice Library by language, My voices, paste an id). `?voice=1` on `/geo/script/play` plays these rounds (docs/GEO.md, "Voices") | client | game admin (the API refuses anyone else) | `GeoVoiceLanguage`, `GeoVoice`, `GeoVoiceClip` |
| `/geo/record?lang=<code>` | Voices (beta): the public reads the Script sentences aloud. Sign in with an email code, agree to the recording terms, pick a language an admin opened, say where you learned it, then one sentence at a time into one big microphone (live level meter; hear the take, keep it or read it again; flag a wrong sentence). Progress per sentence, a finished screen with a link to send other speakers, and delete my recordings. `/record` on the game's own domain (docs/GEO.md, "Recordings from the public") | client, server layout for the preview and fonts | game account (email code) to record; the open languages are public | `GeoVoiceContributor`, `GeoVoiceSet`, `GeoVoiceRecording` |
| `/geo/admin/recordings` | Review what the public recorded: a queue that plays each take (A approve, R + number send back with a reason, S skip, Z undo) with flagged sentences under it; each speaker's language with progress, approve all waiting, and Add to Voices games once every sentence is approved; open or close languages for recording, each with its link | client | game admin (the API refuses anyone else) | `GeoVoiceRecording`, `GeoVoiceSet`, `GeoVoiceLanguage`, `GeoVoice` |
| `/geo/rooms` | Multiplayer room browser: open a room (classic or duel, places, rounds, timer, format, public/private), join by code, public rooms active in the last 20 min. Apple Look Around is the only imagery | client | public | `GeoRoom` (list) |
| `/geo/room/[code]` | A room: join with a name (anonymous player token per room, hashed), lobby, rounds on the server clock, reveal with everyone's pins, duel HP, reactions, standings with rating changes, rematch. Polls `/api/geo/rooms/:code`; `generateMetadata` unfurls the room | server wrapper + client | public | `GeoRoom*` |
| `/geo/leaderboard` | Glicko ladders (classic, duel, ranked solo) with your own row, AND the rest of the game: Ranked, the daily challenge and the weekly cup with their boards (`Contests.js`), then country streak (`OtherModes.js`; one continent and one country were retired 2026-09-23 to keep coverage secret). These were the deleted lobby's, and this is the page that inherited them | client | public | `GeoRating`, `GeoProfile` |
| `/geo/me` | Your profile: name, rating, points, country badges, today's play meter, recent points, and the cosmetics shop (docs/GEO.md, "Points and cosmetics") | client | public (needs the browser's profile) | `GeoProfile`, `GeoBadge`, `GeoLedger`, `GeoUnlock` |

Chrome: the room browser, rankings, profile, script lobby and share pages are ordinary pages under the universal bar with the game's subtabs below it (`app/geo/components/GeoHeader.js`, `sticky top-16`: Play, Script, Rooms, Rankings, Daily, Profile); only `/geo` (exact), `/geo/play`, `/geo/room/` and `/geo/script/play` are immersive (`app/lib/geo/site.js`), each with a way back out. The trailing slash on `/geo/room/` is load-bearing: without it the prefix also swallowed `/geo/rooms`, the LIST of rooms, which then rendered with no navigation at all. A build with `NEXT_PUBLIC_SITE=geo` is the game's own site (no pet chrome, the game's header, non-game paths redirect to the pet site); `GEO_DOMAINS` in `middleware.js` gives the same redirects to a host on the shared deployment (docs/GEO.md, "Hosting on another domain").

### Admin

All: middleware requires JWT + `role === 'ADMIN'` (non-admin gets raw 403 JSON); every page is `'use client'` with its own `useSession` check.

| route | purpose | dynamic params |
|---|---|---|
| `/admin` | Admin dashboard hub | — |
| `/admin/analytics` | Analytics dashboard with charts (hand-rolled `SimpleLineChart`, not recharts) | — |
| `/admin/auto-migrate` | One-click DB migration runner | — |
| `/admin/check-config` | Service config check (Bunny.net etc.) | — |
| `/admin/communities` / `/admin/communities/create` | Legacy `Community` management / creation | — |
| `/admin/divisions` / `/admin/divisions/create` / `/admin/divisions/requests` | Division management, creation (leaflet-draw polygon editor), request review | — |
| `/admin/health` | Platform health/observability dashboard (`page.jsx`) | — |
| `/admin/missions` / `/admin/missions/new` / `/admin/missions/[missionId]` | Case admin list / create / detail editor | `Case.id` (NB: client reads `params.id` though the folder is `[missionId]`) |
| `/admin/pets` / `/admin/pets/[id]` | Pet admin list / detail | `Pet.id` |
| `/admin/prisma` | Regenerate Prisma client button | — |
| `/admin/qa` | QA harness: smoke tests + test-data generation | — |
| `/admin/rescue-forces` / `/admin/rescue-forces/create` | Rescue Force admin list / create | — |
| `/admin/shelters` / `/admin/shelters/requests` | Shelter admin list / claim-request review (`ShelterClaim`) | — |
| `/admin/users` / `/admin/users/[id]` | User admin list / detail | `User.id` |
| `/admin/wipe-squads` | Destructive squad wipe (double confirm + type YES) | — |

### Legal

| route | purpose | client/server | auth |
|---|---|---|---|
| `/legal/terms` | Terms of Service (canonical; `/terms` 301s here) | server (static) | none |
| `/legal/waiver` | The Liability Waiver, readable signed out (rendered from `prisma/legal/liability-waiver.js`, the file boot syncs into the DB). The sign-up checkboxes link here; they linked to `/legal/consent`, which bounces guests to sign-in | server (static) | none |
| `/privacy` | Privacy policy | server (static) | none |

### Legacy communities (all **unreachable**: `next.config.js` 301s `/communities` and `/communities/:path*` → `/rescue-forces`)

| route | purpose | auth | params |
|---|---|---|---|
| `/communities` | Legacy community list | none | — |
| `/communities/[id]` | Legacy community detail/join | none (join needs session) | `Community.id` |
| `/communities/my-requests` | User's community requests | logged-in | — |
| `/communities/request` | Request a new community (`CommunityRequest`) | logged-in | — |

### Route gotchas (screenshots / crawling)

- **Dead-on-arrival via `next.config.js` 301s** (never reachable at their own path): `/missions`, `/database`, `/communities`, `/communities/*`, `/report` → `/report/new`, `/terms` → `/legal/terms`, `/rescue-squads*` → `/rescue-forces*`. Middleware also 301s `petrecovery.org` hosts → `www.reunitepets.org`.
- **In-page redirect stubs** (only a spinner is visible): server `redirect()` (instant): `/found`, `/missions/report`, `/pets/[id]/care`, `/pets/[id]/medications`; client `useEffect` (brief flash): `/patrol/database`, `/rescue-forces/[id]/command-center`, `/rescue-forces/[id]/mission-control`, `/missions/[missionNumber]` (→ `/cases/`), `/missions/[missionNumber]/coordinate`, `/reports/[id]`.
- **Query strings required**: `/mission-control?mission=<Case.caseNumber>`, `/sightings/report?alertId=<Case.id>`, `/reset-password?token=`, `/verify-email?token=`, `/hub/search?q=`, `/rescue-forces?q=`, `/pets/[id]/medications/new?edit=<PetMedication.id>`.
- **Logged out**: most protected client pages render `null`/spinner then bounce to `/login` after hydration; `/shelter/dashboard` redirects server-side; `/admin/*` logged-in-but-not-admin shows **raw 403 JSON** from middleware. Some redirects omit `callbackUrl` (`/alerts`, `/profile`, `/dashboard`); two use nonstandard `?redirect=` (`/hub/new`, `/shelter/request`).
- **Auth hidden behind APIs**: `/mission-control` is open to anyone holding a pet's link (the board and the picture are public reads); the waiver comes when someone asks for an area to search; `/hub/new` bounces only after session resolves.

---

## 5. API Surface

**281 route files** under `frontend/app/api/**` (`route.js`/`route.ts`; the `.ts` files are the newer "Actions Guide" era). 224 files reference NextAuth session auth; 57 do not (public, token-capability, webhook, or dev/simulator routes).

**Auth legend**: `session` = `getServerSession(authOptions)`; `admin` = session + in-handler ADMIN role check (sensitive ones re-read role fresh from DB via `isAdmin()` in `app/lib/authz.js`); `pet-access(L)` = `requirePetAccess(petId, level)` from `app/lib/petOwnership.js` (VIEWER < CAREGIVER < OWNER; strangers get 404, not 403); `token` = capability token in URL; `public` = no auth. Paths relative to `frontend/app/api/`.

### Auth & account

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `auth/[...nextauth]/route.js` | GET, POST | NextAuth handler (`authOptions` from `app/lib/auth.js`; SEC-18 seeded-admin block lives there) | public | user (via authorize) |
| `auth/register/route.js` | POST | Account creation + verification email. Ride-alongs created in the same transaction: `pet` (`/care/start`), `shelterRequest` (`/shelter/start`), `joinForceId` (a force's join form: a PENDING `RescueForceMember`, see §6.5; the email then says which force it finishes joining). An address that already has an account (often one a report made without signing in, with no password the person knows) is sent the set-password link of `/forgot-password` (`app/lib/passwordLink.js`) and answered 409 `EMAIL_HAS_ACCOUNT`, which `/register` shows as "This email already has an account" (2026-11-16; it was a dead-end 400). Nothing from the form is saved, nothing riding along is made, nobody is signed in | public; middleware 5/min + lib rate limit + CAPTCHA route (both dead in middleware — see §7) | user, rescueForce, rescueForceMember |
| `auth/forgot-password/route.js` | POST | Issue password-reset token/email | public, rate-limited | user |
| `auth/reset-password/route.js` | POST | Reset password by token | public, rate-limited | user |
| `auth/verify-email/route.js` | GET, POST | Verify email token / resend. POST also activates pending force memberships and returns `{ forces: [{id, name}], email }` so the page can send the person back to the force; GET (resend) names the pending force in the email | public, rate-limited | user, rescueForceMember, squadActivity |
| `mobile/auth/login/route.js` | POST | **Capacitor mobile login bridge**: validates credentials like the credentials provider, then mints a real NextAuth JWT with `next-auth/jwt.encode` so the native app sends it as the session cookie. Mirrors SEC-18 block ("keep in lockstep" comment) | public; middleware 10/min | user |
| `profile/route.js` | GET, PATCH | Own profile read/update | session | user, rescueForceMember |
| `user/linked-accounts/route.js` | GET, DELETE | OAuth linked accounts | session | account, user |
| `users/[id]/profile/route.js` | GET | Public user profile + stats (first name and last initial); 60 a minute per connection | **public**, rate-limited | user, case, caseSighting |
| `legal/accept/route.js`, `legal/accept-waiver/route.js` | POST | Record ToS/waiver acceptance | session | legalDocument, user |
| `legal/documents/route.js`, `legal/documents/[slug]/route.js` | GET | Serve legal docs | public | legalDocument |

### Pets & medications

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `pets/route.js` | GET, POST | List my/shared pets; create pet | session | pet, petShare, user |
| `pets/[id]/route.js` | GET, PATCH, DELETE | Pet detail / edit / soft-delete | GET: pet-access(VIEWER) returning `{pet, access}`; PATCH/DELETE: owner | pet, case, user |
| `pets/[id]/medications/route.js` | GET, POST | List (+35-day dose history) / add medication | pet-access(VIEWER/CAREGIVER) | petMedication (+ medicationAudit lib) |
| `pets/[id]/medications/[medId]/route.js` | PATCH, DELETE | Edit / soft-delete medication | pet-access | petMedication |
| `pets/[id]/medications/[medId]/doses/route.js` | POST, DELETE | Log / undo a dose | pet-access(CAREGIVER) | medicationDose, petMedication |
| `pets/[id]/medications/export/route.js` | GET | Export medication history | pet-access | petMedication, medicationAuditLog |
| `pets/[id]/vaccinations/route.js` | GET, POST, DELETE | Vaccination records | pet-access | petVaccination |
| `pets/[id]/weights/route.js` | GET, POST, DELETE | Weight tracking | pet-access | petWeightEntry |
| `pets/[id]/share-link/route.js` | GET, POST, DELETE | Manage the public care-view token link (POST = enable/rotate via `crypto.randomBytes(24).toString('base64url')`) | pet-access(OWNER) | pet |
| `pets/[id]/shares/route.js` | GET, POST | List/invite caregivers/viewers | pet-access(OWNER) | petShare, user |
| `pets/[id]/shares/[shareId]/route.js` | PATCH, DELETE | Change share role / revoke | session | petShare, user |
| `pets/view/[token]/route.js` | GET | **Public read-only pet care view** (no account); no contact info, no pet id; owner first name only | token (≥16 chars), rate-limited | pet, petMedication, petVaccination, petWeightEntry |
| `pets/view/[token]/request/route.js` | POST | Token holder requests linked access (inline account creation; resulting `PetShare` is REQUESTED, zero access until owner approves) | token, rate-limited | pet, petShare, user |

### Cases / Missions

**`missions/*` (case CRUD + coordination):**

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `missions/route.js` | GET, POST | List reports: the asker's own. Only staff (role read from the database) may list everyone's; `myOnly=false` from anyone else is ignored (2026-11-12, it used to list every report with its contact details). POST deprecated | session | case |
| `missions/[missionId]/route.js` | GET, PATCH, DELETE | Case detail / delete. GET is the whole report with the owner's contact details: the owner or staff only (403 for anyone else, 2026-11-12; the public page reads `public/missions/[caseNumber]`). PATCH (owner or ADMIN, 2026-11): the photo (`petPhotoUrl`, https only), `petDescription` (≤1000) or `ownerPhone` (≥10 digits), nothing else; the last-seen place has its own route | session | case, user |
| `missions/[missionId]/assign-coordinator/route.js` | POST | Assign coordinator | session | case |
| `missions/[missionId]/assign-squad/route.js` | GET, POST, DELETE | Squad assignment CRUD. GET lists the forces on a pet without `acceptedById` | session | case, caseAssignment, rescueForce |
| `missions/[missionId]/assignments/route.js` | GET, POST | The forces assigned to one pet and who in them is on it. GET: the owner, an active member of a force looking for the pet, or staff (`mayKnowThePeople`, `app/lib/missionControl/guard.js`); people are first names, no account ids. Until 2026-11-12 it took no sign-in and filtered by nothing. POST reads a name its address does not have and fails | GET owner/force/staff; POST session | case, caseAssignment, rescueForce(+Member) |
| `missions/[missionId]/chat/route.js` | GET, POST | The older case chat; nothing calls it (talk goes through `mission/[missionId]/message`). Read and write: owner, an active member of a force looking for the pet, or staff (`mayKnowThePeople`, `app/lib/missionControl/guard.js`). A writer is a first name and `mine`, never an account id; a message is text of 500 at most, 12 a minute; a pet with no force has no chat here (it used to make a hidden force from any account's request) | owner/force/staff | case, caseAssignment, squadActivity |
| `missions/[missionId]/coordinate/route.js` | GET | Coordination overview | session | case |
| `missions/[missionId]/coverage/route.js` | GET | Walked paths from sessions. Owner, force or staff (`mayKnowThePeople`); a walker is a number and a first name, never an account id, full name or picture | owner/force/staff | case, searchSession, user |
| `missions/[missionId]/matches/route.js` | GET, POST | Shelter-intake match candidates | session | case, shelterMatch |
| `missions/[missionId]/notes/route.js` | POST, GET | Case notes. POST is an update, what the owner tells everyone helping (the pet's page and every helper's card show it): text only, without what is not text (`app/lib/searchText.js`), 1,000 characters at most, 20 a minute per connection; a failure answers with a sentence, never the server's own error text GET: the owner and staff see each author in full; a helper reading the notes gets a first name and `mine`, no account id (starting a walk makes any account a helper). | session; POST by the owner, staff or someone assigned to the pet | case, caseUpdate |
| `missions/[missionId]/pois/route.js` | GET | Nearby POIs/shelters | session | case, shelter |
| `missions/[missionId]/search-areas/route.js` | POST, GET | The older search-area route; nothing calls it. GET: owner, force or staff (`mayKnowThePeople`), first names only, the pet looked up with `missionWhere`. POST is switched off (410): it read a name its address does not have, so an area from any account landed on the first search in the table | GET owner/force/staff | case, caseAssignment, searchArea |
| `missions/[missionId]/share/route.js` | POST | Record a share + notify owner | session | case, notification, shareEvent |
| `missions/[missionId]/share-stats/route.js` | GET | Share counts | **public** | case, shareEvent |
| `missions/[missionId]/sightings/route.js` | GET, POST | The older sightings route. GET: owner, force or staff (`mayKnowThePeople`), 200 at most, reporter by first name, no `reportedById` or `witnessKeyHash`. POST is switched off (410): a sighting is sent from the pet's own page (`public/missions/[caseNumber]/sighting`) | GET owner/force/staff | case, caseSighting |
| `missions/[missionId]/status/route.js` | POST | Change case status; REUNITED also posts "Max is home" in every force's Discussion (`app/lib/forceFeed.js`). REUNITED or CLOSED_OTHER ends the search (`app/lib/searchEnd.js`): one bell notice (CASE_UPDATE) to every account that helped (the search's roster, whoever sent a sighting, a force assignment's participants) and to the members of the forces looking, never the owner or whoever made the change; every visit still open is closed with outcome ENDED, and the thank-you screen counts everyone who went out on an area | session | case, caseAssignment, squadPost, searchZoneVisit, missionVolunteer, searchZone, caseSighting, caseParticipant, rescueForceMember, notification |
| `missions/[missionId]/tasks/route.js` | GET, POST | Case squad-tasks. GET: owner, force or staff (`mayKnowThePeople`), people by first name, no account ids (it took no sign-in until 2026-11-12). POST: owner, staff or a leader of the force | GET owner/force/staff; POST session | case, caseUpdate, rescueForceMember, squadTask |
| `missions/bulk/route.js` | POST | Bulk case operations | session | case |
| `missions/my-feed/route.js` | GET | Feed from my squads' assigned cases; the owner is a first name. Nothing calls it | session | caseAssignment, rescueForceMember |
| `missions/my-missions/route.js` | GET | The asker's own reports and the ones they help with. The owner's email, phone and full name are sent for the asker's own reports only; for anyone else's the owner is a first name (2026-11-12). Nothing calls it | session | case |
| `missions/priority/route.js` | GET, POST | Priority scoring | session | case |

**`mission/*` (Mission Control command center — note singular vs plural namespace split):**

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `mission/[missionId]/route.js` | GET, POST | The older mission state, and ACTIVATE / PAUSE / RESUME. Nothing on the site calls it (the search screen reads `picture` and `board`). The state holds the home address and where helpers are; pausing pushes its reason to helpers' phones. Until 2026-11-12 the state went to any account, and PAUSE and RESUME took no check and acted on whatever mission id the request named. Now the pet is the one the address names, an id in the request is not used, a reason is one line of 200 characters, and 10 changes a minute per connection | **the owner and staff only** (`app/lib/missionControl/guard.js`; a Rescue Force role is not enough, for the reason `app/lib/searcher.js` gives) | case, missionControl via `app/lib/missionControl/*` |
| `mission/[missionId]/command/route.js` | GET, POST | The older command center (view with helper positions, broadcast, zones, traps, ending a search). Owner or staff only (`ownsPet`/`isStaff`, `app/lib/missionControl/guard.js`): a command role in a force is not enough (`app/lib/searcher.js`). Known actions only, 20 a minute, a broadcast is one line of 300; a zone, helper or trap must be on this search. Nothing calls it | session + owner/staff | missionControl, missionZone, missionVolunteer, missionTrap |
| (same route, GET) | | **What the map shows on the ground: nothing, since 2026-12-22.** Until then `app/lib/searchHazards.js` read main roads, rail lines and water from OpenStreetMap once per search and the card that gave someone an area named them (founder rule of 2026-11-12). The founder took that out: "us telling them stay off roadways and shit, we can't do that, reliably. We can't tell them all the obstacles they need to avoid. They need to look at the map, and they need to know to be safe after making their decision." The file, its fetch and the `hazards` field of an area are gone; `SearchGrid.hazards*` and `SearchZone.hazards` stay in the schema, unread, so `prisma db push` has no column with data to drop. Held by `__tests__/lib/chooseGround.test.js` | | SearchGrid, SearchZone (columns no longer read) |
| (board route, the search record) | GET, PATCH | **Every search of an area is kept, and fades** (founder, 2026-11-13: "You can mark an area as searched but never know when it was searched etc? does it not fade over time? ... A real search and rescue team would find this superficial and comical"). A helper's search is a `SearchZoneVisit` with outcome SEARCHED, timed from taking the area to saying so; ground put down from the desk is one with outcome MARKED and no start. PATCH `action: 'debrief'` (`covered`: ALL, MOST or PART, and `note`) puts the helper's debrief on their own last search of the area: the phone asks it on the card that says thank you. GET sends each area its `history` (last six: `at`, `minutes`, `covered`, `marked`; `by` and `note` only where names go). The screen works out `searchStrength` from it (`app/lib/searchRecord.js`): each search fades to nothing over 24 hours and counts for less when short or partial. The map is shaded by it and says the age under each area's name, and the area's record lists its searches. The estimate is never shown as a number | as the board | SearchZoneVisit |
| (board route, the trail) | GET | (Since 2026-12-23 the board still sends `trail`, and nothing on the rebuilt screen draws it: Sarama, her lines, the paw-print cards and the dark desk were deleted with the interface. What follows describes what was there.) **Sarama guides, and helping is a game** (founder, 2026-11-13: "our mascot Sarama, beautifully guiding everyone. This has to feel like a fun game and drive engagement, not feel like a chore"). The board sends `trail`: the team's paw prints and how many helpers left them, and the reader's own count and rank, worked out from the record of searches (`app/lib/trail.js`: 3 for an area searched, 1 for its debrief; Scout, Tracker, Trail lead). Counts only, no names. Sarama (`app/mission-control/components/Sarama.js`, her lines in `lib/sarama.js`) is on the helper's cards: she greets, hands over an area, and cheers one searched while the prints land; the card also carries the goal everyone shares, "Keep the map green: N of M areas searched in the last 12 hours". She is drawn in five poses (`lib/saramaArt.js`: sit, ask, point, sniff, cheer; founder, 2026-11-13: "You can redraw her using claude design and make dynamic images"), and her tail, eyes and lamp move unless the device asks for less motion. On the desk she is not drawn: the desk is a control room (`mc-console` in `app/globals.css`: near-black neutral ground, hairline edges, small corners, satellite map first, thin lines, the case number and coordinates in the top bar; founder, 2026-11-13: "feels cartoonish ... does not scream professional S&R interface mission control"), and her next step is said there in words. No speed rewards and no board of who has the most | as the board | SearchZoneVisit |
| `mission/[missionId]/plan/route.js` | GET, POST, PATCH | **The plan follows the animal, and the search has tasks of its own** (founder, 2026-11-13: "put yourselves in the shoes of the complex S&R team"). `app/lib/searchPlan.js` says, from the species and the temperament the report already asks, which tasks other than searching ground come first and why: a scared, shy or snappy dog (and one nobody described) is flyers, calls, a feeding station, a camera and a trap with few people on foot; a friendly dog is flyers, door to door and calls; a cat is the nearest yards first. Tasks are `SearchTask` rows of the search itself (`app/lib/searchTasks.js`), so an owner with no Rescue Force can run them; force needs stay `SquadTask`. GET sends the plan, the task kinds in its order and the tasks set up. POST sets one up (kind, place, note). PATCH keeps one: `checked` (a station, a camera or a trap, which the desk says is due a look after 24 hours, a trap after 4), `done`, `drop`. The desk's Tasks tab (`desktop/Tasks.js`) reads and writes through the screen's one sender **A task comes with what the site already made** (founder, 2026-11-13: "Door to door people need to give the flyer, no? Why are we acting as though all these assets cannot assist in the mission control"): GET sends each kind its `gear` from the pet's recovery kit (`app/lib/searchKit.js` reads it, `gearFor` in `searchPlan.js` maps it): the poster and tear-off flyer on Flyers, the half sheets on Door to door, the share pictures, post words and local groups on Posts online (a kind added with this), the nearest shelters by phone on Shelters and vets. Each kind also carries `where` (what its place is called, empty for calls) and `shared`. The board sends everyone `ways`: the open Flyers, Posts and Door to door tasks with their place and gear, no id, name or note, and never a station, camera or trap; the helper's first card lists them under "also asks for" | read: whoever runs the search and a force looking for the pet; write: whoever runs it | SearchTask |
| `mission/[missionId]/trained/route.js` | POST | Someone has read "Before you go out", the short training shown after they agree to the waiver. Stamps `WaiverAcceptance.trainedAt` for whoever the request proves they are. Nothing refuses a search without it | a helper of this search, rate limited | WaiverAcceptance |
| `mission/[missionId]/own/route.js` | GET | **The owner's link** from the email sent after a report made without an account: `?k=` is swapped for the key's cookie and the answer is a 303 to Mission Control at the site's own address. A wrong or old key sets nothing and is answered the same way. No referrer carries the key on and no cache keeps the answer | public, rate limited (10 a minute) | case |
| `mission/[missionId]/board/route.js` | GET, PATCH | **The search board, in areas of ground** (2026-11-12; it was streets until the founder pointed out that a pet does not keep to them). `unit: area`. `circle` is the circle round where the pet was lost (centre, `inner`/`edge`/`wide`, `radius`, `widened`); `areas` is that circle cut into the middle, four sides, eight outer areas once it is widened, and a small circle round each of the newest three sightings of the last three days (`app/lib/searchCircle.js` is the geometry, `app/lib/searchZones.js` the rows). Each area: `name`, `reach` ("150 m to 400 m west of where Max was lost"; for a search in the US "500 to 1,300 ft west of where Max was lost"), `landmarks` (the two streets with the most length in it), `outline` for the map, `minutes` for one person, `status` (derived on every read: `IN_PROGRESS` with anyone on it, else `NEEDS_REVISIT`, `SEARCHED` or `UNSEARCHED`), `searchCount`, `on` (how many people are on it now), `coming` (how many were freshly asked), `priority` (worked out on every read: a fresh sighting's circle 10, the side the pet was seen in 9 to 10, the middle 8, a side 6, an outer area 3, and 11 where the owner sent people there first), `first`, `again` (searched and put up for another look, which stays true while someone is on it), `marked`, `mine`. The areas are made on the first read and need no map server; streets are still fetched (`ensureStreets`), without the read waiting for them, to name each area's landmarks and to send `around`, the named streets near the search (names and lines only), which is how a sighting is called by its corner. Nobody is sent to walk a street. Several people can be on one area and nothing is "taken". The exception is a sighting's circle (`ring: 3`): one person goes to a sighting, never a group, so while someone is there, was freshly asked to go, or the owner set off for it, it is `full` for everyone else and a claim answers 409 `TAKEN`, which the person's list of areas says so that they pick another (someone the owner asked to go is not kept out by the owner having set off: the ask is the owner's own word). Who goes is read and written under a database lock (`oneAtATime`, a read-committed transaction holding an advisory lock on the area), so two people asking in the same moment cannot both be written down; an ask to go is made under the same lock. PATCH `{unit: area, id, action: claim\|release\|searched}`: start an area (whatever else this person was on is given back: one area at a time), stop, or "I searched it" (one more search of the area is counted); waiver for claim and searched. Someone not heard from for two hours, or longer on a large area (`heldFor`: always half an hour past the point the desk is told they have been out a long time, `outLongAfter`), is no longer counted as on it (`LAPSED`). That is the site's guess from the clock, so for half a day (`LATE_MS`) the area stays `mine` on that person's own screen, and their "I searched it" or "I am stopping" is still taken. A late "I searched it" is counted and dated when the site last counted them there, and it undoes nothing done on the area since: a later search stays the last one, another look the owner asked for since still stands, and the owner putting the area down as searched settles the visit (`PUT_DOWN`) so one search is not counted twice. PATCH `{unit: area, id, action: first\|normal\|walked\|again}` and `{unit: area, action: againAll\|widen}` are steering from the desk (`ZONE_STEER_ACTIONS`): `first` puts the area at the top of the list helpers pick from, before anything the search orders by itself (a searched area asked for first becomes due another look, and it returns to its place once it is searched), `normal` takes that back, `walked` puts an area down as searched for someone who searched it without the site (`searchedById: 'm:<userId>'`, said as "put down" and never counted as a person out looking; a searched area is put up for another look before it can be counted again), `again` and `againAll` put one searched area, or every searched area nobody is on, up for another look, and `widen` adds the outer ring (kept as `SearchGrid.widenedAt`; nothing widens by itself). For whoever runs the search only (`searcher.leads`: the owner; no role in a Rescue Force is enough), 403 `NOT_ALLOWED` otherwise, no waiver. PATCH `{unit: area, id, action: ask, person, note?}` and `{action: unask, person}` are the same person asking one named helper to search an area and taking that back (`person` is a handle from the roster, never an id; refused before the person is looked for); PATCH `{action: cannot}` is the asked person turning it down, which tells the desk in the button's own words. An ask is a row for that person (asked, seen, started) and keeps the area from nobody; one ask to a person at a time, and one person asked to go to a sighting at a time. An ask to go ends when someone else goes there, or when the circle leaves the board (the witness took the sighting back, or newer sightings took its place). GET also carries `people`, the roster (`app/lib/searchTeam.js`), for the owner and the forces looking (the note on an ask only to the owner), and each area's people as its viewer may know them: `on` and `coming` for everyone, `askedOfMe` with the note for the person asked, `who` and `asked` by first name and handle where names go. Reading the board marks nothing as seen. A body that is not an object, or an id that is not a short piece of text, is a 400. **The order areas are listed in** for someone picking their own (nobody is given one, 2026-12-22) is one function (`rankAreas`), read by the phone, the desk and the job picker on the pet's page (`openAreas`): the area this person was asked to search; ground the owner asked for first, whoever is already on it, until it is searched; ground that needs a search (`needsSearch`: never searched, or up for another look, and someone being on it does not change that) with nobody on it or on the way, most urgent first and the nearest on a tie; such ground with people already on it, fewest first; then ground searched longest ago. `counts` is the circle's own areas, searched at least once. `unit: street\|block` in a PATCH is still answered by the older board (`app/lib/searchBoard.js`), so a screen left open from before the change can stop or finish the street it holds; an ask is always for an area, and GET never sends streets or squares again | GET public, rate limited. PATCH: session, or a helper without an account by `x-volunteer-id` + `x-volunteer-key` (`app/lib/searcher.js`) | case, searchGrid, searchZone, searchZoneVisit, searchStreet (names), caseSighting, missionVolunteer, notification |
| `mission/[missionId]/picture/route.js` | GET | **The picture of a search** for the search screen (`app/lib/searchPicture.js`): the pet, where and when it was lost (the street, never the house number), the owner's first name and number, each sighting by place with what the owner did about it (`ownerSeenAt`, `ownerGoingAt`, `etaMinutes`), how many people are out (on a street now, or finished one in the last half hour), whether a Rescue Force is looking (`forces`), what the owner told everyone helping (`updates`: the newest ten case updates the owner's own account wrote by hand, text and time; a line another account wrote, or one other code writes into the same table such as "New sighting reported near {address as typed}", is not sent, because the screen shows each as the owner's own word), and, once the search is closed, how much ground was covered. `viewer.leads` says whether this person runs the search from the desk (the owner). For someone on the search it also carries `words` (what was written to them and what they wrote back, each with whether their screen has shown it; reading the picture marks nothing as seen) and `asked` (the street they were asked to walk), and for the owner `talk` (every message, people by handle). It carries nothing that asks anyone to hold back. For the owner alone each sighting also carries `sentAt` (when it reached them), which the owner's card uses to lead with a sighting they have not opened. A sighting whose witness took it back on 2026-11-11 (`witnessState` NOT_THE_PET) is left out; every other one, with no state, is read. Never a helper's name, number or position. Who reported a sighting and what they wrote go only to the owner and the forces; how many neighbors were alerted goes only to the owner | public; `RateLimitPresets.SEARCH_READ` (180 a minute per address, and the board has the same allowance of its own: a whole search party is often behind one address, and the screen polls the picture every 10 to 30 seconds and the board every 30; the owner's desk reads both every 5 while the search is open, someone on the search reads the picture every 10, and a read that comes back unchanged sets nothing, so the map is not redrawn). The viewer is read from the session or the volunteer headers | case, caseSighting, caseAssignment, searchStreet, searchGrid, searchMessage, alert |
| `mission/[missionId]/message/route.js` | POST `{ text, to? }` | **A word through the search screen** (`app/lib/searchTalk.js`, 2026-11-12). PATCH `{ words?: [id], ask?: true }` is a phone saying it has shown a word written to its helper, or the area they were asked to search: that, and nothing else, is what the desk reads as "seen", and a person can mark only what is their own. A found pet has no search, so the route answers 404 for one. With `to` (a handle from the board's roster) whoever runs the search writes to that helper: it shows on their card with a line to answer in, and someone with an account also hears it in their bell and by push. Without `to`, someone on the search (joined from the link, is on an area or has searched one, or is in a force that is looking) writes back to the people running it. 400 characters; what is not text is taken out of a message, an ask's note and a first name, and the joiners that hold an emoji or a word together are kept, so a black cat stays one (`app/lib/searchText.js`); 30 an hour per person per search, 120 an hour from all of a search's helpers together before a helper the owner has not yet written to or asked is refused (joining takes no account, so one person's limit is not a limit on someone who joins many times), and the owner's bell and phone ring for at most 12 an hour from such helpers. Someone the owner has written to or asked is held to their own limit only, so a flood from strangers cannot shut them out. The owner may send 200 an hour. Read through the picture (`words`, `talk`), never by anyone else. What the owner tells everyone is a case update (`missions/[missionId]/notes`), which the pet's page shows too | session, or a helper without an account by the volunteer headers. `to` needs `searcher.leads` (403, checked before the person is looked for); 20 a minute per address | case, searchMessage, searchStreet, missionVolunteer, notification |
| `mission/[missionId]/answer/route.js` | POST `{ sightingId, action: seen\|going, etaMinutes? }` | **The owner's answer to a sighting**, shown back to the witness ("Avery has seen it", "Avery is on the way, about 7 minutes away") and, for `going`, on everyone's top line. `seen` is sent when the owner's screen opens a fresh sighting, `going` when the owner opens directions (a second `going` adds the minutes where the phone gave a reading). Nothing here asks a helper to hold back: the `hold` and `release` actions of 2026-11-11 were removed the next day | the owner only. Joining a force takes one tap, so a force member answering in the owner's name is refused (403) | case, caseSighting |
| `mission/[missionId]/close/route.ts` | POST, GET | Close mission with outcome | session | case, user |
| `mission/[missionId]/flyers/route.ts` | GET, POST | Flyer-posting tracking (verified actions). Read and write: owner, an active member of a force looking for the pet, or staff (`mayKnowThePeople`, `app/lib/missionControl/guard.js`). A poster is a first name; a new marker is a place on the globe, a one-line note of 300 at most and an https picture address or none, 10 a minute | session + owner/force/staff | case, flyerPosting, user |
| `mission/[missionId]/flyers/generate/route.ts` | POST | Generate a flyer carrying the owner's phone and email (lib/flyerGenerator). Owner or staff only (2026-11-12) | session + owner/staff | case |
| (the recovery kit's flyers and share images) | lib, not a route | What a reported pet actually gets (`app/lib/cascade/actions/flyers.js`, `social.js`, drawn by `render/flyers/Flyer.jsx` with react-pdf and `render/social/Card.jsx` with satori), redesigned 2026-11 from the Claude Design canvas "Lost Pet Flyers": LOST DOG in flash on navy, the photo, the phone huge, then the name, LOOK FOR, IF YOU SEE, last seen with the map, the QR code. Three PDFs (Letter with tear tabs, two half sheets, 11×17 poster) and three PNGs (square, story, link preview). The layout rules live in `render/flyers/plan.js`: every block has a set height except the photo, which takes the room left; a wide photo (w/h ≥ 1.2) gets the full-width frame, a tall or square one a column beside the facts; the photo is cut to the frame's exact shape around the pet (`render/photo.js`, sharp's attention crop finds the focal point) so it is never matted and never a void. Tested in `__tests__/lib/flyer-layout.test.js` | cascade | caseAsset |
| `mission/[missionId]/owner/route.js` | GET, POST | Owner presence/updates. Every action is the owner's alone, checked in `app/lib/missionControl/ownerHub.js`; call mode (the owner's voice to every helper's phone) had no such check until 2026-11-12. The owner's key to the search counts as the owner here too (2026-11-16), as in `searcherFor`, so a guest owner's status on the pet's page saves | session or the owner's key, and the pet's owner | missionControl |
| `mission/[missionId]/points/route.ts` | GET | Mission points summary. Owner, force or staff (`mayKnowThePeople`); rows are first names and `isCurrentUser`, no account ids; `limit` 1 to 50 | session + owner/force/staff | case, user, verifiedAction |
| `mission/[missionId]/points/leaderboard/route.js` | GET | Mission leaderboard. Owner, force or staff (`mayKnowThePeople`); rows are first names and `mine`, no account ids | session + owner/force/staff | user, verifiedAction |
| `mission/[missionId]/search/route.js` | POST, GET | Live search sessions + GPS location pings. A ping, mark, end or cancel finds the walk as the asker's own for this pet (`{ id, userId, missionId }`), never by its id alone. Ending a walk by its id works since 2026-11-12 (it asked for a relation the schema does not have) | session | case, caseParticipant, locationPing, searchSession, user |
| `mission/[missionId]/shelters/route.ts` | GET, POST | Shelter-contact checklist. Read and write: owner, an active member of a force looking for the pet, or staff (`mayKnowThePeople`, `app/lib/missionControl/guard.js`). Whoever called is a first name. A new shelter is short lines of text, a phone that is a number, an email by its shape, one of SHELTER/VET/ANIMAL_CONTROL and a place on the globe; 20 a minute (any account could add one to any pet until 2026-11-12) | session + owner/force/staff | case, shelterContact |
| `mission/[missionId]/shelters/[shelterId]/route.ts` | GET, POST | One shelter and the calls made to it. Owner, force or staff (`mayKnowThePeople`). Logging a call: the outcome and the staff answer are the schema's own values, the note is text of 500 at most, 20 a minute. The `email` action is switched off (410): it sent mail from the site with text from any account | session + owner/force/staff | case, shelterContact, user |
| `mission/[missionId]/sighting/route.js` | GET, POST | The older sighting route (a sighting on the search screen goes through `public/missions/[id]/sighting`; nothing on the site calls this one). GET lists exact places, notes and reporters' names. REPORT and CONFIRM_PERIMETER are what a helper does as themselves; a report is recorded at MEDIUM at most, so it starts no containment (which pushes "stop moving" to every helper, and the search no longer tells a helper to stop). VERIFY and STAND_DOWN change the search for everyone. Until 2026-11-12 the list went to anyone, a volunteer id was taken on trust, any account could verify any search's sighting, and STAND_DOWN took no sign-in and pushed whatever reason it was given | GET: the owner and the forces looking (`seesNames`). REPORT, CONFIRM_PERIMETER: the helper the request proves. VERIFY, STAND_DOWN: the owner and staff, on a sighting of this pet's own. 12 writes a minute per connection | case, missionControl, missionSighting |
| `mission/[missionId]/stream/route.js` | GET | **SSE stream** of live mission updates. What the search screen's routes send on it is ids, states and places, never a name. Its first message no longer carries the mission row's id (2026-11-12): the older pause action used to act on any mission id it was sent, and this is where one could be learned | session (any account) | missionControl + in-memory `app/lib/sse/missionStream` |
| `mission/[missionId]/tasks/route.js`, `.../tasks/[taskId]/route.js` | GET; GET, POST | Task list; verify/complete task. The list: owner, force or staff (`mayKnowThePeople`), people by first name and `mine`, no account ids | session | squadTask, flyerPosting, searchSession, taskParticipant, case, user |
| `mission/[missionId]/tips/route.ts`, `.../tips/[tipId]/route.ts` | GET, POST; POST, DELETE | Mascot (Sarama) tips per mission. Making the tips again (POST) is for the owner, the forces looking and staff, 6 a minute | session | mascotTip, case, user |
| `mission/[missionId]/volunteer/route.js` | POST, PATCH | Join/update mission volunteering. `JOIN` is how a helper joins a search from the share link with a first name and the safety tick, with no account (the search screen's join card); it is limited to 30 joins in ten minutes per address (2026-11-12), since everyone who joins is listed on the owner's desk and can write to them. Everything else (CHECK_IN, CHECK_OUT, SIGNAL, FLAG_RESOURCES, and PATCH for where a helper is) is something a helper does as themselves: it takes the helper the request proves, and an id written in the request is not used (2026-11-12; before, anyone who learned a volunteer's id could check them out, move them on the map or raise "needs backup" in their name). A signal is one of four, 6 in ten minutes per connection; the rest 30 a minute; a place 60 a minute | none for `JOIN` (rate limited); every other action: the volunteer headers, or the signed-in person's own row on this search (`ownVolunteerId` in `app/lib/missionControl/guard.js`) | case, missionControl, missionVolunteer |

**`assignments/*`, `search/*`, `tasks/*`:**

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `assignments/[id]/messages/route.js` | GET, POST | Assignment chat. GET: owner, an active member of a force looking for the pet, or staff (`assignmentDoor`, `app/lib/missionControl/guard.js`); a writer is a first name and `mine`; 200 a page at most (it took no sign-in until 2026-11-12). POST: participant or force leader; text of 1,000 at most, kind CHAT or (leaders) ANNOUNCEMENT only, https pictures, 12 a minute | GET owner/force/staff; POST session | caseAssignment, squadMessage |
| `assignments/[id]/participants/route.js` | GET, POST, DELETE | Assignment participants. GET: owner, an active member of a force looking for the pet, or staff (`assignmentDoor`, `app/lib/missionControl/guard.js`); first names; where a helper is goes to the owner and staff only (it took no sign-in until 2026-11-12) | GET owner/force/staff; POST/DELETE session | caseAssignment, caseParticipant, rescueForceMember, user |
| `assignments/[id]/search-areas/route.js` | GET, POST | Search areas per assignment. GET: owner, an active member of a force looking for the pet, or staff (`assignmentDoor`, `app/lib/missionControl/guard.js`); first names. POST: participant; a shape of 20,000 characters at most, an acreage above 0 and up to 500, a note of 600, 10 a minute | GET owner/force/staff; POST session | searchArea, rescueForce(+Member), caseParticipant |
| `assignments/[id]/sessions/route.js`, `.../[sessionId]/route.js` | GET, POST; GET, PATCH | Search-session tracking. GETs: owner, an active member of a force looking for the pet, or staff (`assignmentDoor`, `app/lib/missionControl/guard.js`); a walker is a first name; where a walker is goes to the walker, the owner and staff. One walk is found on the assignment the address names, never by its id alone | GETs owner/force/staff; POST/PATCH session | searchSession, caseParticipant, caseUpdate |
| `assignments/[id]/sightings/route.js` | GET, POST | Sightings within an assignment. GET: owner, an active member of a force looking for the pet, or staff (`assignmentDoor`, `app/lib/missionControl/guard.js`); first names. POST: participant; a place on the globe, a time not in the future, a whole number 1 to 10, an address of 200 and a note of 600, https pictures; 40 an hour per assignment and the owner emailed about the first 8 (`app/lib/sightingLimits.js`); what was typed is escaped in the email; only an open search is marked and announced | GET owner/force/staff; POST session | petSpotting, squadMessage, case, caseAssignment |
| `search/[caseId]/field/route.js` | GET, POST | Field-ops (lib/volunteer) | session | (lib) |
| `search/[caseId]/grid/route.js` | GET, POST | Grid search assignments | session | (lib) |
| `search/[caseId]/live/route.js` | GET | Live-ops dashboard poll (positions/stats). Owner or staff (`userHasCaseAuthority`). Its library asks for a field the schema does not have, so it answers 500 for those let in; nothing calls it | session + owner/staff | `app/lib/volunteer/liveOps` |
| `tasks/definitions/route.js` | GET | Static task catalog | public | none |
| `tasks/[id]/route.js` | GET, PATCH, DELETE | Squad-task CRUD | session | squadTask, caseUpdate, rescueForceMember |
| `tasks/[id]/claim/route.js`, `tasks/[id]/complete/route.js` | POST | Claim / complete a task | session | squadTask, squadActivity, rescueForceMember |
| `tasks/log/route.js` | POST | Log task action | session | caseUpdate |

**Report intake, follows, misc case:**

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `legal/accept-waiver/route.js` | POST | **The liability waiver, agreed to by an account** (founder, 2026-11-12: "We need to find a stronger way to remove any liability"). The text is `prisma/legal/liability-waiver.js` (v2.0.0, synced into the database at boot); the version in force is `app/lib/waiverVersion.js`. An acceptance counts only when it is of that version (`waiverIsCurrent`, read by `app/lib/searcher.js` and `app/lib/waiver.js`), so a new version asks everyone again at the next thing that takes them out searching; someone already on an area can still say they searched it. Each agreement, here and in the no-account join (`mission/[id]/volunteer`), writes a `WaiverAcceptance` row: who, which version, what the screen said it showed, the 18-or-older tick, address, browser, time. A screen that showed an older version is refused (409 `WAIVER_CHANGED`). The join card carries the tick, the rules and the waiver one tap away, and the button; it does not print the release (founder, 2026-11-13: "If you put too many warnings you are putting the idea in people's heads"). Then it shows the training card (`searchTraining`, `Training` in `steps/Helper.js`), which is never called optional and is not enforced by the server. Not reviewed by a lawyer | signed in | User, WaiverAcceptance |
| `reports/create/route.js` | POST | **Main lost-pet report intake** — anonymous allowed: creates a user account (bcrypt temp password + verification email); CAPTCHA middleware route; `maxDuration=30` for base64 images. **Not in bulk** (founder, 2026-11-12: "one lost pet per person & more security"): someone not signed in may have one search open at a time, counted by the account the report would be filed to (refused without naming the pet) and by the browser that made the last one (which is told which, and sent to it); someone signed in may have three; a search that is closed, or ran past its date unclosed, does not count. An address that is not signed in can send 6 reports an hour and 15 a day on top of the per-minute limit. An account made here is confirmed only by the link in its email, like any other. **The owner's key** (`app/lib/ownerKey.js`): a report made without signing in mints a random key for that one search; only its hash is kept (`Case.ownerKeyHash`, `ownerKeyAt`, good for sixty days); the reporting browser keeps it in an HttpOnly, SameSite=Lax cookie (`rp_owner_<case id>`, beside `rp_made_<case id>`, which says this browser made the report), and the emailed link carries the same key. `searcherFor` reads it, so whoever holds it is the owner of that search and of nothing else on the account, and the two older owner routes the search screen uses (`missions/[id]/notes` to tell everyone, `missions/[id]/status` to mark the pet home) take it when nobody is signed in. The report is assigned to every force that covers it: inside its town outline or within 1 mile of it (`areaCovers`), or, for a force whose outline is not looked up yet, within its circle plus 1 mile; no covering force → a force is set up for the town and its outline looked up in the background. The covering forces' members get a bell notification ("Max is missing near …", `alertForceMembers`), once each and never the reporter | session-optional | case, user, alert, rescueForce, caseAssignment, squadPost |
| `owner/open-search/route.js` | GET | The lost-pet search this browser made and still has open (`openSearchesMadeHere` in `app/lib/ownerKey.js`, the rule the guest limit above counts): `{ open: { caseNumber, petName, url } }` or `{ open: null }`. `/report/new` asks before its first question and tells a guest who has one, with the link to it, instead of refusing at Post (2026-11-16). Reads only this browser's own keys; signed in → `{ open: null }` | public, no-store | case |
| `reports/found-pet/route.js` | POST | Found-pet intake + auto-matching (`lib/matching`), also creates accounts for anon finders. The report goes to every force covering where the pet was found (the same outline-plus-a-mile rule as lost reports, `routeFoundReport` in `app/lib/forceCoverage.js`), with a post in each force's Discussion, and those forces' members get a bell notification ("A dog was found near …"). Found reports used to reach no force | session-optional | case, pet, alert, patrolProfile, user, userProfile, caseAssignment, squadPost, notification |
| `reports/found/route.js` | POST | Authenticated found report | session | case, user |
| `reports/[id]/route.js` | GET | Report detail | session | case |
| `reports/dashboard/route.js` | GET, POST | Reporting dashboards (`app/lib/reporting`) | session | (lib) |
| `follow/route.js` | GET, POST, DELETE | Follow/unfollow a case | session | case, caseFollow |
| `success-stories/route.js` | GET, POST | Reunion stories | GET public-ish, POST session | case, successStory |
| `database/route.js` | GET | Public searchable lost/found database | session-optional | case |
| `dashboard/route.js` | GET | User dashboard aggregate; `forcePets` = live LOST cases assigned to the person's active forces (minus their own and searches they are on), `squads[].activeMissions` = live count per force | session | case, caseAssignment, caseSighting, missionControl, searchSession, user |
| `activity/feed/route.js` | GET | Personalized activity feed | session | case, caseFollow, caseSighting, caseUpdate, rescueForceMember, squadActivity, userProfile |

### Sightings & anonymous match relay

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `sightings/route.js` | POST | The older sighting route, switched off (410). Its first write named a field the Sighting table does not have, so it failed every time. `/sightings/report` now opens the working form (`/mission-control?mission=...&action=sighting`) | - | - |
| `relay/[token]/route.js` | POST, GET | **Anonymous finder↔owner relay thread**; hard privacy contract — no phone/email/exact coords below MUTUAL_OPTIN | capability token, rate-limited | matchConnection |
| `relay/[token]/messages/route.js` | POST | Send relay message | token, rate-limited | matchConnection, relayMessage |
| `location/nearby-cases/route.js` | GET | Nearby cases (geofence lib) | session | (lib) |
| `location/update/route.js` | POST | Update user location → geofence alert triggers | session | (lib geofence) |

### Rescue Forces (née RescueSquad)

`rescue-forces/route.js` — GET (town/ZIP search: forces within `radius` miles, plus `searchLocation.latitude/longitude`, the point it measured from; session-optional), POST (create; session). All `[id]` sub-routes are session + membership/leader checks via `rescueForceMember` unless noted. Models predominantly rescueForce, rescueForceMember, squadActivity, squadTask, squadPost, squadMembership, caseAssignment.

| Route | Methods | Purpose |
|---|---|---|
| `rescue-forces/[id]/route.js` | GET, PATCH | Force detail / settings |
| `.../join`, `.../leave`, `.../toggle-duty`, `.../claim-leadership` | POST | Membership lifecycle, on/off duty (legacy `Availability`), claim leaderless squad |
| `.../duty/route.js` | POST `{ hours }` | **On duty** (2026-11, `app/lib/duty.js`): the member says they are around for `hours` (default 12, max 24, 0 = off), stored as `RescueForceMember.onDutyUntil` and expiring by itself. On-duty members get the push when a force's pet is seen, a block frees up or a need is added (`app/lib/wake.js` `wakeForces`); everyone gets the bell, and everyone gets the push for a search party. The switch is in the force page header (`DutySwitch.js`), with "N on duty" |
| `.../members/route.js`, `.../members/[memberId]/route.js` | GET; PATCH, DELETE | Roster; role change / remove (writes eventLog) |
| `.../active-missions`, `.../available-missions`, `.../nearby-missions` | GET | Mission feeds for the squad. `active-missions` (members only) sends what a pet's own page says plus who is on it by first name: never the owner's contact details, account ids or the questionnaire (2026-11-12)
| `.../live-missions/route.js` | GET | Active Mission Control ops for squad cases — **no auth check** (public) |
| `.../missions/[missionId]/help/route.js` | POST, DELETE | Volunteer for / withdraw from a squad mission |
| `.../activities`, `.../announcements` | GET; GET, POST | Activity feed; announcements (squadActivity) |
| `.../broadcast/route.js` | POST | Broadcast to squad (missionBroadcast, squadMembership) |
| `.../chat/route.js` | GET, POST | Squad chat |
| `.../posts/route.js`, `.../posts/[postId]/comments`, `.../posts/[postId]/vote`, `.../comments/[commentId]/vote` | GET/POST | The Discussion: posts, comments, "Helpful" votes (squadPost, squadPostComment, squadPostVote, squadCommentVote). Posts GET (members, 20 at a time, `hasMore`) filters by `topic`, `caseId`, `before`, and `upcoming=1` (search parties to come, soonest first), and returns each post's `topic`, `pet`, `eventAt`/`eventPlace`, `goingCount`/`goingNames`/`iAmGoing`. POST takes `topic`, `caseId` (a case assigned to the force) and, for SEARCH_PARTY, `eventAt` (not past) and `eventPlace`, checked in `app/lib/forceDiscussion.js` |
| `.../posts/[postId]/going/route.js` | POST `{ going }` | "I am going" to a search party post, or not after all (squadPostGoing); members only; none after the party is over |
| `.../requests/route.js`, `.../requests/[requestId]/help/route.js` | POST; POST, DELETE, PATCH | Help-request tasks (squadTask) |
| `.../tasks/route.js` | GET, POST | Squad tasks |
| `.../needs/route.js` | GET, POST | GET: open needs + recent finished ones, as the Needs tab shows them (`app/lib/forceNeeds.js`); public, notes and the caller's place for members only. POST (members): add a need for one of the force's pets (`createNeed`): `{ caseId, kind: area \| doors \| flyers \| shelter \| other, placeId?, shelterId?, when, people 1-20, title? (other), note? (140), anyway? }`; the title is written from the place (never a house number), phone and house numbers are refused in words, and a need the pet already has answers 409 with `duplicate` |
| `.../needs/options/route.js` | GET `?caseId=` | The Add a need sheet's choices (`app/lib/needOptions.js`): the pet's places (last seen, latest sightings, no house numbers), shelters within 30 miles, ready-made needs (each saying if the pet already has it), the times. Members only |
| `.../needs/[needId]/route.js` | POST `{ action: 'take' \| 'drop' \| 'done' }` | Take a need (TaskParticipant ACTIVE; refused when `peopleNeeded` are already on it), give it back (LEFT; the last one out reopens it), mark it done (COMPLETED; closes the need at `peopleNeeded` done, writes a `NEED_DONE` squadActivity). Members only |
| `.../photo/route.js` | POST | Squad photo upload |
| `.../hub/route.js` | GET | Aggregated squad hub dashboard |
| `.../divisions/route.js`, `.../divisions/[divisionId]/route.js` | GET, POST; GET, PATCH, DELETE | Division CRUD within a force |
| `.../divisions/[divisionId]/members/route.js`, `.../members/[memberId]/route.js` | GET, POST; DELETE | Division rosters (squadMembership) |
| `.../divisions/[divisionId]/missions/route.js` | GET | Division mission list — **no auth check** |
| `.../my-division/route.js` | PATCH, GET | My division membership |
| `squads/[squadId]/leadership/route.js` | GET, POST | **Legacy "squads" naming** — leadership dashboard actions (approve/reject joins, roles, divisions, broadcast) via `app/lib/volunteer/leadership`; session |

### Divisions, communities (legacy), cities

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `divisions/request/route.js` | POST, GET | Request creation of a division | session | divisionRequest, division, rescueForce(+Member) |
| `communities/route.js`, `communities/[id]/route.js`, `.../members` | GET | Legacy community directory/detail/members (pages redirect but API remains) | session | community, communityMember |
| `communities/[id]/join`, `communities/[id]/leave` | POST | Join/leave community | session | community, communityMember, user |
| `communities/request/route.js`, `communities/requests/route.js`, `communities/requests/[id]/route.js` | POST; GET; GET | Community creation requests | session, rate-limited | communityRequest, community, user |
| `cities/request/route.js` | POST, GET | Request a new city | session, rate-limited | cityRequest |
| `cities/suggest/route.js` | GET | City autocomplete from bundled JSON (`app/lib/*cities.json`) | public | none |

### Hub / forum (`Forum*` models)

| Route | Methods | Purpose | Auth |
|---|---|---|---|
| `hub/categories/route.js` | GET | Category list + counts | public |
| `hub/threads/route.js` | GET, POST | Thread list / create | GET public, POST session |
| `hub/threads/[slug]/route.js` | GET, PATCH | Thread + posts / edit-lock-pin | GET public, PATCH session/mod |
| `hub/posts/route.js` | POST | Reply (forumPost, mentions → forumNotification) | session |
| `hub/posts/[id]/route.js` | PATCH | Edit/moderate a post (forumModAction) | session/mod |
| `hub/posts/[id]/reactions/route.js` | POST, DELETE | React/unreact (forumReaction) | session |
| `hub/bookmarks/route.js` | GET, POST, DELETE | Thread bookmarks (forumBookmark) | session |
| `hub/mod/route.js` | POST, GET | Moderation actions/log (forumModAction) | session + mod |
| `hub/online/route.js` | GET, POST | Presence heartbeat (forumProfile.lastSeen) | GET public, POST session |
| `hub/profile/[id]/route.js` | GET | Forum profile + badges (badge, userBadge, shelterProfile) | public |
| `hub/search/route.js` | GET | Search threads/posts | **public** |
| `hub/stats/route.js` | GET | Forum-wide stats | public |

### Messages (DMs)

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `conversations/route.js` | POST, GET | Start conversation / list mine | session | conversation, directMessage, case, user |
| `conversations/[id]/route.js` | GET, PATCH | Thread detail / archive-read state | session (participant) | conversation, directMessage |
| `conversations/[id]/messages/route.js` | POST, GET | Send / paginate messages | session, lib rate-limited | conversation, directMessage |

### Alerts, notifications, push, SMS, email

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `notifications/route.js` | GET, POST | In-app notifications list/create | session | notification, user |
| `notifications/[id]/route.js` | PATCH, DELETE | Mark read / delete | session | notification |
| `notifications/read-all/route.js` | POST | Mark all read | session | notification |
| `notifications/send/route.js` | POST | Targeted web-push fan-out to mission/squad audiences | session + `authz.js`: `targetUserIds` staff only, a force by its leaders (`userIsSquadLeader`), a pet's helpers by the owner or staff (`userHasCaseAuthority`, which no longer counts a command role in a force) | pushSubscription, missionControl, squadMembership, rescueForceMember, case |
| `notifications/subscribe/route.js` | POST, DELETE | Web-push subscription mgmt | session | pushSubscription |
| `push/subscribe/route.js` | GET, POST, DELETE | Push subscription (alt namespace) | session | pushSubscription |
| `push/unsubscribe/route.js` | POST | Unsubscribe | session | — |
| `push/send/route.js` | POST | Send push (templates) | admin | pushSubscription, pushNotificationLog |
| `push/vapid-key/route.js` | GET | Public VAPID key | public | none |
| `realtime/notifications/route.js` | GET | **SSE** per-user notification stream (in-memory `app/lib/sse/notifications`) | session | — |
| `sms/send/route.js` | POST | Send SMS via Twilio (templates) | admin | smsLog |
| `sms/send-verification/route.js` | POST | Send phone-verification code | session | (lib) |
| `sms/verify/route.js` | POST, PUT | Verify code / confirm | session | phoneVerification |
| `sms/preferences/route.js` | GET, PATCH | SMS prefs | session | smsPreference |
| `user/sms-preferences/route.js` | GET, PUT, DELETE | SMS prefs + phone unlink (alt namespace) | session | smsPreference, phoneVerification |
| `email/preferences/route.js` | GET, PATCH | Email prefs | session | emailPreference |
| `user/email-preferences/route.js` | GET, PUT | Email prefs (alt namespace) | session | emailPreference |
| `unsubscribe/[token]/route.js` | GET, POST | One-click email unsubscribe | token, public | emailPreference |

### Webhooks (inbound, signature-verified)

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `webhooks/resend/route.ts` | POST, GET | Resend email events (delivered/opened/bounced…) feeding the verified-actions pipeline (`lib/actions/verificationService`); GET = health check | Svix-style HMAC-SHA256 over `svix-id.svix-timestamp.body` with `RESEND_WEBHOOK_SECRET` — **verification skipped with a warn if secret unset** | shelterContact, shelterContactAttempt, verifiedAction |
| `webhooks/twilio/route.js` | POST | Twilio delivery status + inbound replies incl. STOP opt-out | `twilio.validateRequest` signature — **skipped if `TWILIO_AUTH_TOKEN`/`TWILIO_WEBHOOK_URL` unconfigured** | smsLog, smsPreference |

### Admin

All under middleware `ADMIN_ROUTES` gate (`/api/admin` requires ADMIN JWT via `getToken`) plus a staff check in every handler (enforced by `__tests__/admin-routes-check-staff.test.js`); the dangerous ones re-check role fresh from DB (`isAdmin()` in `authz.js`, per the SEC-18 stale-JWT rationale).

| Route | Methods | Purpose | Models |
|---|---|---|---|
| `admin/users/route.js`, `admin/users/[id]/route.js` | GET; GET, PATCH, DELETE | User management (role/level edits, delete w/ eventLog) | user, eventLog |
| `admin/pets/route.js`, `admin/pets/[id]/route.js` | GET, DELETE; GET | Pet oversight | pet, case, user |
| `admin/rescue-forces/route.js`, `admin/rescue-forces/[id]/route.js` | GET; DELETE | Force oversight / delete | rescueForce, division, caseAssignment |
| `admin/divisions/route.js`, `admin/divisions/[id]/route.js` | GET, POST; PATCH, DELETE | Division admin | division, rescueForce(+Member) |
| `admin/divisions/requests/route.js`, `.../approve/[requestId]`, `.../reject/[requestId]` | GET; POST; POST | Division request queue | divisionRequest, user |
| `admin/communities/create/route.js`, `admin/communities/requests/*` | POST; GET, POST(approve/reject) | Legacy community admin | community, communityRequest, communityMember |
| `admin/shelters/route.js`, `admin/shelters/[id]/route.js` | GET, DELETE; DELETE, GET, PATCH | Shelter records admin | shelter, cityCache |
| `admin/shelters/approve/route.js`, `.../invite/route.js`, `.../requests/route.js`, `.../sync/route.js` | POST; POST; GET; POST | Shelter claim approval / invites / sync | shelter, shelterClaim, shelterProfile, user |
| `admin/analytics/route.js`, `admin/analytics/export/route.js` | GET | Admin analytics + CSV export | (lib) |
| `admin/health/summary`, `admin/health/metrics`, `admin/health/errors`, `admin/health/errors/[eventType]/[errorCode]/samples` | GET | Ops health dashboards over eventLog | eventLog, user, case, rescueForce |
| `admin/health/test-email/route.js`, `admin/health/test-geocode/route.js` | POST | Fire test email / geocode probe | — |
| `admin/moderation/route.js` | GET, POST | Moderation queue/actions (also admits MODERATOR) | user (+ lib moderation) |
| `admin/report-log/route.js` | GET | Report intake log | case, user |
| `admin/bulk/route.js` | POST | Bulk data operations (middleware 5/min) | case, pet, user, eventLog, searchArea, rescueForceMember |
| `admin/migrate/route.js` | POST | **Runs raw DDL** (`$executeRawUnsafe ALTER TABLE …`) for emergency migrations — fresh-DB admin check | (raw SQL) |
| `admin/prisma-generate/route.js` | POST | Trigger prisma generate on the server | — |
| `admin/check-config/route.js` | GET | Env/config status incl. Bunny.net credential prefixes — fresh-DB admin check | — |
| `admin/cleanup-sessions/route.js` | GET | Force-complete stuck search sessions (manual maintenance; no cron secret — GET with admin session) | searchSession |
| `admin/seed-welcome/route.js` | POST | Seed welcome content | rescueForce, squadActivity, user |
| `admin/wipe-squads/route.js` | POST | Destructive squad data wipe | rescueForce(+Member), division, caseAssignment, caseParticipant |
| `admin/qa/log-test/route.js` | POST | Admin QA harness event logging (`qa.*` eventLog types) | (lib logging) |

### Shelters & places

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `shelter/request/route.js` | POST, GET | Shelter claim/verification request | session | shelter, shelterClaim, shelterProfile, user |
| `shelters/search/route.js` | GET | DB shelter search. A website is sent as an http(s) address or null (`safeWebUrl`) | public | shelter |
| `shelters/animals/route.js` | GET | Proxy search of **Petfinder / RescueGroups** animals; 10 a minute per connection, page and limit clamped (each request asks up to three outside services on this site's keys) | **public**, rate-limited | (external via `app/lib/shelterApi`) |
| `shelters/fetch/route.js` | POST, GET | Import shelters from **Apple MapKit / Petfinder** into DB | ADMIN (in-handler check) | shelter |
| `shelters/enrich/route.js` | POST | Save a shelter's phone, website and hours. Staff only, by the role the database has (it took no sign-in until 2026-11-12, and one request could change every shelter). Ids are text; only a number a phone can dial, an http(s) address (`app/lib/safeUrl.js`) and hours of 2,000 at most are kept; 100 shelters a call, 5 calls a minute. Nothing calls it | session + staff | shelter |
| `shelters/match/route.js` | GET | Match a case against shelter intakes | session | case |
| `places/search/route.ts` | GET, POST | Place search: DB city-cache (60-day) → Apple Maps Server API → OSM Overpass fallback | session | cache via `app/lib/maps/shelterCacheService` |

### Uploads

| Route | Methods | Purpose | Auth |
|---|---|---|---|
| `upload/route.js` | POST, DELETE | Image upload to **Bunny.net Storage/CDN** (contexts: pet/sighting/chat); DELETE checks ownership via case/pet or admin | session + lib rate limit |

### AI

| Route | Methods | Purpose | Auth | Notes |
|---|---|---|---|---|
| `sarama/route.js` | POST | **"Sarama" AI guide** — Anthropic Claude Haiku (`claude-haiku-4-5`) chat wizard walking users through lost-pet report creation (quick replies, `[WIZARD_COMPLETE]` protocol) | **public**; needs `ANTHROPIC_API_KEY` | no DB |
| `ai/analyze-pet/route.js` | POST | Claude Haiku **vision** analysis of pet photo (species/color/size/breed) | **public by design** (finder funnel): SSRF guard (imageUrl must be on own Bunny CDN allowlist), Redis-backed rate limit + global spend cap, size/media-type caps, output clamped to Prisma enums | no DB |
| `ai/parse-medication/route.js` | POST | AI parse of medication label/instructions | session, rate-limited | no DB |
| `ai/match/route.js` | POST | AI lost↔shelter-intake matching | session | case, shelterIntake |
| `ai/recognize/route.js` | POST | Image recognition | session | — |
| `ai/route-plan/route.js` | POST | AI search-route planning | session | case, caseAssignment |

### Analytics, gamification & points

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `analytics/route.ts` | GET | Platform outcome analytics (Actions Guide Phase 6) | session | case, caseOutcome, flyerPosting, searchSession, shelterContact, verifiedAction |
| `analytics/dashboard/route.js`, `analytics/cohorts/route.js`, `analytics/export/route.js`, `analytics/prediction/route.js` | GET | Dashboards / cohorts / export / recovery prediction | session (admin-ish) | case, dailyStats, eventLog, user, rescueForce |
| `analytics/track/route.js` | POST | Client event ingest | session | analyticsEvent, dailyStats |
| `gamification/achievements/route.js` | GET, POST | Achievements list/award | session | user, userAchievement |
| `users/me/points/route.ts`, `users/me/points/history/route.ts` | GET | Verified-action points balance / history | session | verifiedAction, dailyPointsLog, user |
| `volunteers/leaderboard/route.js` | GET | Volunteer leaderboard | **public** | user, rescueForce |

### Payments, insurance, partners

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `payments/donate/route.js` | POST, GET | **Stripe** donation checkout session (`app/lib/payments/stripe`), $1–$10k | session-optional | donation, case |
| `payments/reward/route.js` | POST, PUT, GET | Reward escrow lifecycle | session | rewardEscrow, case, user |
| `payments/subscription/route.js` | GET, POST, DELETE | Premium subscription | session | subscription |
| `insurance/claims/route.js` | GET, POST | Insurance claim helpers (mock providers in `app/lib/insurance/claims`) | session | (lib only) |
| `partners/microchip/route.js`, `partners/vets/route.js` | GET, POST | Microchip registry / vet partner lookups (lib) | session | (lib) |

### Volunteers, patrol, emergency

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `volunteer/join/route.js` | POST, GET | One-tap join for someone signed in, as themselves; a device id, name or phone in the request is not used (it took no sign-in and made guest accounts until 2026-11-12); 6 a minute. Nothing calls it | session | (lib quickJoin) |
| `volunteer/engagement/route.js`, `volunteer/impact/route.js` | GET, POST | Engagement / impact stats | session | (lib) |
| `volunteers/certifications/route.js` | GET, POST, PUT | Certifications | session | volunteerCertification, user |
| `volunteers/schedule/route.js` | GET, POST, PUT | Shift scheduling | session | volunteerShift, shiftSignup, volunteerCertification, rescueForceMember |
| `volunteers/training/route.js` | GET, POST | Training progress | session | trainingProgress, volunteerCertification |
| `patrol/join/route.js` | POST, GET | Dog-walker patrol signup — **zod-validated** (`PatrolSignupSchema`) | session | patrolProfile, lostReport, user, userProfile |
| `patrol/settings/route.js` | PATCH | Patrol prefs — **zod-validated** | session | patrolProfile, user |
| `patrol/database/route.js` | GET | Patrol lost-report list | session | lostReport, user |
| `emergency/route.js` | GET, POST | Disaster-mode activation/dashboard | session | emergencyEvent, user |
| `emergency/evacuation/route.js` | GET, POST | Pet evacuation registry | session | petEvacuation |

### Geo & mapping

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `geocode/route.js` | GET | Proxy to OSM **Nominatim** (forward + reverse) to avoid CORS | public; middleware 10/min | none |
| `geo/config/route.js` | GET | Probably Earth: which providers are set up, the Google browser key (public by design, referrer-locked), daily seed, country list. Never a server key | public; middleware 30/min | none |
| `geo/round/route.js` | POST | Runs the play meter first (docs/GEO.md: free Google rounds per day, prepaid rounds, ceilings, speed, site budget; 429 with a code on refusal), then draws seeded candidate points per mode, probes the free Street View metadata endpoint server-side (official outdoor imagery only), returns a panorama id + AES-GCM sealed answer token; Apple rounds return candidate coordinates to try in the browser. Charged only once imagery was found | public; middleware 40/min | `GeoUsage`, `GeoProfile` |
| `geo/guess/route.js` | POST | Opens the sealed token, scores the guess (`5000 e^(-10d/size)`) or judges the country for streaks, reveals the answer | public; middleware 60/min | none |
| `geo/og/route.js` | GET | 1200x630 share-card PNG from a share code (satori + resvg, bundled fonts); falls back to the logo | public; middleware 30/min | none |
| `geo/rooms/route.js` | GET, POST | Public rooms / open a room (rate-limited in-route); returns the host's player token | public; middleware 180/min (whole prefix) | `GeoRoom`, `GeoRoomPlayer` |
| `geo/rooms/[code]/route.js` | GET, POST | Room state for the `x-geo-player` token (spectator without) / `join`, `start`, `locate` (Apple rooms: which offered place has imagery), `guess`, `next`, `react`, `leave`, `rematch`. Every call ticks the room's clock; transitions are version-claimed | public | `GeoRoom*` |
| `geo/auth/request/route.js` | POST | Ask for a sign-in link. Answers identically whether or not the address has an account, so it cannot be used to enumerate people; the token is stored only as a SHA-256 | public; middleware 5/min | `GeoLoginToken` |
| `geo/auth/verify/route.js` | GET | Follow the link: burns it, creates or finds the `GeoAccount`, binds this browser's profile to it, sets the sealed session cookie, redirects to `/geo/me` | public; middleware 20/min | `GeoAccount`, `GeoLoginToken`, `GeoProfile` |
| `geo/auth/signout/route.js` | POST | Clears the game's two cookies. The browser keeps its play token, so signing out leaves you playing anonymously | public; middleware 60/min | none |
| `geo/auth/me/route.js` | GET | The signed-in email or nothing. Creates nothing | public; middleware 60/min | none |
| `geo/script/round/route.js` | POST | One round of the script game: a sentence from the server-only corpus, the writing system to render it in, and an AES-GCM sealed token naming the language. No provider, no key, no meter: a text round has no marginal cost. With `voice` (beta) it draws from the languages with a voice switched on and sends only the token and a clip count | public; middleware 90/min | `GeoVoiceLanguage` (voice only) |
| `geo/script/guess/route.js` | POST | Opens the sealed token and scores the pin against the language's heartland regions rather than a country, then reveals every region it is spoken in so the map can draw them. Unranked: no points, no daily board | public; middleware 120/min | none |
| `geo/script/report/route.js` | POST | "Something wrong?" from the Script answer screen: kind (area, hint, language, other), an optional note and the pin. The language and text come from the round's sealed token; the same person's repeat within a day is stored once (docs/GEO.md, "Players can say an answer is wrong") | public; middleware 10/min | `GeoScriptReport` |
| `geo/admin/reports/route.js` | GET, POST | Open Script reports piled up by language and kind, biggest first, with the latest notes; POST closes a pile | game admin (`requireAdmin`); middleware 120/min | `GeoScriptReport` |
| `geo/voice/clip/route.js` | GET | Voices (beta): one sentence of a round as MP3, named by the round's sealed token and the sentence's index, read by the voice sealed into the token (refused once that voice is off). Made by ElevenLabs v3 on first request and stored; later requests play the copy (docs/GEO.md, "Voices") | public; middleware 240/min | `GeoVoice`, `GeoVoiceClip` |
| `geo/admin/voices/route.js` | GET, POST | Voices settings behind `/geo/admin/voices`: every Script language with its switch, voice counts and clips, whether the key is set and the day's characters against the cap; `?language=` gives one language's voices, which sentences each has made, and open "How it sounds" reports per voice. POST actions: `language` (switch), `add` (account voice, pasted id, or a Voice Library voice saved to My Voices first), `update` (on/off, weight, delivery), `remove` (voice and its clips) | game admin (`requireAdmin`); middleware 120/min | `GeoVoiceLanguage`, `GeoVoice`, `GeoVoiceClip`, `GeoScriptReport` |
| `geo/admin/voices/clip/route.js` | GET, POST | One of a language's sentences in one of its voices: GET plays it (making it first if needed), POST makes it without sending audio ("Make the rest"), or with `remake` throws the stored take away and makes a new one | game admin (`requireAdmin`); middleware 120/min | `GeoVoice`, `GeoVoiceClip` |
| `geo/admin/voices/browse/route.js` | GET | Voices to add: ElevenLabs' Voice Library (by language, search, gender, page) or the account's own voices; says why when ElevenLabs refuses or no key is set | game admin (`requireAdmin`); middleware 120/min | none |
| `geo/record/route.js` | GET, POST | The open languages (no account needed) and the signed-in person's progress in each; POST `join` (name, terms), `start` (language, where learned), `flag` (a sentence is wrong), `delete` (my recordings, one language or all) | open languages public; the rest a game account; middleware 120/min (prefix) | `GeoVoiceLanguage`, `GeoVoiceContributor`, `GeoVoiceSet`, `GeoVoiceRecording`, `GeoVoice` |
| `geo/record/set/route.js` | GET | The studio: every sentence of one language and where the signed-in person's take of each stands | game account | `GeoVoiceSet`, `GeoVoiceRecording` |
| `geo/record/take/route.js` | POST, GET | POST keeps a take (the body is the audio; type, size, length and a daily cap checked; replaces an earlier take and goes back to waiting); GET plays one of your own takes | game account | `GeoVoiceRecording` |
| `geo/admin/recordings/route.js` | GET, POST | `view=queue` (waiting takes and flagged sentences), `speakers` (each person's language with progress and whether they are a voice), `languages` (open or closed, counts); POST `review` (approve, reject with a reason, reopen, dismiss a flag), `approveSet`, `addVoice` (a fully approved set becomes a recorded `GeoVoice`), `open` | game admin (`requireAdmin`); middleware 120/min | `GeoVoiceRecording`, `GeoVoiceSet`, `GeoVoiceContributor`, `GeoVoiceLanguage`, `GeoVoice`, `GeoAccount` (email) |
| `geo/admin/recordings/audio/route.js` | GET | Any take, for the admin to hear | game admin (`requireAdmin`) | `GeoVoiceRecording` |
| `geo/guess/route.js` (daily) | POST | Besides scoring, a daily round is recorded on the day's board for the request's profile, first guess per round only (docs/GEO.md, "The daily challenge") | public; middleware 60/min | `GeoChallengeRound`, `GeoChallengeEntry` |
| `geo/daily/route.js` | GET | The daily's board: finished players with an account ranked by total (earlier finish first on a tie), counts, and your own row with its rank (`x-geo-profile`), marked `held` for a guest; `?date=` for a past day | public; middleware 30/min | `GeoChallengeEntry`, `GeoProfile` |
| `geo/guest/route.js` | GET | Today's guest pass for this browser (games left, when they come back), or `{ guest: false }` when signed in (docs/GEO.md, "The guest pass") | public; middleware 60/min | `GeoUsage`, `GeoProfile` |
| `geo/shop/route.js` | GET, POST | The cosmetics shop: catalog with owned/usable/affordable flags and what is worn; `buy` takes points through the ledger and wears the item, `equip` wears something owned or unlocked by rating tier | public with a profile; middleware 60/min | `GeoUnlock`, `GeoLedger`, `GeoProfile` |
| `geo/cup/route.js` | GET | The weekly cup's board: finished players ranked, counts, when the week ends, the prizes, your row; pays out a finished week's prizes on first view (docs/GEO.md, "The weekly cup") | public; middleware 30/min | `GeoChallengeEntry`, `GeoChallengeFinal`, `GeoLedger` |
| `geo/profile/route.js` | POST | Rating profile: anonymous token (`x-geo-profile`, hashed) or the signed-in account, bound on first meeting | public; middleware 30/min | `GeoProfile`, `GeoRating`, `GeoMatchResult` |
| `geo/leaderboard/route.js` | GET | Ladder table (min 3 rated games) plus the asker's row | public; middleware 30/min | `GeoRating` |
| `geocode/zip/[zipCode]/route.js` | GET | ZIP lookup | public | none |
| `mapping/grid/route.js` | GET, POST | Search grid generation/claim | session | case, caseAssignment, searchArea, user |
| `mapping/heatmap/route.js` | GET | Sightings/coverage/probability heatmaps (places and times, no people); 60 a minute per connection, 500 sightings at most | **no auth**, rate-limited | case, caseSighting, caseAssignment, searchArea |
| `mapping/track/route.js` | POST, GET, DELETE | GPS breadcrumb tracking | session | gpsBreadcrumb, caseAssignment, user |

### Simulator (research/dev — all **unauthenticated**)

- `simulate/route.ts` — POST, GET — behavioral-profile simulation (`app/lib/behavioral-simulation`), `maxDuration = 60`.
- `simulator/route.js` — POST, GET — single sim runs (in-memory, legacy engine adapter).
- `simulator/sensitivity/route.js` — POST — sensitivity analysis, `runtime='nodejs'`.
- `simulator/batch/route.js` — POST, GET; `simulator/batch/[id]/route.js` — GET, DELETE — persisted batches (simulation, simulationBatch, simulationConfig).
- `simulator/batch/stream/route.js` — POST — streaming batch progress, `runtime='nodejs'`, `force-dynamic`.

### Public, SEO & misc

| Route | Methods | Purpose | Auth | Models |
|---|---|---|---|---|
| `public/homepage/route.js` | GET | Homepage aggregate | public, lib rate-limited | case, caseOutcome, caseSighting, rescueForce(+Member), user |
| `public/metrics/route.js` | GET | Public platform metrics | public, rate-limited | case, rescueForce(+Member), user |
| `public/missions/route.js` | GET, POST | Public case list; **POST deprecated → 410 Gone** (use `/api/reports/create`) | public, rate-limited | case |
| `public/missions/[caseNumber]/route.js` | GET | Public case by case number (share pages). Sends `viewerIsOwner`, never the owner's account id; updates are the owner's own, newest ten, without `authorId`. No email, first name only, phone as the owner gave it | public, rate-limited | case |
| `public/missions/[caseNumber]/job/route.js` | GET `?way=foot\|car\|home\|gear&when=now30\|now60\|tonight\|party&lat&lng` | **One job** for someone who wants to help (`app/lib/jobs.js`, 2026-11): one area of the search's ground to search (`openAreas` in `app/lib/searchZones.js`: the same ground in the same order the search screen gives it out, "Search the west side" with where it is and whether anyone has searched it), an open need of the force, or the next search party, ranked for how and when they can help and how far it is, with the site's brief (`app/lib/brief.js`) and a few alternatives. Signed in; non-members get ground only; 409 `NOT_OPEN` when the pet is not missing. The pet page's **HelpIntake** (how / when / "Give me a job" / Take it) is built on it | session | case, SearchZone, SearchZoneVisit, SquadTask, SquadPost |
| `public/missions/[caseNumber]/sighting/route.js` | POST `{ lat, lng, address?, sure: SURE\|LIKELY\|UNSURE, minutesAgo?, direction?, name?, note? }` | A **witness** reports a sighting with no account (`app/lib/witness.js`, 2026-11): a `CaseSighting` with `reportedById` null, the case marked SIGHTING_REPORTED, the owner's bell + push + email, `wakeForces` for every force looking for the pet (Discussion post only when signed in), the board live over SSE. Where the point is on the board, the place is the board's own corner ("Ramsey Ave and W 40th St") in preference to a typed address, so no house number is kept for it; off the board, what people are told is the street or the landmark (`placeOnly`), and an address that will not give up its number is not passed on. A sighting is a place and a time and is not changed after it is sent (no PATCH, no key): the same place (within 60 m of the newest sighting) sent again within 10 minutes of that sighting's first send is the same sighting, so its time moves up, nobody is told twice and the answer is 200 with `again: true` (logged as `case.sighting_resent`). The ten minutes are counted from the first send and never from the moved-up time, so re-sending cannot keep a spot quiet: after them, and anywhere else, it is a new sighting and everyone hears it. A report sent for earlier is never folded into, or turned into, one happening now. That is how a witness says "still here" or "it moved". The search screen sends the place, the time and `sure: LIKELY` only. A sighting sent for earlier (`minutesAgo` 10 or more) is announced as "was seen yesterday", never "just seen". The owner's email escapes every word a stranger typed. Rate limited (PUBLIC_WRITE); 201, 400 in words, 404, 409 when the search has ended One pet takes 40 sightings an hour from everyone together (`SIGHTINGS_PER_HOUR`; past it 429 with a sentence, nothing kept, nobody told), and the owner is emailed about the first 8 of an hour (`OWNER_EMAILS_PER_HOUR`); the bell and the push go out for every one. | public (session only adds the author) | case, caseSighting, searchStreet, notification |
| `public/missions/[caseNumber]/help/route.js` | GET | The pet page's force part (`app/lib/petRoom.js`): the Rescue Force looking for the pet (the viewer's own when they are in one), its open needs for the pet and the ones done, the next search party (where it meets only for members, SEC-12), people searching now (walks in the last 30 min, blocks claimed in the last 2 h), the force's other pets | public (member details for members) | case, RescueForce, SquadTask, SquadPost |
| `public/reunions/route.js` | GET | Public reunion stories | public, rate-limited | caseOutcome |
| `public/found/route.js` | GET, POST | **Fully deprecated — both methods 410 Gone** | public | none |
| `health/route.js` | GET, POST | LB health check (GET = instant no-DB; POST = deep check with DB) | public | none |
| `robots/route.js`, `sitemap/route.js` | GET | robots.txt / sitemap.xml (active cases + forces) | public | case, rescueForce |
| `captcha/verify/route.js` | POST | Server-side reCAPTCHA v2/v3 verification | public | none |
| `feedback/route.js` | POST, GET | User feedback | session | (lib) |
| `moderation/report/route.js` | POST | Report content (`app/lib/moderation`) | session | (lib) |
| `integrations/route.js`, `integrations/[id]/route.js`, `integrations/[id]/test/route.js` | GET, POST; GET, PATCH, DELETE; POST | Third-party integration configs + test-fire | session | integration, case, rescueForceMember |
| `dev/seed-chicago/route.js` | POST | Seed Chicago demo force — **unconditionally disabled in production**, then ADMIN | case, rescueForce(+Member), division, squadTask, user |
| `dev/seed-coverage/route.js` | GET, DELETE | Seed fake search-coverage paths — **no auth at all**; file says "DELETE THIS IN PRODUCTION!" | searchSession, locationPing, case, user |

### Cross-cutting API findings

- **Two-layer rate limiting**: (1) `middleware.js` in-memory per-IP limiter on every `/api/*` request (default 60/min; overrides: register 5/min, mobile login 10/min, geocode 10/min, admin/bulk 5/min, missions 120/min); (2) `app/lib/rateLimit.js` Redis-backed limiter (in-memory fallback, bounded reconnects) with presets, used explicitly in ~20 hot/public routes (auth, public/*, sightings, upload, relay, pets/view, conversation messages, ai/*). Note: middleware skips `/api/auth/*`, so its register/login/forgot-password rate-limit and CAPTCHA entries are dead code there — those routes self-limit via `withRateLimitAsync`. The game's per-player bucket split (`x-geo-player` / `x-geo-profile`, with an address ceiling) applies to `/api/geo/*` only; on every other route the bucket is the address alone (2026-11-12: read everywhere, a made-up header bought sixteen times the allowance).
- **CAPTCHA**: middleware requires `x-recaptcha-token` on POSTs to `/api/missions`, `/api/contact`, `/api/reports` when `REQUIRE_CAPTCHA=true` (`/api/auth/register` entry is dead per above); `/api/captcha/verify` does server-side verification.
- **No cron endpoints / no CRON_SECRET pattern anywhere.** Maintenance is manual admin endpoints (`admin/cleanup-sessions`, `admin/shelters/sync`, `admin/migrate`).
- **Zod in exactly two routes** (`patrol/join`, `patrol/settings`); everything else validates by hand; TS routes use interfaces.
- **Notable unauthenticated endpoints** beyond `public/*`: `mapping/heatmap`, `rescue-forces/[id]/live-missions`, `rescue-forces/[id]/divisions/[divisionId]/missions`, `shelters/animals`, `shelters/enrich`, the entire `simulate`/`simulator/*` family, `users/[id]/profile`, and hub reads. (`mission/[missionId]/stream` takes a session. `dev/seed-coverage` writes and deletes without sign-in on a developer's machine only: in production it answers 403, read on the live site 2026-11-12.)
- **Anonymous-to-account funnels**: `reports/create` and `reports/found-pet` create accounts (bcrypt temp password + verification email) for anonymous reporters; `volunteer/join` is deviceId-based with no signup wall; `pets/view/[token]/request` creates accounts inline.
- **Authorization helpers**: `app/lib/authz.js` (fresh-DB role reads: `isAdmin`, `userHasCaseAuthority`, `userIsSquadLeader`); `app/lib/petOwnership.js` (`requirePetAccess`, 404-not-403 to prevent pet-id probing).

---

## 6. Data Model

Single Prisma schema `frontend/prisma/schema.prisma` (~5,266 lines, 130+ models, 55 enums), PostgreSQL. Header comment: "PetRecovery.org Database Schema - Rescue Squad Model". Many models are speculative "Phase N" scaffolding with no relations wired (String pseudo-enums, bare `caseId`/`userId` columns) — relation integrity is only enforced for the core domains.

### 6.1 The Case/Mission naming duality (mechanics)

- **`Case` (line 576) is the single model behind both "Case" and "Mission"** — a lost/found report (`reportType: LOST|FOUND`) with denormalized pet info (`petName/petSpecies/petBreed/petColor/petSize/petPhotoUrl`), unique `caseNumber` (`"CHI-2024-001847"`), reporter/owner contact, last-seen geo + `searchRadius`, Meta-ads fields, reward fields, engagement counters, resolution fields.
- Mission vocabulary appears two ways: (1) **field rename with `@map`**: `missionId String @map("caseId")` on `CaseSighting`, `CaseAssignment`, `SearchSession`, `VerifiedAction`, `ShelterContact`, `FlyerPosting`, `MascotTip`, `CaseOutcome` — Prisma name is `missionId`, DB **column is still `caseId`**; (2) **`MissionControl` (line 3350)** — separate 1:1 extension of `Case` (`caseId @unique`) holding real-time tactical state.
- Squad-level same trick: **`RescueForce` is `@@map("RescueSquad")`** (line 866), `RescueForceMember` `@@map("RescueSquadMember")` (line 922); enums `RescueForceLevel`/`RescueForceMemberRole` map to DB types `RescueSquadLevel`/`RescueSquadMemberRole`; FK fields still `rescueSquadId`. `MIGRATION_PLAN.md` documents the earlier executed generation (`LostReport→Case`, `RecoverySquad→RescueSquad`, etc.).

### 6.2 Core user system

| Model | Purpose / key bits | Relations |
|---|---|---|
| `User` | Central identity: email/phone (+verification tokens), nullable `passwordHash` (quick signup), `role: UserRole`, gamification (`rescueLevel`, streaks, `successfulReunions`, `honorsReceived`), ToS/waiver acceptance, reset tokens, `deviceId` for guest volunteers | Hub for ~40 relations |
| `UserProfile` | 1:1 location (lat/lng/address) + timezone/notification prefs | `userId @id` → User |
| `PatrolProfile` | Legacy "Recovery Patrol" 1:1 profile: radius, availability/transport JSON, species prefs, `AlertMethod`, quiet hours, `PatrolLevel` | → User |
| `Account` | NextAuth OAuth accounts (`@@unique([provider, providerAccountId])`) | → User |
| `PhoneVerification` | SMS code verification attempts | → User |
| `LegalDocument` | Versioned ToS/waiver/privacy content (`LegalDocumentType`, slug, version) | standalone |
| `EventLog` | Append-only audit log: `event_type`, `correlation_id`, actor/resource/action/result, error codes | standalone, no FKs |

### 6.3 Pet + Health Book

| Model | Purpose / key bits |
|---|---|
| `Pet` | Owned pet profile: species/breed/size/color, microchip, personality/photos JSON, vet contact, soft delete. **`publicViewToken`** — nullable capability token for read-only care page; null = sharing off; rotate to revoke. Deliberately **indexed, not unique**, because prod boots with `prisma db push` which refuses new unique constraints on live tables |
| `PetMedication` | Med or care task: `kind` is a **String** ("MEDICATION"/"CARE"), not an enum, to keep `db push` painless. Name/strength/`MedicationForm`/purpose; schedule via `MedicationSchedule` + `timesOfDay` (owner-local "HH:MM" JSON — client does all tz math), `daysOfWeek`, `intervalDays`; supply tracking (`quantityRemaining`, `refillAlertAt`); **tombstone `deletedAt`, never hard-deleted (medical data)** |
| `MedicationDose` | One dose log: `scheduledFor` (raw instant) + **`slotKey`** — tz-independent local "YYYY-MM-DDTHH:MM" wall-clock identity so two caregivers in different timezones collapse to one row (no double-dosing). `@@unique([medicationId, scheduledFor])`; slotKey dedup is enforced **in the API, not a DB unique** (adding one live would force `--accept-data-loss` on deploy's `db push`). `DoseStatus GIVEN|SKIPPED`; undo = tombstone |
| `PetVaccination` | Health Book stamps (`docs/HEALTH_BOOK_DESIGN.md`): name, `administeredAt`/`expiresAt` (status is pure expiry math), lot number, certificate photo; tombstoned |
| `PetWeightEntry` | Weight log (`weightLbs`, `recordedAt`); tombstoned |
| `PetShare` | **Keyed by email** so invites work pre-account; `userId` links on accept; `PetShareRole CAREGIVER|VIEWER`; `PetShareStatus PENDING|ACTIVE|REQUESTED` (REQUESTED = asked to help via public view link, awaiting owner approval); `@@unique([petId, email])` |
| `MedicationAuditLog` | Append-only journal of every medication mutation, written in the same transaction with a full JSON `snapshot`; **deliberately no foreign keys** so nothing done to primary rows can touch the journal |

### 6.4 Case ecosystem

| Model | Purpose |
|---|---|
| `Case` | See §6.1. `CaseStatus`/`CasePriority`/`CaseResolution` enums plus a string `priorityLevel` for volunteer-coordination priority modes |
| `Alert` | Per-user delivery record of a case alert: `AlertMethod`, delivered/opened timestamps, `AlertResponse` |
| `CaseSighting` | Public sighting report (was `Sighting`): geo, `certaintyLevel` 1–5, photos, verification. Since 2026-11 it also carries the owner's answer (`ownerSeenAt`, `ownerGoingAt`, `ownerEtaMinutes`). Seven more columns were written for one day (2026-11-11) by the fourteen-card search screen and are unused since: `towardName`, `witnessKeyHash`, `witnessState`, `witnessStateAt`, `holdAskedAt`, `holdEndedAt`, `holdAskedByName`. They stay in the schema because `db push` never drops a column; the picture still leaves out a row marked NOT_THE_PET |
| `CaseUpdate` | Comment/update thread on a case (was `Comment`); `isPinned` |
| `CaseFollow` | Follow a case with per-event notify flags (bare userId/caseId) |
| `ShareEvent` | Social-share tracking per platform, allows anonymous (ip/userAgent) |
| `CaseClue` | Physical clue found (COLLAR/TRACKS/SCAT… string) |
| `CaseOutcome` | 1:1 ML-training record on closure: `OutcomeType`, `FoundMethod`, `timeToReunionHours`, denormalized context snapshot, `verifiedActionsSummary Json`, owner feedback (`missionId @unique @map("caseId")`) |
| `ShelterMatch` | Match candidates from external shelter APIs; string status pipeline |
| `Sighting` | **Legacy** simple sighting model "used by analytics" — coexists with `CaseSighting` |
| `Conversation` / `DirectMessage` | Owner↔finder messaging on a lost/found match: `matchScore`, mutual contact-reveal flags, `ConversationStatus`; `@@unique([lostCaseId, foundCaseId])`; message types incl. REUNION_PROPOSED/CONFIRMED |
| `MatchConnection` / `RelayMessage` | **Relay/Connect broker (Phase 2)** — brokers contact between anonymous finder and owner **without exposing PII** until both opt in. `token @unique` is the only client-exposed ID; match snapshot (`matchScore`, `pTrueMatch`, `matchSource: attribute|visual|microchip`); `RelayStatus`; `finderHandle` ("Finder-7QX") + `finderTier` 0–2; `@@unique([lostCaseId, foundCaseId])` |
| `LocationDetectionLog` | GPS-detection funnel log — "adopted from the live DB (deployed from a side branch that never merged). Kept so schema sync on deploy stays additive" |

### 6.5 RescueForce, Divisions, squad social

| Model | Purpose |
|---|---|
| `RescueForce` (`@@map("RescueSquad")`) | Persistent squad: unique name, city/state/country + zip JSON, coverage (`CoverageType`, center+radius or GeoJSON `customBoundary`: the town's outline from OpenStreetMap, saved once by `app/lib/forceOutlines.js` via `app/lib/maps/townOutline.js`; `outlineCheckedAt` = when it was looked up, retried after 30 days if the town had none), specializations, lifetime stats, gamification (`RescueForceLevel`, `squadPoints`, badges JSON), soft delete |
| `RescueForceMember` (`@@map("RescueSquadMember")`) | Membership: `RescueForceMemberRole` FOUNDER/LEADER/COORDINATOR/MEMBER **plus deprecated legacy values** ADMINISTRATOR(≈LEADER), MODERATOR(≈COORDINATOR), DIVISION_LEADER(≈LEADER) — migrated by `migrations/migrate-roles.sql`; `AvailabilityStatus`; per-squad stats; optional `divisionId`; `@@unique([rescueSquadId, userId])`. **Pending** = `isActive: false` with `leftAt: null` (leaving and removal always stamp `leftAt`): a sign-up from a force's join form waiting for its email to be confirmed; every member list, count and check filters on `isActive`; `onDutyUntil DateTime?` (2026-11): on duty until then, set by `.../duty`, read by `app/lib/duty.js` for who gets a push |
| `Division` | Neighborhood subdivision ("North Side"): center+radius (default 3 mi), zip JSON, GeoJSON boundary, `@@unique([rescueSquadId, name])`, soft delete |
| `DivisionRequest` | User proposal for a new division; `RequestStatus` flow; `approvedDivisionId @unique` |
| `SquadJoinRequest` | Join-request flow (string status), `@@unique([userId, rescueSquadId])` |
| `CaseAssignment` | **The squad↔case join**: `AssignmentStatus`, participation stats, `@@unique([missionId, rescueSquadId])` |
| `CaseParticipant` | Member opts into an assignment; `@@unique([assignmentId, userId])` |
| `SquadMessage` | Case-specific chat under an assignment (`MessageType CHAT|ANNOUNCEMENT|SYSTEM`) |
| `SearchArea` | GeoJSON polygon a member marked searched (+`acreage`, `potentialSpotting`) |
| `PetSpotting` | Squad-internal sighting (vs public `CaseSighting`, whose `reportedById` is optional since 2026-11 with `reporterName` beside it: a witness from the share link has no account), confidence 1–10 |
| `SquadHonor` / `SquadActivity` | Owner kudos to a member; squad activity feed (string `type`) |
| `SquadTask` / `TaskParticipant` | Task board, shown to members as the force's **needs**: string type/priority/status pipelines, `actionId`/`taskType` linking to action definitions, priority score, owner-requested flag (+25% points bonus), optional `shelterId`, `peopleNeeded` (default 1; the need closes when that many participants are COMPLETED), multi-user collaboration (`@@unique([taskId, userId])`, participant status ACTIVE / LEFT / COMPLETED) |
| `SquadPost` / `SquadPostComment` / `SquadPostVote` / `SquadCommentVote` / `SquadPostGoing` | The force's Discussion: posts with a `topic` (SIGHTING, SEARCH_PARTY, QUESTION, FLYERS, HELLO), the pet it is about (`caseId`), a search party's `eventAt`/`eventPlace`; up/downvotes (shown as "Helpful"), nested comments (self-relation), one vote per user, soft delete; posts can scope to a Division. `SquadPostGoing` (`@@unique([postId, userId])`) is "I am going" |
| `Community` / `CommunityRequest` / `CommunityMember` / `CommunityPost` | **LEGACY** geographic community system (pages redirected); `CommunityType METRO_AREA|COUNTY|SUBCOMMUNITY`, self-referential hierarchy; kept for backwards compatibility |

### 6.6 Volunteer coordination, Mission Control, actions/points

- **The search's ground**: `SearchZone` (2026-11-12, the board's unit: one area of the circle round where a pet was lost, `@@unique([caseId, key])` with `key` "middle", "north", "outer-north-east" or "seen-<sighting id>"; `ring` 0 the middle, 1 a side, 2 an outer area, 3 the circle round a sighting; its shape as a centre, metres out and bearings; `minutes`; `landmarks` as JSON, null until the streets are known; `priority` 11 only where the owner sent people there first; `searchCount`, `searchedAt`, `searchedById` (a User id, `v:` + a MissionVolunteer id, or `m:` + a User id for ground put down from the desk), `searchedByName`, `againAt`) → `SearchZoneVisit` (one person and one area: `askedAt`/`askedSeenAt`/`askedNote`/`askedBy…` for an ask, `startedAt` when they are on it, `endedAt` with `outcome` SEARCHED, GAVE_BACK, CANNOT, TAKEN_BACK or LAPSED (the site stopped counting them as there, or an ask ran out; the person can still turn a lapsed visit into SEARCHED or GAVE_BACK for half a day, and the owner putting the area down as searched makes it PUT_DOWN); several people can be on one area, so who is on it is here and not on the area's row). Read and written by `app/lib/searchZones.js`; the geometry is `app/lib/searchCircle.js`. `SearchGrid.widenedAt` says the owner widened the circle.
- **Grid search (older)**: `SearchGrid` (1:1 per case; `streetsStatus` null/PENDING/READY/NONE/FAILED says whether its streets have been fetched, and `streetsNote` what each map server answered when a fetch failed; `widenedAt`/`widenedById` for the circle above) → `SearchStreet` (2026-11, the board's unit until 2026-11-12 and now read for names alone, to name an area's landmarks and to call a sighting by its corner: one walk along one street between two cross streets, built by `app/lib/streetWalks.js` from OpenStreetMap ways fetched by `app/lib/osmStreets.js`: four Overpass servers asked at once, then OpenStreetMap's own map call when none answers, which is what the live host needs; `context: true` marks the ring of streets just outside the board, kept for naming places and never handed out; same status machine as a cell; `claimedById` is a User id or `v:` + a MissionVolunteer id, with the first name stored beside it; `againAt` marks a walked street put up for another look, so a second pass that is given up goes back to that and not to walked; `askedOf…`/`askedBy…`/`askedAt`/`askedSeenAt`/`askedNote` hold the one ask a street can carry, `app/lib/searchAsk.js`) and `GridCell` (the fallback squares: row/col bounds, string status UNSEARCHED…PET_FOUND, priority 1–10, claims; `searchedByKey` names who searched it the way the board names people, since `searchedById` can only point at an account; `againAt` as on a street) → `SearchSession` (GPS-tracked search; `participantId` **optional** so non-members can search; status READY/ACTIVE/PAUSED/COMPLETED; points fields `distanceMiles`/`pointsEarned`/`isVerified`/`verifiedActionId @unique`; v2 `totalDistanceMiles` vs `validatedDistanceMiles`, `gridCellsCovered`) → `LocationPing` (per-ping validation: `isValid`, `invalidReason` OUTSIDE_ZONE/DRIVING/STATIONARY). Plus `HelpRequest` (in-field SOS: FOUND_PET/INJURED_ANIMAL/NEED_BACKUP/TRAPPED_PET), `DivisionAlert`, `UserAlertPreferences` (quiet hours, `maxAlertsPerDay`), `OwnerThankYou`, `CasePriorityMode`, `SurgeEvent`, `GPSBreadcrumb`. `SearchMessage` (2026-11-12): a word through the search screen, from the person running a search to one helper (`fromDesk`, `toId`) or from a helper back (`toId` null); ids as on a claim, `seenAt` when the screen of the person it is for said it showed it, `about` what the screen knew it concerned and the person did not type (the area behind "I can't right now"), kept beside the words and never inside them (`app/lib/searchTalk.js`).
- **Mission Control (1:1 with Case)**: `MissionControl` — `mode` string (INACTIVE, LIVE_SEARCH, CONTAINMENT, TRAP_OPS, STANDBY, RESOLVED, CLOSED), activation/pause/cold-case state, containment center/radius/perimeter, owner broadcast/voice-clip "call mode", volunteer stats. Children: `MissionVolunteer` (**anonymous device-keyed volunteers** via `odId`, `@@unique([missionId, odId])`), `MissionZone` (grid ref A1/B2, probability, terrain), `MissionSighting` (confidence CONFIRMED/HIGH/MEDIUM/LOW), `MissionResource`, `MissionTrap` → `TrapCheck`, `MissionLog`, `MissionBroadcast` (INFO/ALERT/FREEZE/STAND_DOWN), `MissionThankYou`, `VolunteerPath` + `VolunteerSignal`.
- **Actions v1 (points & verification, `docs/Actions_Guide.md`)**: `VerifiedAction` (13 snake_case `ActionType` actions; `VerificationMethod GPS|PLATFORM_EMAIL|PHOTO|CALL_DETECT`; base/bonus/total points, multipliers JSON, GPS, photo, Resend email open/reply tracking), `DailyPointsLog` (**source of truth**, one row per user per UTC date; `verifiedPoints` unlimited vs `selfReportedPoints` capped 100/day; `@@unique([userId, date])`), `ShelterContact` (per-case Google-Places shelter/vet record, `@@unique([missionId, placeId])`) → `ShelterContactAttempt` (`ContactMethodType`, `CallOutcome`, `StaffResponse`), `FlyerPosting` (GPS-verified flyer drop), `MascotTip` ("Scout"/Sarama tips: `TipType`, action buttons, `dismissedBy String[]`).

### 6.7 Notifications

`Notification` (in-app, string type, JSON data, actionUrl, expiry); `EmailPreference` (per-type toggles, digest, quiet hours, **`unsubscribeToken @unique`**) + `EmailLog`; `SmsPreference` (phone verify code, `dailyLimit`/`sentToday` throttle) + `SmsLog` (Twilio SID, cost); `PushSubscription` (unique `endpoint`, failure count) + `PushNotificationLog`; `DivisionAlert`, `UserAlertPreferences`, `ForumNotification`.

### 6.8 Hub (forum) + Rescue-Hub extras

`ForumCategory` (nestable via self-relation, `requiredTrustLevel`, mod-only/read-only flags, denormalized counts); `ForumThread` (unique `slug`, first post inline as `content @db.Text` + pre-rendered `contentHtml`, embedded pet/shelter links, location tagging, pinned/locked/solved/hidden, `ThreadUrgency`); `ForumPost` (nested replies via `replyToId`, `isSolution`, reaction counters); `ForumReaction` (`@@unique([postId, userId, type])`), `ForumReport`, `ForumBookmark`, `ForumProfile` (trust level 0–4, reputation, verified-shelter/rescue/moderator/banned flags), `ForumNotification` (9 types), `ForumModAction` (12 types), `ForumAnnouncement`. Adjuncts: `TransportRequest`/`TransportLeg` (multi-leg animal transport relay), `Badge`/`UserBadge`, `CityRequest`.

### 6.9 Shelters & simulation

- **Shelters**: `CityCache` (per-city fetch cache, `@@unique([city, state, country])`) → `Shelter` (dedup external IDs `appleMapKitId`/`googlePlaceId`/`petfinderId` all `@unique`; type SHELTER/RESCUE/VET/ANIMAL_CONTROL) → `ShelterIntake` (`@@unique([shelterId, externalId])`). Claim layer: `ShelterClaim` (`ClaimStatus`, verification-code flow, `@@unique([shelterId, claimantId])`), `ShelterProfile` (claimed-shelter page + Stripe Connect donations), `ShelterDonation` (fee-transparent cents), `ShelterAnimal` (`AnimalStatus`, match-to-lost-pet fields).
- **Simulator**: `SimulationConfig` (species/size/personality/initial state FLEEING/HIDING/WANDERING/TERRITORIAL; terrain URBAN/SUBURBAN/RURAL; searcher strategy GRID/SPIRAL/RANDOM/PROBABILITY) → `SimulationBatch` (aggregate success rate + outcome counts) → `Simulation` (per-run `randomSeed`, `SimulationOutcome`, path JSON, good-Samaritan flag, events log); `SimulationZoneStats`, `TerrainCache` (cached OSM GeoJSON with expiry).
- **Phase-scaffold models** (mostly standalone, string statuses): `AnalyticsEvent`, `DailyStats`; `Integration`; `PetImageAnalysis`, `PetFacialFeatures`; `SuccessStory`, `ActivityFeedItem`; `VolunteerShift`/`VolunteerSignup`, `VolunteerCertification`, `TrainingModule`/`TrainingProgress`; `Donation`, `RewardEscrow` (AUTHORIZED→CAPTURED/RELEASED), `Subscription`; `EmergencyEvent`/`PetEvacuation`; `UserAchievement`, `PointsLog`, `SquadCompetition`/`SquadCompetitionEntry`; `BlockchainIdentity`/`OwnershipHistory`; `DeviceConnection`/`Geofence`/`TrapSensor`; `AgencyIntegration`/`AgencyIntake`; `InsurancePolicy`/`InsuranceClaim`; `ReportSchedule`; multi-tenant `Tenant`/`TenantUser`/`APIKey`/`TenantIntegration`.

### 6.9b Probably Earth (geo game)

`GeoRoom` (code, name, visibility, status/phase, variant, config JSON incl. seed, roundIndex, phaseEndsAt, version for claimed transitions, reactions JSON, retries, rematchCode, ratedAt) → `GeoRoomPlayer` (tokenHash, name, colour, host flag, score/hp/eliminated/roundWins, profileId, ratingBefore/After, placement) → `GeoRoomRound` (`@@unique([roomId, index])`, panorama id + answer + country; `candidates` JSON holds the places offered to browsers in an Apple room) → `GeoRoomGuess` (`@@unique([roundId, playerId])`). Accounts and ratings: `GeoAccount` (email unique) and `GeoLoginToken` (tokenHash unique, the emailed sign-in link, hashed, burned on use, carrying the `profileId` that asked for it) are the game's own identity, unrelated to the pet site's `User`; `GeoProfile` (tokenHash unique, `accountId` unique, `userId` dead and unread) → `GeoRating` (`@@unique([profileId, ladder])`, the all-time row) and `GeoSeasonRating` (`@@unique([profileId, ladder, season])`, one row per three-month season, carried in softly, docs/GEO.md "Seasons"), both Glicko rating + rd with games/wins/podiums/peak/streak and `GeoMatchResult` (`@@unique([roomId, profileId])`, with the season). `GeoRoundCache` keeps resolved seeded rounds for a day. `GeoChallengeRound` (`@@unique([profileId, key, index])`) and `GeoChallengeEntry` (`@@unique([profileId, key])`, total, rounds, finishedAt) are the shared boards, keyed `daily:YYYY-MM-DD` and `cup:YYYY-Www`; `GeoChallengeFinal` marks a cup week whose prizes were paid. `GeoLedger` (`@@unique([profileId, ref])`, earn/spend rows), `GeoUnlock` (`@@unique([profileId, itemId])`) and `GeoBadge` (`@@unique([profileId, countryCode])`, best km) are the points economy, with `GeoProfile.points` and `GeoProfile.equipped` (item ids per slot) alongside; `GeoRoomPlayer.pointsEarned` shows a game's points in the standings. `GeoUsage` (`@@unique([subject, day, provider])`) is the play meter: rounds per profile, hashed address, or the whole site, per UTC day per imagery provider, split into free and prepaid, plus the free room games used, the free daily/cup rounds used, and the panorama loads bought (a driven Kidnapped round is more than one); `GeoProfile.paidRounds` is the prepaid balance (quota packs, no subscriptions); `GeoRoomPlayer.ipHash` and `entry` record how a room seat was paid (free game, prepaid, apple, or only counted). `GeoScriptReport` holds what players said was wrong on a Script answer (language and text from the sealed round, kind, note, pin, a hashed address cleared after 2 days, open or done). `GeoVoiceLanguage` (language code id, enabled), `GeoVoice` (`@@unique([language, voiceId])`: an ElevenLabs voice on a language, with name, about and preview copied from ElevenLabs, on/off, weight 1/2/4 and v3 delivery) and `GeoVoiceClip` (key unique: hash of model, language, voice, delivery and text; the MP3 bytes and its character count) are Voices (beta); `GeoScriptReport.voice` names the `GeoVoice` behind a "How it sounds" report. Recordings from the public (docs/GEO.md): `GeoVoiceContributor` (game account id, credited name, consent time and version), `GeoVoiceSet` (`@@unique([accountId, language])`, where the person learned it) and `GeoVoiceRecording` (`@@unique([setId, text])`: the take as recorded, its type and length, pending/approved/rejected/flagged and why); `GeoVoiceLanguage.recording` opens a language on `/geo/record`, and a `GeoVoice` of kind `recorded` is a person (voiceId is their account id), dealt only while every current sentence has an approved take. No relations to the pet models. docs/GEO.md.

### 6.10 Capability tokens / share mechanisms

1. `Pet.publicViewToken` — capability URL for read-only care page; rotate-to-revoke; indexed not unique (db-push constraint).
2. `PetShare` — email-keyed caregiver/viewer invites; PENDING/ACTIVE/REQUESTED lifecycle.
3. `MatchConnection.token` — opaque unique token, only relay ID exposed; PII gated behind `finderTier`/mutual opt-in.
4. `EmailPreference.unsubscribeToken` — unique per-user unsubscribe capability.
5. `User.resetToken` (stored as sha256/bcrypt hash) / `emailVerifyToken`, both `@unique`.
6. `ShareEvent` — outbound social-share tracking per case/platform.

### 6.11 Enums (55)

**User/patrol:** `UserRole` USER, GUEST, PATROL, MODERATOR, ADMIN · `RescueLevel` PET_OWNER, SCOUT, SENTRY, SHEPHERD, PATHFINDER, PACK_GUARDIAN, PACK_LEGEND · `PatrolLevel` ROOKIE, SCOUT, TRACKER, EXPERT, LEGEND · `AlertMethod` EMAIL, SMS, PUSH, ALL · `LegalDocumentType` TERMS_OF_SERVICE, LIABILITY_WAIVER, PRIVACY_POLICY.
**Pet/health:** `PetSpecies` DOG, CAT, BIRD, RABBIT, OTHER · `PetSex` MALE, FEMALE, UNKNOWN · `PetSize` TINY, SMALL, MEDIUM, LARGE, GIANT · `MedicationForm` PILL, CAPSULE, CHEWABLE, LIQUID, INJECTION, TOPICAL, DROPS, POWDER, OTHER · `MedicationSchedule` DAILY, SPECIFIC_DAYS, EVERY_N_DAYS, AS_NEEDED · `DoseStatus` GIVEN, SKIPPED · `PetShareRole` CAREGIVER, VIEWER · `PetShareStatus` PENDING, ACTIVE, REQUESTED.
**Case:** `ReportType` LOST, FOUND · `CaseStatus` ACTIVE, IN_PROGRESS, SIGHTING_REPORTED, REUNITED, CLOSED_OTHER · `CasePriority` LOW, NORMAL, HIGH, URGENT · `CaseResolution` REUNITED, FOUND_BY_OWNER, FOUND_AT_SHELTER, CAME_HOME, DECEASED, SEARCH_CEASED · `AlertResponse` WILL_SEARCH, CANT_NOW, WATCHING, NOT_INTERESTED.
**Squad:** `CoverageType` RADIUS, NEIGHBORHOOD, CUSTOM, CITYWIDE · `RescueForceLevel` (@@map RescueSquadLevel) ROOKIE, ACTIVE, VETERAN, ELITE, LEGENDARY · `RescueForceMemberRole` (@@map RescueSquadMemberRole) FOUNDER, LEADER, COORDINATOR, MEMBER + legacy ADMINISTRATOR, MODERATOR, DIVISION_LEADER · `AvailabilityStatus` AVAILABLE, BUSY, AWAY · `AssignmentStatus` ACCEPTED, ACTIVE, STANDBY, COMPLETED, WITHDRAWN · `MessageType` CHAT, ANNOUNCEMENT, SYSTEM.
**Legacy community:** `CommunityType` METRO_AREA, COUNTY, SUBCOMMUNITY · `RequestStatus` PENDING, APPROVED, REJECTED · `MemberStatus` PENDING, APPROVED, REJECTED, BANNED · `CommunityRole` MEMBER, MODERATOR.
**Actions v1:** `VerificationMethod` GPS, PLATFORM_EMAIL, PHOTO, CALL_DETECT · `ActionType` search_area, check_hiding, contact_shelters, contact_vets, contact_animal_control, post_flyers, knock_doors, litter_outside, scent_items, food_station, camera_setup, humane_trap, garage_open · `ShelterContactStatus` NOT_CONTACTED, CONTACTED, AWAITING_RESPONSE, NO_MATCH, POSSIBLE_MATCH, MATCH_FOUND · `ContactMethodType` CALL, EMAIL, IN_PERSON · `CallOutcome` NO_ANSWER, LEFT_VOICEMAIL, SPOKE_WITH_STAFF, WRONG_NUMBER, BUSY · `StaffResponse` NO_MATCHING_ANIMALS, POSSIBLE_MATCH, CONFIRMED_MATCH, WILL_CHECK_AND_CALL_BACK, OTHER · `TipType` TIME, WEATHER, PROGRESS, LOCATION, COLD_SPOT, STRATEGY, ENCOURAGE, SIGHTING.
**Outcome/ML:** `OutcomeType` REUNITED, NOT_FOUND, DECEASED, CLOSED_OTHER · `FoundMethod` CAME_HOME, SHELTER_INTAKE, NEIGHBOR_FOUND, SIGHTING_LED_TO, TRAP_CAUGHT, FLYER_RESPONSE, SOCIAL_MEDIA, OTHER.
**Messaging:** `ConversationStatus` ACTIVE, PENDING_OWNER, PENDING_FINDER, REUNION_PENDING, REUNITED, CLOSED · `MessageSenderRole` OWNER, FINDER, SYSTEM · `DirectMessageType` TEXT, PHOTO, LOCATION, CONTACT_SHARED, VERIFICATION, REUNION_PROPOSED, REUNION_CONFIRMED, SYSTEM · `RelayStatus` OPEN, OWNER_REPLIED, MUTUAL_OPTIN, REJECTED, REUNITED.
**Hub:** `ThreadUrgency` NORMAL, URGENT, CRITICAL · `ReactionType` HELPFUL, HEART, THANKS · `ReportReason` SPAM, HARASSMENT, MISINFORMATION, OFF_TOPIC, INAPPROPRIATE, OTHER · `ReportStatus` PENDING, REVIEWED, ACTION_TAKEN, DISMISSED · `ForumNotificationType` REPLY_TO_THREAD, REPLY_TO_POST, MENTION, REACTION, SOLUTION_MARKED, THREAD_PINNED, MOD_ACTION, TRUST_LEVEL_UP, BADGE_EARNED · `ModActionType` HIDE_POST, UNHIDE_POST, LOCK_THREAD, UNLOCK_THREAD, PIN_THREAD, UNPIN_THREAD, DELETE_THREAD, WARN_USER, BAN_USER, UNBAN_USER, ADJUST_TRUST, MOVE_THREAD · `AnnouncementStyle` INFO, WARNING, URGENT, SUCCESS.
**Transport/shelter/city:** `TransportStatus` OPEN, PARTIALLY_FILLED, FULLY_FILLED, IN_PROGRESS, COMPLETED, CANCELLED · `LegStatus` OPEN, CLAIMED, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED · `ClaimStatus` PENDING, VERIFICATION_SENT, UNDER_REVIEW, APPROVED, REJECTED · `AnimalStatus` AVAILABLE, PENDING, ADOPTED, FOSTER, MEDICAL_HOLD, RESCUE_ONLY, RECLAIMED, UNAVAILABLE · `CityRequestStatus` PENDING, REVIEWING, ADDED, ALREADY_EXISTS, INVALID, DUPLICATE.
**Simulation:** `SimulationBatchStatus` PENDING, RUNNING, COMPLETED, FAILED, CANCELLED · `SimulationStatus` PENDING, RUNNING, COMPLETED · `SimulationOutcome` FOUND_BY_SEARCHER, RETURNED_HOME, FOUND_VIA_SHELTER, FOUND_VIA_SOCIAL, FOUND_VIA_PLATFORM, TIMEOUT_SEARCHING, TIMEOUT_SHELTERED.

Dozens of other status/type fields (SquadTask, GridCell, MissionControl.mode, Shelter.type, Donation.status, …) are intentionally plain `String` pseudo-enums, per the schema's own comments, to keep `prisma db push` additive.

### 6.12 Migrations state & drift (verified)

- `frontend/prisma/migrations/` contains **11 dated migration dirs** (`20251124000000_add_lost_pet_cases` … `20260610_medication_data_protection`) **plus 3 loose manual SQL scripts** (`manual_add_gps_search_fields.sql`, `manual_add_relay_tables.sql`, `migrate-roles.sql`) and **no `migration_lock.toml`** — not a healthy `prisma migrate` history.
- **Prod does not run migrations**: `npm start` is `scripts/boot.js`, which runs `prisma db push --skip-generate` before `next start` (verified). Hence the constraint-avoidance patterns above and legacy columns kept (`Case.reporterToLastSeenMiles` — "live on prod, keep so db push stays additive").
- **Documented drift**: `manual_add_relay_tables.sql` records that `prisma db push` once wanted to DROP `reporterToLastSeenMiles` (12 rows) and `LocationDetectionLog` (13 rows) "because the repo schema has drifted from the shared remote DB"; the fix was a manual additive script, and both objects were later adopted into `schema.prisma`.
- **`MIGRATION_NEEDED.md` (repo root) is stale/unapplied**: it prescribes `User.accountType` + an `AccountType` enum (OWNER|PATROL) and a phone index — **grep of `schema.prisma` confirms zero matches** for `accountType`/`AccountType`; the migration was never landed even though the doc claims APIs set it.
- **`MIGRATION_PLAN.md` is historical**: the LostReport→Case-era plan, fully executed and superseded; it still references the pre-Postgres SQLite dev setup ("Delete dev.db").
- `migrate-roles.sql` is the data migration for legacy member-role values (ADMINISTRATOR/MODERATOR/DIVISION_LEADER → LEADER/COORDINATOR), matching the deprecated enum values still present.

---

## 7. Auth & Security

### 7.1 NextAuth core — `frontend/app/lib/auth.js`

Wired via `app/api/auth/[...nextauth]/route.js` (`NextAuth(authOptions)` as GET/POST).

- **Providers**: Credentials (always on) — `authorize()` looks up by lowercased email; returns `null` (one generic failure) for: no user / no `passwordHash` / SEC-18 block / bcrypt fail / **`emailVerified` null** (deliberately identical to a bad password to avoid a registration oracle on `/api/auth/callback/credentials`). Success fire-and-forgets `lastLoginAt`/`lastActive` and returns `{id, email, name, firstName, lastName, image, role, emailVerified}`. Google/Facebook/Apple OAuth each conditionally registered only when their env pair exists; `getAvailableProviders()` mirrors this for the UI.
- **SEC-18 seeded-prod-admin block** (verified lines 66–74): `SEC18_SEEDED_ADMINS = ['contact@aalb.org', 'sarama@petrecovery.app']` — originally seeded admin passwords are in git history, so these accounts are refused at the credentials layer *regardless of password* unless `SEC18_ROTATED === 'true'` (block-by-default; owner must rotate live DB hashes first). Credentials-path only — OAuth logins for those emails are not blocked. Duplicated verbatim in `app/api/mobile/auth/login/route.js` with a "keep in lockstep" comment. CLAUDE.md: don't "fix" it; never seed literal credentials.
- **Founder-admin bootstrap** (verified line 27, 322): `FOUNDER_ADMIN_EMAILS = {'kevin.thakkar3791@gmail.com'}`; the `jwt` callback forces `token.role = 'ADMIN'` for that email and persists it to the DB once per session (`token.founderAdminSynced`) — the first-admin chicken-and-egg fix.
- **Session**: `strategy: 'jwt'` (JSDoc-cast to `SessionStrategy` so TS routes importing `authOptions` type-check), `maxAge` 30 days. No DB sessions/adapter — OAuth account linking done manually in callbacks.
- **Pages**: `signIn: '/login'`, `signOut: '/'`, `error: '/login'`, `newUser: '/onboarding'` — **`frontend/app/onboarding/` does not exist** (verified), so a brand-new OAuth user lands on the 404 page.
- **Callbacks**: `signIn` finds-or-creates OAuth users (`role: 'USER'`, `emailVerified: now` since OAuth proves the address), links `Account`, backfills `emailVerified`/`profileImage`; `jwt` copies `id/role/firstName/lastName/emailVerified` onto the token, falls back to DB lookup on OAuth, honors `trigger === 'update'`, applies founder override; `session` exposes those on `session.user`; `redirect` allows relative + same-origin URLs only (no open redirect).

### 7.2 Middleware — `frontend/middleware.js`

Matcher: everything except `_next/static`, `_next/image`, `favicon.ico`, `public/`. Order:

1. **Canonical-host 301**: `petrecovery.org`/`www.petrecovery.org` → `https://www.reunitepets.org` (path+query intact).
2. **Bot-probe fast path**: `.php`, `wp-admin|wp-content|wp-includes`, `.well-known/`, `xmlrpc`, `phpmyadmin`, `mysql`, `.env`, `.git` → empty 404.
3. **Health**: `/api/health`, `/_health` → 200 `{"status":"ok"}`.
4. **Skips**: `/_next`, `/static`, **`/api/auth/*`** ("let NextAuth handle its own routes") and static-extension files. Consequence: the middleware `RATE_LIMIT_CONFIG` entries for `/api/auth/register|login|forgot-password` and the CAPTCHA rule for `/api/auth/register` are **dead code** — those routes self-limit via `app/lib/rateLimit.js` (`RateLimitPresets.AUTH`).
5. **Rate limiting** for other `/api/*`: in-memory per-IP sliding window ("use Redis in production" comment); exceeded → 429 with `Retry-After`.
6. **Auth gate** (verified lines 43–58, 256–265): `PROTECTED_ROUTES` = `/dashboard`, `/settings`, `/missions/new`, `/missions/edit`, `/rescue-forces/create`, `/admin`; `ADMIN_ROUTES` = `/admin`, `/api/admin` (prefix match). No JWT → **307 redirect to `/login?callbackUrl=<pathname>`** (this applies to `/api/admin/*` too — an unauthenticated API hit gets an HTML redirect, not a 401). JWT present but `role !== 'ADMIN'` on an admin route → **403 JSON** `{"error":"Forbidden","message":"Admin access required"}` — even for HTML pages. This trusts the (up to 30-day-old) JWT role; demotion isn't picked up here.
7. **CAPTCHA**: POSTs to `/api/missions|/api/contact|/api/reports` without `x-recaptcha-token` → 403 when `REQUIRE_CAPTCHA === 'true'`.
8. Security headers (CSP, X-Frame-Options SAMEORIGIN, etc.) on everything else.

### 7.3 Role model & authorization idioms

`User.role UserRole @default(USER)`; `UserRole` = USER, GUEST (device-keyed quick-join volunteers), PATROL (barely used), MODERATOR (honored by `requireStaffOrAdmin` and `/api/admin/moderation`), ADMIN. Two coexisting role-check idioms:

- **JWT-trusting**: `app/lib/permissions.js` — `getUserRole(session)`, `requireAdmin`/`requireStaffOrAdmin` (throw `PermissionError` 403, log `auth.permission_denied`), `canEditCase`/`canAssignCase` (ADMIN-only for now), `isAdmin`/`isStaff` for UI.
- **DB-fresh**: `app/lib/authz.js` — `getUserRole(userId)`/`isAdmin(userId)` read fresh from DB ("a long-lived token can carry a stale role"), plus `userHasCaseAuthority` (platform ADMIN or the case reporter; a command role in an assigned force stopped counting 2026-11-12, see `app/lib/searcher.js`) and `userIsSquadLeader`. `app/lib/missionControl/guard.js` holds the older mission routes' checks: `ownVolunteerId`, `mayKnowThePeople`, `ownsPet`, `isStaff`.

Scoped roles: `PetShareRole` (VIEWER/CAREGIVER) enforced by `app/lib/petOwnership.js` (`requirePetAccess` ladder VIEWER < CAREGIVER < OWNER; strangers get **404, not 403** so pet ids aren't probeable); `RescueForceMemberRole`; `CommunityRole`.

Admin pages gate access in **three layers**: middleware (307/403), client `useSession` effects on every `/admin/**` page (unauthenticated → login; non-admin → `/dashboard`), and per-handler API checks (session-JWT flavor, e.g. `api/admin/analytics`; DB-fresh flavor via `isAdmin()` on the dangerous ones, e.g. `admin/migrate`, `admin/wipe-squads`, `admin/seed-welcome`).

### 7.4 Registration, verification, password reset

- **Register** (`/register` 5-step wizard → POST `/api/auth/register`): self rate-limited; email regex, password ≥ 8, firstName ≤ 100, optional US-ish phone; **an existing email** is sent the set-password link (the `/forgot-password` token, `app/lib/passwordLink.js`) and answered 409 `EMAIL_HAS_ACCOUNT`, the same for every existing account (it was a generic 400, which still told an existing address apart by its status, and left a guest reporter with no way in); bcrypt cost 12; 32-byte hex verify token stored as **sha256 hash** with 24h expiry; user created with `role: 'USER'`, `emailVerified: null`; deliberately **no auto-login** (verification-gated).
- **Verify** (`/verify-email?token=` → POST `/api/auth/verify-email`): hashes incoming token, matches + unexpired → sets `emailVerified`, clears token; success auto-redirects to `/login?verified=true` after 3s. GET is an unauthenticated resend (`?email=`) always returning generic success. Login is impossible until verified.
- **Forgot** (`/forgot-password` → POST `/api/auth/forgot-password`): rate-limited; **always the same success message** whether or not the user exists, and every response padded to ≥500ms (`ensureMinResponseTime`) against timing enumeration; sha256-hashed `resetToken`, **1h expiry**. Explicitly no `passwordHash` gate — this is how OAuth-only and quick-report temp-password accounts first set a usable password.
- **Reset** (`/reset-password?token=` → POST `/api/auth/reset-password`): hashed-token lookup via `resetToken @unique`; unknown → 400 INVALID_TOKEN; expired → clears token, 400 TOKEN_EXPIRED; success → bcrypt-12 new password, clear reset *and* verification tokens, and **set `emailVerified` if null** (clicking an emailed token proves address ownership).

### 7.5 Unauthenticated behavior cheat sheet

| Hit (no session) | Result |
|---|---|
| `/dashboard`, `/settings*`, `/missions/new`, `/missions/edit*`, `/rescue-forces/create` | Middleware **307 → `/login?callbackUrl=<path>`** (server-side, no JS needed) |
| `/admin*` pages | Anonymous: 307 to login; logged-in non-admin: **403 raw JSON** |
| `/api/admin/*` | Anonymous: 307 HTML redirect (not 401); non-admin token: 403 JSON; handlers additionally 401/403 |
| Most client-protected pages (`/pets*`, `/alerts`, `/profile`, `/notifications`, `/hub/new`, `/sightings/report`, …) | 200 with client shell; redirect only after JS runs. Some omit `callbackUrl` (`/alerts`, `/profile`, `/dashboard`); `/hub/new` and `/shelter/request` use `?redirect=` |
| `/shelter/dashboard` | Server `redirect('/login?callbackUrl=/shelter/dashboard')` — 307 without JS |
| `/pets/view/<token>` | 200 anonymous (invalid tokens render the page, which then shows not-found from the API's 404) |
| Auth pages | Public 200; login pushes `callbackUrl` (default `/dashboard`) |
| Host `petrecovery.org` | 301 → `https://www.reunitepets.org` |
| Bot-probe paths | Empty 404 |
| `/api/health`, `/_health` | 200 `{"status":"ok"}` |

### 7.6 Known security caveats

- Middleware admin checks read the `role` out of the sign-in cookie as it stands (it cannot ask the database), so the middleware is never the only check: every handler under `api/admin` checks for staff itself (`__tests__/admin-routes-check-staff.test.js`). A session read (`getServerSession`, `/api/auth/session`) re-reads the role of any token that claims more than USER from the database, and a session update copies nothing from the request (`app/lib/auth.js`, 2026-11-12).
- SEC-18 lockout covers credentials + the mobile mirror only, not OAuth.
- `pages.newUser: '/onboarding'` points at a nonexistent route (404 for new OAuth users).
- Webhooks (`resend`, `twilio`) **skip signature verification with a warning when their secrets are unset**.
- Unauthenticated endpoints exposing live operational data: `mapping/heatmap`, `rescue-forces/[id]/live-missions`, division mission lists, `shelters/enrich`. (`mission/[missionId]/stream` takes a session; `dev/seed-coverage` answers 403 in production.)
- Test suites lock in past incidents by SEC number (see §11): SEC-1 mission command authz, SEC-3 PII leak, SEC-14 wipe-squads, SEC-15 cleanup-sessions, SEC-20 reports dashboard, SEC-22 registration oracle.

---

## 8. UI System

### 8.1 Root layout & providers

`frontend/app/layout.js` is the single global shell: `globals.css`, **Inter** via `next/font/google` (`--font-inter`), **Leaflet 1.9.4 CSS from unpkg loaded globally in `<head>`** (SRI-pinned; every page pays for it; maps break stylistically if unpkg is unreachable), site-wide `metadata` (OG/Twitter cards pointing at the CDN logo on `petrescue.b-cdn.net`), viewport `maximumScale: 1, userScalable: false`. Provider nesting on `<body className="… bg-midnight-50 text-midnight-900">`:

`SessionProvider` → `ModeProvider` (`app/contexts/ModeContext.js`, 'pet-owner' vs 'patrol', localStorage) → `PushNotificationProvider` → `GPSProvider` (`app/lib/gpsService`) → `ErrorBoundary` → `ClientProviders` (= `ToastProvider` + `CapacitorBootstrap` + `StandaloneHome`) → `OfflineBanner` → `Navigation` → `OwnerSearchStrip` (§8.2) → `<main>` → `SiteFooter` → `GlobalBottomNav`. `<main>` has no bottom padding: `SiteFooter` clears the phone tab bar (`pb-24`), and routes without the footer (immersive) hide the tab bar too; padding `<main>` drew a pale band above the footer.

**16 nested layouts**: metadata-only passthroughs built on `buildShareMetadata` for `about, advice, care, contact, hub, login, lost-and-found, register, rescue-forces, shelters`; `app/report/layout.js` (full-screen wizard overlay, `fixed inset-0 z-50`, covers the nav); `app/pets/[id]/layout.js` (client "pet shell": breadcrumb + identity row + 4 tabs). Global conventions: `app/loading.js` (Sarama mascot + spinner), `app/error.js`, `app/not-found.js` — **no per-route `loading.js`/`error.js` anywhere else**.

### 8.2 Global nav

**House rule (2026-07, hardened 2026-07-27 after the hat system was deleted)**: the top bar is IDENTICAL for every person on every route — same h-16 height, same Report CTA, same five center links (Pet Care · Lost & Found · Rescue Forces · Shelters · Hub), rendered from the frozen `CENTER_LINKS` array in `Navigation.js`. It does **not** vary with the route, with sign-in state, with shelter membership, or with anything else; the sole session-dependent slot is Sign in/Join vs bell + account menu. Anything person-specific (your shelter, your rescue forces) lives in the account menu, never in the bar. The short-lived Owner/Searcher "hat" chrome (`app/contexts/HatContext.js`, `docs/PRODUCT_IA_PLAN.md` §6) is **deleted**: a bar that rearranges itself as you move around reads as broken. `/care` redirects signed-in visitors to `/pets` (`app/care/CareGate.js`), which is how one Pet Care link serves guests and members without the bar changing. Two permitted variations only: **subtabs** below the bar (`sticky top-16`), and **whole-bar removal** inside immersive takeovers — each of which must ship a visible way back out (Mission Control's back button → the pet's page, `/cases/<caseNumber>`; the portal's "Exit to ReunitePets" → `/`). **Probably Earth is a whole-bar removal, and it is the largest one.** The game at `/geo` used to be ordinary pages under this bar with its own subtabs below, and only a round or a room in progress took the screen. It got a name and an address of its own (probablyearth.com), and a player arriving there should not be looking at a navigation bar for a lost pet service, so the entire `/geo` tree is now a takeover on both hosts. It buys that the same way every other takeover does: a visible way out on every page. The game's own header carries its links, and `GeoFooter` carries "Made by ReunitePets" off the game entirely; the screens where even that header goes (a round, a room) keep their own X. `__tests__/global-chrome.test.js` checks both halves, the takeover and the way out.

**One approved exception, under the bar and never in it (founder, 2026-11-17).** Someone who reported a lost pet without an account had no way back to the search but the link they saved: on `/` their own dog was a stranger's card ("I've seen Rufus"), the menu said nothing and the Home tab sent them to `/login`. The founder said yes to: "show a slim '<Pet>'s search' banner under the top bar on every page, only in the browser that reported it. ... The bar itself stays identical; a strip below it links to their search." That strip is `app/components/OwnerSearchStrip.js`, mounted in `app/layout.js` right after `<Navigation />` and above `<main>`: one line, 44px to tap, 16px type, "Rufus's search · Missing 3 days" (the pet's page's own words, `caseTimeline`) with the lost dot and a chevron, linking to `/mission-control?mission=<caseNumber>`. It shows only when nobody is signed in and `GET /api/owner/open-search` answers, for this browser's own cookies, with an open lost search this browser reported (`openSearchesMadeHere` in `app/lib/ownerKey.js`: the owner's key plus the "made here" cookie, so an emailed owner's link does not count); with several, the newest. The key stays in its HttpOnly cookie and the strip's words come from that answer alone (`app/lib/ownerStrip.js`). A signed-in owner gets nothing here: the account menu and the dashboard reach their search. Not drawn on immersive routes (they have their own way back) or under the report form's overlay. It asks once per page load and again only on coming back from `/report/*` or `/mission-control`, where a search is made or closed. Nothing is reserved while the answer is unknown, so a browser without a key never moves; for an owner the strip appears when the answer comes and moves the page down by its own height, once (the key cannot be read by script and the pages are not drawn per visitor, so it cannot be known at first paint). It is not sticky, so subtabs at `sticky top-16` still sit right under the bar. It is the only addition: `Navigation.js` and `GlobalBottomNav.js` do not know it exists, and nothing else person-specific goes above or below the bar. Enforced by `__tests__/global-chrome.test.js` and `__tests__/owner-search-strip.test.js`.

Where chrome hides is decided in ONE place, `app/lib/navChrome.js` (`isImmersiveRoute` for the top bar — currently `/mission-control`, `/my-shelter` (the hat-gated shelter portal with its own sidebar chrome, `app/my-shelter/PortalShell.js`), `/rasuwa` (the Nepal flood letter tool: crisis page for a non-pet audience, way back out = the footer's ReunitePets link), and `/geo/play` + `/geo/room` + `/geo/script/play` (Probably Earth, the guessing game, while a round or a room is in progress; the HUD's X returns to the game's lobby, which, like the room browser and the rankings, is an ordinary page with the game's subtabs under the bar; docs/GEO.md). A build with `NEXT_PUBLIC_SITE=geo` (`app/lib/navChrome.js`, `SITE`) is the game's own site and has no pet chrome at all: one deployment is one site, decided at build time, never per host or per person; `hidesBottomNav` adds the report/join wizards and pet edit/medication wizards for the tab bar). Enforced by `__tests__/global-chrome.test.js`: no page/layout may ship its own `sticky top-0`/`fixed top-0` bar (page-local sub-headers anchor BELOW the bar with `sticky top-16 z-40` — see `/hub/search`, `/messages`), and the nav components may not grow ad-hoc route conditionals. Screens that must fill the viewport size themselves `h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-4rem)]` (chat at `/messages/[id]`, `/simulate`, auth-page centering).

- `app/components/Navigation.js` — THE universal sticky top bar (`sticky top-0 z-50 bg-midnight-900`, h-16). Renders on every route incl. auth pages; the five center links are constant for everyone; the right slot alone is auth-adaptive (members get bell + account menu, which carries admin links and the "your places" rows; guests get Sign in/Join), and while the session resolves a fixed-size placeholder holds that slot so the bar never reflows. Logo has an explicit 56px box (no CLS while the CDN image loads); labels are `whitespace-nowrap` with lg→xl compaction (icon-only logo, avatar-only chip, `px-3` pills below `xl`). Mobile: hamburger → 300px right drawer.
- `app/components/OwnerSearchStrip.js` — the one approved strip under the bar (above, 2026-11-17): a guest owner's way back to their own open search, only in the browser that reported it.
- `app/components/GlobalBottomNav.js` — mobile-only (`lg:hidden`) fixed bottom tab bar, same four tabs for everyone: Home(/dashboard), Pet Care, raised circular **flash-yellow Report FAB** (`-mt-6`; opens `app/components/ReportChooser.js`, a sheet asking lost or found, since 2026-11-09: it went straight to `/report/new` and four of ten persona walkers who had FOUND an animal landed on "What kind of pet is missing?"), Lost & Found, Shelters. Hidden per `hidesBottomNav` (immersive + wizard flows; shows on auth pages); includes `h-safe-area-inset-bottom` spacer.
- **No global footer** — footers are per-page inline (e.g. `FooterCta()` in `app/page.js`). Mission Control ships its own chrome (`app/mission-control/Search.js`: a link back to the pet's page at the top of its column).

### 8.3 Component directories (two libraries + route-local)

**A. `frontend/app/components/`** (`@/app/components/*`): shell/providers (`SessionProvider`, `ClientProviders`, `PushNotificationProvider`, `PushNotifications`, `RealtimeProvider`, `ErrorBoundary`, `CapacitorBootstrap`, `StandaloneHome`, `Navigation`, `GlobalBottomNav`, `ModeSwitcher`, `NotificationBell`); forms (`BreedSelector`, `CitySelector`, `ColorSelector`, `ImageUpload`, `PhoneVerification`, `ReCaptcha`, `ShelterSearch`, `SocialLoginButtons`); brand/sharing (`SaramaChat`, `SaramaLogo`, `SocialShare`, `OpenGraphMeta`, `PrintFlyer`); maps (`PetMap`, `SquadCoverageMap`; tiles from `app/lib/maps/tiles.js`); matching (`MatchesPanel`, `PotentialMatches`); **`mission/`** SAR toolkit (`SARMapView` — Esri World Imagery satellite + inverted OSM street view, probability zones; `MissionCommandCenter`, `SearchPlannerPanel`, `ProbabilityZoneAdjuster`, `SightingModal`, `VolunteerPanel`, `MapLegend`, …); **`missionControl/`** widgets (`CommandCenter`, `MissionMap`, `FlyerTracker`/`FlyerMapView`/`FlyerProgress`/`FlyerMarkButton`, `SquadChat`, `VoiceRecorder`, `CaseOutcomeModal`, `ScoutTipsPanel`, `OwnerPulse`, `ShareMission`, `ActivationSwitch`, …); **`coordination/`** (`SearchAreaMap`, `SightingForm`, `SquadChat`, `ParticipantList`); domain bits (`care/GoodStuff`, `medications/{MedCards,MedIcon}`, `pets/RescueReadiness`, hand-rolled SVG icon sets in `icons/`); **`ui/`** state widgets (`Toast`, `Skeleton`, `OfflineIndicator`, `FeedbackWidget`, `ErrorBoundary`).

**B. `frontend/components/`** (`@/components/*`): **`ui/`** design-system primitives via `components/ui/index.js` — `Button`/`IconButton`/`ButtonGroup` (primary = flash-yellow, secondary = midnight, + outline/ghost/danger/success/warning/link), `Card*`, `Badge`/`StatusBadge`/`CountBadge`, `EmptyState`/`CardSkeleton`/`ListItemSkeleton`, `PageLayout`/`PageHeader`/`PageContent`/`PageSection`/`Breadcrumbs`, `cn()`; plus `BottomSheet`, `CaseHeader`, `CaseRail`, `ExpandablePanel`. (`squad/`, the dark SquadHubV2 system, was deleted with the member-area rebuild; the force pages live in `app/rescue-forces/[id]/`.) **`case/`**: `MatchCard.jsx`, `TaskCompletionModal`, `matchGating.js`. **`maps/`**: `AppleMap.js` (MapKit JS wrapper; hook `app/lib/maps/useAppleMap.js`, server token minting in `app/lib/maps/appleMapServer.js`). Root: `CitySearchInput`, `LoadingSkeleton`, `OfflineBanner`, `WaiverModal`.

**C. Route-local trees**: `app/cases/[caseNumber]/components/` (LastSeenMap, HowToHelp, WaysToHelp (its rows), Activity ("What happened"), OtherPets, ShareSheet, SightingSheet, StickyActions, RecoveryKitPanel; wording from `app/lib/caseLabels.js`, shared with the board's `PetCard`); `app/components/help/` (shared by a force's tabs and a pet's page: `NeedCard`, `SearchPartyCard`, `JoinForceSheet`); `app/mission-control/` (rebuilt from a blank page 2026-12-23: `Search.js` the shell, `Owner.js` and `Helper.js` the two columns, `SearchMap.js` (plain Leaflet: where the pet was last seen, its path, the areas by state), `AreaRecord.js`, `ui.js` (the one yellow `Main`, `Plain`, `Quiet`, `Gear`, `Finding`, `Rows`), `useSearch.js` (the picture, the board and the plan, read every 20 seconds, and every write); the words and the order of the steps are in `app/lib/searchSteps.js`, the record's words in `app/lib/searchRecord.js`, the helper's identity in `app/lib/helperIdentity.js`; the "pet is home" dialog is `app/components/MarkReunitedModal.js`. Everything that was in `SearchScreen.js`, `steps/`, `desktop/`, `components/`, `hooks/` and `lib/` was deleted that day); `app/simulator/components/`; `app/simulate/components/`.

### 8.4 Design language

- **Palette** (`tailwind.config.js`): "Midnight Blue + Flashlight Yellow" — custom `midnight` 50–950 scale (900 = `#0f172a`, the nav color) and `flash` yellow 50–900 (400 = `#facc15`, the CTA color). `darkMode: 'class'`; custom shadows `soft`/`card`/`card-hover`/`glow-flash`/`glow-danger`; animations `fade-in`, `slide-up`, `pulse-soft`.
- **Pet colors** (`app/lib/petColors.js`, one meaning each on every page): lost red `#dc2626`, found blue `#0284c7`, reunited green `#059669` always with a check mark (`app/components/PetStatusDot.js`, and the check in map pins), sighting orange `#ea580c`. The found-pet wizard and the Report menu's found item are blue. Navy and yellow buttons get a soft same-color shading from one rule in `app/globals.css` (any `a`/`button` with `bg-flash-400` or `bg-midnight-900`); pet colors stay flat. Enforced by `__tests__/pet-colors.test.js`.
- **`app/globals.css`** duplicates the palette as CSS variables, adds semantic colors, light/dark sets (`.dark`), mobile base rules (44px touch targets, 16px inputs to prevent iOS zoom, `overflow-x: clip` on html/body — **must stay `clip`, not `hidden`**: `hidden` turns body into a scroll container and silently breaks every `position: sticky` descendant incl. the navbar, safe-area utilities), Leaflet mobile control sizing, `.skeleton` shimmer, `prefers-reduced-motion` kill-switch, print styles hiding nav.
- **Second design system in the same file**: "Squad Hub — Bioluminescent" — `--hub-*` variables (near-black backgrounds, cyan/violet/yellow glows), `.squad-hub` + `.hub-aurora` + `.hub-grid`, urgency-pulsing card glows (`hub-case-high/medium/low`), dark Leaflet overrides, mission-control keyframes. Its only JS consumer, `components/squad/`, was deleted; the CSS remains for the mission-control surfaces.
- **Brand assets**: `frontend/lib/brandAssets.js` — all logos + Sarama mascot from `https://petrescue.b-cdn.net`. Icons: lucide-react.

### 8.5 Maps

Stack: `leaflet@1.9.4`, `react-leaflet@4.2.1`, `leaflet-draw@1.0.4`. All map components are client-only via `dynamic(..., { ssr: false })` with spinner placeholders. Tiles: every map draws OpenStreetMap tiles from `app/lib/maps/tiles.js` (dark screens invert them with `map-tiles-dark`; the light pages mute them with `map-tiles-calm`); satellite views use Esri World Imagery from the same module. `__tests__/map-tiles.test.js` fails on a tile address written anywhere else.

| Page | Map component |
|---|---|
| `/` | `BrowseMap` (dynamic) |
| `/lost-and-found` | `app/lost-and-found/BrowseMap.js` (list/map toggle) |
| `/cases/[caseNumber]` | `components/LastSeenMap.js` (leaflet, dynamic) |
| `/mission-control` | `app/mission-control/SearchMap.js`: the standard tiles in grey, one large yellow mark where the pet was last seen, small marks for earlier sightings and where it was lost joined in time order, the areas as thin outlines with their name and state, yellow for ground being searched or picked and a fading green for ground that was searched. A click on an area picks it (in the helper's list) or opens its record; a click anywhere marks a sighting's place while that form is open. Labels are built as text nodes, never markup |
| `/rescue-forces` | `ForceDirectoryMap` (every force's area + town chips) |
| `/rescue-forces/[id]` (all three tabs) | `(tabs)/ForceMap.js` via `ForceMapSlot` (above the tabs on a phone, beside the Pets list on a computer; one map at a time) |
| `/report/new`, `/report/found` | Leaflet location pickers (report/new also Apple MapKit autocomplete) |
| `/patrol/join` | Leaflet radius map |
| `/simulator` | `SimulatorMap.js` (animated Monte Carlo playback) |
| `/simulate` | `SimulationMap.tsx` (full-screen) |
| `/admin/divisions/create` | **leaflet-draw** polygon editor (injects `leaflet.draw.css` from unpkg at runtime) |
| widgets | `SquadCoverageMap`, `SearchAreaMap`, `SightingForm`, `FlyerMapView`/`FlyerTracker`, `MissionMapPanel`; `components/maps/AppleMap.js` for shelter/place search |
| `/geo/play` | `AppleLookAroundPane` + `AppleGuessMap` (MapKit JS Look Around). Apple is the only imagery: Google went in 2026-09 (founder direction), along with `GoogleStreetViewPane`, `GoogleGuessMap` and `app/geo/lib/googleMaps.js`. Not Earth (`NotEarthPane`, NASA panoramas) was retired 2026-09-23 |
| `/geo/script/play` | `AppleScriptMap` (MapKit, Muted Standard, `map.labels = false` and points of interest off, so Apple writes nothing on it; the country names are the game's own, from `country-labels.json`, and nothing smaller is ever named because in South Asia a state name is the answer). No imagery pane: the round is a sentence. The reveal draws the language's regions as polygon overlays, because the answer is an area. When MapKit says no (a clone, localhost, a preview, a spent quota) the round falls back to `LeafletScriptMap`, which draws the world from the bundled Natural Earth 1:110m polygons with no key, no quota and no bill; the refusal is latched for the rest of the game. Only an error moves the round: an earlier build read three seconds of silence as a refusal and put that fallback in front of players on a site where Apple works. Country names on both maps are placed by `app/geo/lib/countryLabels.js`, which drops a name whose box would land on one already drawn |

### 8.6 Motion & charts

framer-motion (v12.23) used narrowly: `CasePageClient` + its six components (entrance fades/slides), `/about-sarama`. Everything else is CSS keyframes. recharts (v3.6) has exactly one consumer: `app/simulator/components/BatchCharts.js`; `/admin/analytics` deliberately uses a hand-rolled `SimpleLineChart`.

### 8.7 Loading / error / offline / toasts

Loading: `app/loading.js` (Sarama pulse); per-map dynamic-import placeholders; skeletons (`components/LoadingSkeleton.js`, `app/components/ui/Skeleton.js`, `CardSkeleton`/`ListItemSkeleton`, `.skeleton` shimmer). Errors: `app/error.js` (logs `[ERROR-PAGE]`), `app/not-found.js`, two ErrorBoundary components (root-wrapping one in `app/components/`). Offline: `components/OfflineBanner.js` (global slide-down + 3s "reconnected" flash), `app/components/ui/OfflineIndicator.js`, `/offline` page, `public/offline.html` (SW navigation fallback). Toasts: `ToastProvider` wired in `ClientProviders`.

### 8.8 PWA & Capacitor

- `public/manifest.json`: name ReunitePets, `start_url: /dashboard`, standalone, theme `#F5A623`, CDN icons, 3 shortcuts (**pointing at legacy `/cases/new`, `/cases` routes**), screenshots.
- `public/sw.js` (cache `petrecovery-v2`): **navigations are network-only** with `offline.html` as sole fallback (comment documents a stale-HTML outage that forced this); cache-first for `/_next/static/`; network-first for other GETs; skips `/api/`; full push pipeline (`notificationclick` deep-links to `/cases/:id` and `/messages/:id`, `pushsubscriptionchange` re-subscribe, VAPID via postMessage). A second push-only SW `public/sw-push.js` is registered by `app/lib/missionControl/usePushNotifications.js`; the main SW is registered in `app/components/PushNotifications.js`.
- `app/components/StandaloneHome.js`: in standalone display-mode, redirects `/` → `/dashboard`.
- `frontend/capacitor.config.ts`: appId `com.reunitepets.app`, a **remote-URL shell** loading the live site (`CAPACITOR_SERVER_URL` or `https://www.reunitepets.org`; `CAPACITOR_DEV=true` + LAN URL for live reload); `webDir: capacitor-www` (single fallback `index.html`); Capacitor v6 plugins: app, splash-screen, status-bar. `CapacitorBootstrap.js` runs only when `isNative()`: hides splash, sets status bar, routes deep links, wires Android back button.
- Responsive: desktop nav at `lg:`, drawer + bottom tab bar below (the footer, not `<main>`, clears it); safe-area utilities; 44px targets; 16px inputs; BottomSheet UIs; Mission Control is laid out for a computer first (a column of words and one map side by side from 1024px; below that the map sits above the column) per `app/mission-control/Search.js`, held by `__tests__/mission-control-screen.test.js`.

### 8.9 Screenshot advisories

1. Every Leaflet page: maps mount after hydration, then fetch tiles over the network — wait for tile paint. Worst: `/simulator`/`/simulate` (animated playback); `/mission-control` fits its map once the board has answered, so wait for the area names to show, `/admin/divisions/create` (runtime CSS injection).
2. `/about-sarama`: framer-motion entrances — early screenshots catch opacity-0 elements.
3. `/simulator`: recharts renders only after a batch run completes.
4. `/rescue-forces/[id]`: the map is drawn once the browser reports its width (`ForceMapSlot`), so it paints a beat after the page; the Member button and the unlocked Discussion render only when signed in as a member.
5. Client-fetch-after-mount everywhere: nav hits `/api/dashboard` + `/api/notifications`; badges settle ~1s after load; route transitions flash the Sarama loader.
6. External assets: brand images from `petrescue.b-cdn.net`, Leaflet CSS from unpkg, MapKit JS from Apple — a sandboxed bot without those hosts gets logo-less pages and unstyled maps.

---

## 9. Seed Data & Local Dev

### 9.1 Seed script inventory (`frontend/prisma/`)

Wiring (`frontend/package.json`): `npm run seed` → `seed.js` (also `prisma.seed`); `npm run seed:metros` → `seed-metro-areas.js`; `npm run clear:squads` → `clear-squads.js`; `npm start` runs `sync-legal-docs.js` at boot. Run manually with `node prisma/<file>`: `seed-sample-data.js`, `seed-rescue-hub.js`, `seed-forum-content.js`, `seed-rescue-squads.js`, `seed-chicago-squad.js`, `seed-welcome-announcement.js`.

- **`seed.js`** — admin user from `SEED_ADMIN_EMAIL` (default `contact@aalb.org`) with `SEED_ADMIN_PASSWORD` or a generated random password (never a repo literal — SEC-18); 3 `LegalDocument`s: `terms-of-service`, `liability-waiver`, `privacy-policy` (all v1.0.0).
- **`seed-metro-areas.js`** — 35 legacy `Community` rows (`METRO_AREA`); requires the `contact@aalb.org` admin first.
- **`seed-rescue-squads.js`** — 24 `RescueForce` rows (Chicago + 4 suburbs + 19 metros incl. "Austin Rescue Force" — **collides by unique name** with the sample-data force; whichever runs first wins).
- **`seed-rescue-hub.js`** — 10 `ForumCategory` (`welcome`, `lost-pet-support`, `found-pet-help`, `transport`, `foster`, `shelter-talk`, `training`, `success-stories`, `urgent`, `general`), 14 `Badge` (`first-post` … `founding-member`), 1 `ForumAnnouncement`.
- **`seed-forum-content.js`** — users `sarama@petrecovery.org` + 4 example.com members (no passwords), 6 Sarama threads with **non-deterministic slugs** (title-slug + `Date.now().toString(36)` suffix), replies, badge awards. Requires seed-rescue-hub categories.
- **`seed-welcome-announcement.js`** — ADMIN user `sarama@petrecovery.app` (**auth-blocked by SEC-18** unless `SEC18_ROTATED=true`) + pinned ANNOUNCEMENT `SquadActivity` per active force.
- **`seed-chicago-squad.js`** — **broken against the current schema**: writes `Case.missionNumber` (schema: `caseNumber`), `CaseParticipant.caseAssignmentId`/`role` (schema: `assignmentId`, no role), `SquadTask.creatorId`/`missionId` (schema: `createdById`/`caseId`). Throws on first query. Treat as legacy (`CHI-2024-000N` cases, 9 `@test.com` users, password `testuser123`).
- **`sync-legal-docs.js`** — boot-time version sync of terms-of-service only; never exits non-zero.
- **`clear-squads.js`** — deletes all `RescueSquadMember` + `RescueSquad` rows.

### 9.2 `seed-sample-data.js` (the local-dev/screenshot seed) — full inventory

All users share password `LocalDevScreenshots1!`; all email-verified and ToS-accepted (v1.0.0).

**Users**: `admin@localdev.test` (Avery Admin, ADMIN), `sarah@localdev.test` (Sarah Chen), `mike@localdev.test` (Mike Rodriguez), `david@localdev.test` (David Lee) — all USER except admin.

**Pets** (both owned by admin, each with a random 32-byte base64url `publicViewToken`): **Max** — DOG, Golden Retriever, age 4, MALE, neutered, Golden, LARGE, 65 lb, microchip `985112004567890`, photo `/seed/max.svg`, vet Dr. Reyes / Austin Vet Clinic / `512-555-0188`; **Luna** — CAT, Domestic Shorthair, age 2, FEMALE, Black, SMALL, 9 lb, `/seed/luna.svg`.

**Medication**: one `PetMedication` for Max — **Apoquel**, 16 mg, PILL, DAILY at `08:00`/`20:00`, 42 remaining, refill alert at 10. (No `MedicationDose` rows despite the header comment.)

**Pet share**: Luna shared with `sarah@localdev.test`, CAREGIVER, ACTIVE. **Health Book**: 3 `PetVaccination` for Max (Rabies, DHPP, Bordetella — Bordetella expiring in 30 days), 7 `PetWeightEntry` (66.5→65 lbs, monthly).

**Cases** (upserted by unique `caseNumber`):

| caseNumber | Pet | Type | Status | Reporter | Notes |
|---|---|---|---|---|---|
| `AUS-2026-0001` | Max (linked `petId`) | LOST | IN_PROGRESS, HIGH | admin | Zilker Park, DOOR_DASH, $500 reward, 312 views |
| `AUS-2026-0002` | Whiskers (orange tabby) | LOST | ACTIVE, NORMAL | sarah | Hyde Park, WINDOW_ESCAPE |
| `AUS-2026-0003` | "Unknown (found)" golden | FOUND | ACTIVE | mike | Barton Springs, FOUND_WANDERING |
| `AUS-2025-0099` | Biscuit (Beagle) | LOST | REUNITED | david | resolved REUNITED, foundBy = sarah |

Plus: 2 `CaseSighting` on `AUS-2026-0001` (sarah @ Barton Creek Greenbelt trailhead, certainty 4, verified; mike @ Barton Springs Pool, certainty 5, unverified); 2 `CaseUpdate` (one pinned); `MissionControl` for `AUS-2026-0001` in LIVE_SEARCH, activated by admin (OWNER), initialRadius 3.

**Rescue Force** (table `RescueSquad`): **Austin Rescue Force** — Austin TX 78704, zips `["78701","78704","78751"]`, CITYWIDE, center 30.2672/-97.7431, r=15mi, VETERAN, 4350 squadPoints, badges `["first_reunion","night_owls"]`, 17 reunions. Divisions `North Austin` / `South Austin`. Members: admin=FOUNDER (no division), sarah=LEADER (North), mike=MEMBER (South), david=MEMBER (North). `CaseAssignment` Max's case → force (ACTIVE) with `CaseParticipant` rows for admin/sarah/mike; 3 `SquadActivity`; 2 `SquadTask` ("Search Barton Creek Greenbelt east entrance" SEARCH_AREA/HIGH/IN_PROGRESS → sarah; "Call Austin Animal Center" SHELTER_CHECK/AVAILABLE); 1 `SquadPost` by sarah + 1 comment by mike, plus a search party for Max next Saturday at 9 (sarah and david going), a sighting (mike), a question (david) and a hello (admin), and sarah's pinned announcement "How we search. Read this first." Neighboring sample forces: Round Rock (outline), Pflugerville, Cedar Park.

**Hub**: categories `lost-pet-support`, `success-stories`, `general` (deterministic slugs; `lost-pet-support` is the slug the production seeds use and `/hub` lists); thread **`tips-for-shy-cats-hiding-nearby`** by sarah in `lost-pet-support` (URGENT, geo-tagged Austin); 2 replies; `ForumProfile` for admin/sarah/mike (trust 2, reputation 120).

**Conversation**: links `AUS-2026-0001` ↔ `AUS-2026-0003` (owner=admin, finder=mike, matchScore 92) with 3 messages. **Shelters**: Austin Animal Center (7201 Levander Loop, 78702) and Austin Pets Alive! (1156 W Cesar Chavez St, 78703, `isNoKill=true`), both verified. **Alerts/notifications**: one `Alert` for admin on `AUS-2026-0002` (EMAIL, delivered+opened); two `Notification` for admin (SIGHTING unread with `actionUrl: /missions/AUS-2026-0001`; SQUAD_MESSAGE read).

The script ends by printing a JSON blob of key IDs (forceId, division id, case ids, pet ids, `petMaxToken`, medicationId, threadSlug, conversationId, user ids).

### 9.3 Dynamic page params → SQL against the seeded DB

Prisma table naming: most models have no `@@map`, so Postgres tables are quoted PascalCase (`"User"`, `"Pet"`, `"Case"`, `"ForumThread"`, …). Exceptions: `RescueForce` → `"RescueSquad"`, `RescueForceMember` → `"RescueSquadMember"`; mapped enums; and `missionId @map("caseId")` — the **column** is always `caseId`. Mission-ish routes resolve params via `missionWhere()` (`app/lib/shareMetadata.js`): cuid/uuid → `Case.id`, else `Case.caseNumber` — either works.

| Page route | Param | SQL for a valid seeded value |
|---|---|---|
| `/cases/[caseNumber]` | `Case.caseNumber` | `SELECT "caseNumber" FROM "Case" WHERE "caseNumber" = 'AUS-2026-0001';` |
| `/missions/[missionNumber]`, `/reports/[id]`, `/alerts/[id]`, `/join/[missionId]` | caseNumber or Case.id | same, or `SELECT id FROM "Case" WHERE "caseNumber" = 'AUS-2026-0001';` |
| `/admin/missions/[missionId]` | Case.id | `SELECT id FROM "Case" WHERE "caseNumber" = 'AUS-2026-0001';` |
| `/pets/[id]` (+ subroutes) | Pet.id | `SELECT id FROM "Pet" WHERE name = 'Max' AND "isDeleted" = false;` |
| `/pets/view/[token]` | publicViewToken (≥16 chars) | `SELECT "publicViewToken" FROM "Pet" WHERE name = 'Max';` |
| `/admin/pets/[id]` | Pet.id | `SELECT id FROM "Pet" WHERE name = 'Luna';` |
| `/admin/users/[id]` | User.id | `SELECT id FROM "User" WHERE email = 'sarah@localdev.test';` |
| `/hub/c/[slug]` | ForumCategory.slug | `SELECT slug FROM "ForumCategory" ORDER BY "displayOrder";` → `lost-pet-support`, `success-stories`, `general` |
| `/hub/thread/[slug]` | ForumThread.slug | `'tips-for-shy-cats-hiding-nearby'` (only deterministic slug) |
| `/hub/u/[id]` | User.id with ForumProfile | `SELECT "userId" FROM "ForumProfile" fp JOIN "User" u ON u.id = fp."userId" WHERE u.email = 'admin@localdev.test';` |
| `/messages/[id]` | Conversation.id | `SELECT c.id FROM "Conversation" c JOIN "Case" k ON k.id = c."lostCaseId" WHERE k."caseNumber" = 'AUS-2026-0001';` |
| `/rescue-forces/[id]` | RescueForce.id (**table `RescueSquad`**) | `SELECT id FROM "RescueSquad" WHERE name = 'Austin Rescue Force';` |
| `/rescue-forces/[id]/divisions/[divisionId]` | Division.id | `SELECT d.id FROM "Division" d JOIN "RescueSquad" rs ON rs.id = d."rescueSquadId" WHERE rs.name = 'Austin Rescue Force' AND d.name = 'North Austin';` |
| `/communities/[id]` | legacy (301'd) | `SELECT id FROM "Community" WHERE name = 'Austin Metro Area';` |
| `/lost-pet/[location]` | SEO slug, no DB | use `austin-tx` |

Useful API params: `medId` → `SELECT id FROM "PetMedication" WHERE name = 'Apoquel';`; `shareId` → `SELECT id FROM "PetShare" WHERE email = 'sarah@localdev.test';`; legal slug → `terms-of-service` | `privacy-policy` | `liability-waiver`; assignment id → `SELECT id FROM "CaseAssignment" WHERE "caseId" = (SELECT id FROM "Case" WHERE "caseNumber"='AUS-2026-0001');`.

### 9.4 Environment variables

**Required for local dev**: `DATABASE_URL` (`frontend/.env` / `.env.local`); `NEXTAUTH_SECRET`. The site's public address is built in, not configured: `getBaseUrl()` in `app/lib/config.js` returns `SITE_URL` from `app/lib/brand.js` everywhere except `next dev` (`http://localhost:3000`, or `NEXTAUTH_URL` for another port), and `auth.js` hands it to NextAuth. `NEXTAUTH_URL` and `NEXT_PUBLIC_BASE_URL` are ignored in production; enforced by `__tests__/site-address.test.js`.

**Auth-adjacent, optional** (providers register only when both halves set): `GOOGLE_CLIENT_ID/SECRET`, `FACEBOOK_CLIENT_ID/SECRET`, `APPLE_ID`/`APPLE_SECRET`; `SEC18_ROTATED` (set `'true'` only after rotating seeded-admin credentials — do not "fix"); `REQUIRE_CAPTCHA`, `NEXT_PUBLIC_RECAPTCHA_V2_SITE_KEY`/`RECAPTCHA_V2_SECRET_KEY`, `NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY`/`RECAPTCHA_V3_SECRET_KEY`/`RECAPTCHA_V3_THRESHOLD`.

**Optional integrations (all degrade gracefully when unset)**: Email — `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`; nodemailer fallback `EMAIL_SERVICE/USER/PASSWORD/FROM`; `SMTP_HOST/PORT/USER/PASS/FROM` (`lib/actions/emailService.ts`); `ADMIN_NOTIFICATION_EMAIL`. SMS — `TWILIO_ACCOUNT_SID/AUTH_TOKEN/PHONE_NUMBER/MESSAGING_SERVICE_SID/WEBHOOK_URL`. Redis — `REDIS_URL` (in-memory fallback), `RATELIMIT_TRUSTED_IP_HEADER`. Push — `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Stripe — `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_SUPPORTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID`. AI — `ANTHROPIC_API_KEY`, `AI_IMAGE_HOST_ALLOWLIST`, `AI_ANALYZE_GLOBAL_MAX_PER_MIN`, `AI_PARSE_MED_GLOBAL_MAX_PER_MIN`. Bunny — `BUNNY_STORAGE_ZONE/API_KEY/CDN_URL/STORAGE_URL`, `NEXT_PUBLIC_CDN_URL`/`CDN_URL`/`CDN_IMAGE_URL`. Maps — `NEXT_PUBLIC_APPLE_MAPKIT_TOKEN` or `APPLE_MAPKIT_TEAM_ID/KEY_ID/PRIVATE_KEY` (legacy `APPLE_MAPS_*`), `GOOGLE_PLACES_API_KEY`, `MAPTILER_API_KEY`. Shelter/microchip — `PETFINDER_API_KEY/SECRET`, `RESCUE_GROUPS_API_KEY`/`RESCUEGROUPS_API_KEY` (both spellings exist), `PETLINK_API_KEY`, `HOMEAGAIN_API_KEY`, `FOUNDANIMALS_API_KEY`, `AAHA_API_KEY`, `RAPIDAPI_KEY`. Monitoring/misc — `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_ENV_NAME`, `APP_VERSION`, `NEXT_PUBLIC_APP_URL`, app-store URLs, `SLACK_CLIENT_ID/SECRET`.

**Seed/scripts/tests only**: `SEED_ADMIN_EMAIL/PASSWORD`; `LOGIN_EMAIL/PASSWORD`, `OUT`, `SETTLE_MS`, `CHROME_PATH` (`scripts/shoot.mjs`); e2e `TEST_USER_EMAIL/PASSWORD`, `TEST_ADMIN_EMAIL/PASSWORD`, `TEST_SQUAD_LEADER_EMAIL/PASSWORD`, `PLAYWRIGHT_BASE_URL`, `DEBUG_TESTS`.

`frontend/.env.example` documents the intended split (DATABASE_URL + NEXTAUTH_* required; email "required for production"; Bunny "required for image uploads") but is slightly stale: it lists `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`/`RECAPTCHA_SECRET_KEY`, `GEOCODING_API_KEY`, and `ENABLE_*` flags that no first-party code reads, and omits Stripe, `SMTP_*`, MapTiler, microchip keys, and `SEC18_ROTATED`.

**Local-dev hazards** (`HANDOFF.md`): the dev server has historically shared the **PROD** database (port :5757) — never write test users there; never run `next build` while the dev server is up (shared `.next` corruption caused phantom 500s); verify fixes on origin, not local.

---

## 10. Link Previews

### The rule (`docs/LINK_PREVIEWS.md`, mandated by CLAUDE.md)

Every link a user might paste into a chat must unfurl as the entity it points to (pet photo, mission, squad, thread) — never the generic site logo. Preview bots (iMessage/WhatsApp/Slack/Facebook) read OpenGraph/Twitter tags from initial HTML and don't run JS, so a `'use client'` page inherits the site-wide logo card from `app/layout.js` (the "medication share link previews as the mascot" bug class). Two recipes:

- **Entity pages** (`/things/[id]`): server `page.js` exporting `export async function generateMetadata({ params })`; if the UI is client-side, split it into `<Name>Client.js` rendered by a thin server `page.js`. `generateMetadata` does a minimal Prisma `select`, returns `buildShareMetadata(...)`, and returns `genericShareMetadata()` for not-found/invalid and inside try/catch.
- **Static public segments**: a tiny server `layout.js` exporting `export const metadata = buildShareMetadata({...})`; child entity pages override automatically.

**House rules**: (1) photos beat logos — `shareImage(entity.photoUrl)`, logo only as fallback; (2) absolute image URLs — `metadataBase` is the built-in address (`getBaseUrl()`), never localhost literals; (3) **not-found never leaks** — invalid ids/tokens get the same `genericShareMetadata()` card whether the entity exists or not (critical for `/pets/view/[token]`); (4) `index` is an explicit decision, default `false` (noindex) — `true` only for pages meant to rank (active canonical case pages, hub threads/categories, static public segments, `/lost-pet/<location>`); tokenized/auth-adjacent stay noindex; (5) legacy redirect routes (`/missions/<n>`, `/reports/<id>`, `/alerts/<id>`) client-redirect humans but bots read their HTML, so they carry the full mission card; (6) keep the Prisma `select` minimal — runs on every uncached load; (7) new private routes go in `KNOWN_PRIVATE` in the test with a reason comment. Messenger caches are per-URL on the sender's device (verify with `?v=2`); local check: `curl -s http://localhost:3000/cases/AUS-2026-0001 | grep -o '<meta property="og:[^>]*>'`. Mission-shaped routes must not hand-roll copy — use `missionWhere` + `missionShareSelect` + `missionShareMetadata` (`app/missions/[missionNumber]/page.js` is the ~20-line reference).

### Helpers (`frontend/app/lib/shareMetadata.js`)

- `SITE_NAME = 'ReunitePets'`; `FALLBACK_SHARE_IMAGE` = the logo PNG on `petrescue.b-cdn.net`.
- `shareMetadataBase()` — `new URL(getBaseUrl())`, the built-in address from `app/lib/config.js`.
- `shareImage(url)` — `normalizePhotoUrl(url) || FALLBACK_SHARE_IMAGE`.
- `buildShareMetadata({ title, description, image, imageAlt, canonical, index = false, keywords, ogTitle, twitterTitle, twitterDescription })` — the one card shape: `metadataBase`, `openGraph` (1200x630, `type: 'website'`, `siteName`), `twitter` (`summary_large_image`), `robots: { index, follow: index }`, optional `alternates.canonical`.
- `genericShareMetadata(title?, description?)` — the generic "Lost Pet Recovery | ReunitePets" card so existence never leaks.
- Mission helpers shared by `/cases`, `/missions`, `/reports`, `/alerts`, `/join`: `missionWhere(param)` (UUID/CUID → `{id}`, else `{caseNumber}`); `missionShareSelect` (exactly 10 fields: `caseNumber, reportType, petName, petSpecies, petBreed, petPhotoUrl, petDescription, lastSeenAddress, lastSeenAt, status`); `missionShareMetadata(mission, { canonicalPath, index, variant })` — LOST ("Help Find {pet} - Lost {breed species} in {city}" / og:title "LOST: …") vs FOUND ("Found {breed species} in {city} - Is This Your Pet?") vs `variant: 'join'` ("Join the search for {pet} in {city}…"); city extracted from `lastSeenAddress` (second-to-last comma segment, else "Unknown Location"); human "time missing" string.

### Current inventory (verified: exactly 11 `generateMetadata` pages; 19 `KNOWN_PRIVATE` entries)

- **Shareable with `generateMetadata` (11)**: `cases/[caseNumber]`, `pets/view/[token]`, `missions/[missionNumber]`, `reports/[id]`, `alerts/[id]`, `join/[missionId]`, `rescue-forces/[id]`, `hub/thread/[slug]`, `hub/c/[slug]`, `hub/u/[id]`, `lost-pet/[location]`.
- **Static segments with server `layout.js` metadata (11)**: `lost-and-found`, `care`, `rescue-forces`, `hub`, `about`, `advice`, `shelters`, `contact`, `register`, `login`, `report`. (Additionally, non-dynamic server pages `legal/terms`, `privacy`, `shelter/dashboard` export `const metadata` directly, plus root layout — outside the dynamic-route sweep.)
- **`KNOWN_PRIVATE` (22, each with a reason comment)**: `pets/[id]` + `care`, `edit`, `medications`, `medications/new`, `share`, `health`, `today`; `messages/[id]`; `admin/missions/[missionId]`, `admin/users/[id]`, `admin/pets/[id]`; `missions/[missionNumber]/coordinate`; `rescue-forces/[id]/command-center`, `/chat`, `/divisions`, `/divisions/[divisionId]`, `/members`, `/mission-control`, `/settings`, `/updates`; `communities/[id]` (legacy, redirected).

### Enforcement (`frontend/__tests__/link-previews.test.js`)

Static source check (fs reads, no DB/rendering), four groups: (1) each of the 11 `ENTITY_PAGES` must exist, must NOT start with `'use client'`, must match `export async function generateMetadata`; (2) each of the 11 `STATIC_SEGMENTS` must have a server `layout.js` exporting `metadata`/`generateMetadata`; (3) **sweep** — `walkPages()` collects every dynamic `page.*` under `frontend/app` (skipping `api/`); each fails unless in `KNOWN_PRIVATE`, a server component mentioning `generateMetadata`, or has a sibling server `layout.js` mentioning `metadata` — **this is what fails CI on any new dynamic route without metadata**, and when an existing server page gets `'use client'` added; (4) stale-list guard — every `KNOWN_PRIVATE` entry must still exist on disk.

---

## 11. Testing

Run locally: `cd frontend && npm test` (Jest via `next/jest`, `testEnvironment: 'node'`, `@/` alias → frontend root; `frontend/jest.setup.js` stubs env vars incl. a dummy `DATABASE_URL`). CI (`.github/workflows/ci.yml`; push to `pet_main`/`report-wizard-v2`, PRs to `pet_main`) runs `npx jest --ci --forceExit` with a dummy DATABASE_URL forced repo-wide so CI can never touch the shared Render Postgres. `jest.config.js` excludes the stale pre-Jest `lib/__tests__/logging.test.js` and sets 20% coverage thresholds. All API tests mock Prisma (`__tests__/mocks/prisma.js` + inline `jest.mock('@/app/lib/prisma')` factories to dodge import-hoist TDZ).

- **`__tests__/link-previews.test.js`** — see §10; the primary CI gate for new routes.
- **`__tests__/no-undefined-jsx.test.js`** — process gate running ESLint `no-undef` + `react/jsx-no-undef` over every `app/**/page.js|layout.js|error.js|loading.js` and all components (own minimal config, 120s timeout). Written to catch the `Dog is not defined` / `Pill is not defined` prod crashes — any unimported identifier on a render surface fails CI.
- **`__tests__/api/` (18 suites)** — security/regression locks, each documenting its incident: `auth-register`, `auth-reset-password`, `auth-enumeration` (SEC-22 registration oracle), `analyze-pet` (SSRF allowlist, rate/spend caps), `cleanup-sessions-authz` (SEC-15), `mission-command-authz` (SEC-1), `reports-dashboard-authz` (SEC-20), `wipe-squads-authz` (SEC-14, "highest-stakes"), `reports-id-pii` (SEC-3 PII leak via potentialMatches), `found-pet-reunion-loop` (keystone CRIT-A/B + CORR-3 cruelty gate), `sightings`, `sightings-owner-notify` (CRIT-C), `assignment-sighting-notify` (CRIT-E), `status-change-notify` (CRIT-D), `search-mark-ping` (live-search breadcrumbs), `squad-comment-vote` (COM-1), `report-log`, `finder-funnel.contract` (all `test.todo` — an executable contract for routes not yet built).
- **`__tests__/lib/`** — `matching.test.js` (reunion engine: falsy-zero coords, species hard gate, confidence floor, microchip ranking), `medications.test.js` (schedule engine + free-text parser), `petAccess.test.js` (owner/caregiver/viewer/pending/stranger matrix; strangers 404 not 403), `email.test.js` (Resend → SMTP → loud no-op provider chain), `rateLimit-global.test.js` (global spend ceiling fails closed).
- **`__tests__/components/match-gating.test.js`** — fail-closed Confirm-&-Connect CTA gating (pure function, no DOM).
- **Outside Jest**: `.github/workflows/smoke-links.yml` — manually-triggered post-deploy dead-link probe running `frontend/scripts/audit-links.mjs` against a deployed URL; fails on any internal 404/500.

**Regression traps for route/docs work**: (1) converting any ENTITY_PAGES `page.js` to a client component or removing its `generateMetadata` fails the link-preview suite; (2) any new `[param]` route without metadata or a `KNOWN_PRIVATE` entry fails the sweep; (3) deleting a route still in `KNOWN_PRIVATE` fails the stale-list test; (4) any undefined identifier on a render surface fails `no-undefined-jsx`.

---

## 12. Open Threads / Known Gaps

**Owner-gated open items (`HANDOFF.md` 2026-05-30 + 2026-06-09 addendum):**
1. Deploy tip `9959340` of `report-wizard-v2` and run the "Post-Deploy Link Smoke Test" GitHub Action.
2. Security: rotate the two seeded-admin passwords (`contact@aalb.org`, `sarama@petrecovery.app`) on the live DB, set `SEC18_ROTATED=true` in Render env, confirm a real `NEXTAUTH_SECRET`.
3. Unblock authed testing: reset one `tester@test.com` account — the logged-in/admin visual + a11y + E2E pass is parked because dev shares the PROD DB.
4. CI failure — solved in the addendum (stale `package-lock.json` + Capacitor 8 needing Node 22; CI/Dockerfile on Node 22; green from `pet_main` 9f96adb).
5. Clarify deploy mechanics (pinned commit vs branch tip; frozen deploy branch?).
6. Legal review of `/privacy` + `/terms` before hard public launch.
7. Run two migrations manually on the live DB (`20260609_add_pet_medications`, `20260610_add_pet_shares_and_guest_role`) — the live DB has no `_prisma_migrations` history so `migrate deploy` from zero fails.
8. Data cleanup: human-reviewed dedupe of mixed-case emails on the live DB.
9. Standing hazards: dev shares PROD DB (:5757); never `next build` while dev server is up; verify fixes on origin.
10. Deferred rename debt: internal `RescueSquad` identifiers / `/api/rescue-squads` paths still un-renamed post-Rescue-Forces.

**Verified code/schema gaps:**
- `pages.newUser: '/onboarding'` in `authOptions` points at a route that does not exist (`frontend/app/onboarding/` absent — new OAuth users get the 404 page).
- `MIGRATION_NEEDED.md` prescribes `User.accountType` + `AccountType` enum (OWNER|PATROL) + phone index; **zero matches in `schema.prisma`** — never landed, though the doc claims APIs set it. Related (`FEATURE_NOTES.md`): multi-zip patrol areas need a `patrolZipCodes` JSON field (deferred — Render migrations painful); `AlertMethod` can't express partial combos (EMAIL+SMS without PUSH).
- `prisma/seed-chicago-squad.js` is broken against the current schema (writes `missionNumber`, `caseAssignmentId`/`role`, `creatorId`/`missionId` — none exist).
- `prisma/migrations/` has no `migration_lock.toml`; prod syncs schema via `db push` at boot.
- `api/dev/seed-coverage` is self-labeled "DELETE THIS IN PRODUCTION!" and refuses to run there (403, read on the live site 2026-11-12); `mapping/heatmap`, `rescue-forces/[id]/live-missions`, division mission lists, `shelters/enrich` are unauthenticated (`search/[caseId]/live` takes a session and the owner or staff).
- Webhook signature verification (Resend/Twilio) is skipped with a warning when secrets are unset.
- Middleware rate-limit + CAPTCHA entries for `/api/auth/*` are dead code (middleware skips that prefix); middleware admin gate trusts a JWT role up to 30 days old; unauthenticated `/api/admin/*` hits get an HTML 307 rather than a 401.
- `public/manifest.json` shortcuts point at legacy `/cases/new` / `/cases` routes.
- The case landing page's $45/$100 ad-fund widget is hardcoded/fake (`LOST_PET_LANDING_PAGE_PLAN.md`).
- Division system: schema + APIs exist; UI, notifications, and metro seeding not built (`DIVISION_IMPLEMENTATION_SUMMARY.md`; its `add_division_system` migration also listed as unrun).
- Legacy 410 endpoints intentionally kept for old clients: `public/found` (GET+POST), `public/missions` POST.
- Seed-name collision: `seed-rescue-squads.js` and `seed-sample-data.js` both create "Austin Rescue Force" (unique name — first writer wins).
- Doc-level contradictions to be aware of: `VISION.md` "~45% complete" vs `ROADMAP.md` "MVP ~95%" (same date); `MASTER_VISION.md` overstates built status; ADFUND/AD_AUTOMATION specs stamped "December 2024" but contextually Dec 2025; `EMERGENT_SIMULATION_PLAN.md` (calibrate k to research) vs `SIMULATION_FIX_PLAN.md` (never calibrate to targets); several plan docs end "Awaiting Approval" (`REDESIGN_PLAN.md`, `ADFUND_IMPLEMENTATION_PLAN.md`, `EMERGENT_SIMULATION_PLAN.md`) — treat them as unbuilt.