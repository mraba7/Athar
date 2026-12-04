# Phase 2 — backend (Supabase): what was built and why

Spec: `docs/superpowers/specs/2026-12-03-silsilat-alathar-design.md` (phase 2, screens 6–7).

## How it works

- Every visitor who shows interest in a seed, or arrives by someone's link, becomes a quiet
  **anonymous Supabase user** (no sign-up). Plain visits create no account.
- Each user has one **share code** (6 characters). Every link they send is `/s/<nn>/?c=<code>`.
- Opening such a link records a **receipt** (seed, sender, recipient, stage 0 = برعم).
  Acting on the seed raises it to 1 (ورقة); sending it on raises it to 2 (ثمرة).
- **My tree** is every receipt below me, however deep (ring 1 from me, ring 2 from them…).
- An optional **name** (24 characters) is shown to people linked with me; unnamed people
  appear as «بدون اسم».

## Where things live

| Piece | File |
|---|---|
| Tables and the five functions | `supabase/migrations/20261204000000_athar_core.sql` |
| Browser client (no DOM, never throws) | `web/src/backend.js` |
| Project address and publishable key | `web/src/config.js` (empty = site runs without a server) |
| Supabase library, loaded on first need | `web/vendor/supabase.js` (supabase-js 2.120.0, UMD build) |
| Database tests (real Postgres in memory) | `tests/db.test.js`, `tests/helpers/db.js` |
| Whole journey in real browsers | `tests/e2e/server.mjs` + `tests/e2e/flow.py` |

## Security model

Row level security is on with **no policies**, and table privileges are revoked: nobody reads
or writes a table directly. All access goes through five `security definer` functions that act
only for `auth.uid()`; they are executable by signed-in users (including anonymous) only.

## Decisions (and what each costs if wrong)

- **First sender keeps the person** for a given seed; a second link for the same seed changes
  nothing — keeps every seed's chain a tree. Cost: the later sender never sees that person.
- **A seed cannot loop** back to someone above in its chain. Cost: none known.
- **"Passed on" (ثمرة) is recorded when the person taps a send action**, not when someone
  opens their link. Cost: a tap that never becomes a real message still counts.
- **Share code is requested when a seed is first opened**, and the very first WhatsApp send
  waits up to 2.5 s for it. Cost: if the server is slower than that, the first link is untracked.
- **Names are optional free text** visible up and down the chain. Cost: no moderation; a rude
  name is seen by the people linked with that person.
- **The tree is refreshed at most every 30 s**, on opening the tree page and on start for
  people who have shared. The last tree is kept in the browser for instant and offline display.
- **Library is vendored**, not loaded from a CDN. Cost: 220 KB fetched once, on first need.
- **Stage text for ثمرة changed** to «انتقلت منه إلى غيره» (a person may pass on without acting).

## Before launch

- Anonymous sign-ins are limited to 30 per hour per IP address by default; mobile carriers put
  many phones behind one address. Raise it in Authentication → Rate Limits and turn on CAPTCHA
  (Turnstile) to keep fake accounts out.
- The free plan pauses a project after a week without activity.
- Not built yet: the optional quiz for recipients; "save your tree" (phase 3).
