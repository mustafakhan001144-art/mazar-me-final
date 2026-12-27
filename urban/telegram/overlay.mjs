import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
const dir=process.argv[2];
const file=join(dir,'MazarUrbanUI.html'), backend=join(dir,'MazarUrban.js');
let html=readFileSync(file,'utf8'),js=readFileSync(backend,'utf8');
if(!html.includes('MZ_OPERATIONS_AGENT_LINK_V1')||!js.includes('function muAgentRpc_'))throw Error('Missing production prerequisites');
if(!js.includes('function mzTelegramSetup158('))js+='\n'+mzTelegramSetup158.toString()+'\n';
if(!html.includes('function mzConnect158(')){
 const anchor='  today.prepend(box);\n  // MZ_OPERATIONS_AGENT_LINK_V1';
 if(html.split(anchor).length!==2)throw Error('Ambiguous manager panel');
 html=html.replace(anchor,()=>mzConnect158.toString()+'\n  mzConnect158(box,T);\n'+anchor);
}
new Script(js);
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
writeFileSync(file,html);writeFileSync(backend,js);

function mzTelegramSetup158(value){
 try{
  const c=unContext_();
  if(!c.admin||!unAdmin_(c.user)||!mzRadarAdmin_(c))return 'access';
  const key='TELEGRAM_BOT_TOKEN',p=PropertiesService.getScriptProperties();
  const token=value===null?p.getProperty(key):value;
  if(value===null&&!token)return 'empty';
  if(typeof token!=='string'||!/^\d{5,16}:[a-zA-Z0-9_-]{25,100}$/.test(token))return 'invalid';
  const r=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/getMe',{followRedirects:false,muteHttpExceptions:true});
  if([401,404].includes(r.getResponseCode()))return 'invalid';
  if(r.getResponseCode()!==200)return 'failed';
  const info=JSON.parse(r.getContentText());
  if(info.ok!==true||info.result?.is_bot!==true||info.result.username!=='MazarME_OperationsBot'||String(info.result.id)!==token.split(':')[0])return 'wrong';
  if(value!==null)p.setProperty(key,token);
  return p.getProperty(key)===token?'verified':'failed';
 }catch(_){return 'failed'}
}

function mzConnect158(box,T){
 const d=document.createElement('details');
 d.style.cssText='margin-top:10px;overflow-wrap:anywhere';
 d.innerHTML='<summary style="cursor:pointer;padding:7px"></summary><p dir="ltr">@MazarME_OperationsBot</p><input type="password" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="118" style="box-sizing:border-box;width:100%"><button type="button"></button><div role="status"></div>';
 const [title,,field,button,status]=d.children;
 title.textContent=T('اتصال تلگرام','د ټیلیګرام نښلول','Connect Telegram');
 field.placeholder=T('توکن ربات را این‌جا وارد کنید','د بوټ ټوکن دلته ولیکئ','Paste bot token here');
 field.setAttribute('aria-label',field.placeholder);
 button.textContent=T('بررسی و ذخیره','وګورئ او ثبت کړئ','Verify and save');
 const messages={
  verified:T('توکن تأیید و ذخیره شد. ارسال پیام هنوز فعال نیست.','ټوکن ثبت شو. پیغامونه لا فعال نه دي.','Token verified and saved. Messaging is still off.'),
  empty:T('توکن هنوز ثبت نشده است.','ټوکن نه دی ثبت شوی.','No saved token.'),
  invalid:T('توکن معتبر نیست.','ټوکن ناسم دی.','Invalid token.'),
  wrong:T('توکن مربوط به این ربات نیست.','دا د دې بوټ ټوکن نه دی.','Token belongs to another bot.'),
  access:T('صلاحیت ندارید.','اجازه نه لرئ.','Access denied.'),
  failed:T('تأیید نشد. دوباره کوشش کنید.','بیا هڅه وکړئ.','Verification failed. Try again.')
 };
 function run(v){
  if(button.disabled)return;
  field.value='';button.disabled=field.disabled=true;
  status.textContent='…';
  const finish=k=>{button.disabled=field.disabled=false;status.textContent=messages[k]||messages.failed};
  try{google.script.run.withSuccessHandler(finish).withFailureHandler(()=>finish('failed')).mzTelegramSetup158(v)}
  catch(_){finish('failed')}
 }
 d.onclick=e=>e.stopPropagation();
 d.ontoggle=()=>{field.value='';if(d.open)run(null)};
 button.onclick=()=>run(field.value.trim()||null);
 box.addEventListener('toggle',()=>{if(!box.open){field.value='';d.open=false}});
 const opener=document.createElement('button');
 opener.type='button';opener.textContent=title.textContent;
 opener.onclick=e=>{e.stopPropagation();opener.replaceWith(d);d.open=true};
 box.append(opener);
}