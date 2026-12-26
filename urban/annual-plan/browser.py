"""Run actual patched dashboard mount and plan panel UI with synthetic RPC fixture."""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=(Path(os.environ['V139_CANDIDATE'])/'MazarUrbanUI.html').read_text()
scripts=re.findall(r'<script>([\s\S]*?)</script>',ui)
main=next(s for s in scripts if 'window.MazarUrban=(()=>{' in s)
plan=next(s for s in scripts if 'window.MazarApprovedPlan=(()=>{' in s)
agent=next(s for s in scripts if 'window.MazarManagerAgent=(()=>{' in s)
assert 'window.MazarApprovedPlan.open(root)' in agent
assert 'window.MazarApprovedPlan?.mount(root,api)' in main
style=next(s for s in re.findall(r'<style[^>]*>([\s\S]*?)</style>',ui) if '[data-approved-plan] summary' in s)
fixture="""() => {
 window.calls=[];window.printed='';
 const savedAppend=document.body.append.bind(document.body);
 document.body.append=(...nodes)=>{savedAppend(...nodes);for(const n of nodes)if(n.tagName==='IFRAME')n.contentWindow.print=()=>{window.printed=n.contentDocument.body.innerText;n.remove()}};
 window.MazarSpatial={clear(){},mount(){}};
 window.MazarRadarUI={mount(){}};
 const packet={date:'2026-12-27',meta:{source:'Synthetic',ref:'Fixture',ordinary:'100',development:'200',total:'300',quarter:'Readout',note:'Pending source confirmation',end:'2027-02-18'},summary:{activities:2,candidateProjects:1,missingActual:2,quarterSchedulesRead:1},system:{authorityLetters:3,authorityInstructions:4,authorityNoOwner:1,authorityNoDeadline:2},activities:[
 {id:'A',row:'1',rowStatus:'READABLE',goal:'Synthetic Alpha <img src=x onerror=alert(1)>',target:'100',area:'Roads',owner:'Expert',evidence:'Documents',page:'p3',note:'Candidate only',actualReported:null,actualVerified:null,linked:[{id:'P1',title:'Project One',reported:0,verified:null,inspectionCount:1,findingCount:0,due:null}]},
 {id:'B',row:'2',rowStatus:'PROVISIONAL',goal:'Synthetic Beta',target:'2',area:'Services',owner:'Expert',evidence:'Documents',page:'p6',actualReported:null,actualVerified:null,linked:[]}],actions:[{id:'A',when:'today',action:'Verify evidence',project:'P1'},{when:'upcoming',action:'Signed Q4',role:'Expert'}]};
 window.testMount=(role='manager')=>{const data={admin:role==='manager',records:[],urban:{role,totals:{total:0,open:0,overdue:0,today:0,approvals:0},forecast:{byDay:[],next7:0},actions:[],coverage:{reported:0,located:0,verified:0},districts:[],departments:[],workload:[]}};const api={data,T:(fa,ps,en)=>fa,num:String,L:{none:'None',wait:'Wait',approve:'Approve'},rpc:async req=>{calls.push(req.op);if(req.op==='urbanApprovedPlan')return packet;return {}},openRows:v=>calls.push(v),go:v=>calls.push(v)};window.MazarUrban.mount(document.querySelector('#muicRoot'),api);};
}"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,**({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
 for width in [390,1440]:
  p=browser.new_page(viewport={'width':width,'height':900})
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:8px}#muicRoot{width:100%;min-width:0}button{max-width:100%}'+style+'</style><div id="muicRoot" dir="rtl"></div>')
  p.add_script_tag(content=main);p.add_script_tag(content=plan);p.add_script_tag(content=agent);p.evaluate(fixture)
  p.evaluate("testMount('manager')")
  panel=p.locator('#muicRoot [data-pane=today] > [data-approved-plan]')
  assert panel.count()==1
  assert p.evaluate("calls.filter(x=>x==='urbanApprovedPlan').length")==0
  p.locator('[data-manager-agent] > summary').click()
  p.locator('[data-agent-preset=plan]').click()
  assert panel.evaluate('(el)=>el.open')
  panel.get_by_text('Synthetic Alpha',exact=False).first.wait_for()
  assert panel.locator('tbody tr').count()==2
  assert panel.locator('.plan-quarter-grid [role=meter]').count()==4
  assert 'هدف تجمعی 75' in panel.locator('.plan-quarter-grid').inner_text()
  assert 'اجراآت واقعی: نیازمند تثبیت' in panel.locator('.plan-quarter-grid').inner_text()
  assert panel.locator('img').count()==0
  assert '۰' in panel.inner_text() or '0٪' in panel.inner_text()
  assert 'نیازمند تثبیت' in panel.inner_text()
  panel.locator('input').fill('Beta');assert panel.locator('tbody tr').count()==1
  panel.get_by_text('چاپ فهرست فلتر شده').click();assert 'Synthetic Beta' in p.evaluate('printed') and 'Synthetic Alpha' not in p.evaluate('printed')
  panel.locator('input').fill('')
  panel.locator('select').nth(1).select_option('linked');assert panel.locator('tbody tr').count()==1
  panel.get_by_text('Project One',exact=True).click();assert p.evaluate("calls.some(x=>x?.related?.includes('projects|P1'))")
  panel.locator('select').nth(1).select_option('provisional');assert 'Synthetic Beta' in panel.locator('tbody').inner_text()
  p.evaluate("testMount('staff')");assert p.locator('[data-approved-plan]').count()==0
  assert not errors,errors
  p.close()
 browser.close()
print('PASS: existing manager dashboard actual mount, staff absence, deferred private RPC, mobile/desktop filtering, safe text, project drilldown and filtered print')
