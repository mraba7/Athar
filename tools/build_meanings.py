"""Write web/data/meanings.json: word meanings for the seeds, each copied word for word from a
named source. The word itself is taken from the seed text (diacritics and all), found by a
plain spelling, so it always matches what the page shows.

Sources:
  HS — ابن حجر، «هدي الساري» مقدمة فتح الباري، الفصل الخامس (ar.wikisource.org)
  NH — ابن الأثير، «النهاية في غريب الحديث والأثر» (shamela.ws/book/23691)
  BZ — الشيخ ابن باز، فتوى «معنى حديث: اللهم إني أعوذ بك من الهم» (binbaz.org.sa)

    python3 -I tools/build_meanings.py && npm test
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import norm  # noqa: E402

DIAC = re.compile(r'[ً-ٰٟۖ-ۭـ‌-‏‪-‮]')


def nmap(s):
    """The text folded like norm(), with each kept letter's position in the original."""
    out, idx = [], []
    for i, ch in enumerate(s):
        if DIAC.match(ch): continue
        c = 'ا' if ch in 'إأآٱ' else 'ه' if ch == 'ة' else 'ي' if ch in 'ىئ' else 'و' if ch == 'ؤ' else ch
        if not ('ء' <= c <= 'ي'): c = ' '
        if c == ' ' and out and out[-1] == ' ': continue
        out.append(c); idx.append(i)
    return ''.join(out), idx

HS = 'ابن حجر، هدي الساري (مقدمة فتح الباري)'
NH = 'ابن الأثير، النهاية في غريب الحديث والأثر'
BZ = 'الشيخ ابن باز، فتوى «معنى حديث: اللهم إني أعوذ بك من الهم»'
# seed number, the word or phrase as spelt plainly, meaning (verbatim), source
M = [
    (3, 'ابوء لك بنعمتك', 'أي ألتزم وأرجع وأقر، وأصل البواء اللزوم', NH),
    (7, 'ضلع الدين', 'ضلع الدين بفتحتين أي شدته', HS),
    (7, 'غلبه الرجال', 'قهرهم', BZ),
    (8, 'والعفاف', 'العفة وهي الكف عما لا يحل', HS),
    (11, 'لا حول ولا قوه', 'أي لا حركة إلا بالله وقيل الحول الحيلة', HS),
    (11, 'كنز من كنوز الجنه', 'أي أجر قائلها مدخر كالكنز', HS),
    (12, 'ومداد كلماته', 'أي كثرتها وزيادتها', HS),
    (16, 'ان اشق', 'لولا أن أشق على أمتي لولا أن أثقل عليهم', HS),
    (25, 'بالصرعه', 'الصرعة بضم الصاد وفتح الراء وهو الذي يصرع الناس بقوته', HS),
    (28, 'بدنه', 'يقع على الجمل والناقة والبقرة لكن على الإبل أكثر', HS),
    (28, 'كبشا اقرن', 'الأقرن من الكباش الذي له قرن', HS),
    (29, 'انصت', 'أي اسكت', HS),
    (29, 'لغوت', 'أصل اللغو ما لا محصول له من الكلام', HS),
    (35, 'واحتسابا', 'الحسبة أي طلب الأجر', HS),
    (43, 'التيمن', 'أي البداءة باليمين', HS),
    (44, 'لا منجا', 'من النجاء وهو السلامة', HS),
    (44, 'علي الفطره', 'أي فطرة الإسلام', HS),
    (45, 'بداخله ازاره', 'داخلة إزاره طرفه الذي يلي الجسد', HS),
    (48, 'الوسيله', 'هي منزلة في الجنة', HS),
    (53, 'المكتوبه', 'أي المفروضة', HS),
    (54, 'شقه', 'أي جانبه', HS),
    (56, 'فليكظم', 'كظم الغيظ أي احتمله وصبر عليه أي حبسه', HS),
    (57, 'صيبا', 'أي مطرا صاب يصوب إذا نزل', HS),
    (58, 'واوكوا', 'وكاءها بالمد هو الخيط الذي يربط به الظرف', HS),
    (58, 'وخمروا', 'خمر إناءك أي غطه', HS),
]


def exact(text, plain):
    n, idx = nmap(text)
    a = n.find(norm(plain)); assert a >= 0, plain
    b = a + len(norm(plain)) - 1
    i0, i1 = idx[a], idx[b] + 1
    while i1 < len(text) and DIAC.match(text[i1]): i1 += 1
    return text[i0:i1]


def main():
    web = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'data')
    seeds = json.load(open(os.path.join(web, 'seeds.json'), encoding='utf-8'))
    out = {}
    for n, plain, meaning, src in M:
        s = seeds[n - 1]
        out.setdefault(s['ref'], []).append({'w': exact(s['text'], plain), 'm': meaning, 'src': src})
    with open(os.path.join(web, 'meanings.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1); f.write('\n')
    for n, plain, meaning, src in M: print(n, seeds[n - 1]['title'], '|', exact(seeds[n - 1]['text'], plain), '→', meaning)


if __name__ == '__main__':
    main()
