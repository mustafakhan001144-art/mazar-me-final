// Only the staff RPC dispatcher may set this identity. Owner checks use the
// native Google session independently.
let mzVerifiedStaffEmail_ = '';

const MZ_STAFF_REDIRECT_ = 'https://script.google.com/macros/s/AKfycbx8Z5tKddlcYGvY95b7XoD3j9G54du4VM0lPM42mXcekxEXxw3hVEVzZgifRSGB7QL_gA/exec';
const MZ_STAFF_EXPIRY_ = 1800;
const MZ_STAFF_VIEWS_ = Object.freeze({
  organization:{file:'OrganizationChart',title:'تشکیلات'},
  center: {file:'UnifiedCenter', title:'مرکز عملیات نظارت و ارزیابی', officialPrint:true},
  tasks: {file:'TaskCenter', title:'مرکز وظایف و پیگیری'},
  workflow: {file:'Workflow', title:'گردش‌کار تکمیلی نظارت و ارزیابی', officialPrint:true}
});

function mzStaffIdentityEmail_() {
  return cleanEmail_(mzVerifiedStaffEmail_ || Session.getActiveUser().getEmail());
}

function mzStaffOAuthConfig_() {
  const properties = PropertiesService.getScriptProperties();
  const clientId = String(properties.getProperty('MZ_STAFF_OAUTH_CLIENT_ID') || '').trim();
  const clientSecret = String(properties.getProperty('MZ_STAFF_OAUTH_CLIENT_SECRET') || '').trim();
  mzStaffOAuthCheck_(clientSecret, 'CONFIG-SECRET');
  mzStaffOAuthCheck_(clientId, 'CONFIG-ID');
  mzStaffOAuthCheck_(/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId), 'CLIENT-ID');
  return {clientId, clientSecret, redirect:MZ_STAFF_REDIRECT_};
}

function mzStaffOAuthRandom_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function mzStaffOAuthBrowser_() {
  const key = Session.getTemporaryActiveUserKey();
  mzStaffOAuthCheck_(key, 'BROWSER');
  return digest_(key);
}

function mzStaffDestination_(params = {}) {
  const legacyView = params.organization==='1'?'organization':params.taskCenter === '1' ? 'tasks' : params.workflow === '1' ? 'workflow' : '';
  const pilotView = 'center';
  const requested = String(params.view || legacyView || pilotView);
  const view = Object.prototype.hasOwnProperty.call(MZ_STAFF_VIEWS_, requested) ? requested : 'center';
  const route = {view};
  const fields = view === 'tasks' ? ['task'] : view === 'workflow' ? ['checklist','tab'] : ['open','id','kind','record','staffForm','checklist'];
  for (const field of fields) {
    const value = String(params[field] || '');
    if (/^[A-Za-z0-9_-]{1,100}$/.test(value)) route[field] = value;
  }
  return route;
}

function mzStaffUrl_(params, separator = '&') {
  return MZ_STAFF_REDIRECT_ + '?' + Object.entries(params)
    .map(([key,value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value)).join(separator);
}

function mzStaffHtml_(title, content) {
  return HtmlService.createHtmlOutput('<!doctype html><html lang="fa-AF" dir="rtl"><meta charset="utf-8">' +
    '<meta name="referrer" content="no-referrer"><main><h1>' + title + '</h1>' + content + '</main></html>')
    .addMetaTag('viewport','width=device-width,initial-scale=1').setTitle(title);
}

function mzStaffOAuthStart_(params) {
  const destination = mzStaffDestination_(params);
  const browser = mzStaffOAuthBrowser_();
  const activeEmail = cleanEmail_(Session.getActiveUser().getEmail());
  if (activeEmail && activeEmail !== '(unavailable)') {
    return mzStaffIssueSession_(mzStaffAdmit_(activeEmail), destination, browser);
  }
  const {clientId, redirect} = mzStaffOAuthConfig_();
  const state = mzStaffOAuthRandom_();
  const verifier = mzStaffOAuthRandom_();
  CacheService.getScriptCache().put('staff-oauth:' + digest_(state),
    JSON.stringify({browser, verifier, destination}), 600);
  const challenge = Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, verifier, Utilities.Charset.UTF_8)).replace(/=+$/, '');
  const query = {client_id:clientId, redirect_uri:redirect, response_type:'code',
    scope:'openid email', state, code_challenge:challenge, code_challenge_method:'S256'};
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + Object.entries(query)
    .map(([key,value]) => key + '=' + encodeURIComponent(value)).join('&amp;');
  return mzStaffHtml_('ورود کارکنان',
    '<p>با همان حساب Gmail ثبت‌شده که این پیوند را باز کرده‌اید ادامه دهید.</p>' +
    '<p>اگر مرورگر چند حساب گوگل دارد، پیوند را در پنجرۀ خصوصی تازه با تنها یک حساب Gmail باز کنید.</p>' +
    '<a target="_top" rel="noreferrer" href="' + url + '">ادامه با حساب گوگل</a>');
}

