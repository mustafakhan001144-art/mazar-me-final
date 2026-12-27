import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
start=ui.index('<style id="muManagerAgentSkin">')
ui=ui[start:ui.index('</script>', start)+len('</script>')]
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit]:
  browser=engine.launch(headless=True)
  for width in [390,1440]:
   p=browser.new_page(viewport={'width':width,'height':900})
   errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
   p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><div id="view"><div id="muicRoot" dir="rtl"><div data-pane="today"></div></div></div>'+ui)
   p.evaluate("""() => {
     window.calls=[];window.enabled=false;
     const data={admin:true,records:[{k:'projects',id:'case-1',title:'Private report',state:'open'}],urban:{role:'manager',asOf:'2026-12-27',totals:{open:1,overdue:1},actions:[],districts:[]}};
     const api={data,T:(fa,ps,en)=>en,num:String,lang:'en',open:i=>calls.push({open:i}),openRows:()=>{},go:()=>{},rpc:async()=>({enabled:false})};
     const root=document.querySelector('#muicRoot');window.MazarManagerAgent.mount(root,api,()=>{},async()=>({}));
     window.google={script:{run:{withSuccessHandler(f){this.f=f;return this},withFailureHandler(f){this.err=f;return this},mzOpenAISetup160(x){calls.push({setup:x.op});if(x.op==='enable')enabled=true;if(x.op==='disable')enabled=false;this.f({ok:true,enabled,keySaved:enabled,tested:enabled,model:'gpt-4.1-mini'})},mzOpenAIReason160(x){calls.push({reason:x});this.f({ok:true,actions:[{kind:'projects',id:'case-1',title:'<img src=x onerror=alert(1)>',action:'Check signed evidence.'}]})}}}};
   }""")
   a=p.locator('[data-manager-agent]')
   a.locator(':scope > summary').click()
   assert p.evaluate('calls.length')==0
   a.get_by_role('button',name='OpenAI agent • activate and analyze',exact=True).click()
   d=a.locator('[data-openai-agent160]')
   d.get_by_text('Not configured; local analysis available',exact=False).wait_for()
   assert d.locator('[data-reason]').is_disabled()
   d.locator('input').fill('sk-fake-test-only-no-real-secret')
   d.locator('[data-enable]').click()
   d.get_by_text('Enabled • connection test passed',exact=False).wait_for()
   assert d.locator('input').input_value()==''
   d.locator('select').select_option('projects')
   d.locator('[data-reason]').click()
   d.get_by_text('Check signed evidence.',exact=True).wait_for()
   assert d.locator('img').count()==0
   assert p.evaluate("calls.some(x=>x.reason?.topic==='projects' && x.reason?.confirm===true)")
   d.get_by_role('button',name='Review case',exact=True).click()
   assert p.evaluate('calls.some(x=>x.open===0)')
   d.locator('[data-disable]').click()
   assert d.locator('[data-reason]').is_disabled()
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
   assert not errors,errors
  browser.close()
print('PASS: OpenAI agent secure setup, approval, safe output, mobile desktop Chromium/WebKit')
