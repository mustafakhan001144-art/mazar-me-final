from pathlib import Path
from shutil import which
import os

from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1] / 'TaskCenter.html').read_text(encoding='utf-8')
artifacts=Path(os.environ.get('TASK_CENTER_SCREENSHOTS','/tmp/mazar-task-center'))
artifacts.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('TASK_CENTER_CHROME') or which('google-chrome'), args=['--no-sandbox'])
    for width,height in [(1440,900),(768,1024),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script("""window.google={script:{run:{
          withSuccessHandler(cb){this.success=cb;return this;},
          withFailureHandler(cb){return this;},
          mazarTaskCenter(){this.success({today:'2026-12-07',user:{id:'e1',unit:'u1',manager:true,readOnly:false},assignees:[{id:'e1',name:'کارشناس'}],units:[{id:'u1',name:'ناحیه 4'}],rows:[{id:'T1',rev:1,name:'بازدید سرک',unit:'u1',unitName:'ناحیه 4',owner:'e1',ownerName:'کارشناس',due:'2026-12-06',lane:'open',priority:'high'},{id:'T2',rev:1,name:'بررسی مکتوب',unit:'u2',owner:'e2',due:'2026-12-10',lane:'review'}]})},
          mazarStaffTask(id){this.success({task:{id,rev:1,name:'بازدید سرک',state:'open',owner:'e1'},manager:true,history:[]})},
          mazarStaffFollow(input){window.lastFollow=input;this.success({ok:true})}
        }}}""")
        page.route('http://localhost/task-center',lambda route:route.fulfill(body=html,content_type='text/html'))
        page.goto('http://localhost/task-center')
        page.get_by_text('بازدید سرک',exact=True).wait_for()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#quality').click()
        assert 'تمام وظایف مجاز' in page.locator('#body').inner_text()
        assert page.locator('#body details').count()==1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#close').click()
        page.locator('#search').fill('سرك')
        assert page.get_by_text('بررسی مکتوب',exact=True).count()==0
        assert page.get_by_text('بازدید سرک',exact=True).count()==1
        page.locator('#search').fill('')
        if width==1440:
            page.locator('.card').first.drag_to(page.locator('.lane').nth(2))
            assert page.get_by_label('ارسال برای بررسی ختم').is_checked()
            page.get_by_label('اجراآت یا توضیح').fill('یادداشت آزمایشی')
            page.get_by_role('button',name='ثبت اجراآت').click()
            assert page.evaluate('lastFollow.id==="T1" && lastFollow.requestClosure===true')
        page.get_by_role('button',name='تقویم',exact=True).click()
        assert page.get_by_role('button',name='بازدید سرک').count()==1
        page.get_by_role('button',name='خط زمانی',exact=True).click()
        assert page.get_by_role('heading',name='2026-12-06').count()==1
        page.select_option('#scope','mine')
        assert page.get_by_text('بررسی مکتوب',exact=True).count()==0
        page.get_by_role('button',name='کانبان',exact=True).click()
        page.screenshot(path=str(artifacts / f'task-center-{width}.png'),full_page=True)
        assert not errors,errors
        print(f'{width}x{height}: PASS')
    browser.close()
