"""Run against a private assembled checkout. Block all external HTTP requests."""
import json, os, sys, subprocess, re
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(sys.argv[1])
source=Path('recovery/apps-script-editor').resolve()
os.environ['V139_CANDIDATE']=str(source)
out=Path('../private').resolve()
out.mkdir(exist_ok=True)
fixture=json.loads(subprocess.check_output(['node','unity/workspace-branding-browser-fixture.mjs']))
shell=fixture.pop('shell')
lib=(source/'AsiLibraries.html').read_text('utf8')
assets=dict(re.findall(r'<!--MZ_(\w+)\n([^\n]+)\nEND_MZ-->',lib))
live=fixture['responses']['unityRpc']['value']
live['alien']=dict(priorities=[],week=[],units=[],letters=dict(sent=0,waiting=0,progress=0,answered=0))
live['records']=[dict(k='projects',id='P123',title='Riverside inspection',serial='P123',state='open',phase='unassigned',due=live['today'],unit='U',rev=1,allowed=[],units=[],keys=[],districts=[],layers=[],related=[],evidence=[],evaluations=[],sla='due')]
bridge="""<script>
window.google={script:{url:{getLocation:cb=>cb({parameter:{lang:'fa'}})},history:{push(){},replace(){},setChangeHandler(){}},
run:new Proxy({}, {get:(_,key)=> key==='withSuccessHandler'?ok=>({withFailureHandler:no=>new Proxy({}, {get:(_,name)=>(q)=>{
if(q?.op==='alienAssets')return asset(q.asset).then(ok,no);
if(q?.op==='alienGraph')return ok({ok:true,value:{nodes:[{key:'a',title:'A',kind:'projects',id:'P123'},{key:'b',title:'B',kind:'tasks',id:'T2'}],edges:[{source:'a',target:'b'}]}});
if(name==='mazarGISReadFeatures')return ok({features:[{geometry:{type:'Point',coordinates:[0,0]},name:'Origin',source:'QA',confidence:'fixture'}]});
if(q?.op==='mzSources')return ok({archive:true,ai:true,inbox:true});
if(q?.op==='mzRead')return ok({...q,source_pages:[{text:'Subject: '+q.source}],suggestion:'QA suggestion'});
const result=DATA.responses[name];queueMicrotask(()=>result?ok(structuredClone(result)):no(Error('offline')));
}})}):undefined})}};
</script>"""
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
 helper=b.new_page()
 helper.set_content('<p style="page-break-after:always">Page one</p><p>Subject: Riverside inspection</p>')
 pdf=helper.pdf()
 helper.set_content('<canvas width="640" height="160"></canvas>')
 helper.evaluate("""()=>{const c=document.querySelector('canvas').getContext('2d');c.fillStyle='white';c.fillRect(0,0,640,160);c.fillStyle='black';c.font='bold 76px Arial';c.fillText('CITY 12345',36,108)}""")
 png=helper.locator('canvas').screenshot()
 helper.close()
 for width in (1366,390):
  p=b.new_page(viewport={'width':width,'height':860},is_mobile=width<500,has_touch=width<500)
  p.set_default_timeout(12000)
  blocked=[];errors=[];calls=[]
  def asset(key):
   calls.append(key)
   if key=='echarts':return {'ok':False}
   return dict(ok=True,value=dict(packed=assets[key]))
  p.expose_function('asset',asset)
  p.route('**/*',lambda r:r.fulfill(body='<html></html>',content_type='text/html') if r.request.url=='https://qa.invalid/' else (blocked.append(r.request.url.split(':')[0]),r.abort())[-1])
  p.on('pageerror',lambda e:errors.append(str(e)[:140]))
  p.on('console',lambda m:print(m.text[:160],flush=True) if m.type in ('warning','error') else None)
  p.goto('https://qa.invalid/')
  p.evaluate('d=>window.DATA=d',fixture)
  p.set_content(shell.replace('<head>','<head>'+bridge,1))
  loc=p.locator
  def tool(k):return loc('[data-tool="'+k+'"]')
  def run(k):
   tool(k).click()
   p.wait_for_function("k=>!document.querySelector('[data-tool='+k+']')?.disabled",arg=k,timeout=60000)
  def launch(k):loc('[onclick="ASI.'+k+'()"]').click()
  def snap(k):p.screenshot(path=out/('rc4-'+k+'-'+str(width)+'.jpg'),quality=78)
  try:
   loc('.city-pulse button').first.click()
   assert not calls
   loc('#query').fill('Riversde')
   run('fuse');assert loc('#results .city-source').count()==1
   p.keyboard.press('Escape')
   launch('alienConnections');loc('#alien-tool-panel .alien-row').first.click()
   run('mermaid');assert loc('#alien-tool-panel svg[id^=relation]').count()
   snap('graph');p.keyboard.press('Escape')
   launch('alienGIS');run('maplibre')
   loc('.maplibregl-canvas').click()
   assert 'Origin' in loc('#alien-tool-panel').inner_text()
   snap('atlas');p.keyboard.press('Escape')
   launch('alienOcr')
   original=loc('.city-lens input[type=file]')
   area=loc('.city-lens textarea')
   loc('#alien-tool-panel input[accept*="json"]').set_input_files(dict(name='bad.json',mimeType='application/json',buffer=b'{"source_pages":[{"page":-1,"text":"invalid"}]}'))
   p.get_by_text('فایل نامعتبر',exact=True).wait_for()
   assert area.input_value()==''
   original.set_input_files(dict(name='fixture.pdf',mimeType='application/pdf',buffer=pdf))
   loc('.city-lens input[type=number]').fill('2')
   run('pdf');assert 'Riverside' in area.input_value()
   snap('pdf')
   original.set_input_files(dict(name='fixture.png',mimeType='image/png',buffer=png))
   for code in (['eng','fas','pus'] if width>500 else ['eng']):
    loc('.city-lens select').last.select_option(code)
    run('ocr')
    assert 'Tesseract' in loc('.city-lens').inner_text() or (code!='eng' and 'متن پیدا نشد' in loc('.city-lens').inner_text())
    if code=='eng':
     assert '12345' in area.input_value(),area.input_value()
     snap('ocr')
   run('sources')
   for key,name in [('archive','Paperless-ngx'),('inbox','n8n')]:
    p.get_by_placeholder(name+' ID').fill('۱۲۳')
    run(key);assert area.input_value()=='Subject: '+key
   assert not blocked and not errors,(blocked,errors)
   print('PASS',width,calls,flush=True)
  except:
   print(width,calls,errors,blocked,loc('#alien-tool-panel').all_inner_texts()[0][:300] if loc('#alien-tool-panel').count() else '',flush=True)
   snap('failure');raise
  finally:p.close()
 b.close()
