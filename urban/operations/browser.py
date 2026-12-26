"""Actual canonical task centre with synthetic task server snapshots; no production writes."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'TaskCenter.html').read_text()
rows=[dict(id='TSK-1405-%04d'%i,name='Fixture %02d'%i,unit='U1',unitName='Test',owner='X' if i!=7 else '',ownerName='Expert',due=('' if i==7 else '2027-01-02' if i==6 else '2026-12-27' if i==5 else '2026-12-10'),priority='urgent' if i==2 else 'normal',lane=('closed' if i==8 else 'review' if i==1 else 'open')) for i in range(9)]
packet=dict(today='2026-12-27',rows=rows,user=dict(id='X',unit='U1',manager=True,readOnly=False),assignees=[],units=[])
stub='<script>window.packet='+json.dumps(packet)+';window.calls=[];window.MZStaffSession={call:async (n,a)=>{calls.push(n);if(n==="mazarTaskCenter")return structuredClone(packet);throw Error(n)},location:cb=>cb({parameter:{}})};</script>'
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True)
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':900})
  errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  p.set_content(ui.replace('<head>','<head>'+stub,1));cards=p.locator('.board article')
  cards.first.wait_for()
  assert cards.count()==5
  initial=cards.evaluate_all('ns=>ns.map(n=>n.dataset.taskId)')
  assert 'TSK-1405-0001' in initial
  assert p.locator('.mz-task-how').count()==5
  assert p.get_by_text('در صف بعدی: 3',exact=False).count()==1
  p.evaluate("(id)=>packet.rows.find(t=>t.id===id).lane='closed'",initial[0])
  p.get_by_role('button',name='تازه‌سازی').click()
  p.wait_for_function("(id)=>![...document.querySelectorAll('.board article')].some(n=>n.dataset.taskId===id)",arg=initial[0])
  after=cards.evaluate_all('ns=>ns.map(n=>n.dataset.taskId)')
  assert len(after)==5 and len(set(after)-set(initial))==1 and initial[0] not in after
  p.get_by_role('button',name='نمایش تمام وظایف').click();assert cards.count()==9
  p.get_by_role('button',name='بازگشت به پنج اولویت').click();assert cards.count()==5
  p.get_by_role('button',name='تقویم',exact=True).click()
  p.locator('.mz-date-alerts').wait_for()
  assert p.get_by_role('button',name='بدون مهلت · 1',exact=True).count()==1
  assert p.get_by_role('button',name='هفت روز آینده · 1',exact=True).count()==1
  p.get_by_role('button',name='بدون مهلت · 1',exact=True).click()
  assert p.locator('.list article').count()==1
  assert p.evaluate('calls.every(x=>x==="mazarTaskCenter")')
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),width
  assert not errors,errors;p.close()
 b.close()
print('PASS: canonical Kanban focus five, live status refill, full list, real-date alerts, undated filter, phone and desktop, no duplicate writes')