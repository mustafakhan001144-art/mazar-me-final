"""Exercise the actual assembled candidate shell with synthetic law records.
V139_CANDIDATE=/private/assembled/candidate python urban/law-register/browser.py
Never reads or writes production data.
"""
import copy
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tests'))
from browser import fixtures

root = Path(__file__).resolve().parents[2]
shell, fixture, roles = fixtures(root / 'unity/workspace-branding-browser-fixture.mjs')
shell = shell.replace("offlineCalls.push(key);", "offlineCalls.push(key);if(key.startsWith('urbanLaw')){window.lawRequests=window.lawRequests||[];lawRequests.push(structuredClone(args[0]));}")
source = 'https://drive.google.com/file/d/SyntheticDecree/view'
summary = {'total': 1, 'byStatus': {'SOURCE_OR_LEGAL_REVIEW_PENDING': 1}, 'openFollowups': 0, 'overdue': 0, 'dueToday': 0, 'undated': 0, 'unlinkedTasks': 0, 'scopedApproved': 0}
law = {'id':'LAW-SYNTHETIC-01','type':'decree','number':'14','issue':'1445/1/1','issuer':'Authority','title':'Synthetic decree <img src=x onerror=alert(1)>','sourceReview':'SOURCE_REVIEWED','legalStatus':'UNVERIFIED','note':'Synthetic original only','pages':'p.1','urls':[source],'sourceCount':1,'summary':summary}
row = {'id':'LAW-SYNTHETIC-01-C1','lawId':law['id'],'label':'1','summary':'Synthetic clause','reading':'VERIFIED_TEXT','proposedScope':'Municipal office records','proposedUnit':'Office 1','proposedTask':'Confirm original and applicability','evidenceRequired':'Source evidence','page':'p.1','legalStatus':'UNVERIFIED','status':'SOURCE_OR_LEGAL_REVIEW_PENDING','stale':False,'scope':'','unit':'','taskId':'','followup':None,'evidenceId':'','approvalId':'','latest':'','actions':0}

with sync_playwright() as pw:
    for engine in ('chromium','webkit'):
        browser = getattr(pw,engine).launch(headless=True)
        for width in (390,1440):
            for role in ('manager','staff','mayor'):
                page = browser.new_page(viewport={'width':width,'height':900})
                errors = []
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.route('**/*',lambda route:route.abort())
                page.set_default_timeout(12000)
                f=copy.deepcopy(fixture)
                f['responses']['load']={'ok':True,'value':roles[role]}
                f['responses']['urbanAuditSummary']={'ok':True,'value':{'configured':False,'manager':role=='manager'}}
                base={'available':True,'configured':True,'actionAvailable':True,'manager':role=='manager','today':'2026-12-30'}
                f['responses']['urbanLawList']={'ok':True,'value':{**base,'laws':[law],'summary':summary,'documentCount':1}}
                f['responses']['urbanLawClauses']={'ok':True,'value':{**base,'law':law,'rows':[row]}}
                f['responses']['urbanLawClause']={'ok':True,'value':{**base,'row':row,'source':{'original':'<img src=x onerror=alert(1)> text','url':source,'page':'p.1','notes':''},'law':law,'history':[],'units':[{'id':'U01','label':'Office 1'}] if role=='manager' else [],'tasks':[]}}
                f['responses']['urbanLawAction']={'ok':True,'value':{'actionId':'LWE-'+'a'*64,'replayed':False}}
                page.evaluate('(data)=>window.DATA=data',f)
                page.set_content(shell)
                page.locator('#muicRoot [data-role]').wait_for()
                nav=page.locator('#menu button[onclick="go(\'lawregister\')"]')
                assert nav.count()==(0 if role=='mayor' else 1),(role,width)
                assert page.evaluate("offlineCalls.filter(x=>x.startsWith('urbanLaw')).length")==0
                if role=='mayor':
                    assert page.locator('[data-law-shortcut]').count()==0
                    assert not errors,errors
                    page.close()
                    continue
                page.locator('[data-law-shortcut]').click()
                panel=page.locator('#muLawRegisterRoute')
                panel.locator('[data-law-id]').first.wait_for()
                assert panel.locator('img').count()==0
                s=panel.get_by_role('searchbox',name='جستجو نمبر، عنوان، نوع یا صادرکننده')
                s.fill('غیرمرتبط')
                assert panel.locator('[data-law-id]').count()==0
                s.fill('۱۴')
                assert panel.locator('[data-law-id]').count()==1
                panel.get_by_role('button',name='مشاهدۀ متن، بندها و وظایف').click()
                panel.get_by_role('button',name='اصل بند و اجراآت').click()
                dlg=page.locator('#muLawClauseDialog')
                dlg.locator('form').wait_for()
                assert dlg.locator('img').count()==0
                choices=dlg.get_by_label('نوع ثبت').locator('option').all_text_contents()
                assert choices==['ثبت تعقیب و مهلت','ثبت جوابیه','ثبت شاهد'],choices
                dlg.get_by_label('شرح و دلیل ثبت (صرفاً در حیطۀ اداری)').fill('Request the original and current status')
                dlg.get_by_label('مهلت تعقیب (میلادی)').fill('2026-12-31')
                if role=='manager':
                    dlg.get_by_label('مرجع اداری مسئول').select_option('U01')
                dlg.get_by_role('button',name='ثبت در دفتر اجراآت').click()
                dlg.wait_for(state='detached')
                request=page.evaluate("lawRequests.find(x=>x.op==='urbanLawAction')")
                assert request['clauseId']==row['id'] and request['kind']=='followup'
                assert request['unit']==('U01' if role=='manager' else '')
                assert request['due']=='2026-12-31' and len(request['requestId'])>=20
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(role,width)
                assert not errors,errors
                page.close()
        browser.close()
print('PASS: actual shell navigation, source-only unverified state, search, private roles, manager assignment, staff follow-up, safe text, responsive layout')
