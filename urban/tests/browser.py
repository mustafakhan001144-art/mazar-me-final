"""V139_CANDIDATE=/path/to/build python urban/tests/browser.py unity/workspace-branding-browser-fixture.mjs"""
import argparse
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright


# Execute the assembled project's actual operations projection in the fixture's
# local Apps Script VM. Only synthetic records enter the browser.
PROJECTION = """
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {runtime}=await import(pathToFileURL(process.argv[1]));
const c=runtime(),base=JSON.parse(readFileSync(0,'utf8')),outputs={};
for(const [role,id] of [['admin','A'],['expert','X'],['leadership','L']]){
  const d=structuredClone(base);
  d.account={id,role,unit:'U',name:id,active:'yes'};
  d.admin=role==='admin';
  const ctx={...c.ctx,user:d.account,admin:d.admin,db:{...c.ctx.db,tasks:[]},byRecord:new Map()};
  if(!d.admin)d.roles=null;
  if(role==='leadership'){
    delete d.executive;delete d.districtBoard;
    ctx.db.reports=[{id:'R1',name:'گزارش شهری',from:'2026-12-01',to:'2026-12-19',state:'verified',
      unit:'',project:'',snapshot:{pending:19,overdue:4,overdueLetters:1,unresolvedFindings:6,procurement:9,
      stats:Array.from({length:7},(_,i)=>['شاخص',i+7,i+5]),details:[['PRIVATE-MAYOR']]}}];
    d.approved=c.unityVisible_(ctx,'reports').map(({id,name,from,to})=>({id,title:name,from,to}));
  }else{
    d.operational=[{id:'U',fa:'آمریت نظارت و ارزیابی',org:''}];
    d.districtBoard.ready=true;
    d.districtBoard.rows.forEach((r,i)=>Object.assign(r,{quality:i<5?'تأیید شده':'ناموجود',
      status:i<5?'جواب ثبت شده':'',remarks:'دوسیه '+r.key}));
    for(const [i,due] of ['2026-12-20','2026-12-21','2026-12-23','2026-12-25'].entries()){
      const id='T'+i;
      ctx.db.tasks.push({id,unit:'U',rev:'1',state:'open',name:'وظیفه آزمایشی '+i,due});
      ctx.byRecord.set('tasks|'+id,[{owner:'X',reviewer:'Y',phase:i?'assigned':'reviewed',sourceRev:'1',due}]);
    }
    d.records=[...c.unRecords_(ctx).values()].map(({out},i)=>({...out,districts:['N0'+(i+1)]}));
  }
  c.muAttach_(ctx,d);
  outputs[d.urban.role]=d;
}
process.stdout.write(JSON.stringify(outputs));
"""

BRIDGE = """<script>
window.offlineCalls=[];
window.google={script:{url:{getLocation:cb=>cb({parameter:{lang:'fa'}})},
 history:{push(){},replace(){},setChangeHandler(){}},
 run:{withSuccessHandler(success){return {withFailureHandler(failure){
   return new Proxy({}, {get:(_,name)=>(...args)=>{
     const key=name==='unityRpc'?args[0].op:name;
     offlineCalls.push(key);
     const result=name==='asiModule'?DATA.modules[args[0]]:DATA.responses[key];
     queueMicrotask(()=>result?success(structuredClone(result)):failure(Error('Unexpected offline RPC: '+key)));
   }});
 }}}}}};
</script>"""


