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
    page.on('console',lambda msg: errors.append('console') if msg.type=='error' else None)
    page.on('response',lambda response: errors.append('5xx') if response.status>=500 else None)
    res=page.goto(url+('?mode=complaint' if qr else ''),wait_until='domcontentloaded')
    if not res or not res.ok:
        raise RuntimeError('HTTP response unavailable')
    page.wait_for_timeout(3500)
    if errors:
        raise RuntimeError(f"Live check failed: {errors.count('console')} console errors, "
                           f"{errors.count('exception')} exceptions, {errors.count('5xx')} HTTP 5xx")
    if urlsplit(page.url).hostname=='accounts.google.com':
        return 'GOOGLE_SIGN_IN'
    for frame in page.frames:
        if qr and frame.locator('#form #category').count() and frame.locator('#description').count():
            return 'QR_RENDERED'
        if not qr and frame.locator('#view').count():
            if '--candidate' in sys.argv and not frame.locator('script').evaluate_all("s=>s.some(t=>t.textContent.includes('data-mu-workspace'))"):
                raise RuntimeError('Unexpected live shell version')
            return 'SHELL_RENDERED'
    if 'accounts.google.com' in [urlsplit(f.url).hostname for f in page.frames]:
        return 'GOOGLE_SIGN_IN'
    raise RuntimeError('Could not confirm application shell or Google sign-in')
with sync_playwright() as p:
    browser=p.chromium.launch()
    for qr in [False,True]:
        page=browser.new_page(viewport={'width':390 if qr else 1440,'height':900})
        try:
            print('Production entry', 'QR' if qr else 'staff',check(page,qr),
                  '0 console errors, 0 exceptions, 0 HTTP 5xx',flush=True)
        finally:
            page.close()
    browser.close()