function mzStaffOAuthActor_(email) {
  const config = config_();
  const {db} = readDb_(config.book,['users']);
  const user = actor_(db,email,config.domain);
  mzStaffOAuthCheckRole_(user);
  return user;
}

function mzStaffOAuthCheckRole_(user) {
  check_(user.active === 'yes' && ['expert','department'].includes(user.role) && !isManager_(user),
    'access', 'این ورود برای حساب‌های کارشناس و اداره فعال است.');
}

function mzStaffOAuthCallback_(params) {
  mzStaffOAuthCheck_(!params.error, mzStaffGoogleError_(params.error, 'CONSENT'));
  mzStaffOAuthCheck_(/^[a-f0-9]{64}$/.test(params.state || '') &&
    typeof params.code === 'string' && params.code.length > 0 && params.code.length <= 4096, 'CALLBACK');
  const browser = mzStaffOAuthBrowser_();
  const cache = CacheService.getScriptCache();
  const stateKey = 'staff-oauth:' + digest_(params.state);
  const attempt = locked_(() => {
    const saved = JSON.parse(cache.get(stateKey) || 'null');
    mzStaffOAuthCheck_(saved, 'STATE-EXPIRED');
    mzStaffOAuthCheck_(saved.browser === browser, 'STATE-ACCOUNT');
    cache.remove(stateKey);
    return saved;
  });
  const {clientId, clientSecret, redirect} = mzStaffOAuthConfig_();
  const token = mzStaffGoogleJson_('https://oauth2.googleapis.com/token', {
    method:'post',
    payload:{code:params.code, client_id:clientId, client_secret:clientSecret, redirect_uri:redirect,
      grant_type:'authorization_code', code_verifier:attempt.verifier}
  }, 'EXCHANGE');
  mzStaffOAuthCheck_(typeof token?.access_token === 'string' && token.access_token, 'EXCHANGE');
  const profile = mzStaffGoogleJson_('https://openidconnect.googleapis.com/v1/userinfo', {
    headers:{Authorization:'Bearer ' + token.access_token}
  }, 'PROFILE');
  mzStaffOAuthCheck_(profile?.email_verified === true && typeof profile.email === 'string' && profile.sub,
    'PROFILE-UNVERIFIED');
  const user = mzStaffAdmit_(cleanEmail_(profile.email));
  return mzStaffIssueSession_(user, mzStaffDestination_(attempt.destination || {view:'tasks'}), browser);
}

function mzStaffAdmit_(email) {
  try {
    return mzStaffOAuthActor_(email);
  } catch (error) {
    if (error.code === 'access') mzStaffOAuthCheck_(false,'STAFF');
    throw error;
  }
}

function mzStaffIssueSession_(user, destination, browser) {
  const session = mzStaffOAuthRandom_();
  const page = mzStaffRenderView_(destination, session);
  CacheService.getScriptCache().put('staff-session:' + digest_(session),
    JSON.stringify({email:user.email,browser}), MZ_STAFF_EXPIRY_);
  return page;
}

