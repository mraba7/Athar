# سلسلة الأثر — Phase 1: Static App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the approved single-file preview into a real, tested, deployable static site that works without a backend (act on seeds, send by WhatsApp/link, local-only tree data).

**Architecture:** No build step: `web/` is served as-is, ES modules loaded by the browser. Pure logic (time, seeds, share text, story cards) lives in DOM-free modules tested with `node:test`; views render strings and wire events. Tree data comes through one `store` interface so Phase 2 can swap local data for Supabase without touching views.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), Canvas 2D, Node 22 `node:test`, Python 3 for the seed pipeline. Google Fonts: Amiri, Amiri Quran, Aref Ruqaa, IBM Plex Sans Arabic.

**Spec:** `docs/superpowers/specs/2026-12-03-silsilat-alathar-design.md` (reference build: `preview/index.html`, sources in `preview/`).

## Global Constraints

- Hadith only from Sahih al-Bukhari and Sahih Muslim; source labels exactly `متفق عليه`, `رواه البخاري`, `رواه مسلم`, `القرآن الكريم`.
- Hadith and Quran text is never typed by hand; it comes from `tools/build_seeds.py` output only.
- A verse or hadith is never truncated in any shared image or message. (On-screen `line-clamp` with a "read all" control is allowed on the home card only.)
- No reward numbers, leaderboards or breaking streaks anywhere in the UI.
- No Apple sign-in. No demo names, demo numbers or "معاينة" chrome in `web/`.
- Arabic-Indic digits in the UI. `dir="rtl"`, `lang="ar"`.
- Everything works with `localStorage` unavailable (wrap in try/catch, fall back to memory).
- Slot hours and weekday rules exactly as in the spec's "Time model".
- Colours and fonts exactly as in the spec's "Look"; light and dark themes.

## Review Focus

- Clock between 00:00 and 01:59: slot is `sleep` and weekday is the previous day (a Friday 00:30 visit is still Thursday night, so "غداً الجمعة" shows and Friday seeds do not).
- Browser without the `islamic-umalqura` calendar: no crash, date line falls back to the weekday, season seeds never featured.
- `localStorage` throwing on read or write: app boots, counters and "done today" work for the session.
- Friday at slot `night` or `sleep`: no Friday seeds featured; Thursday evening/night: Friday seeds listed under "غداً الجمعة".
- A seed whose text is long (سيد الاستغفار, آية البقرة ٢٨٦): story card font shrinks until the whole text fits; nothing is cut.

---

## File Structure

```
package.json                 scripts: test, serve
tools/build_seeds.py         source datasets -> web/data/seeds.json (existing, cleaned)
tools/lib.py                 normalisation + dataset loading (existing)
tools/README.md              where the source datasets come from, how to rebuild
web/index.html               shell: bar, three views, bottom nav, sheet container
web/styles/app.css           tokens, layout, components (from preview part_css + extra, v7 only)
web/data/seeds.json          42 seeds (generated)
web/src/util.js              ar(), pad(), esc(), norm()
web/src/time.js              slots, days, nowCtx(), inSeason(), timely(), timeBadge()
web/src/seeds.js             loadSeeds(), isQ(), srcLabel(), ayahRef(), actLabel(), counted(), phraseAt()
web/src/share.js             linkOf(), waText(), waHref(), storyCards()
web/src/store.js             done-today, viz choice, intro flag, tree data interface (local)
web/src/draw/common.js       prep(), fit(), groups(), token reading
web/src/draw/tree.js         drawTree()
web/src/draw/wheat.js        drawWheat()
web/src/draw/palm.js         drawPalm()
web/src/views/home.js        renderHome()
web/src/views/library.js     renderLibrary()
web/src/views/sheet.js       seed sheet, act flows, send, story, intro
web/src/views/tree.js        tree page, viz switcher, chain view, stats
web/src/main.js              boot, hash routing (#seeds, #library, #my-tree), theme redraw
tests/data.test.js           invariants of seeds.json
tests/time.test.js
tests/seeds.test.js
tests/share.test.js
tests/store.test.js
```

