import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
const dir=process.argv[2],complaints=join(dir,'MazarComplaints.js'),file=join(dir,'MazarUrbanUI.html'),back=join(dir,'MazarUrban.js');
let html=readFileSync(file,'utf8'),js=readFileSync(back,'utf8');
if(!js.includes('function mzTelegramSetup158(')||!html.includes('function mzConnect158(')||!readFileSync(join(dir,'MazarComplaints.js'),'utf8').includes('function muQrSave_('))throw Error('Missing production prerequisites');
if(!js.includes('MZ_TELEGRAM_PUBLIC_159'))js+='\n'+readFileSync(new URL('./server.txt',import.meta.url),'utf8')+'\n';
if(!html.includes('function mzCitizenPanel159(')){
 const anchor='  mzConnect158(box,T);';
 if(html.split(anchor).length!==2)throw Error('Manager panel anchor mismatch');
 html=html.replace(anchor,()=>readFileSync(new URL('./panel.txt',import.meta.url),'utf8')+'\n'+anchor+'\n  mzCitizenPanel159(box,T);');
 // V158 setup message must no longer falsely say messaging is off.
 html=html.replace('توکن تأیید و ذخیره شد. ارسال پیام هنوز فعال نیست.','توکن تأیید و ذخیره شد. وضعیت ثبت پیام را در فعال‌سازی شکایات ببینید.')
 .replace('Token verified and saved. Messaging is still off.','Token verified and saved. Check public intake status in activation.')
 .replace('ټوکن ثبت شو. پیغامونه لا فعال نه دي.','ټوکن ثبت شو. د فعالولو حالت وګورئ.');
}
let cc=readFileSync(complaints,'utf8');
if(!cc.includes('MZ_TELEGRAM_CHANNEL_159')){
 const anchor="snapshot:{publicComplaint:{source:'public-qr',unverified:true}}";
 if(cc.split(anchor).length!==2)throw Error('Missing complaint projection anchor');
 cc=cc.replace(anchor,"snapshot:{publicComplaint:{source:'public-qr',unverified:true,...(payload.source==='telegram'?{channel:'telegram'}:{})}} /* MZ_TELEGRAM_CHANNEL_159 */");
 const agg="if (payload && JSON.parse(payload)?.publicComplaint?.source === 'public-qr') summary.incoming++;";
 if(cc.split(agg).length!==2)throw Error('Missing complaint aggregate anchor');
 cc=cc.replace(agg,"if (payload && JSON.parse(payload)?.publicComplaint?.source === 'public-qr') { summary.incoming++; if(JSON.parse(payload)?.publicComplaint?.channel==='telegram') summary.telegram++; }");
 cc=cc.replace("feedback:0,incoming:0,", "feedback:0,incoming:0,telegram:0,");
}
if(!html.includes('MZ_TELEGRAM_COUNT_159')){
 const a='از طریق QR · ${number(c.incoming)}';
 if(html.split(a).length!==2)throw Error('Missing complaint dashboard anchor');
 html=html.replace(a,"ثبت عمومی · ${number(c.incoming)} &nbsp; تلگرام · ${number(c.telegram)}<!-- MZ_TELEGRAM_COUNT_159 -->");
}
if(js.includes('MZ_TELEGRAM_PUBLIC_159')&&!js.includes('deleteWebhook')){
 js=js.replace("'setMyCommands','sendMessage']","'setMyCommands','sendMessage','deleteWebhook']")
  .replace("if(op!=='status'&&op!=='enable'&&op!=='pair')","if(op!=='status'&&op!=='enable'&&op!=='pair'&&op!=='clear-webhook')")
  .replace('const id=mzt159Identity_(token);',()=>'const id=mzt159Identity_(token);\n  if(op===\'clear-webhook\'){\n   mzt159Api_(token,\'deleteWebhook\',{drop_pending_updates:false});\n   return {ok:true,active:false,webhookCleared:true};\n  }');
}
if(html.includes('function mzCitizenPanel159(')&&!html.includes('clear-webhook')){
 html=html.replace("const enable=btn(",()=>"const clear=btn(T('حذف Webhook و آماده‌سازی','Webhook ړنګول','Clear webhook'),'clear-webhook');clear.style.display='none';\n const enable=btn(")
  .replace("+' ('+(r?.code||'SERVICE')+')';return}",()=>"+' ('+(r?.code||'SERVICE')+')';if(r?.code==='WEBHOOK')clear.style.display='';return}")
  .replace("status.textContent=(r.active?",()=>"if(r.webhookCleared){clear.style.display='none';status.textContent=T('Webhook حذف شد. اکنون «فعال‌سازی» را بزنید.','Webhook ړنګ شو؛ اوس فعالول ووهئ.','Webhook cleared. Now tap Activate.');return}\n   status.textContent=(r.active?");
}
new Script(cc);writeFileSync(complaints,cc);
new Script(js);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
writeFileSync(file,html);writeFileSync(back,js);
