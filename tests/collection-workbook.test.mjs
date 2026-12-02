import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../OfficeOps.gs',import.meta.url),'utf8');
const BRIDGE=src.slice(src.indexOf('/* MAZAR collection workbook bridge:'));

function testBridge(){
 const results=[];
 function assert(ok,name){if(!ok)throw new Error('FAIL '+name);results.push(name);}
 function throws(fn,match,name){let msg='';try{fn()}catch(e){msg=String(e)}assert(msg.includes(match),name);}
 const regHeaders=['کود مرجع','مرجع','شناسه فایل','لینک اختصاصی','حساب مجاز','وضعیت','نمبر مکتوب','مهلت تسلیمی','آخرین انتقال','تعداد رکورد','تاریخ قطع دسترسی','شناسه آرشیف','ملاحظات','شناسه آخرین انتقال','عملیات آمر'];
 const rawHeaders=['کود مرجع','نام مرجع','کود مجموعه','نام ورق','شماره ردیف منبع','شناسه انتقال','زمان انتقال','محتوا JSON','شناسه فایل منبع','وضعیت بررسی'];
 const codes=Array.from({length:18},(_,i)=>'U'+String(i+1).padStart(2,'0')).concat(Array.from({length:12},(_,i)=>'N'+String(i+1).padStart(2,'0')));
 const register=[regHeaders,...codes.map(code=>[code,'Name '+code,'file-'+code,'link','', 'آماده درخواست دسترسی','','','','','','','','',''])];
 const raw=[rawHeaders];
 const dict=[['کود مجموعه','نام ورق','شماره ستون','نام فیلد'],['U01T01','Alpha','1','کود'],['U01T01','Alpha','2','نام'],['U01T02','Beta','1','کود'],['U19T01','District','1','کود ناحیه']];
 let permitted=true,openCalls=0,afterRead=null;
 function sheet(data){
   return {getLastRow:()=>data.length,getRange:(row,col,n,m)=>({
      getDisplayValues:()=>{const out=data.slice(row-1,row-1+n).map(r=>Array.from({length:m},(_,i)=>String(r[col-1+i]??'')));if(data===raw&&col===1&&n===1&&row>1&&afterRead)afterRead();return out;},
      createTextFinder:(needle)=>{const f={matchEntireCell:()=>f,matchCase:()=>f,useRegularExpression:()=>f,findAll:()=>data.slice(row-1,row-1+n).map((r,i)=>[r[col-1],row+i]).filter(x=>x[0]===needle).map(x=>({getRow:()=>x[1]}))};return f;}
   })};
 }
 const book={getSheetByName:n=>({'درخواست‌ها':sheet(register),'بانک معلومات':sheet(raw),'فرهنگ فیلدها':sheet(dict)})[n]};
 const api=new Function('mazarRequireAdmin_','SpreadsheetApp','Utilities',BRIDGE+'\nreturn {overview:mazarCollectionOverview,datasets:mazarCollectionDatasets,records:mazarCollectionRecords};')(
   ()=>{if(!permitted)throw new Error('DENIED');},
   {openById:id=>{openCalls++;if(id!=='1-wKC_j54K9QajCRpHxvK69jNSo8FmCuQnqBxU4yZ5Js')throw Error('wrong book');return book;}},
   {formatDate:()=> '2026-12-03 02:00:00'});
 permitted=false;throws(()=>api.overview(),'DENIED','Unauthenticated overview blocked');throws(()=>api.datasets('U01'),'DENIED','Unauthenticated datasets blocked');throws(()=>api.records({code:'U01',dataset:'U01T01'}),'DENIED','Unauthenticated records blocked');assert(openCalls===0,'Authorization checked before workbook open');
 permitted=true;
 const initial=api.overview();assert(initial.sources.length===30&&initial.summary.departments===18&&initial.summary.districts===12,'18 departments / 12 districts');assert(initial.summary.records===0&&initial.summary.received===0,'Empty intake not scored or reported as submitted');assert(initial.sources[0].count===null,'Unknown record count not converted to zero');
 assert(!('file' in initial.sources[0])&&!('snapshot' in initial.sources[0])&&!('email' in initial.sources[0]),'Internal IDs excluded from client summary');
 assert(api.datasets('U01').datasets.length===2,'Department dataset scope');assert(api.datasets('N01').datasets[0].id==='U19T01','District schema isolated');throws(()=>api.records({code:'U01',dataset:'U19T01'}),'جدول متعلق','Cross-source dataset rejected');
 assert(api.records({code:'U01',dataset:'U01T01'}).total===0,'No snapshot produces empty result');
 const r=register[1];r[4]='private@example.invalid';r[5]='دسترسی داده شد';r[9]='2';r[13]='latest';
 const make=(dataset,tab,row,snap,payload)=>['U01','Name U01',dataset,tab,String(row),snap,'2026-12-03',JSON.stringify(payload),'file-U01','دریافت شده؛ بررسی نشده'];
 raw.push(make('U01T01','Alpha',2,'old',{'کود':'old','نام':'older'}),make('U01T01','Alpha',2,'latest',{'کود':'new','نام':'<img onerror=alert(1)>'}),make('U01T02','Beta',3,'latest',{'کود':'other'}));
 const data=api.records({code:'U01',dataset:'U01T01'});assert(data.total===1&&data.rows[0].values[0]==='new','Only latest snapshot returned; old data excluded');
 assert(data.rows[0].values[1]==='<img onerror=alert(1)>','Raw content preserved as text for textContent rendering');assert(api.overview().summary.records===2&&api.overview().summary.received===1,'Phase 1 counts from latest pointer');
 assert(JSON.stringify(api.overview()).indexOf('private@example.invalid')===-1,'No account email returned');
 r[9]='3';throws(()=>api.records({code:'U01',dataset:'U01T01'}),'تعداد معلومات','Corrupt pointer count rejected');r[9]='2';
 raw[2][8]='wrongfile';throws(()=>api.records({code:'U01',dataset:'U01T01'}),'هویت رکورد','Wrong source file rejected');raw[2][8]='file-U01';
 afterRead=()=>{r[13]='newer';};throws(()=>api.records({code:'U01',dataset:'U01T01'}),'انتقال جدید','Concurrent snapshot change rejected');afterRead=null;r[13]='latest';
 throws(()=>api.records({code:'U01',dataset:'U01T01',offset:-1}),'شماره صفحه','Invalid paging rejected');
 return results;
}
test('Collection adapter: permissions, phase scope, latest snapshot, integrity and privacy',()=>{testBridge();});
test('UI uses escaped text and administrator-only panel',()=>{const src=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');const panel=src.slice(src.indexOf('  function mzCollectionPanel(){'),src.indexOf('  function adminPanel(){'));new Function(panel);if(panel.includes('innerHTML')||!src.includes("S.boot.user.role==='ADMIN'?mzCollectionPanel():null"))throw Error('UI safety gate');});
