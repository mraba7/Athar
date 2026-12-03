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

## Before launch

- Replace `quran.json` with a verified Uthmani text (King Fahd Complex or equivalent).
- Add the الدرر السنية page link for every hadith after manual review.
