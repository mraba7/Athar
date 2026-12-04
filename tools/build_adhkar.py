"""The adhkar pages: morning, evening, sleep, after prayer, each said with a counter.

Every dhikr is copied letter for letter from its source, never typed:
- hadith: from HadeethEnc.com (the Arabic text between two phrases we name), with its grade and
  who reported it, as HadeethEnc gives them; only grades صحيح / حسن (and their «لغيره» forms) pass;
- Ayat al-Kursi before sleep: Sahih al-Bukhari, from the dataset build_seeds.py uses;
- verses: the King Fahd Complex Hafs text in qpc_hafs.json (see fetch_qpc.py).
The only words of ours are the short «how» notes and the plain formulas of tasbih, tahmid and
takbir, whose counts the hadith gives. In English the hadith's published HadeethEnc translation
(and Saheeh International for verses, from QuranEnc) is shown under the Arabic, unchanged.

Usage: python3 -I tools/build_adhkar.py [--fetch]   (--fetch refreshes tools/adhkar_src.json)
Writes web/data/adhkar.json.
"""
import json, os, re, sys, time, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
SRC = os.path.join(HERE, 'adhkar_src.json')
P = os.environ.get('ATHAR_SOURCES', os.path.join(HERE, 'sources')) + '/'

# What is said, in order. ('h', HadeethEnc id, from, to, count[, how]) takes the text from `from`
# to `to` (both included); a list of (from, to) pairs joins the parts with «، ».
# ('q', [verse keys], count, HadeethEnc id or None, how) is Quran; ('t', words, count, id, how) a
# formula whose count the hadith gives; ('b', Bukhari no., [verse keys], count, how).
IKH = ['112:1', '112:2', '112:3', '112:4']
FALAQ = ['113:1', '113:2', '113:3', '113:4', '113:5']
NAS = ['114:1', '114:2', '114:3', '114:4', '114:5', '114:6']
MU = IKH + FALAQ + NAS
KURSI = ['2:255']
SEALS = ['2:285', '2:286']
LIST = {
  'morning': [
    ('q', IKH, 3, '6082', None),
    ('q', FALAQ, 3, '6082', None),
    ('q', NAS, 3, '6082', None),
    ('h', '3008', 'أصبحنا وأصبح الملك لله', 'أصبحنا وأصبح الملك لله', 1, ('ثم تُكمله كذكر المساء، ففي الحديث: «وإذا أصبح قال ذلك أيضًا».', 'Then go on as in the evening dhikr: the hadith says «and in the morning he said that too».')),
    ('h', '5503', 'اللَّهُمَّ أَنْتَ رَبِّي', 'لاَ يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', 1, ('سيد الاستغفار.', 'The best way of asking forgiveness.')),
    ('h', '5490', 'اللهُمَّ بِكَ أَصْبَحْنَا', 'وَإِلَيْكَ النُّشُورُ', 1),
    ('h', '3006', 'اللهم فاطِرَ', 'أو أجرُّه إلى مسلم', 1),
    ('h', '6093', 'بِسْمِ اللَّهِ الَّذِي', 'وَهُوَ السَّمِيعُ الْعَلِيمُ', 3),
    ('h', '5508', 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، عَدَدَ', 'وَمِدَادَ كَلِمَاتِهِ', 3),
    ('h', '65905', 'لاَ إِلَهَ إِلَّا اللَّهُ', 'وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', 100, ('مئة مرة في اليوم.', 'A hundred times in the day.')),
    ('m', 6678, 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 100, ('حين تصبح وحين تمسي، مئة مرة.', 'In the morning and the evening, a hundred times.')),
  ],
  'evening': [
    ('q', IKH, 3, '6082', None),
    ('q', FALAQ, 3, '6082', None),
    ('q', NAS, 3, '6082', None),
    ('h', '3008', [('أمسينا وأمسى الملك لله', 'لا إله إلا الله وحده لا شريك له'), ('له الملك وله الحمد', 'وعذاب في القبر')], None, 1),
    ('h', '5503', 'اللَّهُمَّ أَنْتَ رَبِّي', 'لاَ يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', 1, ('سيد الاستغفار.', 'The best way of asking forgiveness.')),
    ('h', '5490', '«بِكَ أَمْسَيْنَا', 'وَإِلَيْكَ النُّشُورُ', 1),
    ('h', '3006', 'اللهم فاطِرَ', 'أو أجرُّه إلى مسلم', 1),
    ('h', '6093', 'بِسْمِ اللَّهِ الَّذِي', 'وَهُوَ السَّمِيعُ الْعَلِيمُ', 3),
    ('h', '66086', 'أَعُوذُ بِكَلِمَاتِ', 'مِنْ شَرِّ مَا خَلَقَ', 3),
    ('m', 6678, 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 100, ('حين تصبح وحين تمسي، مئة مرة.', 'In the morning and the evening, a hundred times.')),
  ],
  'sleep': [
    ('q', MU, 3, '65060', ('اجمع كفيك وانفث فيهما، واقرأ الثلاث، وامسح بهما ما استطعت من جسدك. ثلاث مرات.', 'Cup your hands, blow lightly into them, recite the three, and wipe over as much of your body as you can. Three times.')),
    ('b', 3140, KURSI, 1, ('إذا أويت إلى فراشك.', 'When you go to bed.')),
    ('q', SEALS, 1, '6274', ('الآيتان من آخر سورة البقرة.', 'The last two verses of Al-Baqarah.')),
    ('t', 'سُبْحَانَ اللَّهِ', 33, 'B5147', ('ثلاثًا وثلاثين.', 'Thirty-three times.')),
    ('t', 'الْحَمْدُ لِلَّهِ', 33, 'B5147', ('ثلاثًا وثلاثين.', 'Thirty-three times.')),
    ('t', 'اللَّهُ أَكْبَرُ', 34, 'B5147', ('أربعًا وثلاثين.', 'Thirty-four times.')),
    ('h', '5882', 'الحمد لله الذي أطعمنا', 'وَلاَ مُؤْوِيَ', 1),
    ('h', '3006', 'اللهم فاطِرَ', 'أو أجرُّه إلى مسلم', 1),
    ('h', '6167', 'اللَّهُمَّ قِنِي', 'أَوْ تَبْعَثُ عِبَادَكَ', 1, ('ويدك تحت رأسك.', 'With your hand under your head.')),
    ('h', '65913', 'بِاسْمِكَ اللَّهُمَّ', 'أَمُوتُ وَأَحْيَا', 1),
    ('h', '65911', 'اللَّهُمَّ أَسْلَمْتُ', 'وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ', 1, ('على وضوء، مضطجعًا على شقك الأيمن، واجعلها آخر ما تقول.', 'After wudu, lying on your right side; let it be the last thing you say.')),
  ],
  'prayer': [
    ('h', '10947', 'أَسْتَغْفِرُ اللهَ', 'أَسْتَغْفِرُ اللهَ', 3, ('ثلاثًا، وصيغتها كما فسّرها الأوزاعي راوي الحديث.', 'Three times, in the wording al-Awza‘i, a narrator of the hadith, gave.')),
    ('h', '10947', 'اللَّهُمَّ أَنْتَ السَّلَامُ', 'وَالْإِكْرَامِ', 1),
    ('h', '6203', 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ', 'وَلَوْ كَرِهَ الْكَافِرُونَ', 1),
    ('h', '3518', 'اللَّهُمَّ أَعِنِّي', 'وَحُسْنِ عِبَادَتِكَ', 1),
    ('t', 'سُبْحَانَ اللَّهِ', 33, '10948', ('ثلاثًا وثلاثين.', 'Thirty-three times.')),
    ('t', 'الْحَمْدُ لِلَّهِ', 33, '10948', ('ثلاثًا وثلاثين.', 'Thirty-three times.')),
    ('t', 'اللَّهُ أَكْبَرُ', 33, '10948', ('ثلاثًا وثلاثين.', 'Thirty-three times.')),
    ('h', '10948', 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ', 'وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', 1, ('تمام المئة.', 'To complete the hundred.')),
    ('q', KURSI, 1, '10950', ('آية الكرسي.', 'Ayat al-Kursi.')),
    ('q', IKH, 1, '65103', None),
    ('q', FALAQ, 1, '65103', None),
    ('q', NAS, 1, '65103', None),
  ],
}
CATS = [('morning', 'أذكار الصباح', 'Morning adhkar', 'الصباح', 'Morning'),
        ('evening', 'أذكار المساء', 'Evening adhkar', 'المساء', 'Evening'),
        ('sleep', 'أذكار النوم', 'Before sleep', 'النوم', 'Sleep'),
        ('prayer', 'الأذكار بعد الصلاة', 'After the prayer', 'بعد الصلاة', 'After prayer')]
# The virtue shown once a list is done: words cut from the hadith, and which dhikr it is about.
FADL = {
  'morning': ('65905', 'وَكَانَتْ لَهُ حِرْزًا', 'حَتَّى يُمْسِيَ', 'في «لا إله إلا الله وحده لا شريك له…» مئة مرة', 'For “None has the right to be worshipped but Allah alone…” a hundred times'),
  'evening': ('6093', 'لَمْ تُصِبْهُ', 'حَتَّى يُصْبِحَ', 'في «بسم الله الذي لا يضر مع اسمه شيء…» ثلاثًا', 'For “In the name of Allah, with whose name nothing can harm…” three times'),
  'sleep': ('6274', 'مَنْ قَرَأَ', 'كَفَتَاهُ', 'في آخر آيتين من سورة البقرة', 'For the last two verses of Al-Baqarah'),
  'prayer': ('10948', 'غُفِرَتْ خَطَايَاهُ', 'زَبَدِ الْبَحْرِ', 'في التسبيح والتحميد والتكبير، وتمام المئة', 'For the tasbih, tahmid and takbir, and the hundredth'),
}
GRADES = {'صحيح', 'حسن', 'صحيح لغيره', 'حسن لغيره', 'صحيح بشواهده', 'حسن بشواهده'}
SURA = {2: ('البقرة', 'Al-Baqarah'), 112: ('الإخلاص', 'Al-Ikhlas'), 113: ('الفلق', 'Al-Falaq'), 114: ('الناس', 'An-Nas')}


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


def ids_and_verses():
    ids, keys = set(), set()
    for rows in LIST.values():
        for r in rows:
            if r[0] == 'h': ids.add(r[1])
            if r[0] == 'q': keys.update(r[1]); r[3] and ids.add(r[3])
            if r[0] == 't' and not r[3].startswith('B'): ids.add(r[3])
            if r[0] == 'b': keys.update(r[2])
    return sorted(ids), sorted(keys | {'1:1'}, key=lambda k: [int(x) for x in k.split(':')])


def fetch():
    ids, keys = ids_and_verses()
    out = {'enc': {}, 'en_quran': {}}
    for k in ids:
        ar = get(f'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id={k}')
        en = get(f'https://hadeethenc.com/api/v1/hadeeths/one/?language=en&id={k}')
        out['enc'][k] = {'ar': ar['hadeeth'], 'grade': ar['grade'], 'by': ar['attribution'],
                         'en': en and en.get('hadeeth'), 'grade_en': en and en.get('grade'), 'by_en': en and en.get('attribution')}
        print(k, ar['grade'], '|', ar['attribution'], '| en' if en else '')
    for k in keys:
        if k == '1:1': continue
        su, ay = k.split(':')
        r = get(f'https://quranenc.com/api/v1/translation/aya/english_saheeh/{su}/{ay}')['result']
        out['en_quran'][k] = re.sub(r'\s*\[\d+\]', '', r['translation']).strip()
    json.dump(out, open(SRC, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


SKIP = re.compile('[\u064B-\u065F\u0670\u0640\u200b-\u200f\u00ad]')


def bare(t):
    """t without diacritics and invisible marks, and where each kept letter sits in t."""
    keep = [i for i, ch in enumerate(t) if not SKIP.match(ch)]
    return ''.join(t[i] for i in keep), keep


def cut(text, a, b):
    """The original text from phrase a to phrase b (both included), found ignoring diacritics."""
    s, at = bare(text); a_, b_ = bare(a)[0], bare(b)[0]
    i = s.find(a_); assert i >= 0, f'not found: {a}'
    j = i if a_ == b_ else s.find(b_, i + len(a_))
    assert j >= 0, f'not found after {a}: {b}'
    end = at[j + len(b_) - 1] + 1
    while end < len(text) and SKIP.match(text[end]): end += 1   # the last letter's own marks
    return re.sub('[\u200b-\u200f]', '', text[at[i]:end]).strip('«» ')


def norm_words(t):
    t = bare(t)[0].translate(str.maketrans('أإآىة', 'ااايه'))
    return ' '.join(re.sub(r'[^\u0621-\u064A ]', ' ', t).split())


def seed_of(key, it, seeds):
    """The library seed that is this very dhikr (1-based), so saying it counts as acting on it."""
    hits = []
    for n, s in enumerate(seeds, 1):
        if it['t'] == 'q':
            mine = {v['k'] for v in it['verses'] if 'k' in v}
            if s.get('verses'):
                su = {'البقرة': 2, 'الإخلاص': 112}[s['verses']['sura']]
                theirs = {f"{su}:{v['n']}" for v in s['verses']['items']}
            else:
                theirs = {s['ref'][1:]} if s['ref'].startswith('Q') else set()
            if mine and mine == theirs: hits.append(n)
        elif it['t'] == 'h':
            a = norm_words(it['text'])
            if len(a.replace(' ', '')) >= 15 and a in norm_words(s['text']): hits.append(n)
    if len(hits) > 1:   # the same words in two seeds: after prayer, the one about the prayer
        pick = [n for n in hits if ('الصلاة' in seeds[n - 1]['title']) == (key == 'prayer')]
        hits = pick or hits
        same = [n for n in hits if (seeds[n - 1].get('act') or {}).get('n') == it['n']]   # said as many times
        hits = same or hits
        when = [n for n in hits if any(w in seeds[n - 1]['title'] for w in ('صباح', 'مساء'))]
        hits = (when if key in ('morning', 'evening') else []) or hits
    return hits[0] if hits else None


def build():
    src = json.load(open(SRC, encoding='utf-8'))
    enc, enq = src['enc'], src['en_quran']
    qpc = json.load(open(os.path.join(HERE, 'qpc_hafs.json'), encoding='utf-8'))
    bukhari = {h['idInBook']: h['arabic'] for h in json.load(open(P + 'bukhari.json', encoding='utf-8'))['hadiths']}
    muslim = {h['idInBook']: h['arabic'] for h in json.load(open(P + 'muslim.json', encoding='utf-8'))['hadiths']}
    for k, e in enc.items(): assert e['grade'] in GRADES, f'{k}: grade {e["grade"]}'
    seeds = json.load(open(os.path.join(ROOT, 'web', 'data', 'seeds.json'), encoding='utf-8'))

    def verses(keys):
        out = []
        for k in keys:
            su, ay = map(int, k.split(':'))
            assert k in qpc, f'run: python3 -I tools/fetch_qpc.py {k}'
            if ay == 1 and su != 2: out.append({'basmala': qpc['1:1'], 'sura': SURA[su][0], 'suraEn': SURA[su][1]})
            out.append({'k': k, 'n': ay, 'text': qpc[k], 'tr': enq.get(k)})
        return out

    def from_enc(k):
        e = enc[k]
        return {'src': e['by'], 'grade': e['grade'], 'srcEn': e['by_en'] or '', 'gradeEn': e['grade_en'] or '',
                'enc': int(k), 'en': e['en'] or ''}

    cats = []
    for key, title, title_en, short, short_en in CATS:
        items = []
        for r in LIST[key]:
            how = None
            if r[0] == 'h':
                _, k, a, b, n, *rest = r
                text = enc[k]['ar']
                parts = a if isinstance(a, list) else [(a, b)]
                body = '، '.join(cut(text, x, y) for x, y in parts)
                it = {'t': 'h', 'text': body, 'n': n, **from_enc(k)}
                how = rest[0] if rest else None
            elif r[0] == 'q':
                _, keys, n, k, how = r
                it = {'t': 'q', 'verses': verses(keys), 'n': n, **(from_enc(k) if k else {})}
            elif r[0] == 't':
                _, words, n, k, how = r
                if k.startswith('B'):
                    no = int(k[1:]); t = bukhari[no]
                    assert bare('ثلاثا وثلاثين')[0] in bare(t)[0] and bare('أربعا وثلاثين')[0] in bare(t)[0], 'tasbih counts not in the hadith'
                    it = {'t': 't', 'text': words, 'n': n, 'src': 'متفق عليه', 'grade': 'صحيح', 'srcEn': 'Agreed upon', 'gradeEn': 'Sahih', 'bukhari': no}
                else:
                    it = {'t': 't', 'text': words, 'n': n, **from_enc(k)}
            elif r[0] == 'm':   # Sahih Muslim, from the dataset build_seeds.py uses
                _, no, a, b, n, how = r
                it = {'t': 'h', 'text': cut(muslim[no], a, b), 'n': n, 'src': 'رواه مسلم', 'grade': 'صحيح', 'srcEn': 'Narrated by Muslim', 'gradeEn': 'Sahih', 'muslim': no}
            elif r[0] == 'b':
                _, no, keys, n, how = r
                assert 'آية الكرسي' in bare(bukhari[no])[0], 'Ayat al-Kursi not in this hadith'
                it = {'t': 'q', 'verses': verses(keys), 'n': n, 'src': 'رواه البخاري تعليقًا', 'grade': 'صحيح', 'srcEn': 'Narrated by Al-Bukhari (mu‘allaq)', 'gradeEn': 'Sahih', 'bukhari': no}
            if how: it['how'], it['howEn'] = how
            sd = seed_of(key, it, seeds)
            if sd: it['seed'] = sd
            items.append(it)
        fk, fa, fb, about, about_en = FADL[key]
        fadl = {'text': cut(enc[fk]['ar'], fa, fb), 'about': about, 'aboutEn': about_en, **from_enc(fk)}
        cats.append({'k': key, 'fadl': fadl, 'title': title, 'titleEn': title_en, 'short': short, 'shortEn': short_en, 'items': items})
    out = os.path.join(ROOT, 'web', 'data', 'adhkar.json')
    json.dump(cats, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for c in cats:
        print('==', c['title'], len(c['items']))
        for it in c['items']:
            t = it.get('text') or ' '.join(v.get('text', '') for v in it['verses'])
            print(f"  ×{it['n']}  {t[:60]}  | {it.get('src')} · {it.get('grade')}" + (f"  → seed {it['seed']} {seeds[it['seed'] - 1]['title']}" if it.get('seed') else ''))


if __name__ == '__main__':
    if '--fetch' in sys.argv or not os.path.exists(SRC): fetch()
    build()