def fixtures(file):
    if not os.environ.get('V139_CANDIDATE'):
        raise SystemExit('Set V139_CANDIDATE to the assembled Apps Script directory.')
    fixture = json.loads(subprocess.check_output(['node', file]))
    shell = fixture.pop('shell')
    responses = fixture['responses']
    baseline = responses.pop('unityRpc')
    runtime = file.with_name('workspace-branding-runtime.mjs')
    roles = json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',PROJECTION,runtime],
        input=json.dumps(baseline['value']).encode()))
    assert set(roles) == {'manager','staff','mayor'}
    assert roles['manager']['urban']['totals']['approvals']==1
    assert roles['staff']['urban']['totals']['approvals']==0
    assert roles['mayor']['urban']['approved']['snapshot']['pending']==19
    assert 'PRIVATE-MAYOR' not in json.dumps(roles)
    responses['urbanIntelligence'] = {'ok': True, 'value': {
        'complaints': {'ok': True, 'open': 2},
        'radar': {'items': [
            {'title':'<b>Public news</b>', 'source':'Example', 'url':'https://news.un.org/en/story/1234567',
             'date':'2026-12-19','id':'SIG-'+'a'*32,'kind':'organization','district':'N01','risk':True,
             'priority':'عاجل','topic':'سرک','scope':'مزارشریف','reason':'Test','confidence':'متوسط'},
            {'title':'Notice','url':'javascript:alert(1)','kind':'funding','opportunity':True,'id':'SIG-'+'b'*32}],
             'asOf':'2026-12-20T01:30:00Z','scheduled':True,'interval':True,'needsRefresh':False,
             'healthy':1,'checked':2,'persisted':True,'feeds':[{'source':'Sample','status':'OK','kind':'organization','count':1},
             {'source':'Offline','status':'HTTP 503','kind':'press','count':0}]}}}
    responses['urbanRadarReview']={'ok':True,'value':{'state':'watch','related':'tasks|T0','version':1}}
    responses['unifiedCenterRecords'] = {'kind': 'letters','total': 6,'next': None,
        'rows': [{'id':f'ORD-{i}','number':f'ORDINARY-{i}','title':f'مکتوب {i}',
                  'unit':'U','state':'open'} for i in range(6)]}
    return shell.replace('<head>', '<head>'+BRIDGE, 1), fixture, roles


def check_layout(page, root):
    page.evaluate('document.fonts.ready')
    assert page.evaluate("document.documentElement.lang==='fa-AF' && document.dir==='rtl'")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), 'page overflows'
    assert root.evaluate("""el=>{
      const box=el.getBoundingClientRect();
      return box.left>=-2 && box.right<=innerWidth+2 && el.scrollWidth<=el.clientWidth+2;
    }"""), 'operations panel overflows'


