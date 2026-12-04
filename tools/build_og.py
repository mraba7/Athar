"""Draw the link-preview image of every seed: web/og/<nn>.jpg (1200×630).

Uses web/src/draw/og.js in Chromium with the site's own fonts, so the image matches the site.
Needs Playwright (chromium) and the network for Google Fonts. Run after any change to
seeds.json, then rebuild the share pages:

    python3 -I tools/build_og.py && python3 -I tools/build_pages.py
"""
import base64, functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
OUT = os.path.join(WEB, 'og')
FONTS = ('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Amiri+Quran'
         '&family=Aref+Ruqaa:wght@700&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=block')

PAGE = f'''<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<link rel="stylesheet" href="{FONTS}"></head><body>
<span style="font-family:Amiri">ا</span><span style="font-family:'Amiri Quran'">ا</span>
<span style="font-family:'Aref Ruqaa';font-weight:700">ا</span><span style="font-family:'IBM Plex Sans Arabic';font-weight:600">ا</span>
<script type="module">
import {{ drawOg }} from '/src/draw/og.js';
window.draw = async (seed, en) => {{
  const sample = [seed.title, seed.pre, seed.text, 'سلسلة الأثر افتح البذرة ٠١٢٣٤٥٦٧٨٩ ﴿﴾'].join(' ');
  for (const f of ['64px Amiri', "64px 'Amiri Quran'", "700 38px 'Aref Ruqaa'", "600 30px 'IBM Plex Sans Arabic'", "26px 'IBM Plex Sans Arabic'"])
    await document.fonts.load(f, sample);
  const c = document.createElement('canvas'), r = drawOg(c, seed, en);
  return {{ whole: r.whole, data: c.toDataURL('image/jpeg', 0.86) }};
}};
window.ready = true;
</script></body></html>'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    seeds = json.load(open(os.path.join(WEB, 'data', 'seeds.json'), encoding='utf-8'))
    en = json.load(open(os.path.join(WEB, 'data', 'seeds.en.json'), encoding='utf-8'))
    os.makedirs(os.path.join(OUT, 'en'), exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=WEB))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_address[1]}'
    os.makedirs(OUT, exist_ok=True)
    titles = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page()
        page.route(base + '/__og.html', lambda r: r.fulfill(body=PAGE, content_type='text/html'))
        page.goto(base + '/__og.html')
        page.wait_for_function('window.ready === true')
        page.evaluate('document.fonts.ready')
        for i, seed in enumerate(seeds):
            r = page.evaluate('s => window.draw(s)', seed)
            with open(os.path.join(OUT, f'{i + 1:02d}.jpg'), 'wb') as f:
                f.write(base64.b64decode(r['data'].split(',', 1)[1]))
            if not r['whole']:
                titles.append(f'{i + 1:02d}')
            r = page.evaluate('([s, e]) => window.draw(s, e)', [seed, en[i]])
            with open(os.path.join(OUT, 'en', f'{i + 1:02d}.jpg'), 'wb') as f:
                f.write(base64.b64decode(r['data'].split(',', 1)[1]))
        b.close()
    server.shutdown()
    print(f'{len(seeds)} images → web/og/ and web/og/en/ (title only, text too long: {", ".join(titles) or "none"})')


if __name__ == '__main__':
    main()
