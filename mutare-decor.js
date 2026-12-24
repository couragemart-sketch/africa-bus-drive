import * as T from 'three';
import { roadX, roadY, flyAt, leg, END } from './route.js';
import { ROUNDABOUT, LANE, MEDIAN } from './mutare.js';
export function mutareDecor(start, size, { put, box, mat, sign, ribbon, group }) {
  const z = u => (leg ? END - u : u), inside = v => v >= start && v < start + size;
  const each = (from, to, step, fn) => { for (let u = from; u <= to; u += step) if (inside(z(u))) fn(z(u), u); };
  // Raised median with trees and lamps; guardrails on bridge and pass.
  each(4300, 5180, 6, (v, u) => {
    if (Math.abs(u - ROUNDABOUT) < 30) return;
    const x = roadX(v);
    put(box, mat.white, x, .15, v, MEDIAN * .6, .3, 6.2);
    if (u > 4760 && u < 4940 && u % 4 === 0) { put(box, mat.trunk, x, 1.3, v, .25, 2.4, .25); put(box, mat.leaf, x, 3, v, 1.6, 1.4, 1.6); }
    if (u < 4680 || (u > 4960 && u < 5180)) for (const e of [-1, 1]) put(box, mat.pole, x + e * (MEDIAN / 2 + LANE * 2 + .8), .7, v, .2, .6, 6.2);
  });
  // Flyover piers and railway underneath.
  each(4990, 5150, 20, v => { const h = flyAt(v); if (h > 1.5) for (const e of [-6, 6]) put(box, mat.white, roadX(v) + e, -h / 2 - .2, v, 1, h, 1); });
  each(5070, 5070, 1, v => { for (const d of [-1, 1]) put(box, mat.pole, roadX(v), .05 - flyAt(v), v + d, 90, .15, .18); });
  // Dublin Road roundabout and cross streets.
  const slab = (u, w, d) => { if (inside(z(u))) put(box, mat.tar, roadX(z(u)), .02, z(u), w, .08, d); };
  if (inside(z(ROUNDABOUT))) {
    const v = z(ROUNDABOUT), x = roadX(v), y = roadY(v);
    for (const [r, h, m] of [[15, .05, mat.tar], [5.5, .5, mat.leaf]]) { const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 28), m); o.position.set(x, y + h / 2 + .02, v); group.add(o); }
  }
  for (const u of [4900, 4820]) { slab(u, 60, 10); for (const d of [-7, 7]) if (inside(z(u + d))) for (let k = -7; k <= 7; k += 2) put(box, mat.white, roadX(z(u + d)) + k, .1, z(u + d), .8, .04, 2.5); }
  for (const u of [4735, 4700]) if (inside(z(u))) put(box, mat.tar, roadX(z(u)) + (leg ? -22 : 22), .02, z(u), 30, .08, 8);
  const signs = [[5250, 'A9 CBD'], [4950, 'MUTARE CBD 60'], [4750, 'A3 HARARE 80'], [4670, 'STEEP CLIMB'], [4560, 'SHARP BENDS'], [4470, 'FALLING ROCKS'], [4360, 'CHRISTMAS PASS'], [4320, 'STEEP DESCENT']];
  for (const [u, text] of signs) if (inside(z(u))) { const v = z(u), m = sign(text); m.position.set(roadX(v) + 12, roadY(v) + 3, v); group.add(m); put(box, mat.pole, roadX(v) + 12, 1.5, v + .1, .2, 3, .2); }
}
