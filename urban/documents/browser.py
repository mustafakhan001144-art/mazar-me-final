"""iPad-sized touch sessions, real ECharts/Tabulator and on-device OCR, no municipal data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64, json, os, re
base=Path(__file__).parent
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
ui=ui[ui.index('<style id="mzDocSkin">'):]
ui=ui[:ui.index('</script>')+9]
manifest=json.loads(re.search(r'const assets=(\{.*?\}),pending=new Map',ui)[1])
deps=json.loads((base/'package.json').read_text())['dependencies']
assets={}
for a in manifest.values():
    if 'url' not in a:continue
    for name,v in deps.items():
        key=name+'@'+v+'/'
        if a['url'].startswith(key):assets['https://cdn.jsdelivr.net/npm/'+a['url']]=(base/'node_modules'/name/a['url'][len(key):]).read_bytes()
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit]:
    b=engine.launch()
    p=b.new_page(viewport={'width':820,'height':1180},is_mobile=True,has_touch=True)
    p.set_default_timeout(12000)
    p.on('console',lambda msg: print('Reader diagnostic',msg.text[:150]) if msg.type=='error' else None)
    errors=[];unknown=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def route(r):
        url=r.request.url
        if url=='https://municipal.test/':
            return r.fulfill(content_type='text/html; charset=utf-8',body='<meta name="viewport" content="width=device-width,initial-scale=1"><main dir=rtl><div data-pane=districts></div><div id=controls></div><div id=charts></div><div id=wrap></div><div id=dossier></div></main>'+ui)
        if url in assets and r.request.method=='GET':
            return r.fulfill(body=assets[url],headers={'Access-Control-Allow-Origin':'*'})
        unknown.append(url[:65]);r.abort()
    p.route(re.compile(r'^https?://'),route);p.goto('https://municipal.test/')
    p.evaluate("""()=>{
      const el=document.querySelector('main'),tr=(a,b,c)=>c;
      const letters=[{Subject:'<img src=x onerror=alert(1)>Road',Official_Number:'300',instructions:[{Instruction_ID:'I1',Task_Record_ID:'T1',Responsible_Unit:'Public Works'}]}];
      const unit=()=>({key:'A',name:'Public Works'});
      const actions=window.MZDocs.register({el,controls,charts,wrap,dossier,cols:['N','Date','From','Subject','Unit','Items','Status'],showDossier:p=>window.pick=p.Official_Number,pUnit:unit,iUnit:unit,relatedInstructions:p=>p.instructions,unitMap:new Map([['A',unit()]]),department:{value:''},search:document.createElement('input'),render(){},tr});
      actions.update(letters);actions.graph(dossier,letters[0],()=>{});
      window.MZDocs.dashboard(el,{T:tr,data:{urban:{districts:Array.from({length:12},(_,i)=>({id:String(i),open:i+2,overdue:i}))}},district:i=>window.zone=i});
    }""")
    for selector in ['[data-district-plot]','#dossier details','main > .mzdBox:not([hidden]) details:not([data-scan])']:
        d=p.locator(selector).first
        d.locator('summary').click()
        d.locator('svg path').first.wait_for(state='attached')
    p.get_by_text('Advanced table',exact=True).click()
    p.locator('.tabulator-row .tabulator-cell').first.click()
    assert p.evaluate('window.pick')=='300'
    assert not p.locator('img').count()
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
    p.locator('[data-scan] summary').click()
    data=p.evaluate("""()=>{const c=document.createElement('canvas');c.width=1100;c.height=240;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='64px Arial';g.fillText('LETTER NUMBER 320',60,135);return c.toDataURL().split(',')[1]}""")
    f=p.locator('[data-scan] input')
    f.set_input_files({'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(data)})
    p.locator('[data-scan] select').select_option('eng')
    p.get_by_text('Read letter',exact=True).click()
    try:
        p.wait_for_function("document.querySelector('[data-scan] textarea').value.includes('320')",timeout=53000)
    except Exception:
        print('OCR diagnostic',engine.name,p.locator('[data-scan] [role=status]').inner_text(),errors,unknown)
        raise
    p.get_by_text('Clear',exact=True).click()
    assert not p.locator('textarea').input_value()
    assert not unknown and not errors,(unknown,errors)
    print('PASS',engine.name,'touch plots, connections, local table and Tesseract recognition')
    b.close()
