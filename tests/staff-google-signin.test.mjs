import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {patchCanonical, patchClient, patchCore} from '../scripts/overlay-staff-release.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const source=read('../server/StaffGoogleSignIn.gs');
const core=read('../server/MazarProductionCore.gs');
const adapter=read('../StaffSession.html');

function fixture() {
  const records=new Map();
  const model={browser:'browser-1',active:'yes',role:'department',emailVerified:true,requests:0,email:''};
  const calls=[],logs=[];
  const page=html=>({html,getContent(){return this.html},setContent(value){this.html=value;return this},
    addMetaTag(){return this},setTitle(){return this}});
  const ctx=vm.createContext({
    console:{warn:message=>logs.push(message)},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>model.properties?.[k] ?? (k.endsWith('_ID')?'test.apps.googleusercontent.com':'mock-secret')})},
    Session:{getTemporaryActiveUserKey:()=>model.browser,getActiveUser:()=>({getEmail:()=>model.email})},
    Utilities:{getUuid:randomUUID,DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>createHash('sha256').update(s).digest(),
      base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
    CacheService:{getScriptCache:()=>({put:(k,v)=>records.set(k,v),get:k=>records.get(k),remove:k=>records.delete(k)})},
    HtmlService:{createHtmlOutput:page,createHtmlOutputFromFile:name=>name==='StaffSession' ? page(adapter) :
      page('<html><head><script src="https://example.test/cdn.js"></script></head><body>'+name+'</body></html>')},
    UrlFetchApp:{fetch(url,opts){
      model.requests++;
      assert.equal(opts.followRedirects,false);
      const stage=url.endsWith('/token')?'token':'profile';
      if(stage==='token') {
        assert.equal(opts.payload.code_verifier.length,64);
        assert.equal(opts.payload.redirect_uri,ctx.mzStaffOAuthConfig_().redirect);
      }
      const body=model[stage+'Body'] ?? (stage==='token'?{access_token:'test-token'}:
        {email_verified:model.emailVerified,email:'staff@example.test',sub:'google-sub'});
      return {getResponseCode:()=>model[stage+'Status'] ?? 200,
        getContentText:()=>typeof body==='string'?body:JSON.stringify(body)};
    }},
    check_:(ok,code,message)=>{if(!ok)throw Object.assign(Error(message),{code})},
    digest_:s=>createHash('sha256').update(s).digest('hex'),config_:()=>({book:'mock'}),
    actor_:(_,email)=>({role:model.role,active:model.active,email}),readDb_:()=>({db:{},indexes:{}}),
    isManager_:u=>u.role==='admin',cleanEmail_:s=>String(s||'').trim().toLowerCase(),
    locked_:fn=>fn(),time_:()=>({}),mzThemeOutput_:x=>x,mzOfficialPrintWrapOutput_:x=>x,
    UC_KINDS_:['projects']
  });
  vm.runInContext(source+core.slice(core.indexOf('function mzRequireStaff_()'),core.indexOf('function mzRequireAdmin_(')),ctx);
  ctx.mazarTaskCenter=()=>ctx.mzRequireStaff_().user.email;
  ctx.unifiedCenterBootstrap=ctx.mazarTaskCenter;
  ctx.workflowHubBootstrap=ctx.mazarTaskCenter;
  ctx.unifiedCenterCreate=input=>{calls.push(['create',input,ctx.mzRequireStaff_().user.email]);return 'created'};
  ctx.unifiedCenterAction=command=>{calls.push(['action',command,ctx.mzRequireStaff_().user.email]);return 'submitted'};
  const state=params=>ctx.mzStaffOAuthStart_(params).html.match(/state=([a-f0-9]{64})/)[1];
  const callback=s=>ctx.mzStaffOAuthCallback_({state:s,code:'test-code'}).html;
  const login=s=>callback(s).match(/"session":"([a-f0-9]{64})"/)[1];
  return {ctx,model,state,callback,login,calls,records,logs};
}

test('Verified Gmail can reach existing staff views and dispatch only in its scoped identity',()=>{
  const {ctx,state,callback,model}=fixture();
  const attempt=state({taskCenter:'1',task:'TASK-1',admin:'true'});
  const html=callback(attempt);
  const session=html.match(/"session":"([a-f0-9]{64})"/)[1];
  assert.match(html,/"view":"tasks","task":"TASK-1"/);
  assert.doesNotMatch(html,/example\.test|test-token|test-code|"admin"/);
  for(const operation of ['mazarTaskCenter','unifiedCenterBootstrap','workflowHubBootstrap']) {
    assert.equal(ctx.mazarVerifiedStaffCall(session,operation,[]),'staff@example.test');
  }
  assert.throws(()=>ctx.mazarTaskCenter());
  assert.throws(()=>callback(attempt),/STATE-EXPIRED/);
  assert.equal(model.requests,2);
});

