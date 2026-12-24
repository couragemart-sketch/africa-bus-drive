import * as T from 'three';
import { roadX, roadY, zoneAt, leg, END } from './route.js';
import { laneOffset, DUAL_FROM } from './mutare.js';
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
  // Traffic lights at the corridor junctions: 12 s green, 8 s red.
  const marks = [580, 1480, 2040, 2490, 3380, 3990, 4820, 4900], road = new T.MeshLambertMaterial({ color: 0x3a3d40 });
  const lights = marks.map(() => { const g = new T.Group(), bulb = new T.MeshBasicMaterial();
    const slab = new T.Mesh(cube, road); slab.scale.set(46, .1, 8); slab.position.y = .02; g.add(slab);
    for (const x of [-8, 8]) { const p = new T.Mesh(cube, black); p.scale.set(.2, 4, .2); p.position.set(x, 2, Math.sign(x) * -5); const l = new T.Mesh(cube, bulb); l.scale.set(.6, .6, .6); l.position.set(x, 4.2, p.position.z); g.add(p, l); }
    scene.add(g); return { g, bulb }; });
  function update(dt, bus) {
    let hit = false; clock += dt;
    for (const c of cars) {
      const cu = leg ? END - c.z : c.z, dual = cu > DUAL_FROM;
      let v = c.cruise, target = laneOffset(cu, c.dir * (leg ? -1 : 1), c.len > 6) * (leg ? -1 : 1);
      if (c.dir > 0) {
        const gap = bus.z - c.z, slow = Math.abs(bus.v) < c.cruise - 3 && bus.x > roadX(bus.z);
        const clear = !cars.some(o => o.dir < 0 && o.z - c.z > -10 && o.z - c.z < 140);
        if (!dual && slow && gap > -12 && gap < 35 && (clear || c.off < 0)) target = -3.5;
        else if (gap > 0 && gap < 16 && Math.abs(roadX(c.z) + c.off - bus.x) < 2.3) v = Math.max(0, Math.min(v, bus.v));
      }
      for (const o of cars) if (o !== c && o.dir === c.dir && Math.abs(o.off - c.off) < 2.3) { const d = (o.z - c.z) * c.dir; if (d > 0 && d < (o.len + c.len) / 2 + 6) v = Math.min(v, o.cruise * .8); }
      const u = leg ? END - c.z : c.z;
      if (!['wood', 'kopje', 'pass'].includes(zoneAt(c.z))) v *= .6;
      if (Math.abs(u - 3050) < 60) v = Math.min(v, 5);
      if (!c.stop && c.len < 6 && Math.abs(c.z - bus.z) > 220 && Math.random() < dt * .008) c.stop = 14;
      if (c.stop > 0) { c.stop = Math.max(0, c.stop - dt); v = 0; target = 8.4 * c.dir; }
      const red = clock % 20 > 12;
      if (red) for (const m of marks) { const d = ((leg ? END - m : m) - c.z) * c.dir - 7 - c.len / 2; if (d > -1 && d < 40) v = Math.min(v, Math.max(0, d * .5)); }
      if (c.dir < 0) { const d = c.z - bus.z; if (d > 0 && d < c.len + 14 && Math.abs(roadX(c.z) + c.off - bus.x) < 2.3) v = 0; }
      c.speed = (c.speed ?? v) + Math.max(-7 * dt, Math.min(2.5 * dt, v - (c.speed ?? v))); v = c.speed;
      for (const [l, col] of c.mesh.userData.lamps) l.material.color.setHex(c.stop && clock % .8 < .4 ? 0xffa000 : col === 0xc01818 && v < c.cruise * .8 ? 0xff3030 : col === 0xc01818 ? 0x7a1010 : col);
      c.off += Math.max(-3 * dt, Math.min(3 * dt, target - c.off));
      c.z += v * c.dir * dt;
      if (c.z < bus.z - 160) c.z = bus.z + 320 + Math.random() * 350;
      if (c.z > bus.z + 800) c.z = bus.z - 130;
      const x = roadX(c.z) + c.off, slope = (roadY(c.z + 2) - roadY(c.z - 2)) / 4;
      c.mesh.position.set(x, roadY(c.z), c.z);
      c.mesh.rotation.set(-slope * c.dir, Math.atan((roadX(c.z + 2) - roadX(c.z - 2)) / 4) + (c.dir < 0 ? Math.PI : 0), 0, 'YXZ');
      // Solid: push the player's bus out of the overlap instead of letting it pass through.
      const reach = (c.len + bus.len) / 2, dz = bus.z - c.z, dx = bus.x - x;
      if (Math.abs(dz) < reach && Math.abs(dx) < 2.2) {
        if (!c.touch) hit = true;
        c.touch = true; c.speed = 0; bus.v = 0;
        if (2.2 - Math.abs(dx) < reach - Math.abs(dz)) bus.x = x + (Math.sign(dx) || 1) * 2.21; else bus.z = c.z + (Math.sign(dz) || -1) * (reach + .01);
      } else c.touch = false;
      c.mesh.visible = Math.abs(c.z - bus.z) < 260;
    }
    lights.forEach((l, i) => { const z = leg ? END - marks[i] : marks[i]; l.g.position.set(roadX(z), roadY(z), z); l.bulb.color.setHex(clock % 20 > 12 ? 0xff2a1a : 0x22dd44); });
    return hit;
  }
  update.cars = cars;
  return update;
}
