"""Read-only browser probe. A Google sign-in gate is reported separately from a rendered application."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

url='https://script.google.com/macros/s/'+os.environ['DEPLOYMENT_ID']+'/exec'
def check(page, qr):
    page.set_default_timeout(28000)
    errors=[]
    page.on('pageerror',lambda err: errors.append('exception'))
    page.on('console',lambda msg: errors.append('console') if msg.type=='error' and 'googleusercontent.com' in msg.location.get('url','') else None)
    res=page.goto(url+('?mode=complaint' if qr else ''),wait_until='domcontentloaded')
    if urlsplit(page.url).hostname=='accounts.google.com':
        return 'GOOGLE_SIGN_IN'
    if not res or not res.ok:
        raise RuntimeError('HTTP response unavailable')
    page.wait_for_timeout(3500)
    for frame in page.frames:
        if qr and frame.locator('#form #category').count() and frame.locator('#description').count():
            if errors: raise RuntimeError('QR browser error')
            return 'QR_RENDERED'
        if not qr and frame.locator('#view').count():
            if '--candidate' in sys.argv and not frame.locator('script').evaluate_all("s=>s.some(t=>t.textContent.includes('window.MazarUrban='))"):
                raise RuntimeError('Unexpected live shell version')
            if errors: raise RuntimeError('Shell browser error')
            return 'SHELL_RENDERED'
    if 'accounts.google.com' in [urlsplit(f.url).hostname for f in page.frames]:
        return 'GOOGLE_SIGN_IN'
    raise RuntimeError('Could not confirm application shell or Google sign-in')
with sync_playwright() as p:
    browser=p.chromium.launch()
    for qr in [False,True]:
        page=browser.new_page(viewport={'width':390 if qr else 1440,'height':900})
        try:
            print('Production entry', 'QR' if qr else 'staff',check(page,qr),flush=True)
        finally:
            page.close()
    browser.close()
