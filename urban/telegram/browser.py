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
        a.locator(':scope > summary').click()
        p.evaluate("""() => {window.google={script:{run:{withSuccessHandler(f){this.f=f;return this},withFailureHandler(){return this},mzTelegramSetup158(v){this.f(v===null?'empty':'verified')}}}}}""")
        a.get_by_text("Connect Telegram",exact=True).click()
        a.get_by_text("No saved token.",exact=True).wait_for(timeout=3000)
        field=a.locator('input[type=password]')
        field.fill('fake-test-value')
        a.get_by_text("Verify and save",exact=True).click()
        assert field.input_value()==''
        assert 'Token verified' in a.inner_text()
        assert not errors
    browser.close()
