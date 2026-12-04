"""Render web/icons/icon.svg to the PNG sizes phones ask for. Needs Playwright (chromium)."""
import os
from playwright.sync_api import sync_playwright

ICONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'icons')
svg = open(os.path.join(ICONS, 'icon.svg'), encoding='utf-8').read()
with sync_playwright() as p:
    b = p.chromium.launch()
    for size in (180, 192, 512):
        page = b.new_page(viewport={'width': size, 'height': size})
        page.set_content(f'<style>html,body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}')
        page.screenshot(path=os.path.join(ICONS, f'icon-{size}.png'))
        page.close()
    b.close()
