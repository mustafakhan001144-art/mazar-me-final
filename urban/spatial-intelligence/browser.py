import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    for width in [390,1440]:
        p=browser.new_page(viewport={'width':width,'height':1000})
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        # Never request production or public map tiles from synthetic tests.
        p.route('**/*',lambda route:route.abort())
        p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;color:#153e46;--paper:#fff;--line:#c8d6d8;--ink:#153e46;--muted:#354c53}*{box-sizing:border-box}</style><main id="view"><div class="titlebar">Map</div><div class="grid middle"><section class="mapcard"><button id="native">Legacy satellite/GIS</button></section><section id="nativeQueue">Original linked queue</section></div></main>'+ui)
        p.evaluate("""() => {
          window.opened=[];
          const rows=[{k:'projects',id:'P1',title:'Road with real test GPS',serial:'P1',districts:['N01'],state:'open',sla:'late',layers:[{type:'Point',coordinates:[67.11,36.71]}]},{k:'inspections',id:'I1',title:'Missing GPS',serial:'I1',districts:['N01'],state:'open',sla:'late',layers:[]},{k:'complaints',id:'C1',title:'PRIVATE CITIZEN',districts:['N01'],state:'open',layers:[{type:'Point',coordinates:[67.12,36.72]}]}];
          const ds=Array.from({length:12},(_,i)=>({id:'N'+String(i+1).padStart(2,'0'),name:'District '+(i+1),open:i===0?2:0,overdue:i===0?1:0,unassigned:0,focusBy:i===0?{open:{kind:'projects',id:'P1'}}:{}}));
          const data={account:{role:'admin'},records:rows,urban:{role:'manager',districts:ds,spatial:{open:2,overdue:1}}};
          const api={data,T:(fa,ps,en)=>en,open:i=>opened.push(i),district:n=>opened.push(n)};
          const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
          window.MazarSpatial.mountRoute(api,esc,String);window.MazarSpatial.mountRoute(api,esc,String);
        }""")
        root=p.locator('#muicSpatialRoute');root.wait_for();assert root.count()==1
        assert root.locator('.muCanvas').is_visible()
        assert root.locator('path.leaflet-interactive').count()==12
        assert '345.5 km' in root.locator('[data-geo-stats]').inner_text()
        assert root.locator('.muGeoDistrictTable tbody tr').count()==12
        assert 'All 12 approximate 2022 polygons' in root.locator('[data-geo-stats]').inner_text()
        assert '1 / 2' in root.locator('[data-geo-stats]').inner_text()
        assert 'PRIVATE CITIZEN' not in root.inner_text()
        assert p.locator('.muSpatialLegacy #native').count()==1
        p.locator('.muSpatialLegacy > summary').click();assert p.locator('#native').is_visible();p.locator('.muSpatialLegacy > summary').click()
        root.locator('[data-geo-layer=roads]').click();assert root.locator('[data-geo-layer=roads]').get_attribute('aria-pressed')=='false'
        root.locator('[data-geo-layer=roads]').click();assert root.locator('[data-geo-layer=roads]').get_attribute('aria-pressed')=='true'
        root.locator('[data-geo-layer=district]').click();assert root.locator('path.leaflet-interactive').count()==0
        root.locator('[data-geo-layer=district]').click();assert root.locator('path.leaflet-interactive').count()==12
        root.locator('[data-ranks] > summary').click();root.locator('select').select_option('open');root.locator('[data-zone="1"]').click()
        assert 'District 1' in root.locator('.muFocus').inner_text();assert '32.4 km' in root.locator('[data-geo-stats]').inner_text()
        root.locator('.muGeoGaps > summary').click();root.get_by_role('button',name='Missing GPS · I1').click();assert p.evaluate('opened.includes(1)')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert not errors,errors
    browser.close()
print('PASS: spatial full-map route and data layers, privacy, mobile layout, original GIS controls, district selection and linked case')