---

### Task 1: Project scaffold and seed data invariants

**Files:**
- Create: `package.json`, `tools/README.md`, `tests/data.test.js`
- Modify: `tools/build_seeds.py` (output path `web/data/seeds.json`; keep `ref` field; source paths from env `ATHAR_SOURCES`, default `tools/sources/`)

**Interfaces:**
- Produces: `web/data/seeds.json` — array of seeds. Fields: `cat` (`دعاء|ذكر|سنة|خلق|آية`), `title`, `text`, `src`, `lafz`, `nar`, `pre`, `hint`, `q`, `opts[3]`, `ans`, `ref` (`B<n>`, `M<n>`, `Q<sura>:<ayah>`), `act` `{t:'say'|'read'|'do', n?, lb?, ph?}`, `when` (array of slot keys or null), `days` (array of 0–6 or null), `season` (string or null), optional `verses {sura, items[{n,text}], basmala?}`, and for ayah seeds `sura`, `ayah`.

- [ ] **Step 1: Write `tests/data.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const SLOTS = ['lastnight','fajr','morning','duha','day','evening','night','sleep'];

test('42 seeds, first is the founding hadith', () => {
  assert.equal(seeds.length, 42);
  assert.equal(seeds[0].title, 'الدلالة على الخير');
});
test('only the four allowed source labels', () => {
  const ok = new Set(['متفق عليه', 'رواه البخاري', 'رواه مسلم', 'القرآن الكريم']);
  for (const s of seeds) assert.ok(ok.has(s.src), s.title);
});
test('every seed carries a source reference', () => {
  for (const s of seeds) assert.match(s.ref, /^(B\d+|M\d+|Q\d+:\d+)$/, s.title);
});
test('time tags use known slot keys and weekdays', () => {
  for (const s of seeds) {
    for (const k of s.when ?? []) assert.ok(SLOTS.includes(k), s.title);
    for (const d of s.days ?? []) assert.ok(d >= 0 && d <= 6, s.title);
    if (s.days) assert.ok(s.when?.length, `${s.title}: weekday seed needs slots`);
  }
});
test('quiz answer index is valid; act is well formed', () => {
  for (const s of seeds) {
    assert.equal(s.opts.length, 3); assert.ok(s.ans >= 0 && s.ans < 3);
    assert.ok(['say', 'read', 'do'].includes(s.act.t), s.title);
    if (s.act.ph) assert.equal(s.act.ph.at(-1)[0], s.act.n, s.title);
  }
});
test('no rub-el-hizb mark or stray quote characters in texts', () => {
  for (const s of seeds) assert.doesNotMatch(s.text, /[۞"]/, s.title);
});
```

- [ ] **Step 2: Create `package.json`** — `"type": "module"`, scripts `"test": "node --test tests/"`, `"serve": "python3 -m http.server 8080 -d web"`. No dependencies.

- [ ] **Step 3: Adjust `tools/build_seeds.py`** to write `web/data/seeds.json` with `ref` kept, then run it.

Run: `python3 -I tools/build_seeds.py > /dev/null && npm test`
Expected: all `data.test.js` tests pass.

- [ ] **Step 4: Write `tools/README.md`** — the two source datasets (hadith-json repo, quran-json npm package), the rebuild command, and the rule "never edit seeds.json by hand".

- [ ] **Step 5: Commit** — `git add -A && git commit -m "chore: scaffold project and seed data pipeline"`

---

### Task 2: `util.js`, `seeds.js`

**Files:**
- Create: `web/src/util.js`, `web/src/seeds.js`, `tests/seeds.test.js`

