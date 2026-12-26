import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
ui=ui[ui.index('<style id="muRadarSkin">'):]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True, **({"executable_path":os.environ["TEST_CHROMIUM"]} if os.environ.get("TEST_CHROMIUM") else {}))
    for width in [390,1440]:
        p=browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><div id="muicRoot" dir="rtl" style="max-width:100%;font-family:Arial;box-sizing:border-box"><span id="pulse"></span><section data-radar id="box"></section></div>'+ui)
        p.evaluate("""() => {
          window.calls=[];
          const row={title:'Tender for road',source:'NPA',url:'https://npa.gov.af/en/home',date:'2026-12-26',category:'داوطلبی و تدارکات',priority:'مهم',scope:'مزارشریف',kind:'government',action:'Confirm bid documents',confidence:'پایین'};
          const geo={source:'Sentinel-1 · catalogue',kind:'geo',status:'OK',count:3,detail:'latest 2026-12-25',mode:'api'};
          const v={asOf:'2026-12-26T17:00:00Z',checked:2,healthy:1,items:[row],feeds:[geo,{source:'NASA FIRMS',kind:'geo',status:'KEY REQUIRED',count:null,mode:'api'}],persisted:false};
          const api={data:{records:[]},T:(fa,ps,en)=>en,rpc:async request=>{calls.push(request.op);return {radar:{...v,asOf:'2026-12-26T18:00:00Z'}}}};
          const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
          window.MazarRadarUI.mount(document.querySelector('#box'),v,api,escape,String,document.querySelector('#pulse'));
        }""")
        assert p.locator('[data-intelligence-panel]').count()==1
        assert 'KEY REQUIRED' in p.locator('[data-intelligence-panel]').inner_text()
        assert 'Confirm bid documents' in p.locator('[data-intelligence-panel]').inner_text()
        p.locator('[data-mr-quick=proc]').click()
        assert p.locator('article[data-signal]').count()==1
        p.locator('[data-mr-pull]').click()
        assert p.evaluate("calls.includes('urbanRefresh')")
        assert 'Fresh scan saved' in p.locator('[data-mr-pull-status]').inner_text()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert not errors,errors
    browser.close()
print('PASS: radar panel, action filter, manual pull and phone layout')
