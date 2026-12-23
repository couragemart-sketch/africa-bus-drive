// Turns export.geojson (OpenStreetMap ways) into a3_route.json. Runs during the build.
const fs = require('fs');
const TOWNS = [['Harare', -17.829, 31.053], ['Ruwa', -17.890, 31.245], ['Marondera', -18.185, 31.552], ['Macheke', -18.140, 31.849], ['Headlands', -18.283, 32.050], ['Rusape', -18.528, 32.128], ['Nyazura', -18.716, 32.167], ['Christmas Pass', -18.956, 32.635], ['Mutare', -18.971, 32.670]];
const STEP = 0.075; // km
const rad = d => d * Math.PI / 180;
const dist = (a, b) => 6371 * Math.hypot(rad(b[0] - a[0]) * Math.cos(rad((a[1] + b[1]) / 2)), rad(b[1] - a[1])); // points are [lon, lat]
const fail = m => { console.error('make-route: ' + m); process.exit(1); };
if (!fs.existsSync('export.geojson')) fail('export.geojson is missing from the repository root');

const nodes = new Map(), ends = [];
const node = p => { const k = p[0].toFixed(5) + ',' + p[1].toFixed(5); if (!nodes.has(k)) nodes.set(k, { p: [p[0], p[1]], next: new Map() }); return nodes.get(k); };
const link = (a, b, d) => { if (a !== b) { a.next.set(b, d); b.next.set(a, d); } };
for (const f of JSON.parse(fs.readFileSync('export.geojson')).features) {
  const g = f.geometry || {}, lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) link(node(line[i - 1]), node(line[i]), dist(line[i - 1], line[i]));
    ends.push(node(line[0]), node(line[line.length - 1]));
  }
}
if (!nodes.size) fail('no road lines found in export.geojson');
// Join small gaps between way ends (up to 300 m). The penalty makes real road preferred.
ends.sort((a, b) => a.p[0] - b.p[0]);
for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length && ends[j].p[0] - ends[i].p[0] < .003; j++) {
  const d = dist(ends[i].p, ends[j].p);
  if (d < .3 && !ends[i].next.has(ends[j])) link(ends[i], ends[j], d * 5);
}
const nearest = ([, lat, lon]) => { let best, d = Infinity; for (const n of nodes.values()) { const x = dist(n.p, [lon, lat]); if (x < d) { d = x; best = n; } } if (d > 10) fail(`road data stops ${d.toFixed(0)} km short of an end town`); return best; };
const start = nearest(TOWNS[0]), goal = nearest(TOWNS[TOWNS.length - 1]);

// Shortest path (Dijkstra with a binary heap) puts the ways in order.
const heap = [], push = x => { let i = heap.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].d <= x.d) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].d < heap[c].d) c++; if (heap[c].d >= last.d) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
start.best = 0; push({ d: 0, n: start });
while (heap.length) {
  const { d, n } = pop();
  if (n === goal) break;
  if (d > n.best) continue;
  for (const [m, w] of n.next) if (d + w < (m.best ?? Infinity)) { m.best = d + w; m.from = n; push({ d: m.best, n: m }); }
}
if (!goal.from) fail('no connected road from Harare to Mutare: export the A3 ways again without gaps');
const path = []; for (let n = goal; n; n = n.from) path.unshift(n.p);

// Resample at even spacing.
const points = [[...path[0], 0]];
let km = 0, mark = STEP;
for (let i = 1; i < path.length; i++) {
  const a = path[i - 1], b = path[i], d = dist(a, b);
  for (; mark <= km + d; mark += STEP) { const t = (mark - km) / d; points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, mark]); }
  km += d;
}
points.push([...path[path.length - 1], km]);
const bearing = (a, b) => Math.atan2((b[0] - a[0]) * Math.cos(rad(a[1])), b[1] - a[1]) * 180 / Math.PI;
const out = points.map((p, i) => {
  const a = points[i - 1], c = points[i + 1];
  const turn = a && c ? ((bearing(p, c) - bearing(a, p) + 540) % 360) - 180 : 0; // + is a right turn
  return [+p[1].toFixed(5), +p[0].toFixed(5), +p[2].toFixed(3), +turn.toFixed(1)];
});
const towns = TOWNS.map(([name, lat, lon]) => {
  let best = points[0], d = Infinity;
  for (const p of points) { const x = dist(p, [lon, lat]); if (x < d) { d = x; best = p; } }
  if (d > 5) console.warn(`make-route: ${name} is ${d.toFixed(1)} km from the road`);
  return { name, km: +best[2].toFixed(2) };
});
fs.writeFileSync('a3_route.json', JSON.stringify({ length: +km.toFixed(2), towns, points: out }));
console.log(`make-route: ${km.toFixed(1)} km, ${out.length} points`, towns.map(t => `${t.name} ${t.km}`).join(', '));
