import * as T from 'three';
import { roadX, roadY, zoneAt, leg, END } from './route.js';
const glass = new T.MeshPhongMaterial({ color: 0x1b3440 }), black = new T.MeshPhongMaterial({ color: 0x111111 });
const cube = new T.BoxGeometry(1, 1, 1), tyre = new T.CylinderGeometry(.4, .4, .3, 10); tyre.rotateZ(Math.PI / 2);
// [length, parts as width, height, depth, y, z, isGlass]
const KINDS = {
  kombi: [5, [[1.9, 1.3, 5, 1.15, 0], [1.8, .5, .1, 2, 1.9, 1], [1.85, .6, 4.2, 2.1, -.3, 1], [1.9, .15, 4.3, 2.45, -.3]]],
  sedan: [4.3, [[1.85, .7, 4.3, .8, 0], [1.7, .55, 2.2, 1.4, -.2, 1], [1.72, .1, 1.7, 1.72, -.3]]],
  truck: [9, [[2.4, 2, 2.2, 1.8, 3.3], [2.42, .7, .1, 2.3, 4.4, 1], [2.5, 2.4, 6.4, 2.3, -1.2]]]
};
export function createTraffic(scene) {
  const cars = Array.from({ length: 9 }, (_, i) => {
    const kind = ['kombi', 'sedan', 'truck'][i % 3], [len, parts] = KINDS[kind], mesh = new T.Group();
    const paint = new T.MeshPhongMaterial({ color: [0xd35400, 0x2c3e50, 0xecf0f1, 0xc0392b, 0x2471a3][i % 5] });
    for (const [w, h, d, y, z, g] of parts) { const m = new T.Mesh(cube, g ? glass : paint); m.scale.set(w, h, d); m.position.set(0, y, z); mesh.add(m); }
    for (const x of [-.9, .9]) for (const z of [-len * .32, len * .32]) { const m = new T.Mesh(tyre, black); m.position.set(x, .4, z); mesh.add(m); }
    for (const x of [-.65, .65]) for (const [z, c] of [[len / 2 + .12, 0xfff2c0], [-len / 2 - .12, 0xc01818]]) { const l = new T.Mesh(cube, new T.MeshBasicMaterial({ color: c })); (mesh.userData.lamps ||= []).push([l, c]); l.scale.set(.4, .22, .08); l.position.set(x, .95, z); mesh.add(l); }
    for (const x of [-1.15, 1.15]) { const m = new T.Mesh(cube, black); m.scale.set(.18, .3, .12); m.position.set(x, kind === 'truck' ? 2.3 : 1.5, len * .3); mesh.add(m); }
    scene.add(mesh);
    const dir = i < 4 ? 1 : -1;
    return { mesh, len, dir, z: 140 + i * 170, cruise: kind === 'truck' ? 11 : dir > 0 ? 17 : 20, off: 3.5 * dir };
  });
  let clock = 0;
  return function update(dt, bus) {
    let hit = false; clock += dt;
    for (const c of cars) {
      let v = c.cruise, target = 3.5 * c.dir;
      if (c.dir > 0) {
        const gap = bus.z - c.z, slow = Math.abs(bus.v) < c.cruise - 3 && bus.x > roadX(bus.z);
        const clear = !cars.some(o => o.dir < 0 && o.z - c.z > -10 && o.z - c.z < 140);
        if (slow && gap > -12 && gap < 35 && (clear || c.off < 0)) target = -3.5;
        else if (gap > 0 && gap < 16 && Math.abs(roadX(c.z) + c.off - bus.x) < 2.3) v = Math.max(0, Math.min(v, bus.v));
      }
      for (const o of cars) if (o !== c && o.dir === c.dir) { const d = (o.z - c.z) * c.dir; if (d > 0 && d < (o.len + c.len) / 2 + 6) v = Math.min(v, o.cruise * .8); }
      const u = leg ? END - c.z : c.z;
      if (!['wood', 'kopje', 'pass'].includes(zoneAt(c.z))) v *= .6;
      if (Math.abs(u - 3050) < 60) v = Math.min(v, 5);
      if (!c.stop && c.len < 6 && Math.abs(c.z - bus.z) > 220 && Math.random() < dt * .008) c.stop = 14;
      if (c.stop > 0) { c.stop = Math.max(0, c.stop - dt); v = 0; target = 8.4 * c.dir; }
      c.speed = (c.speed ?? v) + Math.max(-7 * dt, Math.min(2.5 * dt, v - (c.speed ?? v))); v = c.speed;
      for (const [l, col] of c.mesh.userData.lamps) l.material.color.setHex(c.stop && clock % .8 < .4 ? 0xffa000 : col === 0xc01818 && v < c.cruise * .8 ? 0xff3030 : col === 0xc01818 ? 0x7a1010 : col);
      c.off += Math.max(-3 * dt, Math.min(3 * dt, target - c.off));
      c.z += v * c.dir * dt;
      if (c.z < bus.z - 160) c.z = bus.z + 320 + Math.random() * 350;
      if (c.z > bus.z + 800) c.z = bus.z - 130;
      const x = roadX(c.z) + c.off, slope = (roadY(c.z + 2) - roadY(c.z - 2)) / 4;
      c.mesh.position.set(x, roadY(c.z), c.z);
      c.mesh.rotation.set(-slope * c.dir, Math.atan((roadX(c.z + 2) - roadX(c.z - 2)) / 4) + (c.dir < 0 ? Math.PI : 0), 0, 'YXZ');
      if (Math.abs(c.z - bus.z) < (c.len + bus.len) / 2 && Math.abs(x - bus.x) < 2.1) { hit = true; c.z = bus.z + (c.z > bus.z ? 45 : -45); }
    }
    return hit;
  };
}
