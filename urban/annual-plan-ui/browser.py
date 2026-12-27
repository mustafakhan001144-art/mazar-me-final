"""Exercise the actual V163 three-shell navigation through isolated synthetic RPCs."""
import os,sys,copy
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from browser import fixtures
root=Path(__file__).resolve().parents[2]
shell,fixture,roles=fixtures(root/'unity/workspace-branding-browser-fixture.mjs')
packet={'date':'2026-12-27','meta':{'source':'Synthetic','ref':'Fixture','ordinary':'100','development':'200','total':'300','quarter':'Cumulative target 75%','note':'No claimed execution','end':'2027-02-18'},'summary':{'activities':3,'candidateProjects':2,'missingActual':2,'quarterSchedulesRead':3},'system':{'authorityLetters':4,'authorityInstructions':5,'candidateWithoutReported':1,'candidateWithoutVerified':1,'candidateWithoutVisits':2},'activities':[
 {'id':'A','row':'1','rowStatus':'READABLE','goal':'Synthetic Alpha','target':'100 m','area':'Roads','owner':'Technical','evidence':'Signed BOQ','page':'p1','actualReported':0,'actualVerified':0,'achievement':0,'linked':[{'id':'P1','title':'Project One','reported':0,'verified':0,'inspectionCount':0,'findingCount':0}]},
 {'id':'B','row':'2','rowStatus':'READABLE','goal':'Synthetic Beta <img src=x onerror=alert(1)>','target':'2 meetings','area':'Service','owner':'Admin','evidence':'Signed reports','page':'p2','linked':[{'id':'P2','title':'Project Two','inspectionCount':0}]},
 {'id':'C','row':'3','rowStatus':'PROVISIONAL','goal':'Synthetic Gamma','target':'12 offices','area':'Service','owner':'Technical','evidence':'Signed checklists','page':'p3','actualReported':None,'actualVerified':None,'linked':[]}],
 'actions':[{'id':'A','when':'today','action':'Check report','project':'P1'},{'id':'B','when':'upcoming','action':'Request signed evidence'}]}
with sync_playwright() as pw:
 for engine in ('chromium','webkit'):
  browser=getattr(pw,engine).launch(headless=True)
  for width in (390,1440):
   for role in ('manager','staff','mayor'):
    page=browser.new_page(viewport={'width':width,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort());page.set_default_timeout(12000)
    f=copy.deepcopy(fixture);f['responses']['load']={'ok':True,'value':roles[role]};f['responses']['urbanApprovedPlan']={'ok':True,'value':packet};page.evaluate('(data)=>window.DATA=data',f);page.set_content(shell)
    page.locator('#muicRoot [data-role]').wait_for();nav=page.locator('#menu button[onclick="go(\'annualplan\')"]');assert nav.count()==(1 if role=='manager' else 0),(role,width,nav.count())
    if role!='manager':
     assert page.evaluate("offlineCalls.filter(x=>x==='urbanApprovedPlan').length")==0
     page.close();continue
    if width<600:
     shortcut=page.locator('[data-annual-plan-shortcut]');assert shortcut.count()==1;shortcut.click()
    else: nav.click()
    panel=page.locator('#muAnnualPlanRoute [data-plan-standalone]');panel.wait_for();panel.get_by_text('Synthetic Alpha',exact=False).first.wait_for();assert panel.locator('tbody tr').count()==3
    assert panel.evaluate('(el)=>el.open') and page.locator('#muicRoot').count()==0
    assert panel.get_by_text('تحقق مجموعی پلان: نیازمند تثبیت').is_visible();assert panel.locator('.plan-card strong').filter(has_text='Roads').is_visible();assert panel.locator('img').count()==0
    text=panel.inner_text();assert 'undefined٪' not in text and 'null٪' not in text and 'NaN٪' not in text;assert 'تحقق ثبت‌شده: 0٪' in text;assert 'رقم ثبت تأیید: نیازمند تثبیت' in text
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(engine,width)
    panel.get_by_role('button',name='مشاهدۀ فعالیت‌های این محور').first.click();assert panel.locator('tbody tr').count()==1
    panel.get_by_label('محور پلان').select_option('');panel.get_by_label('مرجع پیشنهادی پلان').select_option('Technical');assert panel.locator('tbody tr').count()==2
    panel.get_by_label('مرجع پیشنهادی پلان').select_option('');panel.get_by_label('وضعیت بررسی').select_option('missing');assert panel.locator('tbody tr').count()==2
    panel.get_by_label('وضعیت بررسی').select_option('');panel.get_by_label('جستجو در پلان').fill('Gamma');assert panel.locator('tbody tr').count()==1
    panel.get_by_role('button',name='پروژه‌ها و بازدیدها').click();page.locator('#view h1').wait_for();assert page.locator('#muAnnualPlanRoute').count()==0
    assert not errors,errors;page.close()
  browser.close()
print('PASS: dedicated annual plan navigation (no legacy plans change), desktop/mobile WebKit and Chromium, scoped roles, non-fabricated missing/zero, filters, departments and project links')
