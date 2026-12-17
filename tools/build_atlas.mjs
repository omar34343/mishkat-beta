// يبني خريطة الأساس للموسوعة التاريخية من world-atlas (Natural Earth 1:50m، ملكية عامة)
// الاستخدام: node tools/build_atlas.mjs <countries-50m.json> <topojson-client/dist/topojson-client.js>
// الإخراج: data/atlas/world.json  { bbox, countries: [{ n: الاسم الإنجليزي, r: [[lon,lat,...flat]] }] }
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const [, , src, tjc] = process.argv;
const topojson = require(tjc);
const topo = JSON.parse(fs.readFileSync(src, 'utf8'));
const geo = topojson.feature(topo, topo.objects.countries);
const BB = [-20, -2, 100, 60]; // غرب، جنوب، شرق، شمال
const out = [];
const q = (x) => Math.round(x * 20) / 20; // دقة ٠٫٠٥ درجة
for (const f of geo.features) {
  const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  const rings = [];
  for (const poly of polys) {
    const ring = poly[0];
    if (!ring.some(([x, y]) => x >= BB[0] && x <= BB[2] && y >= BB[1] && y <= BB[3])) continue;
    const flat = []; let px = null, py = null;
    for (const [x, y] of ring) { const a = q(x), b = q(y); if (a === px && b === py) continue; flat.push(a, b); px = a; py = b; }
    if (flat.length >= 8) rings.push(flat);
  }
  if (rings.length) out.push({ n: f.properties.name, r: rings });
}
fs.writeFileSync(new URL('../data/atlas/world.json', import.meta.url), JSON.stringify({ bbox: BB, countries: out }));
console.log('countries', out.length, 'KB', Math.round(fs.statSync(new URL('../data/atlas/world.json', import.meta.url)).size / 1024));
console.log(out.map(c => c.n).sort().join(' | '));