test('Verified staff can add records and submit eligible entries through the existing workflow',()=>{
  const {ctx,login,state,calls}=fixture();
  const session=login(state());
  const input={action:'save',kind:'projects',data:{name:'Test'}};
  const edit={...input,id:'PROJECT-1',rev:1};
  assert.equal(ctx.mazarVerifiedStaffCall(session,'unifiedCenterCreate',[input]),'created');
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'unifiedCenterUpdate',[edit]),/صلاحیت ثبت جدید/);
  assert.equal(ctx.mazarVerifiedStaffCall(session,'unifiedCenterAction',[{action:'submit',kind:'projects',id:'PROJECT-1'}]),'submitted');
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'unifiedCenterCreate',[edit]));
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'unifiedCenterUpdate',[{...edit,action:'backupDatabase'}]));
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'unifiedCenterUpdate',[{...edit,kind:'staffReviews'}]));
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'unifiedCenterAction',[{action:'archive'}]));
  assert.equal(calls.length,2);
  assert.ok(calls.every(row=>row[2]==='staff@example.test'));
  assert.throws(()=>ctx.mazarTaskCenter());
});

test('Session binding, sign-out and roster revocation deny staff access',()=>{
  const {ctx,model,state,login,records}=fixture();
  let session=login(state());
  for(const operation of ['restoreFromBackup','mazarTaskCenterAssign','__proto__','constructor','mzStaffOAuthConfig_']) {
    assert.throws(()=>ctx.mazarVerifiedStaffCall(session,operation,[]));
  }
  model.browser='second';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),/STAFF-SESSION/);
  assert.throws(()=>ctx.mazarStaffSignOut(session),/STAFF-SESSION/);
  model.browser='browser-1';
  assert.equal(ctx.mazarStaffSignOut(session).ok,true);
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),/STAFF-SESSION/);
  session=login(state());
  model.active='no';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),/STAFF-SESSION/);
  model.active='yes';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),/STAFF-SESSION/);
  session=login(state());
  records.clear();
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),/STAFF-SESSION/);
  model.role='admin';
  assert.throws(()=>login(state()),/STAFF/);
});

test('OAuth distinguishes a changed account from consumed state and rejects unverified email',()=>{
  const {ctx,model,state,login}=fixture();
  const attempt=state();
  model.browser='second';
  assert.throws(()=>login(attempt),/STATE-ACCOUNT/);
  assert.equal(model.requests,0);
  model.browser='browser-1';
  model.emailVerified=false;
  assert.throws(()=>login(attempt),/PROFILE-UNVERIFIED/);
  assert.match(ctx.mzStaffOAuthPage_({state:attempt,code:'test-code'}).html,/STATE-EXPIRED/);
});

test('Google OAuth errors give a retry and a safe diagnosis',()=>{
  const {ctx,model,state,logs}=fixture();
  for (const [google,status,expected] of [
    ['invalid_client',401,'CLIENT'],['redirect_uri_mismatch',400,'REDIRECT'],['invalid_grant',400,'CODE-EXPIRED'],
    ['server_error',503,'GOOGLE-SERVICE']
  ]) {
    model.tokenStatus=status;
    model.tokenBody={error:google,error_description:'private provider details'};
    const html=ctx.mzStaffOAuthPage_({state:state(),code:'private OAuth code'}).html;
    assert.ok(html.includes('>'+expected+'<'));
    assert.match(html,/staffLogin=1/);
    assert.doesNotMatch(html,/private provider details|private OAuth code/);
    assert.equal(logs.at(-1),'Staff sign-in status: '+expected);
  }
  for(const [error,code] of [['org_internal','GOOGLE-INTERNAL'],['access_denied','GOOGLE-DENIED']]) {
    assert.match(ctx.mzStaffOAuthPage_({state:state(),error}).html,new RegExp(code));
  }
  model.tokenStatus=200;
  model.tokenBody='invalid JSON';
  assert.match(ctx.mzStaffOAuthPage_({state:state(),code:'test-code'}).html,/>EXCHANGE</);
});

