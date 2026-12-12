"""Load the actual dashboard with delayed optional services and synthetic Google RPC."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1] / 'UnifiedCenter.html').read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--no-sandbox'])
    for mode in ('normal', 'route', 'bootstrap'):
        page = browser.new_page(viewport={'width':390,'height':844})
        page.set_default_timeout(4000)
        errors = []
        pending = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.route('**/*', lambda r: r.fulfill(body=html,content_type='text/html')
                   if r.request.url=='http://localhost/test' else pending.append(r))
        page.add_init_script('window.mode="'+mode+'";'+"""
          const originalTimeout=window.setTimeout;
          window.setTimeout=(fn,ms,...args)=>originalTimeout(fn,[10000,45000].includes(ms)?250:ms,...args);
          window.calls=[];
          window.google={script:{url:{getLocation(cb){if(mode!=='route')cb({parameter:{}})}},
            get run(){return new Proxy({
              withSuccessHandler(cb){this.ok=cb;return this},withFailureHandler(){return this}
            },{get:(t,k)=>t[k]||(()=>{
              calls.push(k);
              if(k==='unifiedCenterBootstrap'&&mode!=='bootstrap')
                t.ok({user:{role:'ADMIN',name:'test'},groups:[],forms:[],dashboard:{_deferred:true},map:{},today:'2026-12-12'});
              if(k==='unifiedCenterDashboardFull')t.ok({sections:{},map:{}});
            })})}}};
        """)
        page.goto('http://localhost/test',wait_until='domcontentloaded')
        if mode!='normal':
            page.get_by_text('کوشش دوباره',exact=True).first.wait_for()
            page.evaluate("window.mode='normal'")
            page.get_by_text('کوشش دوباره',exact=True).first.click()
        page.wait_for_function("calls.includes('mazarGISReadFeatures')")
        assert page.locator('main[data-mz-daily-dashboard]').is_visible()
        assert 'در حال دریافت شاخص‌ها' not in page.locator('#app').inner_text()
        assert pending and not errors, errors
        print(mode,'passed with optional requests still pending')
        for route in pending:
            route.abort()
        page.wait_for_load_state("load")
        page.close()
    browser.close()