function mzStaffGoogleError_(error, fallback) {
  switch (error) {
    case 'org_internal': return 'GOOGLE-INTERNAL';
    case 'access_denied': return 'GOOGLE-DENIED';
    case 'invalid_client':
    case 'unauthorized_client': return 'CLIENT';
    case 'redirect_uri_mismatch': return 'REDIRECT';
    case 'invalid_grant': return 'CODE-EXPIRED';
    case 'temporarily_unavailable':
    case 'server_error': return 'GOOGLE-SERVICE';
    default: return fallback;
  }
}

function mzStaffGoogleJson_(url, options, failure) {
  let response;
  try {
    response = UrlFetchApp.fetch(url, {...options,followRedirects:false,muteHttpExceptions:true});
  } catch (_) {
    mzStaffOAuthCheck_(false,'GOOGLE-SERVICE');
  }
  const status = response.getResponseCode();
  let body;
  try { body = JSON.parse(response.getContentText()); } catch (_) {
    mzStaffOAuthCheck_(false, status >= 500 ? 'GOOGLE-SERVICE' : failure);
  }
  mzStaffOAuthCheck_(status === 200, status >= 500 ? 'GOOGLE-SERVICE' : mzStaffGoogleError_(body?.error, failure));
  return body;
}

function mzStaffOAuthCheck_(condition, code) {
  if (!condition) throw Object.assign(new Error('Staff sign-in ' + code), {staffOAuthCode:code});
}

function mzStaffOAuthPage_(params) {
  const start = params.staffLogin === '1';
  try {
    return start ? mzStaffOAuthStart_(params) : mzStaffOAuthCallback_(params);
  } catch (error) {
    const messages = {
      'CONFIG-ID':'مقدار MZ_STAFF_OAUTH_CLIENT_ID در Script properties خالی است.',
      'CONFIG-SECRET':'مقدار MZ_STAFF_OAUTH_CLIENT_SECRET در Script properties خالی است.',
      'CLIENT-ID':'شناسه OAuth در Apps Script معتبر نیست.',
      BROWSER:'ابتدا با حساب گوگل ثبت‌شده وارد شوید و این پیوند را دوباره باز کنید.',
      'GOOGLE-INTERNAL':'در Google Auth Platform، حالت Internal حساب‌های خارج از سازمان را نمی‌پذیرد.',
      'GOOGLE-DENIED':'مجوز ورود در گوگل تأیید نشد. تنظیمات Audience و حساب آزمایشی را بررسی کنید.',
      'GOOGLE-SERVICE':'ارتباط با گوگل موفق نشد. لطفاً دوباره کوشش کنید.',
      CONSENT:'ورود در گوگل کامل نشد.',
      CALLBACK:'درخواست ورود معتبر نیست.',
      'STATE-EXPIRED':'این درخواست ورود قبلاً استفاده شده یا منقضی شده است.',
      'STATE-ACCOUNT':'حساب فعال مرورگر تغییر کرده است. ورود را با همان حساب در یک پنجرۀ خصوصی شروع کنید.',
      CLIENT:'گوگل مشخصات برنامه را تأیید نکرد. مطابقت شناسه و رمز OAuth را بررسی کنید.',
      REDIRECT:'آدرس بازگشت در تنظیمات OAuth مطابقت ندارد.',
      'CODE-EXPIRED':'کد ورود گوگل دیگر معتبر نیست.',
      EXCHANGE:'گوگل کد ورود را تأیید نکرد.',
      PROFILE:'گرفتن هویت از گوگل ممکن نشد.',
      'PROFILE-UNVERIFIED':'ایمیل حساب گوگل تأیید نشده است.',
      STAFF:'حساب فعال گوگل در فهرست کارکنان با صلاحیت کارشناس یا اداره نیست. پیوند را در پنجرۀ خصوصی با Gmail ثبت‌شده باز کنید.'
    };
    const code = Object.prototype.hasOwnProperty.call(messages,error.staffOAuthCode) ?
      error.staffOAuthCode : (start ? 'START-SERVICE' : 'CALLBACK-SERVICE');
    // Never log the provider body, callback parameters, email, or tokens.
    console.warn('Staff sign-in status: ' + code);
    const message = messages[code] || 'ورود کامل نشد. کد زیر را به مدیر سیستم بدهید.';
    const restart = mzStaffUrl_({staffLogin:'1', ...mzStaffDestination_(params)}, '&amp;');
    const home = code === 'STAFF' ?
      '<p><a target="_top" rel="noreferrer" href="' + MZ_STAFF_REDIRECT_ + '">صفحۀ اصلی عملیات</a></p>' : '';
    return mzStaffHtml_('ورود کارکنان','<p>' + message + '</p><p dir="ltr">' + code +
      '</p><a target="_top" rel="noreferrer" href="' + restart + '">شروع دوبارۀ ورود</a>' + home);
  }
}

