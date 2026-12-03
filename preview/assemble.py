import json,re
css=open('part_css.css',encoding='utf-8').read()+open('extra.css',encoding='utf-8').read()
body=open('body.html',encoding='utf-8').read().replace('<li><b id="r1"></b><span>فتحوها</span></li>','<li><b id="r1"></b><span>فتحوها فقط</span></li>')
js=open('main.js',encoding='utf-8').read()
js=js.replace('/*TREE*/',open('part_tree.js',encoding='utf-8').read()).replace('/*FROND*/',open('part_frond.js',encoding='utf-8').read())
d=json.load(open('seeds.json',encoding='utf-8'))
for x in d: x.pop('ref',None)
assert js.count('/*SEEDS*/')==1
js=js.replace('/*SEEDS*/',json.dumps(d,ensure_ascii=False))
html=f'''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>سلسلة الأثر</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Amiri+Quran&family=Aref+Ruqaa:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" rel="stylesheet">
<style>{css}</style>
</head>
<body>
{body}
<script>
{js}
</script>
</body>
</html>
'''
open('index.html','w',encoding='utf-8').write(html); print(len(html))
