# Seed pipeline

`web/data/seeds.json` is generated. Never edit it by hand: hadith and Quran text must come
from the source datasets, copied verbatim by `build_seeds.py`.

## Sources (not committed)

Put these three files in `tools/sources/` (or point `ATHAR_SOURCES` at their folder):

| File | From |
|---|---|
| `bukhari.json` | github.com/AhmedBaset/hadith-json → `db/by_book/the_9_books/bukhari.json` |
| `muslim.json` | same repo → `db/by_book/the_9_books/muslim.json` |
| `quran.json` | npm package `quran-json` → `dist/quran.json` |

## Rebuild

```
python3 -I tools/build_seeds.py > /dev/null && npm test
```

The script prints every extracted seed; read that output when adding or changing a seed.
Each seed keeps `ref` (`B<n>`, `M<n>` = the dataset's `idInBook`, `Q<sura>:<ayah>`).

## Share pages and icons

Every seed has a static page `web/s/<nn>/index.html` (generated, committed) so a shared link
previews the seed itself. Rebuild after any change to `web/index.html` or `seeds.json`:

```
python3 -I tools/build_pages.py && npm test
```

`python3 tools/build_icons.py` re-renders the PNG icons from `web/icons/icon.svg` (needs Playwright).
A new file under `web/src/` must be added to `SHELL` in `web/sw.js`; a test fails until it is.

## Seed preview images

`web/og/<nn>.jpg` is what WhatsApp shows above a shared link. Re-draw after any change to
`seeds.json` (needs Playwright and the network for Google Fonts), then rebuild the pages:

```
python3 -I tools/build_og.py && python3 -I tools/build_pages.py && npm test
```

## Word meanings

`web/data/meanings.json`: `{ "<seed ref>": [{ "w": word exactly as in the text, "m": meaning,
"src": the named commentary } ] }`. Copy the word from `seeds.json` (diacritics included); a
test fails if it is not in the text or has no source.

## Before launch

- Set the real domain in `web/src/share.js` (`SITE`), then rebuild the share pages.

- Replace `quran.json` with a verified Uthmani text (King Fahd Complex or equivalent).
- Add the الدرر السنية page link for every hadith after manual review.

## Quran text and English

- `fetch_qpc.py 2:255 …` stores verses in the King Fahd Complex Hafs text (`qpc_hafs.json`,
  from api.quran.com `text_qpc_hafs`). `build_seeds.py` takes every verse from it, and
  `verify_quran.py` (online) and `tests/quran.test.js` (offline) check it letter for letter.
- `fetch_enc.py` (online) stores the published translations: Saheeh International from
  QuranEnc.com for verses (`en_quran.json`), and from HadeethEnc.com every hadith whose Arabic
  wording matches ours exactly, with its explanation and lessons (`hadeethenc.json`).
- `build_en.py` writes `web/data/seeds.en.json` (our English titles, hints and quizzes plus those
  translations, unchanged and with the source named) and `web/data/explain.json` (the short
  explanations). A hadith with no exact match shows an honest "not available yet" note.
  Order: build_seeds → fetch_enc (when sources change) → build_en
- `build_adhkar.py [--fetch]` writes `web/data/adhkar.json` (morning, evening, sleep, after prayer).
  Each hadith dhikr is cut letter for letter from its HadeethEnc text between two phrases, with
  HadeethEnc's grade (صحيح/حسن only) and attribution; verses come from `qpc_hafs.json`. `--fetch`
  refreshes the cached sources in `tools/adhkar_src.json`.
  → build_og → build_pages.
