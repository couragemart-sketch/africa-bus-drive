import * as T from 'three';
import { stops, roadX, roadY, END } from './route.js';
const SIZE = 300;
const mat = c => new T.MeshLambertMaterial({ color: c, flatShading: true });
const M = { trunk: mat(0x5a3d24), leaf: mat(0x4f6b2a), leaf2: mat(0x73802f), rock: mat(0x8d8175), grass: mat(0xb9a352), pole: mat(0x4a3b2c), white: mat(0xe8e8e0), roof: mat(0x0f6b45), skin: mat(0x6b4329), shirt: mat(0xb8402f), ground: mat(0x9a9250) };
const G = { trunk: new T.CylinderGeometry(.18, .35, 4, 5), leaf: new T.SphereGeometry(2.6, 7, 5), rock: new T.DodecahedronGeometry(2.4), grass: new T.ConeGeometry(.35, .8, 4), pole: new T.CylinderGeometry(.12, .16, 8, 5), box: new T.BoxGeometry(1, 1, 1), head: new T.SphereGeometry(.22, 7, 6) };
function texture(base, draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#00000030'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  draw?.(g);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.MeshLambertMaterial({ map: t });
}
const asphalt = texture('#46484a', g => {
  g.fillStyle = '#00000028'; g.fillRect(50, 0, 26, 256); g.fillRect(180, 0, 26, 256);
  g.fillStyle = '#2e2f31'; g.fillRect(150, 40, 40, 55); g.fillRect(30, 170, 30, 30);
  g.fillStyle = '#e8e8de'; g.fillRect(9, 0, 4, 256); g.fillRect(243, 0, 4, 256);
  for (let y = 0; y < 256; y += 16) { g.fillRect(2, y, 5, 6); g.fillRect(249, y, 5, 6); }
  g.fillStyle = '#e3b52e'; g.fillRect(126, 0, 4, 150);
});
const gravel = texture('#9c5a36');
function ribbon(start, width, lift, material) {
  const p = [], uv = [], n = [];
  for (let z = start; z < start + SIZE; z += 6) {
    for (const [dx, dz, u] of [[-1, 0, 0], [-1, 6, 0], [1, 0, 1], [1, 0, 1], [-1, 6, 0], [1, 6, 1]]) {
      p.push(roadX(z + dz) + dx * width / 2, roadY(z + dz) + lift, z + dz); uv.push(u, (z + dz) / 12); n.push(0, 1, 0);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [k, a, s] of [['position', p, 3], ['uv', uv, 2], ['normal', n, 3]]) geo.setAttribute(k, new T.Float32BufferAttribute(a, s));
  return new T.Mesh(geo, material);
}
function sign(text) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = '#0b5c38'; g.fillRect(0, 0, 384, 96); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 372, 84);
  g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(text, 192, 60);
  const m = new T.Mesh(new T.PlaneGeometry(6, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); m.rotation.y = Math.PI; return m;
}
function build(i) {
  const group = new T.Group(), start = i * SIZE, lists = new Map(), o = new T.Object3D();
  let seed = i * 97 + 13;
  const rnd = (a, b) => a + (seed = (seed * 16807) % 2147483647) / 2147483647 * (b - a);
  const put = (geo, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
    o.position.set(x, y + roadY(z), z); o.scale.set(sx, sy, sz); o.rotation.set(0, (x + z) % 3, 0); o.updateMatrix();
    const key = geo.uuid + material.uuid;
    if (!lists.has(key)) lists.set(key, [geo, material, []]);
    lists.get(key)[2].push(o.matrix.clone());
  };
  group.add(ribbon(start, 500, -.12, M.ground), ribbon(start, 19, 0, gravel), ribbon(start, 14, .04, asphalt));
  const side = () => (rnd(0, 1) < .5 ? -1 : 1);
  for (let n = 0; n < 34; n++) {
    const z = start + rnd(0, SIZE), x = roadX(z) + side() * rnd(15, 75), k = rnd(.7, 1.25), leaf = n % 3 ? M.leaf : M.leaf2;
    put(G.trunk, M.trunk, x, 2 * k, z, k, k, k);
    for (const [dx, dy, s] of [[0, 4.4, 1], [-1.7, 3.8, .65], [1.6, 4, .7]]) put(G.leaf, leaf, x + dx * k, dy * k, z + dx * .4, s * k, s * k * .34, s * k);
  }
  for (let n = 0; n < 4; n++) {
    const z = start + rnd(0, SIZE), x = roadX(z) + side() * rnd(30, 90);
    for (const [dx, dy, s] of [[0, 1, 1.8], [3.6, .6, 1.2], [-3.3, .5, 1.1], [.6, 4.2, 1.1], [-.2, 6.3, .7], [2.5, 3, .8]]) put(G.rock, M.rock, x + dx, dy, z + dx * .5, s, s * .75, s);
  }
  for (let n = 0; n < 420; n++) { const z = start + rnd(0, SIZE), k = rnd(.6, 1.6); put(G.grass, M.grass, roadX(z) + side() * rnd(10, 34), .3 * k, z, k, k, k); }
  const wires = [];
  for (let z = start; z < start + SIZE; z += 30) {
    put(G.pole, M.pole, roadX(z) - 13, 4, z); put(G.box, M.pole, roadX(z) - 13, 7.6, z, 1.8, .14, .14);
    for (const w of [-.8, .8]) wires.push(roadX(z) - 13 + w, roadY(z) + 7.7, z, roadX(z + 30) - 13 + w, roadY(z + 30) + 7.7, z + 30);
  }
  const lines = new T.BufferGeometry(); lines.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
  group.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0x222222 })));
  const place = (text, z, y = 3) => { const m = sign(text); m.position.set(roadX(z) + 12, roadY(z) + y, z); group.add(m); put(G.box, M.pole, roadX(z) + 12, y / 2, z + .1, .2, y, .2); };
  const inside = z => z >= start && z < start + SIZE, last = stops[stops.length - 1];
  for (let z = 300; z < END - 200; z += 700) if (inside(z)) place(`A3  ${last.name} ${((last.z - z) / 1000).toFixed(1)} km`, z);
  for (const s of stops) if (inside(s.z)) {
    place(s.name, s.z + 10, 4);
    const x = roadX(s.z) + 11.5;
    put(G.box, M.roof, x, 3, s.z, 3, .2, 7);
    for (const d of [-3, 3]) put(G.box, M.white, x + 1.2, 1.5, s.z + d, .2, 3, .2);
    for (let n = 0; n < 6; n++) { put(G.box, n % 2 ? M.shirt : M.roof, x - .8 + n % 2 * .7, .85, s.z - 2.5 + n, .45, 1.2, .3); put(G.head, M.skin, x - .8 + n % 2 * .7, 1.68, s.z - 2.5 + n); }
  }
  for (const [name, z] of [['TOLLGATE', 1050], ['POLICE CHECKPOINT', 2700]]) if (inside(z)) {
    for (const d of [-9, 9]) put(G.box, M.white, roadX(z) + d, 2.7, z, .5, 5.4, .5);
    put(G.box, M.shirt, roadX(z), 5.5, z, 18.5, .4, .5);
    const m = sign(name); m.position.set(roadX(z), roadY(z) + 6.5, z); group.add(m);
  }
  for (const [geo, material, list] of lists.values()) { const im = new T.InstancedMesh(geo, material, list.length); list.forEach((m, n) => im.setMatrixAt(n, m)); group.add(im); }
  return group;
}
export function createWorld(scene) {
  const live = new Map();
  const drop = i => {
    const g = live.get(i); scene.remove(g); live.delete(i);
    g.traverse(c => {
      if (c.isInstancedMesh) return c.dispose();
      c.geometry?.dispose();
      if (c.material?.isMeshBasicMaterial || c.material?.isLineBasicMaterial) { c.material.map?.dispose(); c.material.dispose(); }
    });
  };
  const update = z => {
    const now = Math.floor(z / SIZE), want = [now - 1, now, now + 1, now + 2];
    for (const i of [...live.keys()]) if (!want.includes(i)) drop(i);
    for (const i of want) if (!live.has(i)) { const g = build(i); scene.add(g); live.set(i, g); break; }
  };
  update.clear = () => [...live.keys()].forEach(drop);
  return update;
}