def exercise(page, role, width, shell, fixture, live, screenshots):
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)[:200]))
    page.on('console',lambda m: errors.append(m.text[:200]) if m.type=='error' else None)
    page.route('**/*',lambda route:route.abort())
    page.set_default_timeout(6000)
    fixture['responses']['load']={'ok':True,'value':live}
    page.evaluate('(data)=>window.DATA=data', fixture)
    page.set_content(shell)
    root=page.locator('#muicRoot')
    panel=root.locator(f'[data-role="{role}"]')
    try:
        panel.wait_for()
        assert root.count()==1 and root.locator('[data-role]').count()==1
        assert 'PRIVATE-MAYOR' not in page.locator('body').inner_text()
        assert len(panel.inner_text().strip())>20
        assert page.locator('style#muTheme').count()==1
        assert page.locator('html').get_attribute('data-mz-theme')=='dark'
        for mode in ['light','dark']:
            page.locator('#asiTheme').evaluate('el=>el.click()')
            assert page.locator('html').get_attribute('data-mz-theme')==mode
        check_layout(page,root)
        bar=page.locator('[data-mu-workspace="home"]')
        assert root.get_attribute('data-city-home') is not None
        assert page.locator('#view .alien-work,#view #geo,#view #liveBars,#view .grid.kpis,#view .mapQueue').count()==0
        assert page.locator('#view .titlebar [data-mu-workspace]').count()==1
        assert bar.locator('.mwCount').count()==0
        tab_rows=root.locator('.muTabs > button').evaluate_all('buttons=>new Set(buttons.map(b=>b.offsetTop)).size')
        assert tab_rows==(2 if width==360 and role=='manager' else 1), (role,width,tab_rows)
        assert root.locator('.muTabs').evaluate('el=>el.scrollWidth <= el.clientWidth+2')
        assert root.locator('[data-pane]:visible').count()==1
        root.locator('[data-tab="tools"]').click()
        assert root.locator('[data-pane="tools"]').is_visible()
        for disclosure in root.locator('.muToolGroup').all():
            assert not disclosure.locator('section').is_visible()
            disclosure.locator('summary').first.click()
            assert disclosure.locator('section').is_visible()
            disclosure.locator('summary').first.click()
        assert not root.locator('[data-pane="today"]').is_visible()
        root.locator('[data-tab="today"]').click()
        bar.locator('[data-brief]').click()
        report=page.locator(f'#muBrief[open][data-brief-role="{role}"]')
        report.wait_for()
        assert 'PRIVATE-MAYOR' not in report.inner_text()
        if role=='mayor':
            assert report.locator('table[data-brief-table="comparison"]').count()==1
            assert not bar.locator('[data-desk]').count()
        if width==1440:
            pdf=page.pdf(format='A4',print_background=True)
            assert pdf.startswith(b'%PDF-') and len(pdf)>5000
            assert not page.locator('#muBriefPaper').count()
        report.locator('[data-brief-close]').click()
        if role!='mayor':
            root.locator('.muStat[data-filter="late"]').click()
            late=page.locator('#muDesk[open]')
            assert late.locator('[data-pick]').count()==live['urban']['totals']['overdue']
            late.locator('[data-close]').click()
            bar.locator('[data-desk="open"]').click()
            desk=page.locator('#muDesk[open]')
            assert desk.locator('[data-pick]').count()==4
            assert desk.locator('[data-related-unit]').count()>=1
            desk.locator('[data-related-zone]').first.click()
            assert desk.locator('[data-pick]').count()==1
            desk.locator('[data-clear]').click()
            desk.locator('select[data-zone]').select_option('N02')
            assert desk.locator('[data-pick]').count()==1
            desk.locator('[data-clear]').click()
            desk.locator('[data-query]').fill('T۰')
            assert desk.locator('[data-pick]').count()==1
            assert desk.evaluate('d=>d.scrollWidth<=d.clientWidth+2')
            page.keyboard.press('Escape')
            page.keyboard.press('Control+k')
            desk.wait_for()
            desk.locator('[data-query]').fill('T3')
            assert desk.locator('[data-pick]').count()==1
            desk.locator('[data-close]').click()
        if role=='staff':
            assert not root.locator('[data-alert-shortcut]').count()
            assert root.locator('.muCanvas').count()==0
            root.locator('[data-staff-map] summary').click()
        if role!='mayor':
            spatial=root.locator('[data-mu-spatial]')
            spatial.locator('.leaflet-interactive').first.wait_for(state='attached')
            assert spatial.locator('path.leaflet-interactive').count()==12
            assert spatial.locator('path[stroke-dasharray]').count()==2
            assert spatial.locator('[data-zone]').count()==12
            assert spatial.locator('[data-district]').count()==(12 if role=='manager' else 0)
            assert not spatial.locator('.muFocus').is_visible()
            spatial.locator('[data-ranks] > summary').click()
            spatial.locator('select').select_option('open')
            spatial.locator('[data-zone="1"]').click()
            assert spatial.locator('[data-zone="1"]').get_attribute('aria-pressed')=='true'
            assert spatial.locator('.muFocus [data-open]').count()==1
            spatial.locator('[data-zone="12"]').click()
            assert spatial.locator('.muFocus [data-open]').count()==0
            spatial.locator('[data-reset]').click()
            spatial.locator('select').select_option('overdue')
            assert spatial.locator('[data-zone][aria-pressed=true]').count()==0
            check_layout(page,root)
        else:
            assert not root.locator('[data-mu-spatial]').count()
            assert root.locator('.muTrend').count()==7
        if screenshots:
            root.screenshot(path=screenshots/f'{role}-{width}.png',animations='disabled')
        if role=='manager':
            page.wait_for_function("offlineCalls.includes('urbanIntelligence')")
            zones=root.locator('button[data-district]')
            assert zones.count()==12
            assert len(set(zones.evaluate_all('els=>els.map(e=>e.dataset.district)')))==12
            assert root.locator('[data-day]').count()==(7 if live['urban']['forecast']['next7'] else 0)
            zones.first.click()
            page.locator('#modal[open]').wait_for()
            assert 'دوسیه 01' in page.locator('#modal').inner_text()
            page.keyboard.press('Escape')
            root.locator('[data-tab="districts"]').click()
            assert root.locator('[data-zone-file]:visible').count()==12
            root.locator('[data-district-plot] summary').click()
            root.locator('[data-district-plot] svg path').first.wait_for(state='attached')
            root.locator('[data-tab="signals"]').click()
            assert root.locator('[data-intel]').is_visible()
            radar=root.locator('[data-radar]')
            radar.locator('[data-topic=risk]').click()
            assert radar.locator('article[data-signal]').count()==1
            assert radar.locator('h4 b').count()==0
            assert radar.locator('a[rel="noopener noreferrer"]').count()==1
            radar.locator('[data-health] summary').click()
            assert 'HTTP 503' in radar.inner_text()
            check_layout(page,root)
            radar.locator('[data-health] summary').click()
            radar.locator('article summary').click()
            radar.locator('[data-rel]').select_option('0')
            radar.locator('[data-decision]').select_option('watch')
            radar.locator('[data-apply]').click()
            radar.locator('article [data-open="0"]').wait_for()
            check_layout(page,root)
            radar.locator('[data-topic=all]').click()
            assert radar.locator('article').count()==2
            assert not radar.locator('[href^=javascript]').count()
            radar.locator('[data-channel]').select_option('funding')
            assert radar.locator('article').count()==1
            root.locator('[data-tab="today"]').click()
            root.locator('[data-alert-shortcut]').click()
            assert radar.is_visible()
            root.locator('[data-tab="today"]').click()
            assert root.locator('.muCanvas').is_visible()
            page.evaluate("go('documents')")
            assert page.locator('[data-mu-workspace="documents"]').count()==1
            register=page.locator('#asiAuthorityRegister')
            register.locator('tr[data-authority-id]').first.wait_for()
            assert register.locator('tr[data-authority-id]').count()==45
            assert register.locator('tr[data-ordinary-id]').count()==6
            assert '112' in register.inner_text()
            register.locator('input').first.fill('QA-44')
            assert register.locator('tr[data-authority-id]').count()==1
            register.get_by_text('جدول پیشرفته',exact=True).click()
            register.locator('.tabulator-row .tabulator-cell').first.click()
            register.locator('[data-relationship-graph] summary').first.click()
            register.locator('[data-relationship-graph] svg path').first.wait_for(state='attached')
            assert register.locator('.tabulator-row').count()==1
            assert register.locator('[data-scan]').count()==1
            page.evaluate("go('districts')")
            assert page.locator('#view button[onclick^="ASI.district"]').count()==12
        else:
            assert not page.evaluate("offlineCalls.includes('urbanIntelligence')")
            assert page.locator('#menu button[onclick*="admin"]').count()==0
            if role=='mayor':
                assert 'وظیفه آزمایشی' not in root.inner_text()
                assert root.locator('[data-day]').count()==0
            page.evaluate("go('profile')")
        assert not root.count()
        page.evaluate("go('home')")
        panel.wait_for()
        assert root.locator('.muCanvas').count()==(1 if role=='manager' else 0)
        check_layout(page,root)
        assert not errors, errors
        print('PASS fa-AF', width, role)
    except Exception:
        print('FAIL', width, role, errors, page.evaluate('window.offlineCalls'))
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixture',type=Path,nargs='?',default=Path('unity/workspace-branding-browser-fixture.mjs'))
    parser.add_argument('--screenshots',type=Path,help='Optional output folder for the six fixture panels')
    options=parser.parse_args()
    shell, fixture, roles = fixtures(options.fixture.resolve())
    if options.screenshots:
        options.screenshots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM_EXECUTABLE_PATH'))
        for width in (1440,360):
            for role, live in roles.items():
                page=browser.new_page(viewport={'width':width,'height':900},has_touch=width<768,is_mobile=width<768)
                try:
                    exercise(page,role,width,shell,fixture,live,options.screenshots)
                finally:
                    page.close()
        browser.close()


if __name__ == '__main__':
    main()
