"""Run the real dashboard against the offline fixture excluded from production."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from shutil import which
import re,sys
root=Path(__file__).resolve().parents[1]
src=(root/'UnifiedCenter.html').read_text()
demo,=[s for s in re.findall(r'<script>(.*?)</script>',src,re.S) if 'mz-preview-office-v2' in s]
built=(Path(sys.argv[1])/'UnifiedCenter.html').read_text()
assert 'mz-preview-office-v2' not in built
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium') or which('google-chrome'),args=['--no-sandbox'])
    for width in [390,1440]:
        results=[]
        for markup in [src,built]:
            page=browser.new_page(viewport={'width':width,'height':900})
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('**/*',lambda route:route.fulfill(body=markup,content_type='text/html') if route.request.url=='http://localhost/' else route.abort())
            if markup==built:
                page.add_init_script(demo)
            page.goto('http://localhost/')
            page.locator('#app nav button').first.wait_for(timeout=7000)
            assert page.locator('.official-static-mast img').evaluate_all('(imgs)=>imgs.length===2&&imgs.every(i=>i.naturalWidth>0)')
            results.append(page.locator('#app nav button').all_inner_texts())
            assert not errors,errors
            page.close()
        assert results[0]==results[1]
        print('Dashboard parity',width,len(results[0]))
    browser.close()