**Interfaces:**
- Produces (`util.js`): `ar(n): string` (Arabic-Indic digits), `pad(n): string` (two digits), `esc(s): string` (HTML escape), `norm(s): string` (strip tashkeel, unify alef/ta-marbuta/alef-maqsura).
- Produces (`seeds.js`): `isQ(seed): boolean`, `srcLabel(seed): string`, `ayahRef(seed): string` (`[البقرة: ١٨٦]`), `actLabel(seed): string`, `counted(seed): boolean`, `phraseAt(act, k): string`, `searchSeeds(seeds, query, cat): number[]` (indices).

- [ ] **Step 1: Write `tests/seeds.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ar, pad, norm } from '../web/src/util.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, searchSeeds } from '../web/src/seeds.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const by = t => seeds.find(s => s.title === t);

test('digits and padding', () => { assert.equal(ar(285), '٢٨٥'); assert.equal(pad(7), '٠٧'); });
test('norm ignores tashkeel and alef forms', () => { assert.equal(norm('أَحَبُّ الأَعْمَالِ'), norm('احب الاعمال')); });
test('labels', () => {
  assert.equal(srcLabel(by('دعاء الكرب')), 'متفق عليه، واللفظ للبخاري');
  assert.equal(srcLabel(by('سيد الاستغفار')), 'رواه البخاري');
  assert.equal(ayahRef(by('طمأنينة القلوب')), '[الرعد: ٢٨]');
  assert.ok(isQ(by('طمأنينة القلوب'))); assert.ok(!isQ(by('لا تغضب')));
});
test('act labels by type', () => {
  assert.equal(actLabel(by('كلمتان خفيفتان')), 'قلها الآن');
  assert.equal(actLabel(by('خواتيم سورة البقرة')), 'اقرأها الآن');
  assert.equal(actLabel(by('صيام الاثنين')), 'سأعمل بها اليوم');
});
test('counter applies to every dhikr and istighfar, not to plain duas', () => {
  assert.ok(counted(by('كلمتان خفيفتان')));        // dhikr, open counter
  assert.ok(counted(by('سيد الاستغفار')));          // istighfar
  assert.ok(counted(by('التسبيح بعد الصلاة')));     // fixed 100
  assert.ok(!counted(by('دعاء الكرب')));
  assert.ok(!counted(by('لا تغضب')));
});
test('tasbih phases', () => {
  const a = by('التسبيح بعد الصلاة').act;
  assert.equal(phraseAt(a, 0), 'سبحان الله'); assert.equal(phraseAt(a, 33), 'الحمد لله');
  assert.equal(phraseAt(a, 66), 'الله أكبر'); assert.match(phraseAt(a, 99), /^لا إله إلا الله/);
});
test('search by word without tashkeel, and by time badge', () => {
  assert.ok(searchSeeds(seeds, 'الكرب', 'all').includes(seeds.indexOf(by('دعاء الكرب'))));
  assert.ok(searchSeeds(seeds, 'الجمعة', 'all').length >= 3);
  assert.deepEqual(searchSeeds(seeds, '', 'آية').length, 4);
});
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both modules.** Port from `preview/main.js` (`ar`, `pad`, `esc`, `norm`, `isQ`, `srcLabel`, `ayahRef`, `actLabel`, `counted`, `phraseAt`); `searchSeeds` matches `norm(query)` against title + text + hint + pre + time badge (import `timeBadge` lazily is not allowed: pass badge text via `seed.when/days/season` labels computed here from a local slot/day label table).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: seed helpers and search`

---

### Task 3: `time.js`

**Files:**
- Create: `web/src/time.js`, `tests/time.test.js`

**Interfaces:**
- Produces: `SLOTS` (array of `{k, label, from, to}`), `DAYS` (Sunday-first Arabic names), `slotLabel(k)`, `nowCtx(date: Date): {day, slot}`, `hijriParts(date): {m, d} | null`, `inSeason(seed, hijri): boolean`, `timely(seeds, ctx: {day, slot, sim?}, dayNum: number, hijri): {main: {i, why, fb}[], tomorrow: {i, why}[]}`, `timeBadge(seed): string`.

