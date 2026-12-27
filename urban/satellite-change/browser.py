import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,**({'executable_path':os.environ['MAZAR_TEST_CHROMIUM']} if os.environ.get('MAZAR_TEST_CHROMIUM') else {}))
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
        # Local fixture only, not a production or verified run.
        import json
        candidate={'type':'FeatureCollection','schemaVersion':1,'status':'ok','aoi':{'bbox':[67.07,36.63,67.17,36.78],'crs':'EPSG:4326'},'before':{'id':'synthetic_before','datetime':'2026-11-16T08:00:00Z','collection':'sentinel-2-l2a','cloudCover':1},'after':{'id':'synthetic_after','datetime':'2026-12-14T08:00:00Z','collection':'sentinel-2-l2a','cloudCover':2},'coverage':{'validPixels':850,'totalPixels':1000,'validPercent':85},'method':{'pixelSizeM':20,'minPatchPixels':5,'thresholds':{'ndvi':0.2}},'warnings':['Synthetic test only'],'features':[{'type':'Feature','geometry':{'type':'Polygon','coordinates':[[[67.109,36.709],[67.111,36.709],[67.111,36.711],[67.109,36.711],[67.109,36.709]]]},'properties':{'changeId':'test-1','category':'surface_change_candidate','areaM2':4000,'pixelCount':10,'meanScore':0.4}}]}
        sat=root.locator('.muSat161');assert sat.is_visible()
        assert 'Regional, several-hundred-metre' in sat.inner_text()
        p.locator('[data-sat-before]').fill('2026-11-16');p.locator('[data-sat-after]').fill('2026-12-14')
        sat.get_by_role('button',name='Compare imagery').click()
        assert '2026-11-16' in sat.locator('.muSatStatus').first.inner_text()
        assert 'cloud-free local coverage' in sat.locator('.muSatStatus').first.inner_text()
        sat.get_by_role('button',name='Hide imagery').click()
        sat.locator('[data-sat-import]').set_input_files({'name':'test.geojson','mimeType':'application/geo+json','buffer':json.dumps(candidate).encode()})
        sat.get_by_text('Candidate patches: 1',exact=False).wait_for()
        assert 'Common valid-pixel coverage: 85.0%' in sat.inner_text()
        assert 'Possible dossier overlap: Road with real test GPS' in sat.inner_text()
        sat.get_by_role('button',name='Possible dossier overlap: Road with real test GPS').click()
        assert p.evaluate('opened.includes(0)')
        sat.get_by_role('button',name='Show candidate areas on map').click()
        assert root.locator('path.leaflet-interactive').count()>12
        sat.get_by_role('button',name='Hide candidate areas').click()
        assert root.locator('path.leaflet-interactive').count()==12
        candidate['status']='unavailable';candidate['features']=[]
        sat.locator('[data-sat-import]').set_input_files({'name':'unavailable.geojson','mimeType':'application/geo+json','buffer':json.dumps(candidate).encode()})
        sat.get_by_text('Analysis inconclusive',exact=False).wait_for()
        assert sat.get_by_role('button',name='Save reviewed evidence').is_disabled()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert not errors,errors
    browser.close()
print('PASS: satellite date comparison, imported screening polygons, linked dossier, mobile and inconclusive state')
