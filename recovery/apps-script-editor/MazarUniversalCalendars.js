/**
 * Mazar M&E — Universal Three-Calendar Core (staging module)
 * Gregorian ISO YYYY-MM-DD is the sole persistent date value.
 * Solar Hijri is calculated using the same Borkowski break-year method as
 * the existing Mazar Code.gs; Hijri Qamari is Islamic CIVIL (tabular), not
 * an official sighted moon date. All operations use UTC calendar days.
 * This file is additive and changes NO spreadsheet, trigger or deployment.
 */
var MZCAL = (function () {
  'use strict';
  var DAY = 86400000;
  var BREAKS = [-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
  var LUNAR_EPOCH = Date.UTC(622,6,19);
  function fail(msg) { throw new Error(msg); }
  function assert(ok,msg) { if (!ok) fail(msg); }
  function digits(value) {
    return String(value == null ? '' : value).replace(/[۰-۹٠-٩]/g,function (c) {
      var n=c.charCodeAt(0); return String(n-(n>=1776?1776:1632));
    }).replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  }
  function pad(n) { return String(n).padStart(2,'0'); }
  function tuple(y,m,d,sep) { return [y,pad(m),pad(d)].join(sep || '/'); }
  function isoDate(y,m,d) {
    var t=Date.UTC(y,m-1,d), date=new Date(t);
    assert(date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d,'تاریخ میلادی نامعتبر است.');
    return date.toISOString().slice(0,10);
  }
  function newYear(y) {
    var gy=y+621,leap=-14,prev=BREAKS[0];
    for (var i=1;i<BREAKS.length;i++) {
      var next=BREAKS[i],span=next-prev;
      if(y<next) {
        var years=y-prev;
        leap+=Math.trunc(years/33)*8+Math.trunc((years%33+3)/4);
        if(span%33===4 && span-years===4) leap++;
        var gregLeap=Math.trunc(gy/4)-Math.trunc((Math.trunc(gy/100)+1)*3/4)-150;
        return Date.UTC(gy,2,20+leap-gregLeap);
      }
      leap+=Math.trunc(span/33)*8+Math.trunc(span%33/4);prev=next;
    }
    fail('سال شمسی بیرون از محدودۀ پشتیبانی است.');
  }
  function lunarYear(y) { return 354*(y-1)+Math.floor((3+11*y)/30); }
  function lunarMonth(m) { return 29*(m-1)+Math.floor(m/2); }
  function toISO(value,calendar) {
    var raw=digits(value).replace(/[\-.]/g,'/'),chosen=String(calendar||'auto').toLowerCase();
    var prefix=/^([sqgشقم])\s*[:：]?\s*(?=\d)/i.exec(raw);
    var aliases={s:'solar','ش':'solar',q:'lunar','ق':'lunar',g:'gregorian','م':'gregorian'};
    if(prefix) {chosen=aliases[prefix[1].toLowerCase()];raw=raw.slice(prefix[0].length);}
    var parts=/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(raw);
    assert(parts,'تاریخ را به شکل سال/ماه/روز وارد کنید.');
    var y=Number(parts[1]),m=Number(parts[2]),d=Number(parts[3]);
    if(chosen==='auto') chosen=y>=1900?'gregorian':'solar';
    assert(['solar','lunar','gregorian'].indexOf(chosen)>=0,'نوع تقویم نامعتبر است.');
    assert(m>=1 && m<=12 && d>=1,'ماه یا روز نامعتبر است.');
    var t;
    if(chosen==='gregorian') {
      t=Date.UTC(y,m-1,d);
      assert(new Date(t).getUTCFullYear()===y && new Date(t).getUTCMonth()===m-1 && new Date(t).getUTCDate()===d,
        'تاریخ میلادی نامعتبر است.');
    } else if(chosen==='solar') {
      assert(y>=1300 && y<=1500,'سال شمسی باید بین ۱۳۰۰ و ۱۵۰۰ باشد.');
      var first=newYear(y);
      var days=m<=6?31:m<12?30:(newYear(y+1)-first)/DAY-336;
      assert(d<=days,'روز شمسی نامعتبر است.');
      t=first+(m<=6?(m-1)*31:186+(m-7)*30)*DAY+(d-1)*DAY;
    } else {
      assert(y>=1300 && y<=1600,'سال قمری بیرون از محدودۀ پشتیبانی است.');
      var length=m===12?lunarYear(y+1)-lunarYear(y)-325:(m%2?30:29);
      assert(d<=length,'روز قمری در تقویم حسابی نامعتبر است.');
      t=LUNAR_EPOCH+(lunarYear(y)+lunarMonth(m)+d-1)*DAY;
    }
    assert(t>=newYear(1300) && t<newYear(1501),'تاریخ بیرون از محدودۀ ۱۳۰۰ تا ۱۵۰۰ شمسی است.');
    return new Date(t).toISOString().slice(0,10);
  }
  function fromISO(value) {
    var clean=digits(value);
    var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    assert(m,'تاریخ ذخیره‌شده باید به صورت YYYY-MM-DD باشد.');
    var y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
    isoDate(y,mo,d);
    var t=Date.UTC(y,mo-1,d);
    assert(t>=newYear(1300) && t<newYear(1501),'تاریخ بیرون از محدودۀ پشتیبانی است.');
    var jy=y-621;
    if(t<newYear(jy))jy--;
    var solarDay=Math.round((t-newYear(jy))/DAY);
    var jm=solarDay<186?Math.floor(solarDay/31)+1:Math.floor((solarDay-186)/30)+7;
    var jd=solarDay<186?(solarDay%31)+1:((solarDay-186)%30)+1;
    var elapsed=Math.round((t-LUNAR_EPOCH)/DAY);
    var ly=Math.floor((30*elapsed+10646)/10631), within=elapsed-lunarYear(ly),lm=1;
    while(lm<12 && lunarMonth(lm+1)<=within) lm++;
    var ld=within-lunarMonth(lm)+1;
    return {iso:clean,gregorian:tuple(y,mo,d),solar:tuple(jy,jm,jd),lunar:tuple(ly,lm,ld),
      lunarMethod:'islamic-civil',lunarVerified:false};
  }
  function convert(value,calendar) { return fromISO(toISO(value,calendar)); }
  function formatTriple(value) {
    if(!value)return '';
    var d=fromISO(value);
    return 'شمسی '+d.solar+' | قمری حسابی '+d.lunar+' | میلادی '+d.gregorian;
  }
  function todayKabul() {
    var parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kabul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    var values={};parts.forEach(function(p){ values[p.type]=p.value; });
    return fromISO(values.year+'-'+values.month+'-'+values.day);
  }
  return {toISO:toISO,fromISO:fromISO,convert:convert,formatTriple:formatTriple,todayKabul:todayKabul,digits:digits};
})();

/** Read-only test. Does not use Script Properties or touch the live database. */
function MZCAL_selfTest() {
  var examples=[
    {calendar:'gregorian',date:'2026/11/18'},
    {calendar:'solar',date:'۱۴۰۵/۰۸/۲۷'},
    {calendar:'lunar',date:MZCAL.fromISO('2026-11-18').lunar}
  ];
  examples.forEach(function(e){if(MZCAL.toISO(e.date,e.calendar)!=='2026-11-18')throw new Error('Conversion mismatch: '+e.calendar);});
  return {ok:true,tested:examples.length,example:MZCAL.fromISO('2026-11-18')};
}
