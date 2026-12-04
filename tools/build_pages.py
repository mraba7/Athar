"""Write one static page per seed: web/s/<nn>/index.html.

Each page is web/index.html with its own title and link-preview tags, so a shared link
shows the seed itself in WhatsApp and Snapchat, and the app opens on that seed.
Run after any change to web/index.html or web/data/seeds.json:

    python3 -I tools/build_pages.py
"""
import json, os, re, shutil

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
APP = 'سلسلة الأثر'


def attr(s):
    """Escape text for a double-quoted HTML attribute."""
    return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')


def read(*parts):
    with open(os.path.join(ROOT, *parts), encoding='utf-8') as f:
        return f.read()


def swap(html, old, new):
    assert html.count(old) == 1, f'template changed: expected exactly one {old!r}'
    return html.replace(old, new)


def page(template, site, seed, number, en=None):
    nn = f'{number:02d}'
    app = 'Daily Athar' if en else APP
    title = attr(f"{(en or seed)['title']} · {app}")
    # English preview text: the published translation when there is one, else the English action
    entext = (en or {}).get('tr') or (en or {}).get('hint', '')
    text = attr(seed['text'] if not en else (entext[:280] + ('…' if len(entext) > 280 else '')))
    path = f'/s/{nn}/en/' if en else f'/s/{nn}/'
    image = f'/og/en/{nn}.jpg' if en else f'/og/{nn}.jpg'
    html = re.sub(r'<meta property="og:[^>]*>\n', '', template)
    html = re.sub(r'<meta name="description"[^>]*>\n', '', html)
    html = re.sub(r'<(?:link rel="canonical"|meta name="twitter:)[^>]*>\n', '', html)
    html = swap(html, f'<title>{APP}</title>', f'''<title>{title}</title>
<meta name="description" content="{text}">
<meta name="athar-seed" content="{number}">{'<meta name="athar-lang" content="en">' if en else ''}
<link rel="canonical" href="https://{site}{path}">
<link rel="alternate" hreflang="ar" href="https://{site}/s/{nn}/">
<link rel="alternate" hreflang="en" href="https://{site}/s/{nn}/en/">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{text}">
<meta property="og:type" content="article">
<meta property="og:url" content="https://{site}{path}">
<meta property="og:image" content="https://{site}{image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{title}">
<meta property="og:site_name" content="{app}">
<meta property="og:locale" content="{'en_US' if en else 'ar_SA'}">
<meta name="twitter:card" content="summary_large_image">''')
    # The page sits two (English: three) folders down, so every local path climbs to the root.
    up = '../../../' if en else '../../'
    html = re.sub(r'(href|src)="((?:styles|src|icons|fonts|data)/[^"]+|manifest\.webmanifest)"', lambda m: f'{m.group(1)}="{up}{m.group(2)}"', html)
    return html


def preload():
    """List every module in index.html as a modulepreload, so the browser fetches them all at once
    instead of one import after another (the slow part on a weak connection)."""
    src = os.path.join(ROOT, 'src')
    mods = sorted(os.path.relpath(os.path.join(d, f), ROOT).replace(os.sep, '/')
                  for d, _, fs in os.walk(src) for f in fs if f.endswith('.js'))
    block = '\n'.join(f'<link rel="modulepreload" href="{m}">' for m in mods)
    html = read('index.html')
    html = re.sub(r'<!-- preload:start -->.*?<!-- preload:end -->', lambda _: f'<!-- preload:start -->\n{block}\n<!-- preload:end -->', html, flags=re.S)
    with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)


def main():
    preload()
    template = read('index.html')
    seeds = json.loads(read('data', 'seeds.json'))
    en = json.loads(read('data', 'seeds.en.json'))
    site = re.search(r"export const SITE = '([^']+)'", read('src', 'share.js')).group(1)
    out = os.path.join(ROOT, 's')
    shutil.rmtree(out, ignore_errors=True)
    for i, seed in enumerate(seeds):
        folder = os.path.join(out, f'{i + 1:02d}')
        os.makedirs(folder)
        with open(os.path.join(folder, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(page(template, site, seed, i + 1))
        os.makedirs(os.path.join(folder, 'en'))
        with open(os.path.join(folder, 'en', 'index.html'), 'w', encoding='utf-8') as f:
            f.write(page(template, site, seed, i + 1, en[i]))
    # For search engines: every page, Arabic and English, and where the list is.
    urls = [f'https://{site}/'] + [f'https://{site}/s/{i:02d}/{e}' for i in range(1, len(seeds) + 1) for e in ('', 'en/')]
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    with open(os.path.join(ROOT, 'robots.txt'), 'w', encoding='utf-8') as f:
        f.write(f'User-agent: *\nAllow: /\nSitemap: https://{site}/sitemap.xml\n')
    print(f'{len(seeds)} pages → web/s/ (site: {site})')


if __name__ == '__main__':
    main()
