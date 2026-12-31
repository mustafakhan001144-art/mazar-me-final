import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');
const client=readFileSync(new URL('../client/UnifiedCenter.html',import.meta.url),'utf8');
const server=readFileSync(new URL('../server/MazarGeoMaps.gs',import.meta.url),'utf8');
const geo=JSON.parse(readFileSync(new URL('../data/mazar_districts_approx_reach.geojson',import.meta.url),'utf8'));

function extractFunction(source,name){
  const start=source.indexOf('function '+name+'(');
  assert.notEqual(start,-1,name);
  const open=source.indexOf('{',start);
  let depth=0,quote='',escaped=false;
  for(let i=open;i<source.length;i++){
    const ch=source[i];
    if(quote){
      if(escaped){escaped=false;continue;}
      if(ch==='\\'){escaped=true;continue;}
      if(ch===quote)quote='';
      continue;
    }
    if(ch==='"'||ch==="'"){quote=ch;continue;}
    if(ch==='{')depth++;
    if(ch==='}'){depth--;if(depth===0)return source.slice(start,i+1);}
  }
  throw new Error('unterminated '+name);
}

test('root and client pages remain identical, and every inline script parses',()=>{
  assert.equal(root,client);
  const scripts=[...root.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .filter(match=>!match[0].startsWith('<script type="application/json"'));
  assert.ok(scripts.length>=8);
  scripts.forEach(match=>new Function(match[1]));
  new Function(server);
});

test('the map uses the local twelve-Nahia GeoJSON and preserves low-confidence warnings',()=>{
  assert.equal(geo.type,'FeatureCollection');
  assert.equal(geo.features.length,12);
  assert.deepEqual(geo.features.map(f=>Number(f.properties.district_number)).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));
  for(const n of [11,12]){
    const feature=geo.features.find(f=>Number(f.properties.district_number)===n);
    assert.equal(feature.properties.confidence,'low');
    assert.match(feature.properties.confidence_note,/low confidence/i);
  }
  const embedded=root.match(/<script type="application\/json" id="mz-nahia-boundaries">([\s\S]*?)<\/script>/);
  assert.ok(embedded);
  assert.deepEqual(JSON.parse(embedded[1]),geo);
  assert.doesNotMatch(root,/fetch\([^)]*mazar_districts/);
});

