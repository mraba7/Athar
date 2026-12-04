"""Whole journey in real browsers against tests/e2e/server.mjs: sender, recipient, a third person.

    node tests/e2e/server.mjs &  python3 -m http.server 8080 -d web &  python3 tests/e2e/flow.py
"""
from playwright.sync_api import sync_playwright
B = 'http://localhost:8080'
CONFIG = "export const SUPABASE_URL = 'http://localhost:54321';\nexport const SUPABASE_KEY = 'test-key';\n"
errors = []

def person(browser, intro_seen=True):
    ctx = browser.new_context(viewport={'width': 412, 'height': 900}, service_workers='block')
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
    for _ in range(120):
        if r.locator('#sheet [data-act=tap]').count(): r.click('#sheet [data-act=tap]')
        elif r.locator('#sheet [data-act=finish]').count(): r.click('#sheet [data-act=finish]')
        else: break
    r.wait_for_timeout(600)
    print('5 after the recipient acts:', side(a))

    r.goto(f'{B}/s/07/?c={ca}'); r.wait_for_selector('#sheet .from')
    print('6 recipient returning sees:', r.inner_text('#sheet .from'))
    cr = code_of(r)
    r.click('#sheet [data-send=copy]'); r.wait_for_timeout(500)
    c = person(b, intro_seen=False)
    c.goto(f'{B}/s/07/?c={cr}'); c.wait_for_selector('#sheet .from')
    print('7 third person sees:', c.inner_text('#sheet .from'))
    print('8 sender tree now:', side(a))
    a.goto(B + '/'); a.wait_for_timeout(700); print('9 home strip:', a.inner_text('#mini-count'))
    print('10 recipient own tree:', side(r))
    print('errors:', errors)
    b.close()