- [ ] **Step 1: Write `tests/time.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nowCtx, timely, inSeason, timeBadge, slotLabel } from '../web/src/time.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const titles = xs => xs.map(x => seeds[x.i].title);
const at = (y, m, d, h, min = 0) => nowCtx(new Date(y, m - 1, d, h, min));   // local time

test('slot boundaries', () => {
  assert.equal(at(2026, 12, 3, 4, 29).slot, 'lastnight'); assert.equal(at(2026, 12, 3, 4, 30).slot, 'fajr');
  assert.equal(at(2026, 12, 3, 21, 59).slot, 'night');    assert.equal(at(2026, 12, 3, 22, 0).slot, 'sleep');
});
test('after midnight is still the previous weekday, slot sleep', () => {
  const c = at(2026, 12, 4, 0, 30);            // Friday 00:30
  assert.deepEqual(c, { day: 4, slot: 'sleep' });   // Thursday
});
test('Thursday night offers Friday seeds as tomorrow, not as now', () => {
  const t = timely(seeds, { day: 4, slot: 'night' }, 0, null);
  assert.ok(!titles(t.main).includes('ساعة في يوم الجمعة'));
  assert.deepEqual(titles(t.tomorrow).sort(), ['الإنصات للخطبة', 'الغسل والتبكير للجمعة', 'ساعة في يوم الجمعة'].sort());
  assert.equal(t.tomorrow[0].why, 'غداً الجمعة');
});
test('Friday morning features Friday seeds first; Friday night has none', () => {
  assert.equal(titles(timely(seeds, { day: 5, slot: 'morning' }, 0, null).main)[0], 'الغسل والتبكير للجمعة');
  assert.ok(!titles(timely(seeds, { day: 5, slot: 'night' }, 0, null).main).some(x => /الجمعة|الخطبة/.test(x)));
});
test('Monday daytime features fasting; Sunday evening lists it for tomorrow', () => {
  assert.equal(titles(timely(seeds, { day: 1, slot: 'duha' }, 0, null).main)[0], 'صيام الاثنين');
  assert.deepEqual(titles(timely(seeds, { day: 0, slot: 'evening' }, 0, null).tomorrow), ['صيام الاثنين']);
});
test('slots map to their seeds', () => {
  assert.deepEqual(titles(timely(seeds, { day: 2, slot: 'lastnight' }, 0, null).main), ['الثلث الأخير من الليل']);
  assert.ok(titles(timely(seeds, { day: 2, slot: 'sleep' }, 0, null).main).includes('ذكر النوم والاستيقاظ'));
});
test('a slot with no seed falls back to one general seed, never the founding hadith', () => {
  const noWhen = seeds.map(s => ({ ...s, when: null, days: null }));
  const t = timely(noWhen, { day: 2, slot: 'day' }, 5, null);
  assert.equal(t.main.length, 1); assert.ok(t.main[0].fb); assert.notEqual(t.main[0].i, 0);
});
test('seasons: only in their Hijri window, never without a calendar, never in sim mode', () => {
  const ram = seeds.find(s => s.title === 'صيام رمضان'), ash = seeds.find(s => s.title === 'صيام يوم عاشوراء');
  assert.ok(inSeason(ram, { m: 9, d: 12 })); assert.ok(!inSeason(ram, { m: 8, d: 30 })); assert.ok(!inSeason(ram, null));
  assert.ok(inSeason(ash, { m: 1, d: 9 }));  assert.ok(!inSeason(ash, { m: 1, d: 11 }));
  const i = seeds.indexOf(ram);
  assert.equal(timely(seeds, { day: 2, slot: 'day' }, 0, { m: 9, d: 3 }).main[0].i, i);
  assert.ok(!timely(seeds, { day: 2, slot: 'day', sim: true }, 0, { m: 9, d: 3 }).main.some(x => x.i === i));
});
test('badges', () => {
  assert.equal(timeBadge(seeds.find(s => s.title === 'صيام الاثنين')), 'الاثنين');
  assert.equal(timeBadge(seeds.find(s => s.title === 'مئة تسبيحة صباحاً ومساءً')), 'الصباح والمساء');
  assert.equal(slotLabel('sleep'), 'وقت النوم');
});
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement `time.js`.** Port `SLOTS`, `DAYS`, `nowCtx`, `timely`, `timeBadge`, `SEASON_RANGE` from `preview/main.js`, with two changes: every function takes its inputs as parameters (no globals, no `new Date()` inside `timely`), and `hijriParts` wraps `Intl.DateTimeFormat('en-u-ca-islamic-umalqura')` in try/catch returning `null`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: time slots, weekday and season logic`