test('map offers Nahia selection, reset, boundaries, layers, labels, pins and line drawing',()=>{
  for(const text of ['همه نواحی','نمای کامل شهر','پین مکان / ساختمان','ترسیم قطعه سرک','برچسب‌ها: روشن','نقاط M&E: روشن','اماکن: روشن','مسیرها: روشن','محدود به ناحیۀ انتخاب‌شده','فقط ریسک','همه لایه‌ها']){
    assert.ok(root.includes(text),text);
  }
  for(const token of ['__mzMapSelectNahia','__mzMapToggleBoundaries','__mzMapReset','__mzMapDrawPoint','__mzMapDrawLine','__mzMapDrawPolygon','__mzMapFinish','__mzMapUndo','__mzMapCancel','__mzMapToggleLabels','__mzMapToggleScope']){
    assert.ok(root.includes(token),token);
  }
  assert.match(root,/L\.polyline\(/);
  assert.match(root,/L\.polygon\(/);
  assert.match(root,/ترسیم حدود ساختمان/);
  assert.match(server,/geometryType === 'Polygon'/);
  assert.match(server,/خط پایانی حدود ساختمان باید به نقطۀ آغاز وصل باشد/);
  assert.match(root,/L\.marker\(/);
  assert.match(root,/featureNames/);
  assert.match(root,/nahiaPopupContent/);
});

test('existing operational markers, clustering, dossier actions, OSM and Esri remain',()=>{
  assert.match(root,/mapData\.points\|\|\[\]/);
  assert.match(root,/L\.markerClusterGroup/);
  assert.match(root,/gis-open-record/);
  assert.match(root,/window\.__mzOpen/);
  assert.match(root,/World_Imagery\/MapServer\/tile/);
  assert.match(root,/https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
  assert.match(root,/OpenStreetMap contributors/);
  assert.doesNotMatch(root,/\{s\}\.tile\.openstreetmap\.org/);
});

test('GIS register is additive, manager-initialized with a backup, and review-gated',()=>{
  assert.match(server,/const MZ_GIS_SHEET_ = 'MZ_GIS_Features'/);
  assert.match(server,/function mazarGISSetupRegister\(\)/);
  assert.match(server,/check_\(isManager_\(ctx\.user\)/);
  assert.match(server,/makeCopy\(/);
  assert.match(server,/insertSheet\(MZ_GIS_SHEET_\)/);
  assert.match(server,/function mazarGISSaveFeature\(input\)/);
  assert.match(server,/function mazarGISReviewFeature\(input\)/);
  assert.match(server,/function mazarGISReadFeatures\(\)/);
  assert.match(server,/Revision/);
  assert.match(server,/History_JSON/);
  assert.match(server,/State:current \? current\.State : 'draft'/);
});

test('geometry validation accepts point/line features and rejects invalid coordinates',()=>{
  const fn=extractFunction(server,'mzGISValidateGeometry_');
  const context=vm.createContext({MZ_GIS_LINE_TYPES_:['road_work','road','canal','drainage'],MZ_GIS_POINT_TYPES_:['residential','commercial','government','municipal','market','school','health','service','other'],check_(ok,code,message){if(!ok){const err=new Error(message);err.code=code;throw err;}}});
  vm.runInContext(fn+'; this.validateGeometry=mzGISValidateGeometry_;',context);
  assert.deepEqual(Array.from(context.validateGeometry('residential','Point',[67.1,36.7])),[67.1,36.7]);
  const line=context.validateGeometry('road_work','LineString',[[67.1,36.7],[67.11,36.71]]);
  assert.equal(line.length,2);
  assert.throws(()=>context.validateGeometry('residential','Point',[240,36.7]));
  assert.throws(()=>context.validateGeometry('road_work','LineString',[[67.1,36.7]]));
  assert.throws(()=>context.validateGeometry('road_work','Point',[67.1,36.7]));
});

test('Nahia attribution is based on explicit saved references, never coordinates',()=>{
  const fn=extractFunction(server,'mzExplicitDistrictIds_');
  const context=vm.createContext({projectDistrictIds_:project=>project.districts||[]});
  vm.runInContext(fn+'; this.explicitDistricts=mzExplicitDistrictIds_;',context);
  const ctx={db:{units:[{id:'D1',type:'district'},{id:'D2',type:'district'}],projects:[{id:'P1',districts:['D2'] }]}};
  assert.deepEqual(Array.from(context.explicitDistricts(ctx,{district:'D1'},'letters')),['D1']);
  assert.deepEqual(Array.from(context.explicitDistricts(ctx,{project:'P1'},'inspections')),['D2']);
  assert.deepEqual(Array.from(context.explicitDistricts(ctx,{unit:'D2'},'tasks')),['D2']);
  assert.deepEqual(Array.from(context.explicitDistricts(ctx,{latitude:36.7,longitude:67.1},'projects')),[]);
  assert.match(server,/district\.relatedSummary/);
  assert.match(server,/relatedKinds = \['projects','letters','decisions','tasks','inspections','findings','violations'/);
  assert.match(server,/function mazarGISRelatedRecords/);
});

test('map data is loaded separately and each Nahia popup exposes linked M&E records',()=>{
  assert.match(root,/call\('mazarGISReadFeatures'\)/);
  assert.match(root,/function nahiaPopupContent/);
  assert.match(root,/nahiaRecordLabels/);
  assert.match(root,/nahia-record-open/);
  assert.match(root,/__mzGISLocate/);
  assert.match(root,/mazarGISRelatedRecords/);
  assert.match(server,/district\.relatedSummary = \{counts:counts,records:records\}/);
});

test('Nahia polygons always bind a live popup whose buttons open exact related record IDs',()=>{
  const start=root.indexOf('const nahiaRecordLabels=');
  const end=root.indexOf("let selectedNahia='';",start);
  assert.ok(start>0&&end>start);
  assert.equal([...root.matchAll(/window\.__mzMapSelectNahia=function/g)].length,1);
  const visited=[],gisData={districts:[
    {number:1,relatedSummary:{counts:{projects:1,gis:1},records:[
      {kind:'projects',id:'P-1/2',title:'<project>',serial:'P1'},
      {kind:'gis',id:'G-1',title:'place'}
    ]}},
    {number:2,relatedSummary:{counts:{letters:1},records:[{kind:'letters',id:'L-2',title:'letter'}]}}
  ]};
  const layers=new Map();
  const context=vm.createContext({
    districtGeoJSON:geo,districtBaseStyle:{},districtByNumber:layers,gisData,map:{},
    e:(tag,attrs,...children)=>({tag,attrs,children:children.flat(Infinity)}),
    window:{__mzOpen:(kind,id)=>visited.push([kind,id]),__mzGISLocate:id=>visited.push(['gis',id])},
    L:{geoJSON(data,options){
      for(const feature of data.features)options.onEachFeature(feature,{
        bindPopup(factory){this.createPopup=factory;},bindTooltip(){},on(){}
      });
      return {addTo(){}};
    }}
  });
  vm.runInContext(root.slice(start,end),context);
  const buttonsFor=number=>layers.get(number).createPopup().children.at(-1).children;
  const buttons=buttonsFor('1');
  assert.equal(buttons.length,2);
  assert.match(buttons[0].attrs.text,/<project>/);
  buttons.forEach(button=>button.attrs.onclick());
  assert.deepEqual(visited,[['projects','P-1/2'],['gis','G-1']]);
  assert.equal(buttonsFor('2').length,1);
  assert.equal(buttonsFor('3').length,0);
});

test('GIS import uses explicit pin coordinates and rejects map centers and unsupported URLs',()=>{
  const start=root.indexOf('function mapImportCoordinates(');
  const end=root.indexOf('function promptMapImport(',start);
  assert.ok(start>=0&&end>start);
  const parse=vm.runInNewContext('('+root.slice(start,end).trim()+')',{URL});
  const expected=[67.1109,36.7069];
  for(const input of ['36.7069, 67.1109',
    'https://www.google.com/maps?q=36.7069%2C67.1109',
    'https://www.google.com/maps/place/Mazar/@36,67,15z/data=!3d36.7069!4d67.1109',
    'https://www.google.com/maps/search/?api=1&query=36.7069%2C67.1109']){
    assert.deepEqual(Array.from(parse(input)),expected);
  }
  for(const input of ['https://example.org/maps?q=36,67','https://www.google.com/maps/@36,67,15z',
    'https://maps.app.goo.gl/test','91,67','36,181','javascript:alert(1)']){
    assert.throws(()=>parse(input));
  }
  assert.match(root,/canMapWrite&&gisData.ready\?button\('وارد کردن موقعیت',promptMapImport/);
  assert.match(root,/openGISForm\('Point',coordinates,null,true\)/);
});

test('project comparison uses explicit authorized record relationships',async()=>{
  const start=root.indexOf('async function explicitProjectRecords(');
  const end=root.indexOf('async function relatedRecords(',start);
  assert.ok(start>=0&&end>start);
  const calls=[];
  const records=[{kind:'findings',id:'F1'},{kind:'gis',id:'G1'},{kind:'tasks',id:'T1'}];
  const load=vm.runInNewContext('('+root.slice(start,end).trim()+')',{call:async(...args)=>{calls.push(args);return {records};}});
  assert.deepEqual(Array.from(await load('projects',{id:'P1',title:'Same title'})),[records[0],records[2]]);
  assert.deepEqual(calls,[['mazarGISRelatedRecords','projects','P1']]);
  assert.match(root,/modalClose\(\);openDossier\(item.kind,item.id\)/);
});

test('record map fragment escapes popup fields and reports tile failure',()=>{
  const fn=extractFunction(server,'mzLeafletMapHtml_');
  const render=vm.runInNewContext('('+fn+')');
  const html=render({height:'99999',zoom:'99',center:{lat:'x',lng:'67.1'},points:[{title:'<img src=x onerror=alert(1)>',serial:'<b>1</b>',location:'"><script>bad</script>',kind:'projects',color:'red;}</style><script>bad</script>',lat:36.7,lng:67.1}]});
  assert.match(html,/height:900px/);
  assert.match(html,/setView\(\[36\.7069,67\.1\],19\)/);
  assert.match(html,/function esc\(v\)/);
  assert.match(html,/esc\(p\.title\)/);
  assert.match(html,/esc\(p\.serial\)/);
  assert.match(html,/esc\(p\.location\)/);
  assert.match(html,/esc\(p\.kind\)/);
  assert.doesNotMatch(html,/\+ \(p\.title\|\|""\) \+/);
  assert.match(html,/tileerror/);
  assert.match(html,/data-mz-tile-fallback/);
});
