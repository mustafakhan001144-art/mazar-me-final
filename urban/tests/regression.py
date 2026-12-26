"""Run the real Apps Script templates with a local, offline RPC transport."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

fixture_path='unity/workspace-branding-browser-fixture.mjs'
fixture = json.loads(subprocess.check_output(['node',fixture_path]))
before = json.loads(subprocess.check_output(['node',fixture_path],env={**os.environ,'V139_CANDIDATE':os.environ['PRIVATE_ROOT']+'/base'}))
shell = fixture.pop('shell')
fixture['responses']['unifiedCenterRecords'] = {'kind':'letters','total':6,'next':None,'rows':[{'id':f'ORD-{i}','number':f'ORDINARY-{i}','title':f'Ordinary letter {i}','unit':'QA','state':'open'} for i in range(6)]}

bridge = """<script>
window.google={script:{url:{getLocation:cb=>cb({parameter:{lang:LANGUAGE}})},history:{push(){},replace(){},setChangeHandler(){}},
run:new Proxy({}, {get:(_,key)=> key==='withSuccessHandler'?success=>({withFailureHandler:failure=>new Proxy({}, {get:(_,name)=>(...args)=>{
 const result=name==='asiModule'?DATA.modules[args[0]]:name==='unityRpc'&&args[0].op==='authority'?DATA.responses.authority:DATA.responses[name];
 queueMicrotask(()=>result?success(structuredClone(result)):failure(Error('Offline '+name)));
}})}):undefined})}};
</script>"""
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(headless=True)
    for width,lang in [(1440,'en'),(390,'fa'),(360,'ps')]:
        page=browser.new_page(viewport={'width':width,'height':900})
        page.set_default_timeout(15000)
        errors=[]
        page.on('pageerror',lambda e: errors.append((e.stack or str(e))[:200]))
        page.route('**/*',lambda route:route.abort())
        page.evaluate('(data)=>window.DATA=data',fixture)
        page.set_content(shell.replace('<head>', '<head>'+bridge.replace('LANGUAGE',json.dumps(lang)),1))
        try:
            page.wait_for_selector('#view h1')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
            # Assert title and municipal brand against the active version for this language.
            baseline=browser.new_page(viewport={'width':width,'height':900})
            baseline.route('**/*',lambda route:route.abort())
            baseline.evaluate('(data)=>window.DATA=data',fixture)
            baseline.set_content(before['shell'].replace('<head>', '<head>'+bridge.replace('LANGUAGE',json.dumps(lang)),1))
            baseline.wait_for_selector('#view h1')
            assert page.title().strip() and page.title()==baseline.title()
            def identity(p):
                return p.locator('.identity').first.evaluate("el=>[el.textContent.trim(),...Array.from(el.querySelectorAll('[aria-label]'),e=>e.getAttribute('aria-label'))]")
            assert identity(page)==identity(baseline)
            baseline.close()
            page.evaluate("go('documents')")
            authority=page.locator('#asiAuthorityRegister')
            authority.locator('tr[data-authority-id]').first.wait_for()
            assert authority.locator('tr[data-authority-id]').count()==45
            assert authority.locator('tr[data-ordinary-id]').count()==6
            assert '51' in authority.inner_text()
            page.evaluate("ASI.open('center',{kind:'letters'})")
            authority.locator('tr[data-ordinary-id]').first.wait_for()
            assert authority.locator('tr[data-ordinary-id]').count()==6
            assert '112' in authority.inner_text()
            authority.locator('tr[data-authority-id]').first.locator('button').click()
            assert authority.locator('details[data-instruction-id]').count()==3
            with page.expect_download() as pending:
                authority.locator('button').filter(has_text='CSV').click()
            import csv, io
            rows=list(csv.reader(io.StringIO(pending.value.path().read_text(encoding='utf-8-sig'))))
            assert len(rows)==113
            authority.locator('input[type=search]').fill('QA-44')
            assert authority.locator('tr[data-authority-id]').count()==1
            authority.locator('input[type=search]').fill('no matching item expected')
            assert authority.locator('tr[data-authority-id]').count()==0
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
            page.evaluate("go('home')")
            page.evaluate("go('districts')")
            assert page.locator('#view button[onclick^="ASI.district"]').count()==12
            page.evaluate("go('home')")
            tools=page.locator('#view [data-tab="tools"]')
            if tools.count():
                tools.click()
            link=page.locator('#view details').filter(has_text='P1 · QA').first
            link.locator('summary').click()
            link.get_by_role('button').first.click()
            frame=page.frame_locator('#workspace iframe')
            frame.locator('#app').get_by_text('P1 · QA',exact=True).first.wait_for()
            assert frame.locator('#app').inner_text().count('AFN')>=2
            assert frame.locator('style#muModuleTheme').count()==1
            assert frame.locator('html').get_attribute('data-mz-theme')=='dark'
            finder=frame.locator('#muModuleTools [data-mu-find]')
            finder.fill('AFN')
            frame.locator('#muModuleTools [data-mu-next]').wait_for()
            frame.locator('#muModuleTools [data-mu-next]').click()
            assert frame.locator('[data-mu-hit]').count()==1
            finder.fill('')
            assert frame.locator('body').evaluate('b=>b.scrollWidth<=b.clientWidth+3')
            if width==1440:
                page.locator('.moduleTitle button').click()
                page.evaluate('''ASI.open("center",{staffForm:"FRM-1405-0001"})''')
                word=frame.get_by_role('button',name='Word',exact=True)
                word.wait_for()
                with page.expect_download() as pending:
                    word.click()
                download=pending.value
                assert download.suggested_filename=='FRM-1405-0001.doc'
                content=download.path().read_text(encoding='utf-8')
                assert 'FRM-1405-0001' in content and content.count('data:image/png;base64,')>=2
                assert frame.locator('#mz-staff-print canvas').count()==2
                assert frame.locator('#mz-staff-print .mz-letterhead').count()==1
                child=next(f for f in page.frames if f.parent_frame==page.main_frame)
                child.evaluate('window.print=()=>{window.printRequested=true}')
                child.evaluate('MZSTAFF.print("FRM-1405-0001")')
                child.wait_for_function('window.printRequested===true')
                assert child.locator('#mz-staff-print').inner_text().count('FRM-1405-0001')>=2
            page.locator('.moduleTitle button').click()
            assert page.locator('#view').is_visible()
            for module in ['tasks','organization','workflow','section05']:
                page.evaluate('(m)=>ASI.open(m)',module)
                page.wait_for_selector('iframe[data-module="'+module+'"]')
                frame.locator('body').wait_for(state='attached')
                frame.locator('#muModuleTools').wait_for(state='attached')
                page.wait_for_timeout(180)
                assert len(frame.locator('body').inner_text().strip())>0
                page.locator('.moduleTitle button').click()
            assert not errors,errors
            print('PASS',width,lang)
        except Exception:
            print(width,lang,errors,page.locator('body').inner_text()[-250:])
            if len(page.frames)>1: print(page.frames[-1].locator('body').inner_text()[:300])
            raise
        finally:
            page.close()
    browser.close()