// Return null for legacy pages, public forms and the existing owner route.
function mzStaffRoute_(params) {
  if (params.staffLogin === '1' || (params.state && (params.code || params.error))) return mzStaffOAuthPage_(params);
  if (params.staffView === '1') return mzStaffRenderView_(mzStaffDestination_(params), '');
  if ((params.card==='1'&&params.kind&&params.id)||params.mode==='public'||params.public==='1'||params.citizen==='1'||params.districtIntake) return null;
  const email = cleanEmail_(Session.getActiveUser().getEmail());
  if (!email || email === '(unavailable)') {
    return mzStaffOAuthPage_({...mzStaffDestination_(params),staffLogin:'1'});
  }
  return null;
}

function mzStaffRenderView_(destination, session) {
  const config = JSON.stringify({base:MZ_STAFF_REDIRECT_, params:destination, session})
    .replace(/</g, '\\u003c');
  const adapter = HtmlService.createHtmlOutputFromFile('StaffSession').getContent();
  const marker = '<script data-mz-staff-session>';
  check_(adapter.includes(marker), 'setup', 'نشست کارکنان آماده نیست.');
  const client = adapter.replace(marker, () => marker + 'window.MZStaffSessionConfig = ' + config + ';\n');
  return asiShell_('<meta name="referrer" content="no-referrer">'+client);
}

function mzStaffSessionKey_(session) {
  check_(typeof session === 'string' && /^[a-f0-9]{64}$/.test(session), 'access', 'STAFF-SESSION');
  return 'staff-session:' + digest_(session);
}

function mzStaffReadSession_(session) {
  const key = mzStaffSessionKey_(session);
  const login = JSON.parse(CacheService.getScriptCache().get(key) || 'null');
  const activeKey = Session.getTemporaryActiveUserKey();
  check_(login && activeKey && login.browser === digest_(activeKey), 'access', 'STAFF-SESSION');
  return login;
}

function mazarStaffSignOut(session) {
  mzStaffReadSession_(session);
  CacheService.getScriptCache().remove(mzStaffSessionKey_(session));
  return {ok:true};
}

function mzStaffCreateRecord_(command) {
  check_(command?.action === 'save' && UC_KINDS_.includes(command.kind) && !command.id,
    'input', 'درخواست ثبت معتبر نیست.');
  return unifiedCenterCreate(command);
}

