  S.deskAttentionLimit = 8;
  S.deskFilter = 'attention';
  S.deskFilterKind = null;

  function deskTodayIso(){
    try{
      return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kabul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    }catch(err){
      return new Date().toISOString().slice(0,10);
    }
  }
  function deskDueIso(row){
    const raw=String(row&&row.due||'').slice(0,10);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw)?raw:'';
  }
  function deskIsLate(row){
    if(!row||['done','archived','verified'].includes(row.state))return false;
    if(row.state==='overdue')return true;
    const due=deskDueIso(row);
    return !!due&&due<deskTodayIso();
  }
  function deskNeedsEye(row){
    return deskIsLate(row)||['review','waiting','followup','reviewing'].includes(row.state);
  }
  function deskRank(row){
    if(deskIsLate(row))return 0;
    if(['review','waiting','followup','reviewing'].includes(row.state))return 1;
    if(row.state==='draft')return 2;
    return 3;
  }
  function deskStore(key,value){
    try{localStorage.setItem(key,JSON.stringify(value));}catch(err){}
  }
  function deskRead(key,fallback){
    try{
      const raw=localStorage.getItem(key);
      if(!raw)return fallback;
      const value=JSON.parse(raw);
      return value==null?fallback:value;
    }catch(err){return fallback;}
  }

  const deskBaseRecords=recordsTable;
  recordsTable=function(rows){
    const list=Array.isArray(rows)?rows.slice():[];
    if(S.deskFilterKind!==S.kind){
      S.deskFilterKind=S.kind;
      S.deskFilter=list.some(deskNeedsEye)?'attention':'all';
    }
    const host=e('div',{class:'desk-records'});
    const bar=e('div',{class:'desk-filters',role:'tablist','aria-label':'پالایش فهرست'});
    const refine=e('input',{type:'search','aria-label':'پالایش همین صفحه',placeholder:'پالایش عنوان، کد یا اداره در همین صفحه'});
    const holder=e('div',{});
    const modes=[['attention','نیاز امروز'],['late','گذشته از مهلت'],['draft','پیش‌نویس'],['all','همه']];
    function count(mode){
      if(mode==='late')return list.filter(deskIsLate).length;
      if(mode==='draft')return list.filter(function(row){return row.state==='draft';}).length;
      if(mode==='attention')return list.filter(deskNeedsEye).length;
      return list.length;
    }
    function paint(){
      const mode=S.deskFilter||'all';
      const query=refine.value.trim().toLowerCase();
      let shown=list.filter(function(row){
        if(mode==='late')return deskIsLate(row);
        if(mode==='draft')return row.state==='draft';
        if(mode==='attention')return deskNeedsEye(row);
        return true;
      });
      if(query){
        shown=shown.filter(function(row){
          return [row.title,row.serial,row.id,row.number,row.unit,label(row.state)].join(' ').toLowerCase().includes(query);
        });
      }
      shown.sort(function(a,b){
        return deskRank(a)-deskRank(b)||deskDueIso(a).localeCompare(deskDueIso(b))||String(a.title||'').localeCompare(String(b.title||''),'fa');
      });
      const table=deskBaseRecords(shown);
      table.querySelectorAll('code.serial').forEach(function(code){
        code.title='برای رونوشت کد کلیک کنید';
        code.addEventListener('click',function(ev){
          ev.preventDefault();
          ev.stopPropagation();
          const text=(code.textContent||'').trim();
          if(!text||text==='—')return;
          const done=function(){toast('کد رونوشت شد');};
          if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done).catch(function(){toast(text);});
          else toast(text);
        });
      });
      holder.replaceChildren(table);
      const empty=holder.querySelector('.empty');
      if(empty&&list.length&&!shown.length)empty.textContent='در این پالایش موردی نیست. «همه» را انتخاب کنید.';
      bar.querySelectorAll('button').forEach(function(node){node.classList.toggle('active',node.dataset.mode===mode);});
    }
    modes.forEach(function(pair){
      const id=pair[0], name=pair[1];
      const node=button(name+' · '+count(id),function(){S.deskFilter=id;paint();},'small');
      node.dataset.mode=id;
      bar.append(node);
    });
    refine.addEventListener('input',paint);
    host.append(bar,refine,holder);
    paint();
    return host;
  };

  const deskBaseSearch=searchBox;
  searchBox=function(){
    const node=deskBaseSearch();
    const input=node.querySelector('input');
    if(input&&S.query)input.value=S.query;
    return node;
  };

  const deskBaseOpen=openDossier;
  openDossier=async function(kind,id){
    await deskBaseOpen(kind,id);
    const row=S.selected&&S.selected.row;
    if(!row)return;
    const recent=deskRead('mz-desk-recent',[]);
    const next=[{kind:kind,id:id,title:row.title||row.name||row.subject||id}].concat((Array.isArray(recent)?recent:[]).filter(function(item){return !(item.kind===kind&&item.id===id);})).slice(0,8);
    deskStore('mz-desk-recent',next);
  };

  const deskBaseDash=dashboard;
  dashboard=function(){
    const root=deskBaseDash();
    const recent=deskRead('mz-desk-recent',[]);
    if(!Array.isArray(recent)||!recent.length)return root;
    const strip=e('section',{class:'panel desk-recent'},
      e('h3',{text:'دوسیه‌های تازه‌بازشده روی این دستگاه'}),
      e('p',{class:'sub',text:'برای برگشت سریع، بدون جست‌وجوی دوباره.'}));
    const row=e('div',{class:'actions',style:'flex-wrap:wrap'});
    recent.forEach(function(item){row.append(button(item.title||item.id,function(){openDossier(item.kind,item.id);},'small'));});
    strip.append(row);
    root.insertBefore(strip,root.firstChild);
    return root;
  };

  const deskBaseAttention=attentionPanel;
  attentionPanel=function(rows){
    const all=Array.isArray(rows)?rows:[];
    const panel=deskBaseAttention(all);
    if(all.length>(S.deskAttentionLimit||8)){
      panel.append(e('div',{class:'actions'},button('نمایش همهٔ '+all.length+' مورد',function(){S.deskAttentionLimit=all.length;render();},'small')));
    }
    return panel;
  };

  const deskBaseModal=openModal;
  openModal=function(title){
    const args=[].slice.call(arguments);
    const close=deskBaseModal.apply(null,args);
    const layer=modalRoot.querySelector('.modal-layer');
    const modal=layer&&layer.querySelector('.modal');
    if(!modal)return close;
    const draftKey='mz-desk-draft:'+title;
    const saved=deskRead(draftKey,null);
    if(saved&&saved.fields&&Object.keys(saved.fields).some(function(name){return String(saved.fields[name]||'').trim();})){
      const banner=e('div',{class:'notice info'});
      banner.append(document.createTextNode('پیش‌نویس ذخیره‌شدهٔ همین فورم موجود است. '));
      banner.append(button('بازیابی',function(){
        Object.entries(saved.fields).forEach(function(pair){
          const el=modal.querySelector('[name="'+String(pair[0]).replace(/"/g,'')+'"]');
          if(el)el.value=pair[1]==null?'':pair[1];
        });
        banner.remove();
      },'small'));
      const body=modal.querySelector('.modal-body');
      if(body)body.prepend(banner);
    }
    modal.addEventListener('input',function(){
      const fields={};
      modal.querySelectorAll('input[name],textarea[name],select[name]').forEach(function(el){fields[el.name]=el.value;});
      deskStore(draftKey,{fields:fields,at:Date.now()});
    });
    return close;
  };

  if(!window.__mzDeskKeys){
    window.__mzDeskKeys=true;
    document.addEventListener('click',function(ev){
      const layer=modalRoot.querySelector('.modal-layer');
      if(!layer||!modalRoot.contains(ev.target))return;
      const closer=ev.target.classList&&ev.target.classList.contains('x')?ev.target:null;
      const backdrop=ev.target===layer;
      if(!closer&&!backdrop)return;
      const modal=layer.querySelector('.modal');
      const dirty=modal&&[].some.call(modal.querySelectorAll('input,textarea,select'),function(el){
        if(el.type==='button'||el.type==='hidden'||el.type==='file')return false;
        return String(el.value||'').trim();
      });
      if(dirty&&!window.confirm('این فورم نوشته دارد. بدون ذخیره بسته شود؟')){
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
      }
    },true);
    document.addEventListener('keydown',function(ev){
      if(ev.key==='Escape'&&modalRoot.childElementCount){
        const btn=modalRoot.querySelector('.modal button.x');
        if(btn)btn.click();
        return;
      }
      if(ev.key==='/'&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){
        const tag=document.activeElement&&document.activeElement.tagName;
        if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
        const box=document.querySelector('.search input');
        if(box){ev.preventDefault();box.focus();}
      }
    });
  }
  if(!document.getElementById('mz-desk-style')){
    const style=document.createElement('style');
    style.id='mz-desk-style';
    style.textContent='.desk-filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.desk-filters .btn.active{background:var(--navy);color:#fff;border-color:var(--navy)}.desk-records>input[type=search]{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 10px}code.serial{cursor:pointer}.desk-recent{margin-bottom:14px}';
    document.head.append(style);
  }
