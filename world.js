import * as T from 'three';
import { stops, roadX, roadY, END, leg, zoneAt, kmFromHarare, flyAt } from './route.js';
import { mutareDecor, JUNCTIONS } from './mutare-decor.js';
import { ROUNDABOUT, ROUNDABOUT2 } from './mutare.js';
import './snow.js';
import { MANIFEST, POOLS, ZONES, scatter, ready, loaded } from './assets.js';
const SIZE = 300;
const mat = c => new T.MeshLambertMaterial({ color: c, flatShading: true });
const M = { trunk: mat(0x5a3d24), leaf: mat(0x4f6b2a), leaf2: mat(0x73802f), rock: mat(0x8d8175), grass: mat(0xb9a352), pole: mat(0x4a3b2c), white: mat(0xe8e8e0), roof: mat(0x0f6b45), skin: mat(0x6b4329), shirt: mat(0xb8402f), ground: mat(0x9a9250) };
const G = { trunk: new T.CylinderGeometry(.18, .35, 4, 5), leaf: new T.SphereGeometry(2.6, 7, 5), rock: new T.DodecahedronGeometry(2.4), grass: new T.ConeGeometry(.07, .5, 3), pole: new T.CylinderGeometry(.12, .16, 8, 5), box: new T.BoxGeometry(1, 1, 1), head: new T.SphereGeometry(.22, 7, 6) };
const wall = c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); g.fillStyle = '#29424f'; for (let y = 6; y < 60; y += 14) for (let x = 5; x < 60; x += 15) g.fillRect(x, y, 9, 8); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return new T.MeshLambertMaterial({ map: t }); };
const WALLS = ['#d9cfbc', '#b9c4cc', '#c98f6b', '#e8e4da'].map(wall);
G.roof = new T.ConeGeometry(.71, 1, 4).rotateY(Math.PI / 4);
const TIN = [mat(0x9a3b2a), mat(0x8e979c), mat(0x39604a)], GUM = mat(0x5f7d5a), BARK = mat(0xc9bfae);
const GLYPH = { W: '101101101111101', E: '111100111100111', L: '100100100100111', C: '111100100100111', O: '111101101101111', M: '101111111101101', T: '111010010010010', U: '101101101101111', A: '010101111101101', R: '110101110101101' };
G.field = new T.CylinderGeometry(1, 1, .06, 20);
const RIDGE = mat(0x3f5f32), EARTH = mat(0x9c5a36), TAR = mat(0x505254), PAVE = mat(0x9b9891);
// floors min/max, buildings per chunk
const TOWN = { harare: [7, 22, 26], ruwa: [3, 5, 14], marondera: [4, 10, 18], rusape: [3, 6, 14], mutare: [4, 11, 16], headlands: [3, 4, 6], macheke: [3, 4, 6], nyazura: [3, 4, 8] };
function texture(base, draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#00000030'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  draw?.(g);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.MeshLambertMaterial({ map: t });
}
const asphalt = texture('#46484a', g => {
  g.fillStyle = '#e8e8de'; g.fillRect(9, 0, 4, 256); g.fillRect(243, 0, 4, 256);
  for (let y = 0; y < 256; y += 16) { g.fillRect(2, y, 5, 6); g.fillRect(249, y, 5, 6); }
});
asphalt.userData.road = true;
const gravel = texture('#9c5a36');
function ribbon(start, width, lift, material, ground) {
  const p = [], uv = [], n = [];
  for (let z = start; z < start + SIZE; z += 6) {
    for (const [dx, dz, u] of [[-1, 0, 0], [-1, 6, 0], [1, 0, 1], [1, 0, 1], [-1, 6, 0], [1, 6, 1]]) {
      p.push(roadX(z + dz) + dx * width / 2, roadY(z + dz) - (ground ? flyAt(z + dz) : 0) + lift, z + dz); uv.push(u, (z + dz) / 12); n.push(0, 1, 0);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [k, a, s] of [['position', p, 3], ['uv', uv, 2], ['normal', n, 3]]) geo.setAttribute(k, new T.Float32BufferAttribute(a, s));
  return new T.Mesh(geo, material);
}
function sign(text) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = '#0b5c38'; g.fillRect(0, 0, 384, 96); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 372, 84);
  g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(text, 192, 60, 350);
  const m = new T.Mesh(new T.PlaneGeometry(6, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); m.rotation.y = Math.PI; return m;
}
const clamp = v => Math.min(1, Math.max(0, v));
// Pass terrain: hillside on the driver's left going to Mutare, gorge on the right.
function terr(x, z) {
  const u = leg ? END - z : z, e = clamp((u - 4300) / 80) * clamp((4680 - u) / 80), d = (x - roadX(z)) * (leg ? -1 : 1);
  return e * (d > 12 ? Math.min((d - 12) * .55, 26) : d < -12 ? -Math.min((-d - 12) * .7, 32) : 0);
}
const mound = (d, z) => 14 * clamp((z - 5086) / 30) * clamp((5146 - z) / 26) * clamp((30 - Math.abs(d - 36)) / 9);
function grid(xs, zs, point, material) {
  const p = [], c = [];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) for (const [a, k] of [[i - 1, j - 1], [i - 1, j], [i, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { const [x, y, z, col] = point(xs[a], zs[k]); p.push(x, y, z); c.push(...col); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); geo.computeVertexNormals();
  return new T.Mesh(geo, material);
}
const BRIGHT = new T.MeshLambertMaterial({ color: 0x8fd14f, emissive: 0x223a0c });
const LAND = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const DRY = new T.Color(0x97914c), GREEN = new T.Color(0x3f6430), OLIVE = new T.Color(0x6d7c38), tint = new T.Color();
// One ground palette blended along the route, with scrub mottling.
const biome = (x, z) => { const u = leg ? END - z : z; tint.copy(DRY).lerp(GREEN, sm(3700, 4400, u)).lerp(OLIVE, sm(4600, 5200, u)); return tint.offsetHSL(0, 0, .025 * Math.sin(x * .09 + z * .05) * Math.sin(z * .023 - x * .04)).toArray(); };
const rgb = h => new T.Color(h).toArray(), FOREST = rgb(0x3f6430), SOIL = rgb(0x9c4a2a), LAWN = rgb(0x5c8a34);
function build(i) {
  const group = new T.Group(), start = i * SIZE, lists = new Map(), o = new T.Object3D();
  let seed = Math.abs(i * 97 + 13);
  const rnd = (a, b) => a + (seed = (seed * 16807) % 2147483647) / 2147483647 * (b - a);
  const spots = [];
  const asset = (id, x, z, turn, k) => spots.push([id, x, roadY(z) - (Math.abs(x - roadX(z)) > 11 ? flyAt(z) : 0), z, turn, k]);
  const circle = z => [ROUNDABOUT, ROUNDABOUT2].some(r => Math.abs((leg ? END - z : z) - r) < 28);
  const put = (geo, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
    if (circle(z) && [G.pole, G.trunk, G.leaf, G.grass, G.rock].includes(geo) && Math.abs(x - roadX(z)) < 80) return;
    o.position.set(x, y + roadY(z) - (Math.abs(x - roadX(z)) > 11 ? flyAt(z) : 0), z); o.scale.set(sx, sy, sz); o.rotation.set(0, geo === G.box || geo === G.roof ? 0 : (x + z) % 3, 0); o.updateMatrix();
    const key = geo.uuid + material.uuid;
    if (!lists.has(key)) lists.set(key, [geo, material, []]);
    lists.get(key)[2].push(o.matrix.clone());
  };
  const drive = (bx, z, edge) => { const d = bx - roadX(z), len = Math.abs(d) - 9 - edge; if (len > .5 && len < 16 && flyAt(z) < .3) put(G.box, TAR, roadX(z) + Math.sign(d) * (9 + len / 2), .0, z, len, .06, 3.2); };
  const house = (x, z, n, sx = 5, sz = 4, y = 0) => { if (!y) drive(x, z, sx / 2); put(G.box, WALLS[n % 4], x, y + 1.4, z, sx, 2.8, sz); put(G.roof, TIN[n % 3], x, y + 3.5, z, sx + 1, 1.5, sz + 1); };
  const u0 = leg ? END - start - SIZE : start, pass = u0 < 4680 && u0 + SIZE > 4300;
  group.add(grid([-250, -90, -58, -30, -12, 12, 30, 60, 100, 250], Array.from({ length: SIZE / 6 + 1 }, (_, n) => start + n * 6), (d, z) => [roadX(z) + d, roadY(z) - flyAt(z) + terr(roadX(z) + d, z) - .12, z, biome(d, z)], LAND), ribbon(start, 21, 0, gravel), ribbon(start, 17, .04, asphalt));
  mutareDecor(start, SIZE, { asset, put, box: G.box, mat: { ...M, tar: TAR }, sign, group });
  if (pass) for (let n = 0; n < 420; n++) { const z = start + rnd(0, SIZE), x = roadX(z) + (n % 2 ? 1 : -1) * rnd(14, 90), k = rnd(.7, 1.5); if (!leg && z > 4930 && z < 5140 && x > roadX(z)) continue; put(G.leaf, n % 3 ? M.leaf : RIDGE, x, terr(x, z) + 1.4 * k, z, k, k * .7, k); }
  if (pass) for (let n = 0; n < 26; n++) { const z = start + rnd(0, SIZE), x = roadX(z) + (leg ? 1 : -1) * rnd(55, 130); if (terr(x, z) < -6) house(x, z, n, 4, 5, terr(x, z)); }
  const side = () => (rnd(0, 1) < .5 ? -1 : 1);
  const zone = zoneAt(start + SIZE / 2), town = TOWN[zone];
  // Towns: shared street fronts of 3-4 buildings, cross-streets, a second row, industrial yards, then a cheap skyline.
  const mix = ZONES[zone];
  if (mix) for (const sd of [-1, 1]) {
    const turn = -sd * Math.PI / 2, u0z = z => (leg ? END - z : z);
    const busy = z => { const u = u0z(z); return Math.abs(u - ROUNDABOUT) < 45 || Math.abs(u - ROUNDABOUT2) < 45 || JUNCTIONS.some(j => Math.abs(u - j[0]) < 9) || (sd > 0 && (stops.some(p => Math.abs(z - p.z) < 56 && (p.z < 100 || p.z > END - 100)) || (u > 5075 && u < 5150))); };
    const school = z => sd < 0 && i % 2 === 0 && z > start + 90 && z < start + 160 && !['mutare', 'harare', 'nyazura', 'rusape'].includes(zone);
    // Yards: Ruwa gets one on each side, other towns one per chunk, Mutare only on its outskirts.
    const um = u0z(start + 210);
    const hasYard = mix.industrial > 1 || (mix.industrial === 1 && (i + (sd > 0)) % 2 === 0) || (zone === 'mutare' && um > 4680 && um < 4900);
    const y0 = start + 190, y1 = y0 + 40, yardOk = hasYard && !busy(y0) && !busy(y0 + 20) && !busy(y1);
    if (yardOk) {
      const id = POOLS.industrial[(i + (sd > 0)) % 3];
      asset(id, roadX(y0 + 20) + sd * 29, y0 + 20, turn);
      put(G.box, TAR, roadX(y0 + 20) + sd * 12.5, -.02, y0 + 20, 8, .12, 14);
      for (const d of [-4, 3]) asset(POOLS.pickup[(i + d + 6) % 3], roadX(y0 + 20 + d) + sd * 13, y0 + 20 + d, turn);
    }
    for (const [row, x0, share] of [[0, 14, mix.front], [1, 34, mix.back]]) {
      let z = start + 2, count = 0, block = 3 + Math.floor(rnd(0, 2));
      while (z < start + SIZE - 6) {
        const pool = rnd(0, 1) < share ? POOLS.office : POOLS.house, id = pool[Math.floor(rnd(0, pool.length - .01))], a = MANIFEST[id];
        const w = a.w * a.s, zc = z + w / 2, x = roadX(zc) + sd * (x0 + a.d * a.s / 2);
        if (zc + w / 2 > start + SIZE) break;
        if (!busy(zc) && !busy(z + 1) && !busy(z + w - 1) && !school(zc) && !(yardOk && z + w > y0 - 2 && z < y1 + 2)) {
          asset(id, x, zc, turn);
          if (!row) put(G.box, PAVE, roadX(zc) + sd * 12.4, -.02, zc, 4.4, .12, w + .4);
        }
        z += w + .2;
        if (++count === block) {
          const gz = z + 4;
          if (!row && gz < start + SIZE && !busy(gz) && flyAt(gz) < .3 && !(yardOk && gz > y0 - 6 && gz < y1 + 6)) put(G.box, TAR, roadX(gz) + sd * 31, 0, gz, 45, .08, 6);
          z += 8; count = 0; block = 3 + Math.floor(rnd(0, 2));
        }
      }
    }
    for (let z = start + 6; z < start + SIZE; z += 11) if (!school(z)) {
      const h = rnd(3, 8), x = roadX(z) + sd * 58;
      put(G.box, WALLS[Math.floor(rnd(0, 3.9))], x, h / 2, z, 9, h, 8); put(G.roof, TIN[Math.floor(rnd(0, 2.9))], x, h + .8, z, 10, 1.6, 9);
      put(G.box, PAVE, roadX(z) + sd * 30, -.05, z, 4, .08, 11);
    }
  }
  // A3 roadside stops for the long haul.
  for (const [u, name, kind] of [[1150, 'WEIGHBRIDGE', 0], [2800, 'FUEL & REST STOP', 1], [4050, 'TOLL PLAZA AHEAD', 0]]) {
    const z = leg ? END - u : u;
    if (z < start || z >= start + SIZE) continue;
    const x = roadX(z) + 20, m = sign(name); m.position.set(roadX(z - 25) + 12, roadY(z - 25) + 3, z - 25); group.add(m); put(G.box, M.pole, roadX(z - 25) + 12, 1.5, z - 24.7, .2, 3, .2);
    put(G.box, TAR, x - 1, -.02, z, 21, .12, 34);
    house(x + 14, z, 1, 6, 12);
    if (kind) { put(G.box, M.shirt, x, 4.3, z, 8, .4, 14); for (const d of [-5, 5]) { put(G.box, M.white, x, 2.1, z + d, .35, 4.2, .35); put(G.box, M.white, x, .8, z + d * .6, .8, 1.6, .5); } }
    else for (const d of [-6, 6]) { put(G.box, M.pole, x - 3, .1, z + d, 4, .25, 7); put(G.box, M.shirt, x, 1.2, z + d, .3, 2.4, .3); put(G.box, M.white, x - 3, 2.4, z + d, 6, .2, .25); }
  }
  if (town) for (let z = start; z < start + SIZE; z += 40) for (const sd of [-1, 1]) if (z > 80 && z < END - 80) { put(G.pole, M.pole, roadX(z) + sd * 10, 3, z, .7, .75, .7); put(G.box, M.white, roadX(z) + sd * 9.2, 6, z, 1.6, .15, .4); }
  if (zone === 'ruwa' || zone === 'rusape') for (let z = start + 20; z < start + SIZE; z += 28) { const x = roadX(z) - 12; put(G.box, M.trunk, x, .5, z, 1.4, 1, 2.6); put(G.box, z % 56 < 28 ? M.shirt : M.white, x, 2.3, z, 2.4, .12, 3.2); put(G.head, M.skin, x - 1, 1.5, z); put(G.box, M.roof, x - 1, .8, z, .4, 1.1, .3); }
  if (zone === 'marondera') { const z = start + 150, x = roadX(z) - 15; put(G.box, M.shirt, x, 4.2, z, 9, .5, 14); for (const d of [-5, 5]) { put(G.box, M.white, x, 2, z + d, .35, 4, .35); put(G.box, M.roof, x, .8, z + d / 2, .8, 1.6, .5); } }
  
  if (['ruwa', 'marondera', 'macheke', 'headlands', 'rusape', 'nyazura'].includes(zone)) {
    if (i % 2 === 0) {
      const z = start + 120, x = roadX(z) - 30;
      for (let n = 0; n < 3; n++) house(x - n * 9, z + n * 4, 3, 6, 18);
      put(G.pole, M.white, x + 8, 3, z, .5, .75, .5); put(G.box, TIN[0], x + 8.8, 5.6, z, 1.6, .9, .08);
      const m = sign(`${zone.toUpperCase()} SCHOOL`); m.position.set(roadX(z - 20) - 13, roadY(z - 20) + 2.6, z - 20); group.add(m);
    }
  }
  if (zone === 'wood') for (let r = 0; r < 4; r++) for (let z = start + 180; z < start + 290; z += 7) {
    const x = roadX(z) + (i % 2 ? 1 : -1) * (21 + r * 5); put(G.pole, BARK, x, 5, z, 1.2, 1.25, 1.2); put(G.leaf, GUM, x, 11, z, .55, 1.3, .55);
  }
  if (!leg && start <= 5110 && start + SIZE > 5110) {
    ['WELCOME TO', 'MUTARE'].forEach((word, row) => [...word].forEach((ch, k) => GLYPH[ch]?.split('').forEach((bit, p) => {
      if (bit !== '1') return;
      const col = k * 4 + p % 3 - (word.length * 4 - 1) / 2, up = (1 - row) * 6 + 4 - Math.floor(p / 3);
      for (const o of [-.22, .22]) { const d = 36 - col * .9 + o, z = 5090 + up * 2.2; put(G.rock, BRIGHT, roadX(z) + d, mound(d, z) + .5, z, .22, .25, .3); }
    })));
    group.add(grid(Array.from({ length: 31 }, (_, n) => 6 + n * 2), Array.from({ length: 31 }, (_, n) => 5086 + n * 2), (d, z) => [roadX(z) + d, roadY(z) - flyAt(z) + mound(d, z) - .05, z, ((d - 36) / 23) ** 2 + ((z - 5101) / 17) ** 2 < 1 ? SOIL : LAWN], LAND));
  }
  const mid = start + 150, u = leg ? END - mid : mid;
  if (u > 1750 && u < 4300 && !town) for (let n = 0; n < 4; n++) put(G.field, n % 2 ? M.leaf : M.ground, roadX(start + n * 70 + 40) + (n % 2 ? 1 : -1) * 85, .05, start + n * 70 + 40, 26, 1, 26);
  if (u >= 1800 && u < 2100) { const z = mid, x = roadX(z) - 20; house(x, z, 1, 8, 16); put(G.box, M.shirt, x + 7, 4, z, 6, .4, 12); for (const d of [-4, 4]) put(G.box, M.white, x + 9, 2, z + d, .3, 4, .3); const q = sign('HALFWAY HOUSE'); q.position.set(roadX(z - 18) + 12, roadY(z - 18) + 3, z - 18); group.add(q); }
  for (const s of [stops[0], stops[stops.length - 1]]) for (let k = -4; k <= 4; k++) {
    const z = s.z + k * 7;
    if (z < start || z >= start + SIZE) continue;
    const x = roadX(z);
    put(G.box, M.white, x + 20, .1, z + 3.4, 11, .06, .18);
    if (k % 2 === 0) { put(G.box, M.roof, x + 28, 3.2, z, 4, .2, 6); put(G.box, M.white, x + 29.8, 1.6, z, .2, 3.2, .2); put(G.head, M.skin, x + 27.5, 1.6, z); put(G.box, M.shirt, x + 27.5, .8, z, .4, 1.1, .3); }
  }
  for (let n = 0; n < (pass ? 0 : town ? 5 : zone === 'kopje' ? 34 : 70); n++) {
    const z = start + rnd(0, SIZE), x = roadX(z) + side() * (town ? rnd(55, 90) : rnd(15, 55)), k = rnd(.7, 1.25), leaf = n % 3 ? M.leaf : M.leaf2;
    put(G.trunk, M.trunk, x, 2 * k, z, k, k, k);
    for (const [dx, dy, s] of [[0, 4.4, 1], [-1.7, 3.8, .65], [1.6, 4, .7]]) put(G.leaf, leaf, x + dx * k, dy * k, z + dx * .4, s * k, s * k * .34, s * k);
  }
  for (let n = 0; n < (pass ? 0 : zone === 'kopje' ? 7 : town ? 0 : 2); n++) {
    const z = start + rnd(0, SIZE), x = roadX(z) + side() * rnd(30, 90);
    for (const [dx, dy, s] of [[0, 1, 1.8], [3.6, .6, 1.2], [-3.3, .5, 1.1], [.6, 4.2, 1.1], [-.2, 6.3, .7], [2.5, 3, .8]]) put(G.rock, M.rock, x + dx, dy, z + dx * .5, s, s * .75, s);
  }
  for (let n = 0; n < (pass ? 0 : 420); n++) { const z = start + rnd(0, SIZE), k = rnd(.6, 1.6); put(G.grass, M.grass, roadX(z) + side() * rnd(10, 34), .3 * k, z, k, k, k); }
  const wires = [];
  for (let z = start; z < start + SIZE; z += 30) {
    if (z < 80 || z > END - 80) continue; put(G.pole, M.pole, roadX(z) - 11.8, 4, z); put(G.box, M.pole, roadX(z) - 11.8, 7.6, z, 1.8, .14, .14);
    if (!circle(z) && !circle(z + 30)) for (const w of [-.8, .8]) for (let k = 0; k < 5; k++) for (const t of [k / 5, (k + 1) / 5]) { const q = z + 30 * t; wires.push(roadX(q) - 11.8 + w, roadY(q) + 7.7 - 2.4 * t * (1 - t), q); }
  }
  const lines = new T.BufferGeometry(); lines.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
  group.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0x222222 })));
  const place = (text, z, y = 3) => { const m = sign(text); m.position.set(roadX(z) + 12, roadY(z) + y, z); group.add(m); put(G.box, M.pole, roadX(z) + 12, y / 2, z + .3, .2, y, .2); };
  const inside = z => z >= start && z < start + SIZE, last = stops[stops.length - 1];
  for (let z = 300; z < END - 200; z += 700) if (inside(z)) { const k = Math.round(kmFromHarare(leg ? END - z : z)); place(`Mutare ${263 - k} · Harare ${k} km`, z); }
  for (const s of stops) if (inside(s.z)) {
    place(s.name, s.z + 10, 4);
    const x = roadX(s.z) + 11.5;
    put(G.box, M.roof, x, 3, s.z, 3, .2, 7);
    for (const d of [-3, 3]) put(G.box, M.white, x + 1.2, 1.5, s.z + d, .2, 3, .2);
    for (let n = 0; n < 6; n++) { put(G.box, n % 2 ? M.shirt : M.roof, x - .8 + n % 2 * .7, .85, s.z - 2.5 + n, .45, 1.2, .3); put(G.head, M.skin, x - .8 + n % 2 * .7, 1.68, s.z - 2.5 + n); }
  }
  for (const [name, z] of [['POLICE CHECKPOINT', 1050], ['RUSAPE TOLLGATE', 3050]]) if (inside(z)) {
    for (const d of [-9, 9]) put(G.box, M.white, roadX(z) + d, 2.7, z, .5, 5.4, .5);
    put(G.box, M.shirt, roadX(z), 5.5, z, 18.5, .4, .5);
    const m = sign(name); m.position.set(roadX(z), roadY(z) + 6.5, z); group.add(m);
  }
  for (const [geo, material, list] of lists.values()) { const im = new T.InstancedMesh(geo, material, list.length); list.forEach((m, n) => im.setMatrixAt(n, m)); group.add(im); }
  if (spots.length) { const { near, far } = scatter(spots); group.add(near, far); group.userData = { near, far, z: start + SIZE / 2 }; }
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
    for (const { userData: d } of live.values()) if (d.near) { d.near.visible = loaded && Math.abs(d.z - z) < 330; d.far.visible = !d.near.visible; }
    const now = Math.floor(z / SIZE), want = [now - 1, now, now + 1, now + 2];
    for (const i of [...live.keys()]) if (!want.includes(i)) drop(i);
    for (const i of want) if (!live.has(i)) { const g = build(i); scene.add(g); live.set(i, g); break; }
  };
  ready.then(() => [...live.keys()].forEach(drop)); // rebuild once the models arrive
  update.clear = () => [...live.keys()].forEach(drop);
  return update;
}
