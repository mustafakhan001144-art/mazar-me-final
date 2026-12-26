import assert from 'node:assert/strict';

// Upgrade the three native renderers without touching their offline screens.
// Legacy reports, registers, and the detailed GIS screen retain their routes.
export function upgradeDashboard(source, name) {
  const marker = 'data-city-home';
  if (source.includes(marker)) return source;
  function once(re,replace,part) {
    let hits=0;
    source=source.replace(re,(...args)=>{hits++;return replace(...args)});
    assert.equal(hits,1,name+' unexpected '+part+' renderer');
  }
  // The decision extension may prefix this expression in liveScreen().
  // Strip the second, expensive home map and record listing before they mount.
  once(/'<div id="muicRoot"><\/div>'\+liveTotals\(\)\+mapped\(\)\+liveBars\(\)\+[^;\r\n]*?routingPanel\(\)/g,
    old=>"(data.urban&&window.MazarUrban?'<div id=\"muicRoot\" data-city-home></div>':("+old+"))",'home');
  once(/\(!f\.sla\|\|o\.sla===f\.sla\)/g,()=>"(!f.sla||o.state!=='draft'&&o.sla===f.sla)",'register filter');
  once(/o\.sla===chartMode/g,()=>"(o.state!=='draft'&&o.sla===chartMode)",'chart filter');
  once(/function badge\(o\)\{/g,start=>start+"if(o.state==='draft')return o.due?'<bdi>'+esc(nDate(o.due))+'</bdi>':'';",'deadline badge');
  const position="T('دارای مختصات ثبت‌شده','ثبت شوي مختصات لري','Recorded map coordinates')";
  return source.replace(/\bL\.mapped\b/g,position);
}
