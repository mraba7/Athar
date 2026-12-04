"""Fetch verses in the King Fahd Complex Hafs text (text_qpc_hafs, مصحف المدينة) from
api.quran.com and store them in tools/qpc_hafs.json, which build_seeds.py reads.
The verse-number sign and the hizb sign (۞) are dropped; nothing else is touched.
Usage: python3 -I tools/fetch_qpc.py 2:255 3:8 ..."""
import json,os,re,sys,urllib.request
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'qpc_hafs.json')
d=json.load(open(F,encoding='utf-8')) if os.path.exists(F) else {}
for key in sys.argv[1:]:
    u=f'https://api.quran.com/api/v4/verses/by_key/{key}?fields=text_qpc_hafs'
    req=urllib.request.Request(u,headers={'User-Agent':'athar-build/1.0','Accept':'application/json'})
    t=json.load(urllib.request.urlopen(req,timeout=20))['verse']['text_qpc_hafs']
    d[key]=re.sub(r'\s*[٠-٩]+$','',t).replace('۞','').strip(); print(key,'ok')
json.dump(dict(sorted(d.items(),key=lambda kv:[int(x) for x in kv[0].split(':')])),open(F,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
