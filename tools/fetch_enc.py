"""Published translations and explanations, used only where they fit our text exactly.

- Quran: Saheeh International from QuranEnc.com (Rowad Translation Center). Republishing is
  allowed without change and with the source named; the footnote markers ([98]) are dropped.
- Hadith: HadeethEnc.com (Encyclopedia of Translated Prophetic Hadiths), same terms. A hadith is
  used only when its Arabic wording there is letter for letter ours (diacritics aside); then we take
  its English translation (when there is one) and its short explanation and lessons, unchanged.

Writes tools/en_quran.json and tools/hadeethenc.json; build_en.py and build_explain.py read them.
Usage: python3 -I tools/fetch_enc.py
"""
import json, os, re, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib import norm
ROOT = os.path.join(HERE, '..')
S = json.load(open(os.path.join(ROOT, 'web', 'data', 'seeds.json'), encoding='utf-8'))
SURA_NO = {'البقرة': 2, 'الإخلاص': 112}


def get(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'athar-build/1.0', 'Accept': 'application/json'})
            return json.load(urllib.request.urlopen(req, timeout=30))
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(2 + attempt * 3)
        except Exception:
            time.sleep(2 + attempt * 3)
    raise SystemExit(f'failed: {url}')


def quran():
    keys = []
    for s in S:
        if s['ref'][0] == 'Q': keys.append(s['ref'][1:])
        if s.get('verses'): keys += [f"{SURA_NO[s['verses']['sura']]}:{v['n']}" for v in s['verses']['items']]
    out = {}
    for k in dict.fromkeys(keys):
        su, ay = k.split(':')
        r = get(f'https://quranenc.com/api/v1/translation/aya/english_saheeh/{su}/{ay}')['result']
        out[k] = re.sub(r'\s*\[\d+\]', '', r['translation']).strip()
    json.dump(out, open(os.path.join(HERE, 'en_quran.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'verses (QuranEnc, Saheeh International)')


def matn(t):
    q = re.findall(r'«([^»]+)»', t)
    return norm(' '.join(q) if q else t)


def hadith():
    titles = {}
    for c in get('https://hadeethenc.com/api/v1/categories/list/?language=ar'):
        page = 1
        while True:
            d = get(f'https://hadeethenc.com/api/v1/hadeeths/list/?language=ar&category_id={c["id"]}&page={page}&per_page=500')
            for h in d.get('data', []): titles[h['id']] = norm(h['title'])
            if int(d.get('meta', {}).get('last_page', 1)) <= page: break
            page += 1
    print(len(titles), 'hadith listed on HadeethEnc')
    out, cache = {}, {}
    for i, s in enumerate(S, 1):
        if s['ref'][0] == 'Q': continue
        ours = matn(s['text'])
        # candidates: a title that starts inside our text, or our text starting inside a title
        cands = [k for k, t in titles.items() if len(t) >= 10 and (t[:30] in ours or ours[:30] in t)]
        for k in cands:
            if k not in cache: cache[k] = get(f'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id={k}')
            ar = cache[k]
            if not ar or matn(ar['hadeeth']) != ours: continue
            en = get(f'https://hadeethenc.com/api/v1/hadeeths/one/?language=en&id={k}')
            out[str(i)] = {
                'id': k, 'grade_ar': ar.get('grade'), 'attribution_ar': ar.get('attribution'),
                'explanation_ar': ar.get('explanation'), 'hints_ar': ar.get('hints') or [],
                'en': en['hadeeth'] if en else None, 'explanation_en': en['explanation'] if en else None,
                'hints_en': (en.get('hints') or []) if en else [],
            }
            break
    json.dump(out, open(os.path.join(HERE, 'hadeethenc.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    n = sum(1 for v in out.values() if v['en'])
    print(f'{len(out)} of {sum(1 for s in S if s["ref"][0] != "Q")} hadith match word for word; {n} with English')


if __name__ == '__main__':
    quran(); hadith()
