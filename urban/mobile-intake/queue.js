/* MZMobileQueue164 — local file staging only; existing authenticated save owns all network activity. */
(function(){
'use strict';
if(window.MZMobileQueue)return;
const map=new WeakMap(), active=new Set(), maxBytes=10*1024*1024, types=['.pdf','.jpg','.jpeg','.png'];
const validFile=f=>f instanceof File&&f.size>0&&f.size<=maxBytes&&types.some(x=>f.name.toLowerCase().endsWith(x))&&(!f.type||['application/pdf','image/jpeg','image/png','application/octet-stream'].includes(f.type));
const nativeFiles=input=>Array.from(input?.files||[]);
function selection(input){return input&&map.has(input)?map.get(input).uppy.getFiles().map(f=>f.data):nativeFiles(input)}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
function mount(input){
 if(!input||!input.multiple||!input.parentElement||map.has(input)||typeof window.MZLocalUppy!=='function')return;
 let uppy;try{uppy=new window.MZLocalUppy({id:'mz-upload-local',autoProceed:false,restrictions:{maxNumberOfFiles:2,maxFileSize:maxBytes,maxTotalFileSize:2*maxBytes,allowedFileTypes:types}})}catch(_){return}
 const original=input.parentElement, panel=el('div');panel.className='mz-upload-local';panel.dir='rtl';
 const help=el('p','انتخاب چند عکس یا سند • حداکثر دو فایل PDF/JPG/PNG، هر کدام ۱۰ مگابایت. برای دوسیه‌های دیگر، از فورم جداگانه استفاده کنید. فایل HEIC مستقیماً پذیرفته نمی‌شود.');
 const desc=el('small','فایل‌ها فعلاً فقط در همین دستگاه انتخاب شده‌اند؛ بارگذاری با ثبت نهایی همین دوسیه انجام می‌شود. در صورت خطا، صفحه را نبندید؛ دوباره ثبت نمایید. ادامهٔ بارگذاری پس از بستن صفحه پشتیبانی نمی‌شود.');
 const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const list=el('ul'), entry={input,panel,uppy,urls:[],mounted:false};
 const clearUrls=()=>{for(const u of entry.urls)URL.revokeObjectURL(u);entry.urls=[]};
 function redraw(message=''){
  clearUrls();list.replaceChildren();const files=uppy.getFiles();
  for(const f of files){const li=el('li'), name=el('span',f.name+' • '+(f.size/1048576).toFixed(2)+' MB');name.dir='auto';li.append(name);
   if(/^image\/(?:jpeg|png)$/.test(f.type||'')&&typeof URL.createObjectURL==='function'){const u=URL.createObjectURL(f.data),img=el('img');entry.urls.push(u);img.alt='پیش‌نمایش فایل انتخاب‌شده';img.src=u;li.prepend(img);}
   const remove=el('button','برداشتن');remove.type='button';remove.setAttribute('aria-label','برداشتن '+f.name);remove.onclick=()=>{uppy.removeFile(f.id);redraw()};li.append(remove);list.append(li);}
  status.textContent=(message?message+' • ':'')+files.length+' از ۲ فایل انتخاب شده — هنوز بارگذاری نشده';
 }
 function collect(){
  const files=nativeFiles(input);if(!files.length)return;
  let rejected=0;
  for(const f of files){
   if(!validFile(f)){rejected++;continue}
   try{uppy.addFile({name:f.name,type:f.type||undefined,data:f,source:'Local evidence'})}catch(_){rejected++}
  }
  input.value='';redraw(rejected?rejected+' فایل تکراری، نامعتبر یا بیش از حد مجاز پذیرفته نشد':'');
 }
 const dispose=()=>{clearUrls();input.removeEventListener('change',collect);try{uppy.destroy()}catch(_){}active.delete(entry);map.delete(input)};
 entry.dispose=dispose;
 panel.append(help,desc,status,list);input.after(panel);map.set(input,entry);active.add(entry);
 input.addEventListener('change',collect);redraw();
 queueMicrotask(()=>{entry.mounted=input.isConnected;if(!entry.mounted&&input.parentElement!==original)dispose()});
}
const observer=new MutationObserver(()=>{for(const x of active){if(x.input.isConnected)x.mounted=true;else if(x.mounted)x.dispose()}});
observer.observe(document.documentElement,{childList:true,subtree:true});
function exportDraft(snapshot){
 const f=snapshot?.form,questions=snapshot?.template?.questions;
 if(snapshot?.manager!==true||snapshot?.readOnly||f?.Status!=='چاپ شده'||typeof f.Form_Serial!=='string'||!/^FRM-[A-Za-z0-9-]{1,60}$/.test(f.Form_Serial)||!Array.isArray(questions)||!questions.length)return false;
 const data={draft:true,form:{Form_Serial:f.Form_Serial,Status:f.Status},template:{questions}};
 const a=el('a'),u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=u;a.download=f.Form_Serial+'-ODK-draft.json';a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return true;
}
window.MZMobileQueue={mount,selection,exportDraft};
})();