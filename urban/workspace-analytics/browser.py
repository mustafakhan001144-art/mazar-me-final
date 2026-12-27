"""V164 actual shell, synthetic source; real embedded Tabulator and ECharts across manager routes."""
import os,sys,copy
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from browser import fixtures
root=Path(__file__).resolve().parents[2]
shell,fixture,roles=fixtures(root/'unity/workspace-branding-browser-fixture.mjs')
packet={'date':'2026-12-27','drafts':1,'projects':[
 {'id':'P1','title':'Synthetic <b>Road</b>','serial':'P1','unit':'U','budget':1250,'contract':None,'paid':0,'spent':None,'reported':25,'verified':None,'planned':100},
 {'id':'P2','title':'Synthetic Canal','serial':'P2','unit':'U','budget':None,'contract':300,'paid':None,'spent':0,'reported':0,'verified':None,'planned':100}],
 'reports':[{'id':'R1','title':'Synthetic Report','unit':'U','state':'verified'},{'id':'R2','title':'Synthetic Report 2','unit':'','state':'open'}]}
plan={'date':'2026-12-27','meta':{'source':'Synthetic','ref':'Fixture','ordinary':'100','development':'200','total':'300','quarter':'Cumulative target 75%','note':'No claimed execution','end':'2027-02-18'},'summary':{'activities':2,'candidateProjects':0,'missingActual':1,'quarterSchedulesRead':2},'system':{},'activities':[
 {'id':'A','row':'1','rowStatus':'READABLE','goal':'Synthetic Alpha','target':'100 m','area':'Roads','owner':'Technical','evidence':'Signed BOQ','page':'p1','actualReported':0,'actualVerified':0,'achievement':0,'linked':[]},
 {'id':'B','row':'2','rowStatus':'READABLE','goal':'Synthetic Beta','target':'2 meetings','area':'Service','owner':'Admin','evidence':'Signed reports','page':'p2','linked':[]}],'actions':[]}
def open_tab(page,route):
 # Desktop real sidebar; mobile dashboard remains accessible and use the exact native route handler
 # only when the header button is clipped in WebKit. The actual controls for each analysis are click-tested.
 nav=page.locator('#menu button[onclick="go(\''+route+'\')"]')
 assert nav.count()==1,route
 if page.viewport_size['width']>=600: nav.click()
 else: nav.evaluate('e=>e.click()')
def actual_chart(page,box,title):
 d=box.locator('details').filter(has_text=title).first
 d.locator('summary').first.click()
 c=d.locator('.mzdPlot').first;c.locator('svg').wait_for()
 assert c.evaluate('(e)=>!!window.echarts.getInstanceByDom(e)')
 return c
with sync_playwright() as pw:
 for engine in ('chromium','webkit'):
  browser=getattr(pw,engine).launch(headless=True)
  for width in (390,1440):
   for role in ('manager','staff'):
    page=browser.new_page(viewport={'width':width,'height':900})
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',lambda route:route.abort());page.set_default_timeout(12000)
    f=copy.deepcopy(fixture);f['responses']['load']={'ok':True,'value':roles[role]};f['responses']['urbanWorkspaceAnalytics']={'ok':True,'value':packet};f['responses']['urbanApprovedPlan']={'ok':True,'value':plan}
    page.evaluate('(data)=>window.DATA=data',f);page.set_content(shell)
    page.locator('#muicRoot [data-role]').wait_for()
    open_tab(page,'projects')
    box=page.locator('[data-mz-workspace-analytics="projects"]')
    if role!='manager':
     assert box.count()==0;assert page.evaluate("offlineCalls.filter(x=>x==='urbanWorkspaceAnalytics').length")==0
     page.close();continue
    box.locator('summary').first.click();box.locator('.mza-native tbody tr').first.wait_for()
    assert box.locator('.mza-native tbody tr').count()==2
    assert box.locator('.mza-native b').count()==0
    assert 'نیازمند تثبیت' in box.inner_text()
    assert 'پرداخت ثبت‌شده' in box.inner_text()
    assert not box.locator('.mza-summary').inner_text().count('undefined')
    chart=actual_chart(page,box,'مقایسۀ بودجه، قرارداد')
    assert chart.evaluate('(e)=>window.echarts.getInstanceByDom(e).getOption().series[0].data')==[1250,None]
    box.get_by_role('button',name='جدول پیشرفته',exact=True).click()
    box.locator('[data-grid] .tabulator-row').first.wait_for()
    assert box.locator('[data-grid] .tabulator-row').count()==2
    assert not box.locator('.mza-native').is_visible()
    box.get_by_label('جستجوی پروژه').fill('Canal')
    assert box.locator('.mza-native tbody tr').count()==1
    box.get_by_role('button',name='جدول عادی',exact=True).click()
    assert box.locator('.mza-native').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(engine,width)
    for route in ('units','reports'):
     open_tab(page,route)
     box=page.locator('[data-mz-workspace-analytics="'+route+'"]')
     box.locator('summary').first.click();box.locator('.mza-native tbody tr').first.wait_for()
     assert 'تعداد گزارش ثبت‌شده' in box.inner_text()
     actual_chart(page,box,'نمودار ثبت گزارش‌ها' if route=='reports' else 'نمودار حجم کار')
    open_tab(page,'annualplan');annual=page.locator('#muAnnualPlanRoute [data-plan-standalone]')
    annual.get_by_text('Synthetic Alpha',exact=False).first.wait_for()
    d=annual.locator('[data-mz-annual-analytics]')
    d.locator('summary').first.click();actual_chart(page,d,'نمودار فعالیت‌های فلترشده')
    d.get_by_role('button',name='جدول پیشرفته',exact=True).click()
    d.locator('[data-grid] .tabulator-row').first.wait_for()
    assert d.locator('[data-grid] .tabulator-row').count()==2
    annual.get_by_label('جستجو در پلان').fill('Beta')
    page.wait_for_function("document.querySelectorAll('[data-mz-annual-analytics] .tabulator-row').length===1")
    d.get_by_role('button',name='جدول عادی',exact=True).click()
    assert annual.locator('.plan-table tbody tr').count()==1 and annual.locator('.plan-table').is_visible()
    assert not errors,errors
    page.close()
  browser.close()
print('PASS: manager-only actual project/finance, department reports and annual-plan routes; real pinned charts and tables; filtered rows, missing/zero, fallback, mobile and desktop')