---

### Task 4: `share.js`

**Files:**
- Create: `web/src/share.js`, `tests/share.test.js`

**Interfaces:**
- Consumes: `isQ`, `srcLabel`, `ayahRef` from `seeds.js`; `ar` from `util.js`.
- Produces: `SITE` (string, origin placeholder `silsilat-alathar.example`, replaced when the domain is chosen), `linkOf(seedIndex, code = ''): string` (`<SITE>/s/<nn>/` plus `?c=<code>` when given), `waText(seed, link): string`, `waHref(seed, link): string`, `storyCards(seed): {label, text, bsm, q, foot}[]`.

- [ ] **Step 1: Write `tests/share.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkOf, waText, waHref, storyCards } from '../web/src/share.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const by = t => seeds.find(s => s.title === t);

test('links', () => {
  assert.match(linkOf(6), /\/s\/07\/$/);
  assert.match(linkOf(6, 'm7k'), /\/s\/07\/\?c=m7k$/);
});
test('WhatsApp text carries the whole hadith, narrator, source and link', () => {
  const s = by('دعاء الكرب'), t = waText(s, 'https://x.example/s/04/');
  assert.ok(t.includes(s.text)); assert.ok(t.includes(s.nar)); assert.ok(t.includes('متفق عليه'));
  assert.ok(t.endsWith('https://x.example/s/04/'));
  assert.ok(waHref(s, 'https://x.example/s/04/').startsWith('https://wa.me/?text='));
});
test('ayah seeds are wrapped in ornate brackets with their reference', () => {
  const s = by('فاذكروني أذكركم');
  assert.ok(waText(s, 'L').includes('﴿' + s.text + '﴾ [البقرة: ١٥٢]'));
});
test('story cards: one for a plain seed', () => {
  const c = storyCards(by('لا تغضب')); assert.equal(c.length, 1); assert.equal(c[0].foot, 'رواه البخاري');
});
test('story cards: Baqarah endings give hadith + one card per verse, each verse whole', () => {
  const s = by('خواتيم سورة البقرة'), c = storyCards(s);
  assert.equal(c.length, 3);
  assert.ok(c[1].text.includes(s.verses.items[0].text)); assert.ok(c[2].text.includes(s.verses.items[1].text));
  assert.equal(c[1].foot, '[البقرة: ٢٨٥]'); assert.equal(c[2].foot, '[البقرة: ٢٨٦]');
});
test('story cards: Ikhlas is one verse card with the basmala', () => {
  const c = storyCards(by('سورة الإخلاص')); assert.equal(c.length, 2);
  assert.ok(c[1].bsm.length > 0); assert.equal(c[1].foot, '[الإخلاص: ١–٤]');
});
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement `share.js`.** Port `waHref` text and `storyCards` grouping (flush a group when adding a verse would pass 380 characters) from `preview/main.js`; cards return plain `text` and `bsm` strings, not HTML (views escape and add verse-number marks from `items`). To keep verse marks, each verse card also returns `items` (`{n, text}[]`).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: share links, WhatsApp text and story cards`

