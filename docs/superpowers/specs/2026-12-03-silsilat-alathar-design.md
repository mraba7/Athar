# سلسلة الأثر — Design Spec (v1)

Owner: محمد رباح الحربي. Approved in chat on 2026-12-03 through an interactive preview
(`preview/index.html`, published artifact "سلسلة الأثر"). The preview is the visual and
behavioural reference; where this spec and the preview disagree, this spec wins.

## What it is

A website (installable on the phone's home screen) that offers a short "seed" — a dhikr,
dua, sunnah or ayah — fitted to the current time. The visitor acts on it, then sends it.
Everyone who opens, acts on, or passes on a seed appears in the sender's private "tree".
Founding text: «من دلّ على خير فله مثل أجر فاعله» (رواه مسلم).

## Content rules (non-negotiable)

- Hadith come only from Sahih al-Bukhari and Sahih Muslim. No حسن, no other books.
- Every hadith text is copied verbatim from a source dataset by `tools/build_seeds.py`;
  nobody types hadith or Quran text by hand. Each seed keeps its source reference.
- Source labels are exactly: `متفق عليه`, `رواه البخاري`, `رواه مسلم`, `القرآن الكريم`.
- A seed is tied to a time of day, weekday or season only when the hadith text itself
  names that time. No hour is assigned to «ساعة الجمعة».
- Quran text: Uthmani script. Before launch it must come from a verified source
  (King Fahd Complex text or equivalent). A verse is never truncated, anywhere.
- No reward numbers ("you earned N حسنات"), no leaderboards, no streak counters that break.
- A link to each hadith's page on الدرر السنية is added before launch (manual review).

## Screens

1. **الآن (home):** date line (weekday, Hijri date, current slot); one seed in a double-ruled
   frame; primary button = act; one visible send row: واتساب · سناب · نسخ الرابط · المزيد;
   "بعدها" list (max 4, includes tomorrow's weekday seeds in the evening); one-line tree
   strip; collapsed "تصفّح وقتاً آخر" (8 slots, 7 days).
2. **المكتبة:** search, category chips (أدعية، أذكار، سنن، أخلاق، آيات), clean cards.
3. **Seed sheet:** text, narrator · source, verification line, "العمل" hint, act button,
   send row, copy text.
4. **Act:** dhikr/istighfar → tap counter (fixed target when the hadith gives a number,
   otherwise open counter with "تم" and "تصفير"); Quran → verses on the page + audio bar;
   sunnah/khuluq → "سأعمل بها اليوم", asked once the next day "هل عملت بها؟".
5. **Send:** WhatsApp message carries the full text and the link. Story image (9:16) for
   Snapchat/Instagram; multi-verse seeds become several images, each verse whole; the short
   link is printed on the image.
6. **Recipient page:** opens from the link with no sign-up. Opening = برعم, acting = ورقة,
   passing on = ثمرة, all in the sender's tree.
7. **شجرتي:** the visitor chooses the drawing: شجرة / سنبلة / نخلة / السلسلة. Three stage
   counts. Tap an item to see who and via whom. Numbers are private to the owner.
8. **احفظ شجرتك:** optional; offered after the first leaf. Methods: Google, passkey, email
   (code, not link). No Apple.
9. **Intro:** three steps, first visit only.

## Time model

Slots by clock hour in v1 (prayer-time-based later): آخر الليل 2–4:30, الفجر 4:30–6:30,
الصباح 6:30–9, الضحى 9–11:30, النهار 11:30–15:30, المساء 15:30–19, الليل 19–22,
وقت النوم 22–2. Between 00:00 and 02:00 the day is still the previous weekday.
Weekday seeds: Monday (fasting), Friday (ghusl and going early, listening to the khutbah,
the hour of response). Friday seeds do not show on Friday night. In the evening/night the
next day's weekday seeds are offered as "غداً …".

## Look

Two type families: Amiri (hadith, headings), IBM Plex Sans Arabic (UI). Aref Ruqaa only in
the wordmark. Amiri Quran for verses. Paper `#FAF8F2`, ink `#17251E`, green `#1F6A45`,
gold rule `#B08A32`; dark theme as in `preview/extra.css` (`body.v7`). Mobile first; must
suit a Galaxy Z Fold 5 unfolded.

## Phases (one plan each)

1. **Static app** — real codebase from the preview, local-only data. Deployable alone.
2. **Backend** — Supabase (free organisation): anonymous users, share codes, recipient
   flow, real tree.
3. **Keep it** — save tree (Google, passkey, email), home-screen install, notifications.
4. **Reach** — story images and Snapchat button, Quran audio (ماهر المعيقلي، ياسر الدوسري),
   prayer-time slots, Dorar links, verified Quran text.

Deferred, not in v1: shared family/class trees, tree for a deceased person, WhatsApp
channel, native Android app with widget, languages other than Arabic.
