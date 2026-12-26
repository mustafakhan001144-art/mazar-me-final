import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';

const asset = path => readFileSync(new URL(path,import.meta.url),'utf8');

// Only ship polygon coordinates and the label positions. Narratives, locations
// of individual records and GIS metadata never enter this static map asset.
function districts(source) {
  const features = JSON.parse(source).features;
  assert.equal(features.length,12);
  const coordinate = point => {
    assert(Array.isArray(point) && point.length === 2);
    const [x,y] = point;
    assert(Number.isFinite(x) && Number.isFinite(y) && x > 66 && x < 68 && y > 36 && y < 37);
    return [y,x];
  };
  const data = features.map(({geometry,properties:p})=>{
    const n = Number(p.district_number);
    assert.equal(geometry.type,'Polygon');
    assert.equal(p.status,'APPROXIMATE');
    assert.equal(p.confidence,n > 10 ? 'low' : 'medium');
    const rings = geometry.coordinates.map(ring=>{
      assert(ring.length >= 4);
      assert.deepEqual(ring.at(-1),ring[0]);
      return ring.map(coordinate);
    });
    assert(rings.length);
    return {n,rings,center:coordinate([p.label_lon,p.label_lat]),low:p.confidence==='low'};
  }).sort((a,b)=>a.n-b.n);
  data.forEach(({n},i)=>assert.equal(n,i+1));
  return data;
}

export function assembleUrbanUI(libraries,geo=asset('../data/mazar_districts_approx_reach.geojson')) {
  const leaflet = libraries.match(/<style>([\s\S]*?)<\/style>\s*<script>([^]*?)<\/script>/);
  const license = libraries.match(/<!--(BSD 2-Clause License[\s\S]*?POSSIBILITY OF SUCH DAMAGE\.)/);
  assert(leaflet?.[2].includes('Leaflet 1.9.4') && license,'Expected the bundled Leaflet distribution');
  const template = asset('src/MazarSpatial.html');
  const script = template
    .replace('/*DISTRICT_DATA*/',()=>JSON.stringify(districts(geo)))
    .replace('/*LEAFLET_LIBRARY*/',()=>leaflet[2]);
  const html = '<!--'+license[1]+'-->\n<style>'+leaflet[1]+'</style>\n'+script+asset('src/MazarUrbanUI.html');
  for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/gi)) new Script(match[1]);
  return html;
}