---

### Task 5: `store.js`

**Files:**
- Create: `web/src/store.js`, `tests/store.test.js`

**Interfaces:**
- Produces: `createStore(storage?: {getItem, setItem}, today?: () => string): Store` with
  `doneToday(): Set<number>`, `markDone(i)`, `pledges(): {i, day}[]`, `pledge(i)`, `duePledges(): number[]` (pledged on an earlier day, not yet answered), `answerPledge(i, did: boolean)`, `viz(): 'tree'|'wheat'|'palm'|'chain'`, `setViz(v)`, `introSeen(): boolean`, `setIntroSeen()`, `people(): Person[]` (Phase 1: always `[]`), where `Person = {name, via, ring, seed, stage: 'bud'|'leaf'|'fruit'}`.

- [ ] **Step 1: Write `tests/store.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../web/src/store.js';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('done-today persists for the day and resets the next day', () => {
  const st = mem(); let day = '2026-12-03';
  const a = createStore(st, () => day); a.markDone(4); a.markDone(4); a.markDone(9);
  assert.deepEqual([...createStore(st, () => day).doneToday()].sort(), [4, 9]);
  day = '2026-12-04'; assert.equal(createStore(st, () => day).doneToday().size, 0);
});
test('a pledge becomes due the next day and is asked once', () => {
  const st = mem(); let day = '2026-12-06';
  const s = createStore(st, () => day); s.pledge(26);
  assert.deepEqual(s.duePledges(), []);
  day = '2026-12-07'; const n = createStore(st, () => day);
  assert.deepEqual(n.duePledges(), [26]); n.answerPledge(26, true);
  assert.deepEqual(n.duePledges(), []); assert.ok(n.doneToday().has(26));
});
test('viz choice and intro flag persist; defaults are tree and false', () => {
  const st = mem(); const s = createStore(st);
  assert.equal(s.viz(), 'tree'); assert.equal(s.introSeen(), false);
  s.setViz('palm'); s.setIntroSeen();
  const n = createStore(st); assert.equal(n.viz(), 'palm'); assert.equal(n.introSeen(), true);
});
test('works for the session when storage throws', () => {
  const s = createStore(broken); s.markDone(1); s.setViz('wheat');
  assert.ok(s.doneToday().has(1)); assert.equal(s.viz(), 'wheat');
});
test('unknown stored viz falls back to tree; no people in phase 1', () => {
  const st = mem(); st.setItem('athar.viz', 'rocket');
  assert.equal(createStore(st).viz(), 'tree'); assert.deepEqual(createStore(st).people(), []);
});
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement `store.js`.** Keys prefixed `athar.`; one JSON blob per concern; every read/write in try/catch with an in-memory mirror. Default `today` returns the local date `YYYY-MM-DD`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: local store for done-today, pledges and preferences`

---

### Task 6: Shell, styles and the three views

**Files:**
- Create: `web/index.html`, `web/styles/app.css`, `web/src/main.js`, `web/src/views/home.js`, `web/src/views/library.js`, `web/src/views/sheet.js`

**Interfaces:**
- Consumes: everything from Tasks 2–5.
- Produces: `renderHome(root, deps)`, `renderLibrary(root, deps)`, `openSheet(seedIndex, step, deps)` where `deps = {seeds, store, now: () => Date}`; `main.js` routes `#seeds` (home), `#library`, `#my-tree`.