test('Normal staff entry and retry retain destinations and keep the native and public routes',()=>{
  const {ctx,model,state,callback}=fixture();
  model.properties={MZ_STAFF_OAUTH_CLIENT_ID:' ',MZ_STAFF_OAUTH_CLIENT_SECRET:' '};
  assert.match(ctx.mzStaffRoute_({taskCenter:'1',task:'TASK-2'}).html,/CONFIG-SECRET/);
  assert.match(ctx.mzStaffRoute_({workflow:'1',tab:'field'}).html,/view=workflow.*tab=field/);
  model.properties.MZ_STAFF_OAUTH_CLIENT_SECRET='secret-value-for-test';
  assert.match(ctx.mzStaffRoute_({}).html,/>CONFIG-ID</);
  model.properties.MZ_STAFF_OAUTH_CLIENT_ID='active-test.apps.googleusercontent.com';
  assert.equal(ctx.mzStaffOAuthConfig_().clientId,'active-test.apps.googleusercontent.com');
  const html=ctx.mzStaffRoute_({}).html;
  assert.match(callback(html.match(/state=([a-f0-9]{64})/)[1]),/"view":"center"/);
  assert.match(callback(state({staffLogin:'1'})),/"view":"tasks"/);
  for(const params of [{card:'1'},{public:'1'},{districtIntake:'N1'},{organization:'1'},{index:'1'}]) {
    assert.equal(ctx.mzStaffRoute_(params),null);
  }
  model.email='admin@example.test';
  assert.equal(ctx.mzStaffRoute_({}),null);
  assert.equal(ctx.mzStaffRoute_({taskCenter:'1'}),null);
  assert.match(ctx.mzStaffRoute_({staffView:'1',view:'workflow',checklist:'FORM-33'}).html,/"checklist":"FORM-33"/);
});

test('An active registered Google identity opens the staff view without a second sign-in',()=>{
  const {ctx,model}=fixture();
  model.email='staff@example.test';
  model.properties={MZ_STAFF_OAUTH_CLIENT_ID:'', MZ_STAFF_OAUTH_CLIENT_SECRET:''};
  const html=ctx.mzStaffRoute_({staffLogin:'1',view:'center',open:'projects',id:'P-10'}).html;
  assert.match(html,/"view":"center","open":"projects","id":"P-10"/);
  assert.doesNotMatch(html,/o\/oauth2|CONFIG-SECRET/);
  const session=html.match(/"session":"([a-f0-9]{64})"/)[1];
  assert.equal(ctx.mazarVerifiedStaffCall(session,'unifiedCenterBootstrap',[]),'staff@example.test');
  assert.equal(model.requests,0);
});

test('Staff entry refuses native admin and inactive accounts without creating a session',()=>{
  const {ctx,model,records}=fixture();
  model.email='admin@example.test';
  model.role='admin';
  const admin=ctx.mzStaffRoute_({staffLogin:'1',view:'center'}).html;
  assert.match(admin,/>STAFF</);
  assert.match(admin,/صفحۀ اصلی عملیات/);
  assert.doesNotMatch(admin,/"session":/);
  model.role='department';
  model.active='no';
  assert.match(ctx.mzStaffRoute_({staffLogin:'1'}).html,/>STAFF</);
  assert.equal(records.size,0);
});

test('The OAuth fallback uses the canonical callback and leaves account selection to Google',()=>{
  const {ctx}=fixture();
  const html=ctx.mzStaffRoute_({staffLogin:'1',view:'center'}).html;
  assert.match(html,/o\/oauth2\/v2\/auth/);
  assert.match(html,/redirect_uri=https%3A%2F%2Fscript\.google\.com%2Fmacros%2Fs%2F/);
  assert.match(html,/تنها یک حساب Gmail/);
  assert.doesNotMatch(html,/prompt=select_account|authuser=|\/macros\/u\//);
});

function client(storage,incoming,failures=[],blocked=false) {
  const calls=[],replacements=[];
  const node=()=>({children:[],append(...children){this.children.push(...children)},
    appendChild(child){this.append(child)},replaceChildren(...children){this.children=children},
    prepend(child){this.children.unshift(child)},setAttribute(){},remove(){},
    addEventListener(_name,callback){this.click=callback}});
  const document={createElement:node,body:node(),currentScript:node(),addEventListener(_,fn){fn()}};
  let success,failure;
  const google={script:{history:{replace(...args){replacements.push(args)}},run:{
    withSuccessHandler(fn){success=fn;return this},withFailureHandler(fn){failure=fn;return this},
    mazarVerifiedStaffCall(...args){calls.push(args);if(failures.length)failure(Error(failures.shift()));else success('ok')},
    mazarStaffSignOut(token){calls.push(['signout',token])}
  }}};
  const sessionStorage={setItem(key,value){if(blocked)throw Error('blocked');storage.set(key,value)},
    getItem:key=>storage.get(key),removeItem:key=>storage.delete(key)};
  const config={base:'https://script.google.com/macros/s/DEPLOYMENT/exec',params:{view:'center',id:'P-10'},session:incoming};
  const window={google,MZStaffSessionConfig:config};
  vm.runInContext(adapter.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1],
    vm.createContext({window,document,google,sessionStorage,URLSearchParams}));
  return {api:window.MZStaffSession,replacements,calls,document};
}

