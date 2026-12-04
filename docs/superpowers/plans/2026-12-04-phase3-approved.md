# Phase 3 — the approved batch (4 Dec 2026)

Approved by the owner through four interactive previews (link image + seed reach, proof of
action, tree, extras) with «اعتمد كل شيء نفذ». Rejected and not built: a worldwide collective
dhikr goal, a personal message on a sent seed, a teacher/class mode.

## What was built

| Feature | Where |
|---|---|
| Each shared link previews its own seed (1200×630, whole text or title only, never cut) | `web/src/draw/og.js`, `tools/build_og.py`, `web/og/`, `tools/build_pages.py` |
| Seed reach box: acted, sent, countries, latest city (only after 10 people) | `seed_reach()` in the second migration, `views/home.js` |
| Hold-to-say for duas said once (length from the text) | `views/act.js`, `seeds.js` (`holdSeconds`) |
| Verses read one by one, or heard verse by verse (السديس، الشريم) | `views/act.js`, `seeds.js` (`readVerses`) |
| Pledge with a reminder time and a push «هل عملت بها؟» with نعم / ليس بعد | `push.js`, `time.js` (`reminderChoices`), `sw.js`, `remind()`, `supabase/functions/push` |
| Tree privacy: a name only if chosen, otherwise «شخص من جدة»; people who only opened are not drawn | `my_tree()` returns `city`, `backend.js` (`visiblePeople`), `views/tree.js` |
| Roots from my own deeds; the tree stands before the first leaf | `draw/tree.js`, `store.deeds()` |
| A new leaf grows on screen, with a toast and a push (at most every 6 hours) | `views/tree.js` (`growNew`), `main.js`, `due_pushes()` |
| Word meanings, each with its named source | `data/meanings.json`, `views/parts.js` |
| Weekly review from each seed's own quiz (3 days if wrong, 14 if right) | `store.js`, `views/sheet.js` |
| وِردي: up to three daily seeds, resets each day, no streak | `store.js`, `views/home.js` |
| Prayer times on the phone (Umm al-Qura in KSA, MWL elsewhere); slots follow them; Saudi city picker | `prayer.js`, `place.js`, `time.js` (`ctxAt`) |
| Large text | `index.html` (`#big`), `app.css` (`html.big`) |
| Season greeting cards (رمضان، العيد، عرفة، عاشوراء) | `share.js` (`greetFor`), `draw/story.js` |
| Voice message in my own voice | `views/voice.js` |
| Trial number: people who acted per sender | `launch_metrics()` (owner only) |

## Decisions (and what each costs if wrong)

- **Place comes from the time zone**, never GPS or IP. Saudi Arabia is one zone, so Saudis pick a
  city (default الرياض). Cost: a visitor abroad on a home-country phone clock shows the wrong city.
- **The latest city in a seed's reach shows only after ten people acted** on it, so a small
  family chain cannot single anyone out. Cost: young seeds show numbers without a city.
- **Acts count once a day per person per seed, at most 120 a day per person.** Cost: a person who
  truly acted 121 times in a day is not counted for the rest.
- **"Opened only" is never shown to the sender** (not drawn, not counted by stage); the total
  "وصل أثرك إلى" still includes them. Cost: none known.
- **Hold-to-say length** ≈ 0.1 s per letter (3–25 s). Cost: a slow reader may need a second hold.
- **Recitation audio comes from Quran Foundation (Quran.com)** under its developer terms, through
  the `quran-audio` function (app «Silsilat Al-Athar», client id a5a7eb6c-…). Quran.com has no
  verse-by-verse المعيقلي or الدوسري, so the owner chose السديس and الشريم. Pre-live credentials
  serve only surahs 1–2 and two other reciters; until production access is approved (request it
  in the Quran Foundation developer console, then set the function secret `QF_ENV=production`),
  every verse falls back to the same reciter on everyayah.com. Production access was granted on
  4 Dec 2026 (client id 22b41314-…); `QF_ENV=production` is set, so verses now come from Quran.com.
- **Voice messages never leave the phone** except through the share sheet. WhatsApp shows them as
  an audio clip, not a native voice note.
- **"بصوت قارئ" for hadith was not built**: there are no recordings yet. A reader must record them.
- **Meanings come from Ibn Hajar's «هدي الساري» glossary** (Wikisource), plus one from Sheikh Ibn
  Baz. The owner first chose الدرر السنية, but dorar.net refuses automated reading, and reading it
  through our server was refused as getting round that block; he then chose the classical
  sources. `tools/build_meanings.py` holds each entry with its source; 25 entries in 21 seeds (one from Ibn al-Athir's النهاية),
  waiting for the owner's review before they go live.
- **Without a server or a push key** the site behaves as before: no reach box, pledges asked on the
  next visit. Everything else works offline.

## The live server (done 4 Dec 2026)

Project `athar` (`kwmnrtkfqfzvdlvlkskz`, Frankfurt) in the free organisation «Athar». Four
migrations applied; `push` function deployed (no JWT; it checks the cron secret); pg_cron job
`athar-push` every five minutes. Push keys and cron secret are in `public.app_secrets`.
Still to do by the owner in the dashboard: allow anonymous sign-ins (Authentication → Sign In /
Providers), then raise their rate limit and turn on CAPTCHA before launch.

## Turning on the server (once, for a new project)

1. Create a project in the free Supabase organisation; run both migrations.
2. Put the project URL and publishable key in `web/src/config.js`.
3. Make VAPID keys (`npx web-push generate-vapid-keys`); public key → `PUSH_KEY` in config.js;
   secrets for the function: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` (mailto:…),
   `CRON_SECRET`. Deploy `supabase/functions/push`.
4. Schedule it (SQL editor, with pg_cron and pg_net enabled):
   ```sql
   select cron.schedule('athar-push', '*/5 * * * *', $$
     select net.http_post(url := 'https://<project>.supabase.co/functions/v1/push',
       headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>'));
   $$);
   ```
5. Authentication → Rate limits: raise anonymous sign-ins; turn on CAPTCHA (Turnstile).
6. The free plan pauses after a week with no visits, and has database and traffic limits. If the
   site spreads, move to Pro or ask a charity to carry it as a وقف — no ads.

## Before launch (non-visual items the owner approved)

- Rights: recitation audio (everyayah), Quran text from a verified source (spec), fonts are OFL.
- Name: «سلسلة الأثر» found no exact clash; an app «أثر للأذكار» exists. Check the handles
  (Snapchat, X, TikTok, Instagram) before buying the domain.
- Trial launch: about fifty people; read `select public.launch_metrics(14);` — `spread` above 1
  means each sender brings more than one person who acts.
