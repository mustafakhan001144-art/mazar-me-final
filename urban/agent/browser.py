import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
start=ui.index('<style id="muManagerAgentSkin">')
ui=ui[start:ui.index('</script>', start)+len('</script>')]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    for width in [390,1440]:
        p=browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><div id="view"><div id="muicRoot" dir="rtl"><div data-pane="today"></div></div></div>'+ui)
        p.evaluate("""() => {
           window.calls=[];
           const data={admin:true,records:[{k:'projects',id:'PRJ-1405-0001',title:'<img src=x onerror=alert(1)>Road',due:'2026-12-01',state:'open'}],urban:{role:'manager',asOf:'2026-12-26',totals:{open:1,overdue:1},actions:[{kind:'projects',id:'PRJ-1405-0001',title:'Road',reason:'overdue',days:-1}],districts:[]}};
           const api={data,T:(fa,ps,en)=>en,num:String,open:i=>calls.push(i),openRows:o=>calls.push(o.k),go:k=>calls.push(k),rpc:async()=>({letters:[]})};
           const root=document.querySelector('#muicRoot');
           window.MazarManagerAgent.mount(root,api,()=>calls.push('radar'),async()=>({authority:{letters:166,instructions:194}}));
           window.MazarManagerAgent.mount(root,{...api,data:{...data,admin:false}},()=>{},()=>{});
        }""")
        a=p.locator('[data-manager-agent]')
        assert a.count()==1
        p.evaluate("""() => {const d=document.createElement('dialog');d.innerHTML='<section class=asi136><h2>دستیار هوشمند آمر نظارت و ارزیابی</h2><button id=legacy>Existing AI</button></section>';document.body.append(d);d.showModal()}""")
        p.locator('dialog[open] [data-manager-agent]').wait_for()
        assert p.locator('dialog #legacy').count()==1
        p.evaluate('document.querySelector(\'dialog\').close()')
        p.locator('#muicRoot [data-manager-agent]').wait_for()
        a.locator('summary').click()
        a.locator('[data-agent-preset=today]').click()
        assert 'Overdue 1' in a.locator('[data-agent-output]').inner_text()
        a.locator('input').fill('PRJ-1405-0001')
        a.locator('button[type=submit]').click()
        assert not a.locator('img').count()
        a.locator('[data-agent-open]').click()
        assert p.evaluate('calls.includes(0)')
        a.locator('[data-agent-preset=letters]').click()
        p.get_by_text('Authority/archive letters 166',exact=False).wait_for()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert not errors,errors
    browser.close()
print('PASS: manager agent buttons, case lookup, privacy and phone layout')
