"""Exercise actual V165 shell with synthetic audit source; never writes production."""
import copy, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from browser import fixtures
root=Path(__file__).resolve().parents[2]
shell,fixture,roles=fixtures(root/'unity/workspace-branding-browser-fixture.mjs')
shell=shell.replace("offlineCalls.push(key);","offlineCalls.push(key);if(key.startsWith('urbanAudit')){window.auditRequests=window.auditRequests||[];auditRequests.push(structuredClone(args[0]));}")
summary={'total':2,'byStatus':{'نیازمند تکمیل معلومات':1,'تطبیق شده (طبق جوابیه)':1},'recorded':1,'followups':0,'overdue':0,'today':0,'undated':0,'approved':0}
evidence_id='AUE-'+'a'*64
rows=[{'id':'AUD-12345-01','year':'۱۴۰۲','finding':'۱','order':'۱','title':'Synthetic <img src=x onerror=alert(1)> first','recommendation':'ثبت اجراآت','implementation':'معلومات اجراآت نیازمند تکمیل است.','status':'نیازمند تکمیل معلومات','sourceStatus':'نیازمند تکمیل معلومات','responsible':'Office','report':'Synthetic report','closed':False,'active':None,'latest':None,'evidence':'','actionCount':0},
 {'id':'AUD-6789-33-A','year':'۱۴۰۳','finding':'۳۳','order':'۳۳ (اول)','title':'Synthetic second','recommendation':'Review receipt','implementation':'پاسخ گزارش شده','status':'تطبیق شده (طبق جوابیه)','sourceStatus':'تطبیق شده (طبق جوابیه)','responsible':'Office','report':'Synthetic report','closed':False,'active':None,'latest':{'id':evidence_id,'at':'2026-12-29T12:00:00Z','kind':'evidence','note':'Synthetic receipt'},'evidence':evidence_id,'actionCount':1}]
with sync_playwright() as pw:
 for engine in ('chromium','webkit'):
  browser=getattr(pw,engine).launch(headless=True)
  for width in (390,1440):
   for role in ('manager','staff','mayor'):
    page=browser.new_page(viewport={'width':width,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort());page.set_default_timeout(12000)
    f=copy.deepcopy(fixture);f['responses']['load']={'ok':True,'value':roles[role]}
    packet={'configured':True,'manager':role=='manager','today':'2026-12-29','summary':summary,'rows':rows}
    f['responses']['urbanAuditSummary']={'ok':True,'value':{k:v for k,v in packet.items() if k!='rows'}}
    f['responses']['urbanAuditOrders']={'ok':True,'value':packet}
    f['responses']['urbanAuditHistory']={'ok':True,'value':{'configured':True,'history':[]}}
    f['responses']['urbanAuditAction']={'ok':True,'value':{'action':{'actionId':'AUE-'+'b'*64},'configured':True}}
    page.evaluate('(data)=>window.DATA=data',f);page.set_content(shell)
    page.locator('#muicRoot [data-role]').wait_for()
    nav=page.locator('#menu button[onclick="go(\'auditorders\')"]')
    assert nav.count()==(0 if role=='mayor' else 1),(role,width)
    if role=='mayor':
     assert page.locator('#muAuditSummaryRoot').count()==0
     assert page.evaluate("offlineCalls.filter(x=>x.startsWith('urbanAudit')).length")==0
     assert not errors,errors;page.close();continue
    dashboard=page.locator('#muAuditSummaryRoot');dashboard.get_by_text('مجموع سفارشات (۱۴۰۱–۱۴۰۳)').wait_for()
    dashboard.get_by_role('button',name='باز کردن فهرست و تعقیب').click()
    table=page.locator('#muAuditOrdersRoute table');table.locator('tbody tr').first.wait_for()
    assert table.locator('thead th').all_text_contents()==['شمارۀ یافته','سال تفتیش','عنوان اصلی یافته','سفارش هیئت','چگونگی تحقق','تطبیق شده / نشده']
    assert table.locator('tbody tr').count()==2
    assert table.locator('img').count()==0
    search=page.get_by_role('textbox',name='جستجو نمبر، عنوان، سفارش یا مرجع')
    search.fill('33');assert table.locator('tbody tr').count()==1
    search.fill('');assert table.locator('tbody tr').count()==2
    page.get_by_label('سال تفتیش').select_option('۱۴۰۲');assert table.locator('tbody tr').count()==1
    page.get_by_label('سال تفتیش').select_option('');assert table.locator('tbody tr').count()==2
    page.get_by_role('button',name='اجراآت سفارش AUD-12345-01').click()
    dlg=page.locator('#muAuditOrderDialog');dlg.locator('form').wait_for()
    assert dlg.get_by_label('نوع اجراآت').locator('option').all_text_contents()==['جوابیه','تعقیب','سند اجراآت']
    dlg.get_by_label('شرح اجراآت / دلیل تعقیب').fill('Synthetic reply')
    dlg.get_by_label('نمبر و تاریخ مکتوب / مرجع').fill('No 22')
    dlg.get_by_role('button',name='ثبت اجراآت',exact=True).click()
    dlg.wait_for(state='detached')
    got=page.evaluate("auditRequests.find(x=>x.op==='urbanAuditAction')")
    assert got['orderId']=='AUD-12345-01' and got['kind']=='reply' and got['reference']=='No 22' and got['note']=='Synthetic reply' and len(got['requestId'])>=20
    page.get_by_role('button',name='اجراآت سفارش AUD-6789-33-A').click()
    dlg=page.locator('#muAuditOrderDialog');dlg.locator('form').wait_for()
    choices=dlg.get_by_label('نوع اجراآت').locator('option').all_text_contents()
    assert ('تأیید و ختم سفارش' in choices)==(role=='manager'),choices
    dlg.get_by_role('button',name='بستن').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(role,width)
    assert not errors,errors;page.close()
  browser.close()
print('PASS: real navigation, dashboard counters, 6 columns, search and filter, role-safe actions, XSS-safe render, mobile and desktop')