function mazarVerifiedStaffCall(session, operation, args) {
  check_(typeof operation === 'string' && Array.isArray(args), 'access', 'درخواست کارکنان مجاز نیست.');
  const operations = {
    asiModule:[1,name=>asiModule(name)],
    mazarGISReadFeatures:[0,(...args)=>mazarGISReadFeatures(...args)],
    mazarGISSaveFeature:[1,(...args)=>mazarGISSaveFeature(...args)],
    mazarOrgGetData:[0,(...args)=>mazarOrgGetData(...args)],
    mazarOrgProfileLinks:[3,(...args)=>mazarOrgProfileLinks(...args)],
    mazarOrgEvaluationReferences:[1,(...args)=>mazarOrgEvaluationReferences(...args)],
    mazarOrgEvaluationCorrections:[1,(...args)=>mazarOrgEvaluationCorrections(...args)],
    mazarOrgSaveEvaluation:[1,(...args)=>mazarOrgSaveEvaluation(...args)],
    mazarOrgResponsibilityTemplate:[1,(...args)=>mazarOrgResponsibilityTemplate(...args)],
    mazarOrgSubmitResponsibilityForm:[1,(...args)=>mazarOrgSubmitResponsibilityForm(...args)],
    mazarEvalSettings:[0,(...args)=>mazarEvalSettings(...args)],
    mazarEvalCreateRequest:[1,(...args)=>mazarEvalCreateRequest(...args)],
    mazarDepartmentDossier:[1,(...args)=>mazarDepartmentDossier(...args)],
    unifiedCenterBootstrap: [0, () => unifiedCenterBootstrap()],
    unityDistrictBoard: [0, () => unityDistrictBoard()],
    unityDistrictRecords: [2, (key,kind) => unityDistrictRecords(key,kind)],
    unityRpc: [1, request => unityRpc(request)],
    unifiedCenterDashboardFull: [0, () => { const ctx=ucContext_(); return unityAttachCoverage_(ucDashboard_(ctx),ctx); }],
    unifiedCenterRecords: [3, (kind, query, limit) => unifiedCenterRecords(kind,query,limit)],
    unifiedCenterSearch: [1, query => unifiedCenterSearch(query)],
    unifiedCenterDossier: [2, (kind,id) => unifiedCenterDossier(kind,id)],
    unifiedCenterFile: [1, id => unifiedCenterFile(id)],
    unifiedCenterQr: [2, (kind,id) => unifiedCenterQr(kind,id)],
    unifiedCenterCreate: [1, mzStaffCreateRecord_],
    unifiedCenterUpdate: [1, () => check_(false, 'access', 'کارکنان فقط صلاحیت ثبت جدید را دارند؛ تغییر ثبت موجود به آمر محدود است.')],
    unifiedCenterAction: [1, command => {
      check_(command?.action === 'submit', 'access', 'این اقدام به آمر سیستم محدود است.');
      return unifiedCenterAction(command);
    }],
    mazarProjectHistory: [1, id => mazarProjectHistory(id)],
    mazarGISRelatedRecords: [2, (kind,id) => mazarGISRelatedRecords(kind,id)],
    workflowHubBootstrap: [0, () => workflowHubBootstrap()],
    workflowHubAuthorityDossier: [1, id => workflowHubAuthorityDossier(id)],
    workflowHubChecklistDossier: [1, serial => workflowHubChecklistDossier(serial)],
    workflowHubCreateFieldForm: [1, input => workflowHubCreateFieldForm(input)],
    workflowHubSubmitFieldForm: [1, input => workflowHubSubmitFieldForm(input)],
    mazarStaffBootstrap: [0, () => mazarStaffBootstrap()],
    mazarStaffPrepare: [1, input => mazarStaffPrepare(input)],
    unityFormOutput: [2,(serial,format)=>unityFormOutput(serial,format)],
    mazarStaffForm: [1, serial => mazarStaffForm(serial)],
    mazarStaffSubmit: [1, input => mazarStaffSubmit(input)],
    mazarTaskCenter: [0, () => mazarTaskCenter()],
    mazarStaffTask: [1, id => mazarStaffTask(id)],
    mazarStaffAddTask: [1, input => mazarStaffAddTask(input)],
    mazarStaffFollow: [1, input => mazarStaffFollow(input)]
  };
  check_(Object.prototype.hasOwnProperty.call(operations,operation) && args.length === operations[operation][0],
    'access','درخواست کارکنان مجاز نیست.');
  const login = mzStaffReadSession_(session);
  try {
    mzVerifiedStaffEmail_ = login.email;
    try {
      mzRequireStaff_();
    } catch (error) {
      if (error.code !== 'access') throw error;
      CacheService.getScriptCache().remove(mzStaffSessionKey_(session));
      check_(false,'access','STAFF-SESSION');
    }
    return operations[operation][1](...args);
  } finally {
    mzVerifiedStaffEmail_ = '';
  }
}
