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


def page(template, site, seed, number):
    nn = f'{number:02d}'
    title = attr(f"{seed['title']} · {APP}")
    text = attr(seed['text'])
    html = re.sub(r'<meta property="og:[^>]*>\n', '', template)
    html = re.sub(r'<meta name="description"[^>]*>\n', '', html)
    html = swap(html, f'<title>{APP}</title>', f'''<title>{title}</title>
<meta name="description" content="{text}">
<meta name="athar-seed" content="{number}">
<link rel="canonical" href="https://{site}/s/{nn}/">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{text}">
<meta property="og:type" content="article">
<meta property="og:url" content="https://{site}/s/{nn}/">
<meta property="og:image" content="https://{site}/og/{nn}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{title}">
<meta property="og:site_name" content="{APP}">
<meta property="og:locale" content="ar_SA">
<meta name="twitter:card" content="summary_large_image">''')
    # The page sits two folders down, so every local path climbs back to the site root.
    for local in ('styles/app.css', 'src/main.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png'):
        html = swap(html, f'"{local}"', f'"../../{local}"')
    return html


def main():
    template = read('index.html')
    seeds = json.loads(read('data', 'seeds.json'))
    site = re.search(r"export const SITE = '([^']+)'", read('src', 'share.js')).group(1)
    out = os.path.join(ROOT, 's')
    shutil.rmtree(out, ignore_errors=True)
    for i, seed in enumerate(seeds):
        folder = os.path.join(out, f'{i + 1:02d}')
        os.makedirs(folder)
        with open(os.path.join(folder, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(page(template, site, seed, i + 1))
    print(f'{len(seeds)} pages → web/s/ (site: {site})')


if __name__ == '__main__':
    main()
