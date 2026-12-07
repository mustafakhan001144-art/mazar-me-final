import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const org = fs.readFileSync(new URL('../server/MazarOrganization.gs', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../OrganizationChart.html', import.meta.url), 'utf8');
const core = fs.readFileSync(new URL('../server/MazarProductionCore.gs', import.meta.url), 'utf8');
const deploy = fs.readFileSync(new URL('../.github/workflows/deploy-apps-script.yml', import.meta.url), 'utf8');
const shell = fs.readFileSync(new URL('../UnifiedCenter.html', import.meta.url), 'utf8');
const clientShell = fs.readFileSync(new URL('../client/UnifiedCenter.html', import.meta.url), 'utf8');

test('organization server module parses and exposes guarded CRUD/evaluation entry points', () => {
  assert.doesNotThrow(() => new vm.Script(org));
  for (const name of ['mazarOrgSetupRegister','mazarOrgGetData','mazarOrgSaveUnit','mazarOrgSavePosition',
    'mazarOrgSaveEmployee','mazarOrgSaveIndicator','mazarOrgApproveIndicatorPolicy',
    'mazarOrgSaveEvaluation','mazarOrgApproveEvaluation','mazarOrgArchiveUnit','mazarOrgSelfCheck']) {
    assert.match(org, new RegExp('function\\s+' + name + '\\s*\\('));
  }
  assert.match(org, /mazarOrgManager_\(ctx\)/);
  assert.match(org, /MZ_ORG_REGISTER_BACKUP/);
  assert.match(org, /ctx\.user && ctx\.user\.active==='yes'/);
  assert.match(org, /allEmployees\.filter\(r=>r\.Org_ID===allowedOrg\)/);
  assert.match(org, /All validation is complete before the first write/);
});

test('supplemental organization registers are additive and contain 12 district entries', () => {
  for (const name of ['MZ_Org_Units','MZ_Org_Positions','MZ_Org_Employees','MZ_Org_Indicators',
    'MZ_Org_Evaluations','MZ_Org_Evaluation_Scores','MZ_Org_Audit']) assert.match(org, new RegExp(name));
  assert.ok(org.includes('for (let n=1;n<=12;n++)'));
  assert.match(org, /awaiting_verification/);
  assert.match(org, /Relationship_Status:r\[0\]==='MZ-MUNI'\?'root':'proposed'/);
  assert.match(org, /MZ-MARKET/);
  assert.match(org, /MZ-URBAN-PLANNING/);
  assert.match(org, /MZ-CLEAN-GREEN/);
});

test('organizational page scripts parse and include interactive and printable workflows', () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x => x[1]);
  assert.ok(scripts.length);
  for (const script of scripts) {
    try { new vm.Script(script); }
    catch (error) { console.error(error.stack); throw error; }
  }
  for (const token of ['چارت تشکیلاتی','کارکنان و بست‌ها','ارزیابی عملکرد','چاپ چارت کامل',
    'mazarOrgGetData','mazarOrgSaveUnit','mazarOrgSaveEmployee','mazarOrgSaveEvaluation',
    'mazarOrgApproveEvaluation','@page{size:A4 landscape']) assert.ok(page.includes(token), token);
  assert.equal(page.includes('{{'), false);
});

test('existing M&E shell links to the separate organizational module without replacing existing navigation', () => {
  assert.doesNotThrow(() => new vm.Script(core));
  assert.equal(shell, clientShell);
  assert.match(shell, /data-org-link/);
  assert.ok(shell.includes('https://script.google.com/macros/s/AKfycbx8Z5tKddlcYGvY95b7XoD3j9G54du4VM0lPM42mXcekxEXxw3hVEVzZgifRSGB7QL_gA/exec?organization=1'));
  assert.equal(shell.includes('window.location.origin+window.location.pathname'), false);
  assert.match(core, /params\.organization === '1'/);
  assert.match(core, /out\('OrganizationChart'/);
  assert.match(deploy, /OrganizationChart\.html/);
  assert.match(deploy, /MazarOrganization/);
  assert.match(deploy, /workflow_dispatch/);
});

 test('progressive 1405 import preserves existing rows and blocks conflicts',()=>{
 const ctx=vm.createContext({});vm.runInContext(org,ctx);
 const plan=vm.runInContext("mazarOrg1405Plan_([{Org_ID:'MZ-MAYOR',Name_Dari:'existing',Parent_ID:'MZ-MUNI',Verification_Status:'verified'}],[])",ctx);
 assert.equal(plan.length,28);assert.equal(plan.find(x=>x.id==='MZ-MAYOR').unitAction,'conflict');
 assert.equal(new Set(plan.map(x=>x.positionId)).size,28);
 assert.equal(plan.filter(x=>x.type==='district').length,12);
 assert.match(org,/Filled_Count:''/);assert.match(org,/makeCopy\('Mazar M&E — 1405 import/);
 for(const token of ['mazarOrg1405Preview','mazarOrg1405Import','employeeProfile','positionProfile','نیازمند تکمیل','بست خالی'])assert.ok(page.includes(token),token);
 });

test('original manifest and progressive responsibility links are present',()=>{const c=vm.createContext({});vm.runInContext(org,c);const qr=vm.runInContext('MZ_ORG_QR_SOURCE_',c);assert.equal(qr.length,18);assert.equal(new Set(qr.map(r=>r[0])).size,18);assert.equal(vm.runInContext('MZ_ORG_LEGAL_DUTIES_.length',c),13);for(const name of ['mazarOrgSetupLinks','mazarOrgSaveLink','mazarOrgProfileLinks','mazarOrgQRManifest'])assert.ok(org.includes('function '+name));for(const name of ['showResponsibilityLinks','responsibilityForm','showQRManifest'])assert.ok(page.includes('function '+name));});
