// Called inside intake so stale async reads cannot replace newer drafts.
const controls=document.createElement('div'),office=document.createElement('section');
preview.append(controls);
el.append(office);
let resetLens=()=>{},sourceRevision=0;
function clearSource(){
  resetLens();controls.replaceChildren();sourceRevision++;epoch++;
  if(!input.files.length){draft.hidden=page.hidden=true;area.value='';status.textContent=''}
  office.querySelector('[data-ai]')?.remove();
}
function localLens(f){
  const rev=sourceRevision;
  const current=()=>rev===sourceRevision&&el.isConnected&&file.files[0]===f;
  const canvas=document.createElement('canvas');
  canvas.style.cssText='width:100%;max-height:80vh;object-fit:contain';
  canvas.hidden=true;
  const pdf=f.type==='application/pdf',lang=document.createElement('select');
  lang.ariaLabel=tr('زبان سند','د سند ژبه','Document language');
  for(const [code,label] of [['fas','دری / فارسی'],['pus','پښتو'],['eng','English']])lang.add(new Option(label,code));
  const num=document.createElement('input');num.type='number';num.min=1;num.value=1;num.style.width='6em';
  num.ariaLabel=tr('صفحه','پاڼه','Page');
  const count=document.createElement('span'),message=document.createElement('p');message.role='status';
  let docTask,docPdf,worker,pdfURL,busy=false;
  resetLens=()=>{
    worker?.terminate();worker=null;docTask?.destroy().catch(()=>{});
    if(pdfURL)URL.revokeObjectURL(pdfURL);
    canvas.width=canvas.height=0;
  };
  async function extract(ocr){
    if(busy||!current())return;
    busy=true;input.value='';
    const ticket=++epoch,number=Number(num.value),code=lang.value;
    const valid=()=>current()&&ticket===epoch;
    const wait=tr('پردازش محلی…','ځایي پروسس…','Processing locally…');
    message.textContent=wait;num.disabled=lang.disabled=true;
    draft.hidden=page.hidden=true;area.value='';status.textContent='';
    office.querySelector('[data-ai]')?.remove();
    try{
      let text='';
      if(pdf){
        if(!docPdf){
          const [lib,src,bytes]=await Promise.all([mzModule('pdf'),mzLoad('pdfWorker'),f.arrayBuffer()]);
          if(!valid())return;
          if(pdfURL)URL.revokeObjectURL(pdfURL);
          pdfURL=mzURL(src);lib.GlobalWorkerOptions.workerSrc=pdfURL;
          docTask=lib.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useWasm:false,enableXfa:false,maxImageSize:16000000});
          docPdf=await docTask.promise;
          count.textContent=' / '+docPdf.numPages;num.max=docPdf.numPages;
        }
        if(!valid())return;
        if(!Number.isInteger(number)||number<1||number>docPdf.numPages)throw Error('Page');
        const sheet=await docPdf.getPage(number);
        if(!valid())return;
        const size=sheet.getViewport({scale:1});
        const viewport=sheet.getViewport({scale:Math.min(2.5,3000/Math.max(size.width,size.height))});
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await sheet.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        if(!valid())return;
        canvas.hidden=false;
        if(!ocr)text=(await sheet.getTextContent()).items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim();
        sheet.cleanup();
      }else{
        const bitmap=await createImageBitmap(f);
        try{
          if(!valid())return;
          const scale=Math.min(1,3000/Math.max(bitmap.width,bitmap.height));
          canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale;
          const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        }finally{bitmap.close()}
      }
      if(ocr&&valid()){
        const [js,src,core,data]=await Promise.all(['ocr','ocrWorker','ocrCore',code].map(mzLoad));
        if(!valid())return;
        if(!window.Tesseract){
          const script=document.createElement('script');script.textContent=js;document.head.append(script);script.remove();
        }
        const workerPath=mzURL(src),corePath=mzURL(core);
        // The library appends /<code>.traineddata.gz. A fragment keeps that suffix local.
        const langURL=URL.createObjectURL(new Blob([data],{type:'application/gzip'}));
        try{
          worker=await window.Tesseract.createWorker(code,1,{workerPath,workerBlobURL:false,corePath:corePath+'#core.js',langPath:langURL+'#local',cacheMethod:'none',
            logger:m=>{if(valid()&&m.status==='recognizing text')message.textContent=wait+' '+Math.round(m.progress*100)+'%'}});
          if(!valid())return;
          text=(await worker.recognize(canvas)).data.text.trim();
        }finally{
          await worker?.terminate();worker=null;
          URL.revokeObjectURL(workerPath);URL.revokeObjectURL(corePath);URL.revokeObjectURL(langURL);
        }
      }
      if(!valid())return;
      if(text){
        receive({source_pages:[{page:number,text}]},ticket);
        area.scrollIntoView({block:'center'});
      }
      if(pdf)host.querySelector('iframe')?.remove();
      message.textContent=text?(ocr?'Tesseract':'PDF.js')+' · #'+number:tr('متن پیدا نشد، زبان را بررسی و OCR را اجرا کنید','متن نشته، OCR وچلوئ','No text. Check the language and run OCR.');
    }finally{if(message.textContent.startsWith(wait))message.textContent='';busy=false;num.disabled=lang.disabled=false}
  }
  if(pdf){
    controls.append(num,count);
    mzAction(controls,'pdf',tr('خواندن صفحه','پاڼه لوستل','Read PDF page'),()=>extract(false));
    num.oninput=()=>{canvas.hidden=true;draft.hidden=page.hidden=true;area.value='';message.textContent='';status.textContent=''};
  }
  controls.append(lang);
  mzAction(controls,'ocr',tr('استخراج محلی متن','ځایي متن لوستل','Run local OCR'),()=>extract(true));
  controls.append(message,canvas);
}
if(profile.live.account.role==='admin'&&!window.MZStaffSession){
  mzAction(office,'sources',tr('منابع دفتر','د دفتر سرچینې','Office sources'),async b=>{
    const flags=await timeout(call('asi136Manager',{op:'mzSources'}));
    if(!office.isConnected||typeof flags?.archive!=='boolean')throw Error('Unavailable');
    b.remove();
    const off=tr('غیرفعال','غیرفعال','Disabled');
    for(const [key,name] of [['archive','Paperless-ngx'],['ai','Paperless-AI'],['inbox','n8n']]){
      if(!flags[key]){alienNote(office,name+' · '+off);continue}
      if(key==='ai'){alienNote(office,name+' · '+tr('پیشنهاد ذخیره‌شده','ثبت شوی وړاندیز','Saved suggestions only'));continue}
      const id=document.createElement('input');id.inputMode='numeric';id.placeholder=name+' ID';id.ariaLabel=id.placeholder;office.append(id);
      mzAction(office,key,tr('خواندن','لوستل','Read')+' · '+name,async()=>{
        const ref=fold(id.value);
        if(!/^[1-9]\d{0,9}$/.test(ref))throw Error('ID');
        clean();clearSource();file.value='';input.value='';
        const ticket=epoch;
        const result=await timeout(call('asi136Manager',{op:'mzRead',source:key,id:ref}));
        if(!office.isConnected||ticket!==epoch)return;
        if(result?.id!==ref||result.source!==key)throw Error('Source');
        receive(result,ticket);
        const note=alienNote(office,name+' #'+ref);note.dataset.ai='1';
        if(result.suggestion)alienNote(note,'Paperless-AI · '+tr('تأیید نشده','ناتایید','Unverified')+' · '+result.suggestion);
      });
    }
  });
}
