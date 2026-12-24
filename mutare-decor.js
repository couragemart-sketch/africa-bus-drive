import * as T from 'three';
import { roadX, roadY, flyAt, leg, END, stops } from './route.js';
import { ROUNDABOUT, DUAL_FROM } from './mutare.js';
// [u, sides]: 2 = signalled crossroads, 1 / -1 = T-junction
export const JUNCTIONS = [[580, 1], [1480, -1], [2040, 1], [2490, -1], [3380, 1], [3990, -1], [4700, 1], [4735, -1], [4820, 2], [4900, 2]];
const basic = c => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
const PAINT = basic(0xe8e8de), KERB = basic(0xa9a9a2), RAIL = basic(0x8d949a), ROAD = basic(0x47494b);
export function mutareDecor(start, size, { put, box, mat, sign, group }) {
  const z = u => (leg ? END - u : u), inside = v => v >= start && v < start + size;
  const U = v => (leg ? END - v : v), gap = u => Math.abs(u - ROUNDABOUT) < 30 || JUNCTIONS.some(j => Math.abs(u - j[0]) < 9);
  const quads = (p, m) => { if (!p.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); group.add(new T.Mesh(g, m)); };
  // Strip that follows the spline: between offsets a..b at heights ya..yb.
  const strip = (a, b, ya, yb, m, keep, step = 3, len = step) => {
    const p = [];
    for (let v = start; v < start + size; v += step) {
      if (!keep(U(v))) continue;
      const w = v + len, A = [roadX(v) + a, roadY(v) + ya, v], B = [roadX(v) + b, roadY(v) + yb, v], C = [roadX(w) + a, roadY(w) + ya, w], D = [roadX(w) + b, roadY(w) + yb, w];
      p.push(...A, ...C, ...B, ...B, ...C, ...D);
    }
    quads(p, m);
  };
  const dual = u => u > DUAL_FROM && u < 5180 && !gap(u), rail = u => (u > 4300 && u < 4680) || (u > 4960 && u < 5180);
  strip(-.6, .6, .22, .22, KERB, dual); for (const e of [-.6, .6]) strip(e, e, 0, .22, KERB, dual);
  for (const e of [-4.6, 4.6]) strip(e - .07, e + .07, .07, .07, PAINT, u => dual(u), 9, 3);
  for (const e of [-9.2, 9.2]) strip(e, e, .5, .85, RAIL, rail);
  for (let v = start; v < start + size; v += 6) if (rail(U(v))) for (const e of [-9.2, 9.2]) put(box, mat.pole, roadX(v) + e, .35, v, .12, .7, .12);
  for (let u = 4764; u < 4940; u += 12) if (inside(z(u)) && !gap(u)) { const v = z(u); put(box, mat.trunk, roadX(v), 1.3, v, .25, 2.4, .25); put(box, mat.leaf, roadX(v), 3, v, 1, 1.4, 1.6); }
  for (let u = 4990; u <= 5150; u += 20) { const v = z(u), h = flyAt(v); if (inside(v) && h > 1.5) for (const e of [-6, 6]) put(box, mat.white, roadX(v) + e, -h / 2 - .2, v, 1, h, 1); }
  if (inside(z(5070))) for (const d of [-1, 1]) put(box, mat.pole, roadX(z(5070)), .05 - flyAt(z(5070)), z(5070) + d, 90, .15, .18);
  // Side roads with filleted kerb returns, stop lines and zebra crossings.
  for (const [u, sides] of JUNCTIONS) {
    const v = z(u); if (!inside(v)) continue;
    const x = roadX(v), y = roadY(v) + .06;
    for (const s of sides === 2 ? [1, -1] : [sides * (leg ? -1 : 1)]) {
      const sh = new T.Shape().moveTo(8.4 * s, -10).quadraticCurveTo(8.4 * s, -4, 15 * s, -4).lineTo(60 * s, -4).lineTo(60 * s, 4).lineTo(15 * s, 4).quadraticCurveTo(8.4 * s, 4, 8.4 * s, 10);
      const m = new T.Mesh(new T.ShapeGeometry(sh).rotateX(Math.PI / 2), ROAD); m.position.set(x, y, v); group.add(m);
      put(box, mat.white, x + s * 13.6, .1, v - s * 2, .35, .03, 3.8);
      for (let k = -3; k <= 3; k += 1.2) put(box, mat.white, x + s * 11, .1, v + k, 2, .03, .6);
    }
    if (sides === 2) for (const d of [-7, 7]) for (let k = -8; k <= 8; k += 1.4) put(box, mat.white, roadX(v + d) + k, .09, v + d, .7, .03, 2.4);
    if (sides === 2) for (const d of [-9, 9]) put(box, mat.white, roadX(v + d) + Math.sign(d) * -4.6, .1, v + d, 7.4, .03, .35);
  }
  // Dublin Road roundabout: two lanes, splitter islands, yield lines.
  if (inside(z(ROUNDABOUT))) {
    const v = z(ROUNDABOUT), x = roadX(v), y = roadY(v);
    const flat = (g, m, h, dx = 0, dz = 0) => { const o = new T.Mesh(g.rotateX(-Math.PI / 2), m); o.position.set(x + dx, y + h, v + dz); group.add(o); };
    flat(new T.CircleGeometry(16, 48), ROAD, .08); flat(new T.CircleGeometry(5.5, 32), mat.leaf, .35); flat(new T.RingGeometry(5.5, 6.2, 32), KERB, .36);
    for (let k = 0; k < 20; k++) flat(new T.RingGeometry(10.6, 10.8, 4, 1, k * Math.PI / 10, .18), PAINT, .11);
    flat(new T.RingGeometry(15.5, 15.75, 48), PAINT, .11);
    for (const s of [-1, 1]) {
      const tri = new T.Shape().moveTo(-1.6, 0).lineTo(1.6, 0).lineTo(0, 9);
      flat(new T.ShapeGeometry(tri).rotateZ(s > 0 ? Math.PI / 2 * 0 : Math.PI), KERB, .14, 0, -s * 17);
      for (let k = 2; k < 8.5; k += 1) put(box, mat.white, x - s * k, .14, v - s * 17, .55, .03, .5);
    }
  }
  // Bus rank aprons: one continuous surface with tapered entry and exit.
  for (const s of stops) if ((s.z === 20 || s.z === END - 20) && inside(s.z)) {
    const sh = new T.Shape().moveTo(8.4, -50).quadraticCurveTo(10, -36, 30, -34).lineTo(30, 34).quadraticCurveTo(10, 36, 8.4, 50);
    const m = new T.Mesh(new T.ShapeGeometry(sh).rotateX(Math.PI / 2), ROAD); m.position.set(roadX(s.z), roadY(s.z) + .05, s.z); group.add(m);
  }
  // Roundabout exits (seen leaving Sakubva): right to industry, left to the suburb.
  if (inside(z(ROUNDABOUT))) {
    const v = z(ROUNDABOUT), x = roadX(v), y = roadY(v), left = leg ? 1 : -1, side = v + (leg ? 1 : -1) * 13;
    for (const s of [1, -1]) {
      const sh = new T.Shape().moveTo(13 * s, -9).quadraticCurveTo(16 * s, -4.5, 24 * s, -4.5).lineTo(85 * s, -4.5).lineTo(85 * s, 4.5).lineTo(24 * s, 4.5).quadraticCurveTo(16 * s, 4.5, 13 * s, 9);
      const m = new T.Mesh(new T.ShapeGeometry(sh).rotateX(Math.PI / 2), ROAD); m.position.set(x, y + .06, v); group.add(m);
      for (let d = 20; d < 82; d += 6) put(box, mat.white, x + s * d, .12, v, 3, .03, .18);
    }
    for (const d of [30, 52, 74]) { // warehouses with loading bays and trucks
      const a = x - left * d;
      put(box, mat.white, a, 3, side, 17, 6, 13); put(box, mat.rock, a, 6.2, side, 18, .5, 14);
      put(box, mat.tar, a, .02, v + (side - v) * .45, 16, .1, 4);
      for (const k of [-4.5, 4.5]) put(box, mat.pole, a + k, 1.6, side - (side - v) * .52, 3.5, 3.2, .2);
      put(box, mat.shirt, a, 1.5, v + (side - v) * .45, 6, 2.2, 2.4); put(box, mat.roof, a - left * 4, 1.2, v + (side - v) * .45, 1.8, 2.2, 2.4);
    }
    for (const d of [28, 41, 54, 67, 80]) { // houses inside perimeter walls, gate facing the street
      const a = x + left * d, q = v + (side - v) * 1.15, near = q - (side - v) * .6;
      put(box, mat.white, a, 1.4, q, 6.5, 2.8, 5.5); put(box, mat.shirt, a, 3.1, q, 7.4, .6, 6.4);
      for (const e of [-4, 4]) { put(box, mat.rock, a + e, .7, q, .25, 1.4, 11.5); put(box, mat.rock, a + e * .65, .7, near, 2.8, 1.4, .25); }
      put(box, mat.rock, a, .7, q + (side - v) * .45, 8, 1.4, .25); put(box, mat.tar, a, .03, v + (side - v) * .62, 2.6, .08, Math.abs(side - v) * .6);
    }
  }
  const signs = [[5250, 'A9 CBD'], [4950, 'MUTARE CBD 60'], [4750, 'A3 HARARE 80'], [4670, 'STEEP CLIMB'], [4560, 'SHARP BENDS'], [4470, 'FALLING ROCKS'], [4360, 'CHRISTMAS PASS'], [4320, 'STEEP DESCENT']];
  for (const [u, text] of signs) if (inside(z(u))) {
    const v = z(u), m = sign(text); m.scale.setScalar(.7); m.position.set(roadX(v) + 11.6, roadY(v) + 2.7, v); group.add(m);
    for (const dx of [-1.7, .6]) put(box, mat.pole, roadX(v) + 11.6 + dx, 1.5, v + .1, .18, 3.1, .18);
  }
}
