import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';

const source=readFileSync(new URL('../server/StaffGoogleSignIn.gs',import.meta.url),'utf8');
const core=readFileSync(new URL('../server/MazarProductionCore.gs',import.meta.url),'utf8');

function fixture() {
  const records=new Map();
  const model={browser:'browser-1',role:'department',active:'yes',emailVerified:true,requests:0};
  const page=html=>({html,getContent(){return this.html},setContent(value){this.html=value;return this},setTitle(){return this}});
  const ctx=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>model.properties?.[k] ?? (k.endsWith('_ID')?'test.apps.googleusercontent.com':'test-config')})},
    Session:{getTemporaryActiveUserKey:()=>model.browser,getActiveUser:()=>({getEmail:()=>''})},
    Utilities:{getUuid:randomUUID,DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>createHash('sha256').update(s).digest(),
      base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
    CacheService:{getScriptCache:()=>({put:(k,v)=>records.set(k,v),get:k=>records.get(k),remove:k=>records.delete(k)})},
    HtmlService:{createHtmlOutput:page,createHtmlOutputFromFile:()=>page('<head></head>')},
    UrlFetchApp:{fetch(url,opts){
      model.requests++;
      if(url.endsWith('/token')) {
        assert.equal(opts.payload.code_verifier.length,64);
        assert.equal(opts.payload.redirect_uri,ctx.mzStaffOAuthConfig_().redirect);
      }
      const body=url.endsWith('/token')?{access_token:'stub'}:{email_verified:model.emailVerified,email:'staff@example.test',sub:'google-sub'};
      return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)};
    }},
    check_:(ok,code,message)=>{if(!ok)throw new Error(message)},
    digest_:s=>createHash('sha256').update(s).digest('hex'),config_:()=>({book:'mock'}),
    actor_:(_,email)=>({role:model.role,active:model.active,email}),readDb_:()=>({db:{},indexes:{}}),
    isManager_:u=>u.role==='admin',cleanEmail_:s=>s.toLowerCase(),
    locked_:fn=>fn(),time_:()=>({}),mzThemeOutput_:x=>x
  });
  vm.runInContext(source+core.slice(core.indexOf('function mzRequireStaff_()'),core.indexOf('function mzRequireAdmin_(')),ctx);
  ctx.mazarTaskCenter=()=>ctx.mzRequireStaff_().user.email;
  ctx.mazarStaffTask=ctx.mazarStaffAddTask=ctx.mazarStaffFollow=ctx.mazarTaskCenter;
  const state=()=>ctx.mzStaffOAuthStart_().html.match(/state=([a-f0-9]{64})/)[1];
  const login=s=>ctx.mzStaffOAuthCallback_({state:s,code:'code'}).html.match(/mzStaffSession = "([a-f0-9]{64})"/)[1];
  return {ctx,model,state,login};
}
test('OAuth accepts a verified Gmail session and clears identity after dispatch',()=>{
  const {ctx,state,login,model}=fixture();
  const attempt=state();
  const session=login(attempt);
  assert.equal(ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]),'staff@example.test');
  assert.throws(()=>ctx.mazarTaskCenter());
  assert.throws(()=>login(attempt));
  assert.equal(model.requests,2);
});
test('Staff session denies cross-browser use, revoked staff and non-allowlisted methods',()=>{
  const {ctx,model,state,login}=fixture();
  const session=login(state());
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'restoreFromBackup',[]));
  model.browser='second';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]));
  model.browser='browser-1';
  model.active='no';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]));
  model.active='yes';
  model.role='admin';
  assert.throws(()=>ctx.mazarVerifiedStaffCall(session,'mazarTaskCenter',[]));
});
test('OAuth denies stolen state and unverified email',()=>{
  const {model,state,login}=fixture();
  const attempt=state();
  model.browser='second';
  assert.throws(()=>login(attempt));
  assert.equal(model.requests,0);
  model.browser='browser-1';
  model.emailVerified=false;
  assert.throws(()=>login(attempt));
});

test('Uses the public staff client ID when the property is blank',()=>{
  const {ctx,model,state}=fixture();
  const defaultId='768213397877-8bup0t61e84d6gsnbm0rtqfj6kjbto12.apps.googleusercontent.com';
  model.properties={MZ_STAFF_OAUTH_CLIENT_ID:' ',MZ_STAFF_OAUTH_CLIENT_SECRET:'secret-value-for-test'};
  assert.equal(ctx.mzStaffOAuthConfig_().clientId,defaultId);
  assert.match(state(),/^[a-f0-9]{64}$/);
  assert.ok(ctx.mzStaffOAuthStart_().html.includes(defaultId));
  assert.ok(!ctx.mzStaffOAuthStart_().html.includes('secret-value-for-test'));
  model.properties.MZ_STAFF_OAUTH_CLIENT_ID='override.apps.googleusercontent.com';
  assert.equal(ctx.mzStaffOAuthConfig_().clientId,'override.apps.googleusercontent.com');
  model.properties.MZ_STAFF_OAUTH_CLIENT_SECRET=' ';
  assert.match(ctx.mzStaffOAuthPage_({staffLogin:'1'}).html,/CONFIG-SECRET/);
});
