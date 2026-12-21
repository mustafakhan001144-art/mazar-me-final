/** One entry for native Google and verified staff sessions. No request-controlled template names. */
function asiFile_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}
function asiShell_(adapter) {
  const url = ScriptApp.getService().getUrl() || '';
  // HtmlOutput normalizes HTML and may remove insertion comments before assembly.
  const raw = name => HtmlService.createTemplateFromFile(name).getRawContent();
  const shell = raw('AsiShell');
  if (!shell.includes('<!--ASI_STYLE-->') || !shell.includes('<!--ASI_APP-->')) throw Error('ASI shell insertion points missing.');
  const content = shell
    .replace('__UNITY_ROUTE_BASE__',()=>/^https:\/\/script\.google\.com\/[\w./-]+$/.test(url)?url:'')
    .replace('<!--ASI_STYLE-->',()=>raw('AsiFont')+raw('AsiDesign')+(adapter||''))
    .replace('<!--ASI_APP-->',()=>['AsiRouter','Asifa','Asips','Asien'].map(raw).join('\n')+'<script>ASI.start()</script>');
  return HtmlService.createHtmlOutput(content).setTitle('MAZAR ASI UNITY')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function asiModule(name) {
  const ctx=mzRequireStaff_();
  const templates={center:'UnifiedCenter',tasks:'TaskCenter',workflow:'Workflow',organization:'OrganizationChart',section05:'Section05'};
  check_(Object.prototype.hasOwnProperty.call(templates,name),'access','بخش نامعتبر است.');
  const raw=name==='section05'?section05Page_():asiFile_(templates[name]);
  let html=raw.replace(/__UNITY_ROUTE_BASE__/g,()=>ScriptApp.getService().getUrl()||'');
  if(name==='section05')html=mzOfficialPrintInject_(html);
  if(!html.includes('window.MZCAL_WIDGET_INSTALLED'))html=MZCAL_injectWidget_(html);
  const design=asiFile_('AsiFont')+asiFile_('AsiDesign');
  const setup=asiFile_('AsiModule')+(name==='center'?asiFile_('AsiLibraries'):'');
  html=html.replace(/<\/head>/i,()=>design+'</head>').replace(/<head\b[^>]*>/i,head=>head+setup);
  return {html,account:ctx.user.id};
}
