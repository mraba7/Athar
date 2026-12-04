"""Check every Quran text in seeds.json, letter for letter, against the King Fahd Complex
Hafs text (text_qpc_hafs, مصحف المدينة) served by api.quran.com. Exit 1 on any difference.
Usage: python3 -I tools/verify_quran.py"""
import json,os,re,sys,urllib.request
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
seeds=json.load(open(os.path.join(ROOT,'web','data','seeds.json'),encoding='utf-8'))
def qpc(key):
    u=f'https://api.quran.com/api/v4/verses/by_key/{key}?fields=text_qpc_hafs'
    req=urllib.request.Request(u,headers={'User-Agent':'athar-verify/1.0','Accept':'application/json'})
    t=json.load(urllib.request.urlopen(req,timeout=20))['verse']['text_qpc_hafs']
    return re.sub(r'\s*[٠-٩]+$','',t).replace('۞','').strip()
SURA_NO={'البقرة':2,'الإخلاص':112}
checks=[]
for i,s in enumerate(seeds,1):
    if s['ref'].startswith('Q'): checks.append((i,s['ref'][1:],s['text']))
    v=s.get('verses')
    if v:
        su=SURA_NO[v['sura']]
        for it in v['items']: checks.append((i,f"{su}:{it['n']}",it['text']))
        if v.get('basmala'): checks.append((i,'1:1',v['basmala']))
bad=0
for i,key,text in checks:
    if not re.match(r'^\d+:\d+$',key): print('skip',i,key); continue
    ref=qpc(key); ok=ref==text; bad+=not ok
    print(('OK  ' if ok else 'DIFF'),i,key, '' if ok else f'\n  seed: {text}\n  qpc : {ref}')
print('checked',len(checks),'differences',bad); sys.exit(1 if bad else 0)
