import json,os,re
def norm(s):
    s=re.sub(r'[ً-ٰٟۖ-ۭـ‌-‏‪-‮]','',s)
    s=re.sub(r'[إأآٱ]','ا',s); s=s.replace('ة','ه').replace('ى','ي').replace('ئ','ي').replace('ؤ','و')
    s=re.sub(r'[^ء-ي ]',' ',s)
    return re.sub(r'\s+',' ',s).strip()
P=os.path.join(os.environ.get('ATHAR_SOURCES') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'sources'),'')
B=json.load(open(P+'bukhari.json'))['hadiths']; M=json.load(open(P+'muslim.json'))['hadiths']
for h in B+M: h['n']=norm(h['arabic'])
def find(books,phrase):
    p=norm(phrase); return [h for h in books if p in h['n']]
