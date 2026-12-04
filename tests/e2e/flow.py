"""Whole journey in real browsers against tests/e2e/server.mjs: sender, recipient, a third person.

    node tests/e2e/server.mjs &  python3 -m http.server 8080 -d web &  python3 tests/e2e/flow.py
"""
from playwright.sync_api import sync_playwright
B = 'http://localhost:8080'
CONFIG = "export const SUPABASE_URL = 'http://localhost:54321';\nexport const SUPABASE_KEY = 'test-key';\nexport const PUSH_KEY = '';\nexport const TURNSTILE_KEY = '';\n"
errors = []

def person(browser, intro_seen=True):
    ctx = browser.new_context(viewport={'width': 412, 'height': 900}, service_workers='block', locale='ar-SA', timezone_id='Asia/Riyadh')
    ctx.route('**/src/config.js', lambda r: r.fulfill(body=CONFIG, content_type='text/javascript'))
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    if intro_seen: page.add_init_script("localStorage.setItem('athar.intro','1')")
    return page

def code_of(page):
    page.wait_for_function("localStorage.getItem('athar.code')", timeout=8000)
    return page.evaluate("localStorage.getItem('athar.code')")

def side(page):
    page.goto(B + '/#my-tree'); page.reload()
    page.wait_for_selector('#tree-side .reach'); page.wait_for_timeout(900)
    return page.inner_text('#tree-side').replace('\n', ' | ')[:230]

with sync_playwright() as p:
    b = p.chromium.launch()
    a = person(b)
    a.goto(B + '/#library'); a.click('#grid [data-seed="6"]'); ca = code_of(a)
    a.wait_for_function("document.querySelector('#sheet a[data-wa]').href.includes(encodeURIComponent('?c='))")
    print('1 sender code:', ca, '| link shown in WhatsApp text: yes')

    r = person(b, intro_seen=False)
    r.goto(f'{B}/s/07/?c={ca}'); r.wait_for_selector('#sheet .from')
    print('2 recipient sees:', r.inner_text('#sheet .from'))
    print('3 sender tree:', side(a))

    a.fill('#name-in', '  محمد  '); a.click('#myname button'); a.wait_for_function("document.querySelector('#name-msg').textContent.includes('حُفظ')")
    print('4 name saved as:', repr(a.input_value('#name-in')))

    r.click('#sheet [data-act=start]')
    if r.locator('#hold').count():          # a dua said once is held while it is said
        box = r.locator('#hold').bounding_box(); r.mouse.move(box['x'] + 40, box['y'] + 20)
        r.mouse.down(); r.wait_for_selector('#sheet .done', timeout=30000); r.mouse.up()
    for _ in range(120):
        if r.locator('#sheet [data-act=tap]').count(): r.click('#sheet [data-act=tap]')
        elif r.locator('#sheet [data-act=finish]').count(): r.click('#sheet [data-act=finish]')
        else: break
    r.wait_for_timeout(600)
    print('5 after the recipient acts:', side(a))

    r.goto(f'{B}/s/07/?c={ca}'); r.wait_for_selector('#sheet .from')
    print('6 recipient returning sees:', r.inner_text('#sheet .from'))
    cr = code_of(r)
    r.click('#sheet [data-send=more]'); r.wait_for_timeout(300)
    r.click('#sheet [data-send=copy]'); r.wait_for_timeout(500)
    c = person(b, intro_seen=False)
    c.goto(f'{B}/s/07/?c={cr}'); c.wait_for_selector('#sheet .from')
    print('7 third person sees:', c.inner_text('#sheet .from'))
    print('8 sender tree now:', side(a))
    a.goto(B + '/'); a.wait_for_timeout(700); print('9 home strip:', a.inner_text('#mini-count'))
    print('10 recipient own tree:', side(r))
    a.goto(B + '/s/07/'); a.wait_for_timeout(300); a.goto(B + '/'); a.wait_for_timeout(1500)
    print('11 reach of the seed on home (if featured):', a.inner_text('#reach')[:120].replace('\n', ' ') or '(not featured now)')
    reach = a.evaluate("fetch('http://localhost:54321/rest/v1/rpc/seed_reach', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({p_seed: 7})}).then(r => r.json())")
    print('12 seed 7 reach from the server:', reach)
    # Adhkar: open after-prayer from home, count «أستغفر الله» three times, move to the next one.
    a.goto(B + '/#adhkar/prayer'); a.wait_for_selector('#adh-tap')
    for _ in range(3): a.click('#adh-tap'); a.wait_for_timeout(80)
    a.wait_for_timeout(600)
    print('13 adhkar after 3 taps:', a.inner_text('.fx-head').replace('\n', ' '))
    a.goto(B + '/'); a.wait_for_selector('.adh-b')
    print('14 home adhkar buttons:', ' | '.join(x.inner_text().replace('\n', ' ') for x in a.query_selector_all('.adh-b')))
    # Adhkar shared by a link: whoever finishes the list through it grows a leaf on the sender's tree.
    d = person(b)
    d.goto(f'{B}/?c={ca}#adhkar/prayer'); d.wait_for_selector('#adh-tap'); d.wait_for_timeout(800)
    while d.query_selector('[data-adh-skip]'): d.click('[data-adh-skip]'); d.wait_for_timeout(380)
    print('15 friend finished:', d.inner_text('.fx h1'))
    d.goto(f'{B}/?c={ca}#adhkar/evening'); d.wait_for_selector('#adh-tap'); d.wait_for_timeout(800)
    for _ in range(8): d.click('[data-adh-skip]'); d.wait_for_timeout(380)
    for _ in range(3): d.click('#adh-tap'); d.wait_for_timeout(150)
    d.wait_for_selector('.fx.dn'); d.wait_for_timeout(800)
    print('16 sender tree after the friend finished evening adhkar:', side(a))
    print('errors:', errors)
    b.close()
