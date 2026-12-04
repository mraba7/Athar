# Phase 1 — decisions taken during the build

Every place the build departed from the plan, why, and what it costs if the call was wrong.
Final review was a self-review by the author; an independent review has not been run.

- Setup: Ruling: initial commit on main holds docs + preview only (repo was empty, a base commit is needed for the branch) — implementation happens on branch phase1-static-app — none if wrong.
- Task 1: Ruling: plan test script `node --test tests/` fails on Node 22 (directory run as a module) — package.json uses `node --test tests/*.test.js` — none if wrong, same tests run.
- Task 2: Ruling: slot/day label tables and timeBadge live in seeds.js (search needs the badge; plan wanted a local table there, time.js would have duplicated it) — time.js re-exports timeBadge and builds SLOTS from SLOT_LABELS — a second import hop if wrong.
- Task 6: Ruling: added web/src/views/parts.js for snippets shared by home, library and sheet (packet, stamp, send row, icons, copy) — the plan listed no home for them — one more file if wrong.
- Task 6: Ruling: the optional quiz is not built in phase 1 (it belonged to the recipient flow, which arrives with the backend); quiz fields stay in seeds.json — recipient self-check missing until phase 2.
- Task 6: Ruling: pledge sheet says "asked on your next visit" instead of "we remind you" (no notifications before phase 3; spec forbids controls/claims with nothing behind them) — copy changes again in phase 3.
- Task 7: Ruling: wheat draws one bare stalk when there are no people (the ported code divided by an empty group list) — empty state shows a young plant.
- Task 8: Ruling: the service worker serves our own files network-first with the saved copy as offline fallback (plan said cache-first) — the owner publishes without bumping versions, and cache-first would keep visitors on old code — cost if wrong: the worker gives no speed-up while online.
- Task 8: Ruling: added PNG icons (180, 192, 512) and tools/build_icons.py beside icon.svg — iPhone home-screen icons must be PNG — cost if wrong: three small binaries in the repo.
- Task 8: Ruling: a shared seed page opens on the seed and skips the intro for a first-time visitor — they came for the seed — cost if wrong: a newcomer by link sees the intro only when they later open the home page.
- Task 8: Ruling: og:image is the app icon until per-seed story images exist (phase 4) — cost if wrong: link previews show the logo, not the seed.
- Task 8: Ruling: the worker saves the page that installed it (found by e2e: a seed page opened once did not reopen offline) — cost if wrong: one extra request on first visit.
- Task 8: Ruling: Lighthouse is not available here; installability checked in Chromium by manifest fields, worker control and offline reload of / and /s/07/ (e2e_pages.py) — cost if wrong: an install criterion Lighthouse checks and I did not.
- Task 8: minor (deferred): web fonts are saved for offline use only from the second online visit; a first-visit-then-offline reader sees system fonts.
