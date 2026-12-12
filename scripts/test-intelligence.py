"""Synthetic RPC and offline browser acceptance. No deployment or municipal records."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
page_html = """<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}</style>
<div id="shell"><main></main></div><script>
window.google={script:{run:{
 withSuccessHandler(fn){this.ok=fn;return this},withFailureHandler(){return this},
 mazarStaffBootstrap(){this.ok({today:'2026-12-01',user:{id:'test'},forms:[],
 intelligence:{desk:true,field:true},tasks:[{name:'کار تست',id:'T1',due:'2026-11-01'}],
 projects:[{name:'الف',point:{lat:36.71,lng:67.12}}]})},
 mazarStaffForm(){this.ok({form:{Status:'چاپ شده',Form_Serial:'TEST'},answers:[],
 template:{questions:[{id:'1',type:'measurement',unit:'mm',text:'عرض'}]}})}
}}}
</script>""" + '<script id="mz-nahia-boundaries" type="application/json">' + (
    root/'data/mazar_districts_approx_reach.geojson').read_text() + '</script>' + (root/'StaffWorkflow.html').read_text()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':390,'height':844}, permissions=['geolocation'],
                         geolocation={'latitude':36.71,'longitude':67.12,'accuracy':10})
    p.set_default_timeout(3500)
    errors = []
    p.on('pageerror',lambda err: errors.append(str(err)))
    p.route('http://localhost/test', lambda route: route.fulfill(body=page_html,content_type='text/html'))
    p.goto('http://localhost/test')
    p.locator('#mi-open').click()
    assert p.locator('[role=dialog]').evaluate("n=>getComputedStyle(n).direction==='rtl' && n.scrollWidth<=n.clientWidth")
    p.locator('[role=dialog] input').first.fill('معوق')
    p.get_by_text('پرسش',exact=True).click()
    assert 'T1' in p.locator('[role=log]').inner_text()
    p.evaluate("MZSTAFF.open('entry','TEST')")
    p.context.set_offline(True)
    p.get_by_text('شواهد ساحوی و ذخیره آفلاین').click()
    p.get_by_text('افزودن موقعیت تقریبی').click()
    notes=p.get_by_label('ملاحظات عمومی',exact=True)
    p.wait_for_function("Array.from(document.querySelectorAll('textarea')).some(t=>t.value.includes('GPS'))")
    assert 'GPS' in notes.input_value() and 'ناحیه احتمالی' in notes.input_value()
    p.locator('input[type=password]').fill('synthetic-password')
    with p.expect_download() as download:
        p.get_by_text('ذخیره پیش‌نویس رمزگذاری شده').click()
    path = download.value.path()
    assert b'GPS' not in path.read_bytes()
    notes.fill('')
    p.locator('details input[type=file]').first.set_input_files(path)
    p.on('dialog',lambda dialog: dialog.accept())
    p.get_by_text('بازیابی برای بررسی و ثبت نهایی').click()
    p.wait_for_function("Array.from(document.querySelectorAll('textarea')).some(t=>t.value.includes('GPS'))")
    assert not errors, errors
    print('RTL, phone, task search, offline GPS and encrypted draft roundtrip passed')
    browser.close()
