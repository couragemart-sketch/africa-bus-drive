import * as T from 'three';
import { chunks, stops, roadX, END } from './route.js';
const SIZE = 400, cache = {};
const mat = c => cache[c] || (cache[c] = new T.MeshLambertMaterial({ color: c }));
const trunk = new T.CylinderGeometry(.3, .4, 4, 6), crown = new T.SphereGeometry(3, 8, 6), rock = new T.DodecahedronGeometry(4);
function add(g, geo, c, x, y, z) { const m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); g.add(m); return m; }
function ribbon(g, start, off, width, color, y) {
  const v = [];
  for (let z = start; z < start + SIZE; z += 4) {
    const a = roadX(z) + off, b = roadX(z + 4) + off, l = width / 2;
    v.push(a - l, y, z, b - l, y, z + 4, a + l, y, z, a + l, y, z, b - l, y, z + 4, b + l, y, z + 4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  g.add(new T.Mesh(geo, mat(color)));
}
function sign(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d'); x.fillStyle = '#0f6b45'; x.fillRect(0, 0, 256, 96);
  x.fillStyle = '#fff'; x.font = 'bold 36px sans-serif'; x.textAlign = 'center'; x.fillText(text, 128, 60);
  const m = new T.Mesh(new T.PlaneGeometry(5, 1.9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }));
  m.rotation.y = Math.PI; return m;
}
function build(i) {
  const g = new T.Group(), start = i * SIZE, d = chunks.find(c => start < c.to) || chunks[chunks.length - 1];
  const ground = add(g, new T.PlaneGeometry(900, SIZE), d.ground, 0, -.05, start + SIZE / 2); ground.rotation.x = -Math.PI / 2;
  ribbon(g, start, 0, 19, 0xa0522d, .01); ribbon(g, start, 0, 14, 0x34373a, .03);
  ribbon(g, start, 0, .2, 0xf2c230, .05); ribbon(g, start, 6.6, .2, 0xffffff, .05); ribbon(g, start, -6.6, .2, 0xffffff, .05);
  const spot = n => { const z = start + (n * 137) % SIZE; return [roadX(z) + (n % 2 ? 1 : -1) * (18 + (n * 29) % 45), z]; };
  for (let n = 1; n <= d.trees; n++) { const [x, z] = spot(n); add(g, trunk, 0x5a3d24, x, 2, z); add(g, crown, 0x4f6b2a, x, 4.6, z).scale.y = .4; }
  for (let n = 1; n <= d.rocks; n++) { const [x, z] = spot(n + 40); add(g, rock, 0x8d857a, x, 2, z).scale.set(1 + n % 3 / 2, 1, 1.4); }
  stops.filter(s => s.z >= start && s.z < start + SIZE).forEach(s => { const m = sign(s.name); m.position.set(roadX(s.z + 9) + 11, 3.5, s.z + 9); g.add(m); });
  return g;
}
export function createWorld(scene) {
  const live = new Map();
  return z => {
    const now = Math.floor(z / SIZE), want = [now - 1, now, now + 1].filter(i => i * SIZE <= END + SIZE);
    for (const [i, g] of live) if (!want.includes(i)) {
      scene.remove(g);
      g.traverse(o => { if (o.geometry && ![trunk, crown, rock].includes(o.geometry)) o.geometry.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } });
      live.delete(i);
    }
    for (const i of want) if (!live.has(i)) { const g = build(i); scene.add(g); live.set(i, g); }
  };
}