- [ ] **Step 1: Build `web/styles/app.css`** from `preview/part_css.css` + `preview/extra.css`, keeping only what `body.v7` renders: fold the `body.v7` overrides into the base rules and tokens, delete `.old-only`, `.v6-only`, `.cmp`, `.demo-tag`, envelope flaps, rotated stamps and unused selectors.
- [ ] **Step 2: Build `web/index.html`** from `preview/body.html` without the compare strip, demo tag and old-only elements; `<script type="module" src="src/main.js">`.
- [ ] **Step 3: Implement `home.js`, `library.js`, `sheet.js`, `main.js`** by porting the matching parts of `preview/main.js`. Differences from the preview: no demo people, no "جرّب كأنك المستلم", no simulated save sheet, no notifications bell (Phase 2/3 add them back with real data); the 'do' flow stores a pledge via `store.pledge(i)` and on boot shows the "هل عملت بها؟" sheet for `store.duePledges()[0]`; "سناب" opens the story sheet whose share button calls `navigator.share` with the link when available and otherwise copies the link; the audio bar is hidden until Phase 4.
- [ ] **Step 4: Manual check.** Run `npm run serve`, open `http://localhost:8080`. Expected: intro on first visit only; home shows the seed for the current slot; counter completes at the target and marks the seed done; library search finds «الجمعة»; WhatsApp link opens with full text; no console errors; no horizontal scroll at 390px and 884px; dark theme readable.
- [ ] **Step 5: Commit** — `feat: app shell, home, library and seed sheet`

---

### Task 7: Tree page and drawings

**Files:**
- Create: `web/src/draw/common.js`, `web/src/draw/tree.js`, `web/src/draw/wheat.js`, `web/src/draw/palm.js`, `web/src/views/tree.js`

**Interfaces:**
- Consumes: `store.people()`, `store.viz()`, `store.setViz()`.
- Produces: `drawTree(canvas, people, opts)`, `drawWheat(...)`, `drawPalm(...)` with `opts = {t, k, fresh, sel, seeds}` each returning hit points `{i, sx, sy, r}[]`; `renderTree(root, deps)`.

- [ ] **Step 1: Port the three drawings** from `preview/main.js` + `preview/part_tree.js` + `preview/part_frond.js`; replace module-level `people`/`state` with the parameters above.
- [ ] **Step 2: Implement `views/tree.js`**: viz switcher persisted through the store, legend, stage counts, tap-to-inspect, chain view. With no people (Phase 1) show the bare tree/stalk/palm and the line «أرسل أول بذرة، وكل من يعمل بها يظهر هنا.» with a button to the home page. No demo "add" button.
- [ ] **Step 3: Manual check.** Expected: each drawing renders empty without errors; switching persists across reload; with a temporary array of 10 people injected from the console, items appear and tapping one shows its line.
- [ ] **Step 4: Commit** — `feat: tree page with tree, wheat, palm and chain views`

---

### Task 8: Per-seed pages and installability

**Files:**
- Create: `tools/build_pages.py`, `web/manifest.webmanifest`, `web/sw.js`, `web/icons/icon.svg`
- Generated: `web/s/<nn>/index.html` (42 files)

**Interfaces:**
- Consumes: `web/data/seeds.json`, `SITE` value.
- Produces: one static page per seed whose `<title>`, `og:title`, `og:description` (the full seed text) are set at build time and which loads the app opened on that seed (`?c=` read later by Phase 2).

- [ ] **Step 1: Write `tools/build_pages.py`** generating the 42 pages from one template; add a `data.test.js` test asserting 42 generated files exist and each contains its seed title in `og:title`.
- [ ] **Step 2: Add manifest (name «سلسلة الأثر», `dir: rtl`, `lang: ar`, theme `#1F6A45`, background `#FAF8F2`) and a service worker** caching the shell, styles, modules, `seeds.json` and fonts CSS (cache-first for static, network-first for `seeds.json`).
- [ ] **Step 3: Run** `python3 -I tools/build_pages.py && npm test` — Expected: PASS.
- [ ] **Step 4: Manual check.** Open `/s/07/` — the app opens with seed 7's sheet. Lighthouse "installable" passes on localhost.
- [ ] **Step 5: Commit** — `feat: per-seed share pages and PWA install`
