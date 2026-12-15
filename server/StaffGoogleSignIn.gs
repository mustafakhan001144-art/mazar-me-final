// Limit the explicit Google session to reviewed staff Task Center calls.
let mzVerifiedStaffEmail_ = '';

function mzStaffOAuthConfig_() {
  const properties = PropertiesService.getScriptProperties();
  const clientId = properties.getProperty('MZ_STAFF_OAUTH_CLIENT_ID');
  const clientSecret = properties.getProperty('MZ_STAFF_OAUTH_CLIENT_SECRET');
  check_(clientId && clientSecret, 'setup', 'ورود گوگل برای کارکنان تنظیم نشده است.');
  const redirect = 'https://script.google.com/macros/s/AKfycbx8Z5tKddlcYGvY95b7XoD3j9G54du4VM0lPM42mXcekxEXxw3hVEVzZgifRSGB7QL_gA/exec';
  return {clientId, clientSecret, redirect};
}

function mzStaffOAuthRandom_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function mzStaffOAuthBrowser_() {
  const key = Session.getTemporaryActiveUserKey();
  check_(key, 'access', 'ابتدا با حساب گوگل خود وارد شوید.');
  return digest_(key);
}

function mzStaffOAuthStart_() {
  const {clientId, redirect} = mzStaffOAuthConfig_();
  const state = mzStaffOAuthRandom_();
  const verifier = mzStaffOAuthRandom_();
  const browser = mzStaffOAuthBrowser_();
  CacheService.getScriptCache().put('staff-oauth:' + digest_(state), JSON.stringify({browser, verifier}), 300);
  const challenge = Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, verifier, Utilities.Charset.UTF_8)).replace(/=+$/, '');
  const query = {client_id:clientId, redirect_uri:redirect, response_type:'code',
    scope:'openid email', state, code_challenge:challenge, code_challenge_method:'S256', prompt:'select_account'};
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + Object.entries(query)
    .map(([key,value]) => key + '=' + encodeURIComponent(value)).join('&amp;');
  return HtmlService.createHtmlOutput('<!doctype html><html lang="fa-AF" dir="rtl"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><h1>ورود کارکنان</h1>' +
    '<a target="_top" href="' + url + '">ورود با حساب گوگل</a></html>');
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
  check_(/^[a-f0-9]{64}$/.test(params.state || '') && params.code && !params.error,'access','درخواست ورود نامعتبر است.');
  const browser = mzStaffOAuthBrowser_();
  const cache = CacheService.getScriptCache();
  const key = 'staff-oauth:' + digest_(params.state);
  const verifier = locked_(() => {
    const attempt = JSON.parse(cache.get(key) || 'null');
    check_(attempt && attempt.browser === browser, 'access','نشست ورود پایان یافته است. دوباره وارد شوید.');
    cache.remove(key);
    return attempt.verifier;
  });
  const {clientId, clientSecret, redirect} = mzStaffOAuthConfig_();
  const tokenResponse = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method:'post', followRedirects:false, muteHttpExceptions:true,
    payload:{code:params.code, client_id:clientId, client_secret:clientSecret,
      redirect_uri:redirect, grant_type:'authorization_code', code_verifier:verifier}
  });
  check_(tokenResponse.getResponseCode() === 200, 'access','گوگل ورود را تأیید نکرد.');
  const token = JSON.parse(tokenResponse.getContentText());
  check_(typeof token.access_token === 'string' && token.access_token.length > 0,'access','پاسخ ورود گوگل معتبر نیست.');
  const profileResponse = UrlFetchApp.fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers:{Authorization:'Bearer ' + token.access_token}, followRedirects:false, muteHttpExceptions:true
  });
  check_(profileResponse.getResponseCode() === 200,'access','هویت گوگل تأیید نشد.');
  const profile = JSON.parse(profileResponse.getContentText());
  check_(profile.email_verified === true && typeof profile.email === 'string' && profile.sub,
    'access','ایمیل گوگل تأیید نشده است.');
  const user = mzStaffOAuthActor_(cleanEmail_(profile.email));
  const session = mzStaffOAuthRandom_();
  cache.put('staff-session:' + digest_(session), JSON.stringify({email:user.email,browser}),1800);
  const page = HtmlService.createHtmlOutputFromFile('TaskCenter');
  page.setContent(page.getContent().replace(/<head\b[^>]*>/i,
    tag => tag + '<script>const mzStaffSession = ' + JSON.stringify(session) + ';</script>'));
  return mzThemeOutput_(page).setTitle('مرکز وظایف و پیگیری');
}

function mazarVerifiedStaffCall(session, operation, args) {
  check_(typeof session === 'string' && /^[a-f0-9]{64}$/.test(session) && Array.isArray(args),
    'access','نشست کاری معتبر نیست.');
  const calls = {
    mazarTaskCenter: {run:mazarTaskCenter, count:0},
    mazarStaffTask: {run:mazarStaffTask, count:1},
    mazarStaffAddTask: {run:mazarStaffAddTask, count:1},
    mazarStaffFollow: {run:mazarStaffFollow, count:1}
  };
  check_(Object.prototype.hasOwnProperty.call(calls,operation) && args.length === calls[operation].count,
    'access','درخواست کارکنان مجاز نیست.');
  const login = JSON.parse(CacheService.getScriptCache().get('staff-session:' + digest_(session)) || 'null');
  check_(login && login.browser === mzStaffOAuthBrowser_(), 'access','نشست کاری پایان یافته است. دوباره وارد شوید.');
  try {
    mzVerifiedStaffEmail_ = login.email;
    return calls[operation].run(...args);
  } finally {
    mzVerifiedStaffEmail_ = '';
  }
}