test('Browser keeps sessions out of the URL and restores them after navigation',async()=>{
  const storage=new Map();
  const token='a'.repeat(64);
  const first=client(storage,token);
  assert.equal(first.replacements.length,1);
  assert.equal(first.replacements[0][1].staffView,'1');
  assert.equal(first.replacements[0][1].id,'P-10');
  assert.doesNotMatch(JSON.stringify(first.replacements),new RegExp(token));
  assert.equal(await first.api.call('mazarTaskCenter',[]),'ok');
  const refreshed=client(storage,'');
  assert.equal(await refreshed.api.call('unifiedCenterRecords',['projects','',150]),'ok');
  assert.equal(refreshed.calls[0][0],token);
  assert.doesNotMatch(refreshed.document.body.children[0].children[0].href,new RegExp(token));
  const nav=refreshed.document.body.children[0];
  nav.children.at(-1).click();
  assert.deepEqual(refreshed.calls.at(-1),['signout',token]);
  await assert.rejects(refreshed.api.call('mazarTaskCenter',[]));
  assert.equal(storage.size,0);
});

test('Browser expiration clears the token and storage failure never falls back to native calls',async()=>{
  const storage=new Map();
  const token='a'.repeat(64);
  const expired=client(storage,token,['Exception: STAFF-SESSION']);
  await assert.rejects(expired.api.call('mazarTaskCenter',[]));
  assert.equal(storage.size,0);
  await assert.rejects(expired.api.call('mazarTaskCenter',[]));
  assert.equal(expired.calls.length,1);
  const blocked=client(storage,token,[],true);
  assert.equal(await blocked.api.call('mazarTaskCenter',[]),'ok');
  assert.equal(storage.size,0);
  const refresh=client(storage,'');
  await assert.rejects(refresh.api.call('mazarTaskCenter',[]));
  assert.equal(refresh.calls.length,0);
});

test('Production overlay updates only verified identity entry points and rejects an unfamiliar layout',()=>{
  const center="function ucContext_(keys) {\n  const email = cleanEmail_(Session.getActiveUser().getEmail() || '');\n  const user = actor_(loaded.db, email, config.domain);\n}";
  const code="function execute_(config, input) {\n  const email = cleanEmail_(Session.getActiveUser().getEmail());\n}\nfunction requireOwner_(config) { return config.owner; }";
  const updated=patchCanonical(code,center);
  assert.match(updated.code,/input\?\.action === 'save'/);
  assert.match(updated.code,/function requireOwner_\(config\) \{ return config\.owner; \}/);
  assert.match(updated.center,/if \(mzVerifiedStaffEmail_\) mzStaffOAuthCheckRole_\(user\)/);
  assert.throws(()=>patchCanonical(code,center.replace('loaded.db','otherDb')),/ucContext_ role check/);
  const compact='const call=(n,...a)=>new Promise((a,b)=>null);const r=(n,a)=>new Promise((n,a)=>{if(!(window.google&&google.script&&google.script.run))return});google.script.url.getLocation(()=>{});';
  assert.match(patchClient('Workflow.html',compact),/window\.MZStaffSession\.call\(n,a === undefined/);
  assert.throws(()=>patchClient('Workflow.html',compact.replace('const call','let call')),/main RPC/);
  const routed = patchCore(core);
  assert.match(routed,/const staffPage = mzStaffRoute_\(params\);/);
  assert.equal(routed.slice(routed.indexOf('function mzRequireAdmin_('),routed.indexOf('function doGet(')),
    core.slice(core.indexOf('function mzRequireAdmin_('),core.indexOf('function doGet(')));
});
