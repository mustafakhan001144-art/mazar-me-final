"""Exercise the actual V155 module and transport, including the original lost-format failure."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
fixture=json.loads(subprocess.check_output(['node','unity/workspace-branding-browser-fixture.mjs']))
shell=fixture.pop('shell')
bridge="""<script>
window.outputCalls=[];window.prepareCalls=0;window.rejectFirstPrint=true;
window.google={script:{url:{getLocation:cb=>cb({parameter:{lang:'fa'}})},history:{push(){},replace(){},setChangeHandler(){}},
run:new Proxy({}, {get:(_,key)=>key==='withSuccessHandler'?success=>({withFailureHandler:failure=>new Proxy({}, {get:(_,name)=>(...args)=>{
 if(name==='mazarStaffPrepare')window.prepareCalls++;
 if(name==='unityFormOutput'){
  outputCalls.push(args);
  if(args.length!==2||!['print','word'].includes(args[1])){queueMicrotask(()=>failure(Error('INVALID DOCUMENT TYPE')));return}
  if(args[1]==='print'&&window.rejectFirstPrint){window.rejectFirstPrint=false;queueMicrotask(()=>failure(Error('TEST_OUTPUT_RETRY')));return}
 }
 const result=name==='asiModule'?DATA.modules[args[0]]:DATA.responses[name];
 queueMicrotask(()=>result?success(structuredClone(result)):failure(Error('Offline '+name)));
}})}):undefined})}};
</script>"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True)
 for width in [390,1440]:
  p=browser.new_page(viewport={'width':width,'height':910})
  errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  p.route('**/*',lambda route:route.abort())
  p.evaluate('(data)=>window.DATA=data',fixture)
  p.set_content(shell.replace('<head>','<head>'+bridge,1))
  p.wait_for_selector('#view h1')
  p.evaluate('ASI.open("center",{staffForm:"FRM-1405-0001"})')
  f=p.frame_locator('#workspace iframe')
  f.get_by_role('button',name='Word',exact=True).wait_for(timeout=30000)
  child=next(x for x in p.frames if x.parent_frame==p.main_frame)
  child.evaluate('() => { window.printInvoked=0; window.print=()=>{window.printInvoked++;}; }')
  f.get_by_role('dialog').get_by_role('button',name='چاپ فورم',exact=True).click()
  preview=f.locator('.mz-print-preview155')
  preview.wait_for()
  preview.get_by_text('TEST_OUTPUT_RETRY',exact=False).wait_for()
  assert not preview.get_by_role('button',name='چاپ / ذخیره PDF').is_enabled()
  assert child.evaluate('window.printInvoked||0')==0
  preview.get_by_role('button',name='کوشش دوباره',exact=True).click()
  preview.get_by_text('فورم آماده است.',exact=False).wait_for()
  assert preview.get_by_role('button',name='چاپ / ذخیره PDF').is_enabled()
  assert f.locator('#mz-staff-print canvas').count()==2
  assert preview.locator('.mz-preview-qr').count()==2
  assert f.locator('#mz-staff-print').text_content().count('FRM-1405-0001')>=2
  assert preview.locator('.mz-print-preview-paper .mz-letterhead img').count()>=2
  preview.get_by_role('button',name='چاپ / ذخیره PDF').click()
  assert child.evaluate('window.printInvoked')==1
  with p.expect_download() as download:
   preview.get_by_role('button',name='دریافت Word',exact=True).click()
  d=download.value;assert d.suggested_filename=='FRM-1405-0001.doc'
  serialized=d.path().read_text(encoding='utf-8')
  assert 'FRM-1405-0001' in serialized and serialized.count('data:image/png;base64,')>=2
  with p.expect_download() as download:
   preview.get_by_role('link',name='دریافت نسخه HTML قابل چاپ').click()
  assert download.value.suggested_filename=='FRM-1405-0001.html'
  printable=download.value.path().read_text(encoding='utf-8');assert 'FRM-1405-0001' in printable and printable.count('data:image/png;base64,')>=2
  pp=browser.new_page();pp.route('**/*',lambda route:route.abort());pp.set_content(printable);pdf=pp.pdf(format='A4',prefer_css_page_size=True,print_background=True);assert pdf.startswith(b'%PDF-') and len(pdf)>5000;pp.close()
  calls=p.evaluate('window.outputCalls')
  assert ['FRM-1405-0001','print'] in calls and ['FRM-1405-0001','word'] in calls
  assert all(len(x)==2 for x in calls) and p.evaluate('prepareCalls')==0
  assert child.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
  preview.get_by_role('button',name='بستن پیش‌نمایش').click()
  assert f.get_by_role('dialog').get_by_role('button',name='چاپ فورم',exact=True).is_visible()
  assert not errors,errors
  print('PASS print preview, strict format, retry, PDF invocation, Word/HTML, reuses serial:',width)
  p.close()
 # Verify duplicate-agent regression under the exact scenario observed in production.
 html=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
 fragment=html[html.index('<style id="muManagerAgentSkin">'):]
 p=browser.new_page()
 p.set_content('<main id="root"><div data-pane="today"></div></main>'+fragment)
 p.evaluate("""() => {
  const d={admin:true,records:[],urban:{role:'manager'}};
  const api={data:d,T:(fa,ps,en)=>en,num:String,rpc:async()=>({enabled:false})};
  const root=document.querySelector('#root');window.testMount=()=>MazarManagerAgent.mount(root,api,()=>{},async()=>({}));
  testMount();
  const dialog=document.createElement('dialog');dialog.innerHTML='<section class="asi136"><h2>دستیار هوشمند آمر نظارت و ارزیابی</h2><button id="native-ai">AI</button></section>';document.body.append(dialog);dialog.showModal();
 }""")
 p.locator('dialog[open] [data-manager-agent]').wait_for()
 p.evaluate('testMount();testMount()')
 assert p.locator('[data-manager-agent]').count()==1
 p.evaluate('document.querySelector("#root").innerHTML=\'<div data-pane="today"></div>\';testMount()')
 p.locator('dialog[open] [data-manager-agent]').wait_for()
 assert p.locator('[data-manager-agent]').count()==1 and p.locator('#native-ai').count()==1
 p.evaluate('document.querySelector("dialog").close()')
 p.locator('#root [data-manager-agent]').wait_for()
 assert p.locator('[data-manager-agent]').count()==1
 print('PASS manager agent remains one instance through modal and periodic rerender')
 browser.close()
