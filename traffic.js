import * as T from 'three';
import { roadX, roadY, flyAt, zoneAt, leg, END } from './route.js';
import { ready, model, POOLS } from './assets.js';
import { LANE, MEDIAN, ROUNDABOUT, ROUNDABOUT2, bulge } from './mutare.js';
import { loadCars, dressCar } from '../car-fleet.js';
const glass = new T.MeshPhongMaterial({ color: 0x1b3440 }), black = new T.MeshPhongMaterial({ color: 0x111111 });
const cube = new T.BoxGeometry(1, 1, 1), tyre = new T.CylinderGeometry(.4, .4, .3, 10); tyre.rotateZ(Math.PI / 2);
// [length, parts as width, height, depth, y, z, isGlass]
const KINDS = {
  kombi: [5, [[1.9, 1.3, 5, 1.15, 0], [1.8, .5, .1, 2, 1.9, 1], [1.85, .6, 4.2, 2.1, -.3, 1], [1.9, .15, 4.3, 2.45, -.3]]],
  sedan: [4.3, [[1.85, .7, 4.3, .8, 0], [1.7, .55, 2.2, 1.4, -.2, 1], [1.72, .1, 1.7, 1.72, -.3]]],
  pickup: [5.2, [[2.1, .8, 5.2, .9, 0], [1.9, .7, 2, 1.6, .4, 1]]],
  truck: [9, [[2.4, 2, 2.2, 1.8, 3.3], [2.42, .7, .1, 2.3, 4.4, 1], [2.5, 2.4, 6.4, 2.3, -1.2]]]
};
export function createTraffic(scene) {
  const cars = Array.from({ length: 22 }, (_, i) => {
    const kind = i < 9 ? ['kombi', 'sedan', 'truck'][i % 3] : i < 12 ? 'pickup' : 'sedan', [len, parts] = KINDS[kind], mesh = new T.Group();
    const paint = new T.MeshPhongMaterial({ color: [0xd35400, 0x2c3e50, 0xecf0f1, 0xc0392b, 0x2471a3][i % 5] });
    for (const [w, h, d, y, z, g] of parts) { const m = new T.Mesh(cube, g ? glass : paint); m.scale.set(w, h, d); m.position.set(0, y, z); mesh.add(m); }
    for (const x of [-.9, .9]) for (const z of [-len * .32, len * .32]) { const m = new T.Mesh(tyre, black); m.position.set(x, .4, z); mesh.add(m); }
    for (const x of [-.65, .65]) for (const [z, c] of [[len / 2 + .12, 0xfff2c0], [-len / 2 - .12, 0xc01818]]) { const l = new T.Mesh(cube, new T.MeshBasicMaterial({ color: c })); (mesh.userData.lamps ||= []).push([l, c]); l.scale.set(.4, .22, .08); l.position.set(x, .95, z); mesh.add(l); }
    for (const x of [-1.15, 1.15]) { const m = new T.Mesh(cube, black); m.scale.set(.18, .3, .12); m.position.set(x, kind === 'truck' ? 2.3 : 1.5, len * .3); mesh.add(m); }
    scene.add(mesh);
    const dir = (i < 9 ? i < 5 : i % 2) ? 1 : -1;
    // Slots 12 to 21 are the GLB cars, spread between the buses and pickups.
    return { mesh, len, dir, car: i >= 12, z: i < 12 ? 140 + i * 105 : 100 + (i - 12) * 95, cruise: kind === 'truck' ? 11 : 15 + (i * 3) % 7, lane: 0, want: 0, wait: 0, calm: 0, yaw: 0, roll: 0, steer: 0, off: (MEDIAN / 2 + LANE * 1.5) * dir };
  });
  // Do not start a car inside a vehicle going the same way.
  for (const c of cars.slice(12)) while (cars.some(o => o !== c && o.dir === c.dir && Math.abs(o.z - c.z) < 30)) c.z += 17;
  let clock = 0;
  // Traffic lights at the corridor junctions: 12 s green, 8 s red.
  const marks = [580, 1480, 2040, 2490, 3380, 3990, 4820, 4900], road = new T.MeshLambertMaterial({ color: 0x3a3d40 });
  const lights = marks.map(() => { const g = new T.Group(), bulb = new T.MeshBasicMaterial();
    
    for (const x of [-9.6, 9.6]) { const p = new T.Mesh(cube, black); p.scale.set(.14, 4, .14); p.position.set(x, 2, Math.sign(x) * -5); const l = new T.Mesh(cube, bulb); l.scale.set(.26, .26, .48); l.position.set(x, 4.45, p.position.z); const box = new T.Mesh(cube, black); box.scale.set(.46, 1.1, .42); box.position.set(x, 4.2, p.position.z); g.add(p, box, l); }
    scene.add(g); return { g, bulb }; });
  // Keep left: lane 0 is the outer (slow) lane, lane 1 the inner passing lane beside the median.
  const ring = c => c.dir * 6 * bulge(leg ? END - c.z : c.z);
  const laneX = (c, lane) => c.dir * (MEDIAN / 2 + LANE * (lane ? .5 : 1.5)) + ring(c);
  // Nearest vehicle ahead and behind in a lane, measured bumper to bumper.
  function scan(c, x, bus) {
    let ahead = 1e3, behind = 1e3, lead = 0;
    const see = (z, off, len, v) => {
      if (Math.abs(off - x) > 2.6) return;
      const d = (z - c.z) * c.dir, gap = Math.abs(d) - (len + c.len) / 2;
      if (d >= 0) { if (gap < ahead) { ahead = gap; lead = v; } } else behind = Math.min(behind, gap);
    };
    for (const o of cars) if (o !== c && o.dir === c.dir) { see(o.z, o.off, o.len, o.speed || 0); if (o.want !== o.lane) see(o.z, laneX(o, o.want), o.len, o.speed || 0); }
    see(bus.z, bus.x - roadX(bus.z), bus.len, bus.v * Math.cos(bus.h) * c.dir);
    return { ahead, behind, lead };
  }
  function step(dt, bus) {
    let hit = 0; clock += dt;
    for (const c of cars) {
      const u = leg ? END - c.z : c.z, here = scan(c, laneX(c, c.lane), bus);
      let v = c.cruise;
      if (!['wood', 'kopje', 'pass'].includes(zoneAt(c.z))) v *= .7;
      // Slow before bends: limit lateral acceleration using the curve 25 m ahead.
      for (const d of [8, 25]) { const q = c.z + d * c.dir, k = Math.abs(roadX(q + 4) - 2 * roadX(q) + roadX(q - 4)) / 16; v = Math.min(v, Math.max(6, Math.sqrt(2.2 / (k + 1e-4)))); }
      if (Math.abs(u - ROUNDABOUT) < 40 || Math.abs(u - ROUNDABOUT2) < 40) v = Math.min(v, 6);
      if (Math.abs(u - 3050) < 60) v = Math.min(v, 5);
      // Overtake: signal first, then move only when the other lane has a safe gap.
      if (c.want === c.lane && !c.stop) {
        const other = 1 - c.lane, there = scan(c, laneX(c, other), bus), safe = there.ahead > 18 && there.behind > 14;
        const pass = !c.lane && here.ahead < 30 && here.lead < v - 2, back = c.lane && (there.ahead > 40 && safe);
        c.calm = back ? c.calm + dt : 0;
        if (safe && Math.abs(u - ROUNDABOUT) > 50 && (pass || c.calm > 1.5)) { c.want = other; c.wait = 1; }
      }
      if (c.want !== c.lane && (c.wait -= dt) <= 0) {
        const there = scan(c, laneX(c, c.want), bus);
        if (there.ahead > 10 && there.behind > 12) { c.lane = c.want; c.calm = 0; } else if (c.wait < -3) c.want = c.lane;
      }
      if (!c.stop && c.len < 6 && Math.abs(c.z - bus.z) > 220 && Math.random() < dt * .006) c.stop = 14;
      let target = laneX(c, c.lane) - ring(c);
      if (c.stop > 0) { c.stop = Math.max(0, c.stop - dt); v = 0; target = 8.4 * c.dir; }
      if (clock % 20 > 12) for (const m of marks) { const d = ((leg ? END - m : m) - c.z) * c.dir - 7 - c.len / 2; if (d > -1 && d < 40) v = Math.min(v, Math.max(0, d * .5)); }
      // Queue behind whatever is in the lane we occupy.
      const own = scan(c, c.off, bus);
      if (own.ahead < 35) v = Math.min(v, Math.max(0, own.lead + (own.ahead - 7) * .6));
      // Accident avoidance: player coming the wrong way or cutting across. Brake hard, take the shoulder.
      const closing = (c.speed || 0) - bus.v * Math.cos(bus.h) * c.dir, ahead = (bus.z - c.z) * c.dir;
      const danger = ahead > 0 && ahead < 12 + closing * 3 && closing > 1 && bus.v * Math.cos(bus.h) * c.dir < -1 && Math.abs(bus.x - roadX(bus.z) - laneX(c, c.lane)) < 3.4;
      c.evade = danger ? 2.5 : Math.max(0, (c.evade || 0) - dt);
      if (c.evade) { v = Math.min(v, ahead < 30 && ahead > 0 ? 4 : 7); target = 12 * c.dir; }
      c.speed = c.speed ?? v; c.speed += Math.max((c.evade ? -12 : -8) * dt, Math.min(2.2 * dt, v - c.speed)); c.speed = Math.max(0, c.speed);
      const before = c.off, move = Math.min(2.4, c.speed * .18) * dt;
      c.base = (c.base ?? target) + Math.max(-move, Math.min(move, (target - (c.base ?? target)) * Math.min(1, dt * (c.evade ? 6 : 2))));
      c.off = c.base + ring(c);
      const slope = (roadX(c.z + 1) - roadX(c.z - 1)) / 2, ds = Math.min(c.speed * dt / Math.hypot(1, slope), Math.max(0, own.ahead - .8));
      c.z += ds * c.dir;
      // Recycle out of view, never on top of another vehicle.
      if (c.z < bus.z - 260 || c.z > bus.z + 800) {
        const z = c.z < bus.z ? bus.z + 320 + Math.random() * 350 : bus.z - 200;
        if (!cars.some(o => o !== c && o.dir === c.dir && Math.abs(o.z - z) < 30)) { c.z = z; c.lane = c.want = 0; c.stop = 0; c.base = laneX(c, 0) - ring(c); c.off = laneX(c, 0); c.speed = c.cruise * .7; c.fresh = true; if (c.car) dressCar(c, cars); }
      }
      // Damped heading with look-ahead, plus body roll and front-wheel steering.
      const a = c.z - c.len * .35, b = c.z + c.len * .35, drift = ds > .001 ? Math.max(-.25, Math.min(.25, (c.off - before) / ds)) : 0;
      const yaw = Math.atan((roadX(b) - roadX(a)) / (b - a)) + drift * c.dir + (c.dir < 0 ? Math.PI : 0);
      const turn = c.fresh ? 0 : Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)), rate = turn * Math.min(1, dt * 6);
      c.yaw = c.fresh || c.fresh === undefined ? yaw : c.yaw + rate; c.fresh = false;
      c.steer += (Math.max(-.45, Math.min(.45, turn * 3)) - c.steer) * Math.min(1, dt * 5);
      c.roll += (Math.max(-.05, Math.min(.05, rate / dt * c.speed * .006)) - c.roll) * Math.min(1, dt * 3);
      c.wheels?.forEach(w => { if (w.name.startsWith('Wheel_F')) w.rotation.y = c.steer; });
      c.hubs?.forEach(w => { w.rotation.x += ds / w.userData.radius; });
      const x = roadX(c.z) + c.off, grade = (roadY(c.z + 2) - roadY(c.z - 2)) / 4;
      c.mesh.position.set(x, roadY(c.z), c.z);
      c.mesh.rotation.set(-grade * c.dir, c.yaw, c.roll, 'YXZ');
      const signal = c.want !== c.lane ? (c.want ? -1 : 1) : Math.abs(u - ROUNDABOUT) < 24 ? 1 : 0, blink = clock % .8 < .4;
      for (const [l, col] of c.mesh.userData.lamps) l.material.color.setHex(blink && (c.stop || c.evade || signal && Math.sign(l.position.x) === signal) ? 0xffa000 : col === 0xc01818 ? (v < c.speed - .5 || c.speed < 1 ? 0xff3030 : 0x7a1010) : col);
      // Solid contact with the player's bus.
      const reach = (c.len + bus.len) / 2, dz = bus.z - c.z, dx = bus.x - x;
      c.cool = Math.max(0, (c.cool || 0) - dt);
      if (Math.abs(dz) < reach && Math.abs(dx) < 2.4) {
        const side = Math.sign(dz) || c.dir, busV = bus.v * Math.cos(bus.h), closing = (c.speed * c.dir - busV) * side;
        if (c.cool <= 0 && closing > .5) { hit = Math.max(hit, closing); c.cool = 1.5; }
        if (2.4 - Math.abs(dx) < reach - Math.abs(dz)) { bus.x = x + (Math.sign(dx) || 1) * 2.45; bus.v *= 1 - Math.min(1, dt * 2); }
        else {
          // Only stop the player when driving INTO the car. The AI is the one moved clear.
          if (busV * side < 0) bus.v = 0;
          c.z = bus.z - side * (reach + .3);
        }
        c.speed = 0;
      }
      c.mesh.visible = Math.abs(c.z - bus.z) < 260;
    }
    return hit;
  }
  function update(dt, bus) {
    // Fixed small steps keep motion smooth when a phone drops frames.
    let hit = 0;
    const n = Math.max(1, Math.ceil(Math.min(dt, .05) * 60));
    for (let i = 0; i < n; i++) hit = Math.max(hit, step(Math.min(dt, .05) / n || .001, bus));
    bumped = 0; streets(Math.min(dt, .05), bus); hit = Math.max(hit, bumped);
    lights.forEach((l, i) => { const z = leg ? END - marks[i] : marks[i]; l.g.position.set(roadX(z), roadY(z), z); l.bulb.color.setHex(clock % 20 > 12 ? 0xff2a1a : 0x22dd44); });
    return hit;
  }
  // Back streets behind the CBD, with their own slow traffic. u = metres from Harare, d = distance from the main road.
  const STREETS = [[75, 4860, 5190], [105, 4860, 5190], [-75, 5015, 5100], [-105, 5015, 5100]];
  const CROSS = [[105, 4900], [105, 5060], [105, 5180], [-105, 5060]];
  const town = new T.Group(), tar = new T.MeshLambertMaterial({ color: 0x3a3d40, side: T.DoubleSide }), dash = new T.MeshLambertMaterial({ color: 0xe8e8de, side: T.DoubleSide });
  const place = (d, u) => { const z = leg ? END - u : u; return [roadX(z) + (leg ? -d : d), roadY(z) - flyAt(z), z]; };
  const patch = (d0, d1, u0, u1, lift, m) => {
    const p = [], add = (d, u) => { const [x, y, z] = place(d, u); p.push(x, y + lift, z); };
    const nu = Math.ceil((u1 - u0) / 6), nd = Math.ceil((d1 - d0) / 8);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nd; j++) {
      const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, c = d0 + (d1 - d0) * j / nd, e = d0 + (d1 - d0) * (j + 1) / nd;
      for (const [d, u] of [[c, a], [c, b], [e, a], [e, a], [c, b], [e, b]]) add(d, u);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); town.add(new T.Mesh(g, m));
  };
  function car(i) {
    const mesh = new T.Group(); mesh.userData.lamps = [];
    const paint = new T.MeshLambertMaterial({ color: [0xecf0f1, 0xc0392b, 0x8ecbea, 0xd4b06a, 0x2c3e50][i % 5] });
    for (const [w, h, l, y, z, mat] of [[1.8, .7, 4.2, .75, 0, paint], [1.65, .6, 2.2, 1.4, -.3, glass], [1.9, .4, 3.4, .35, 0, black]]) { const m = new T.Mesh(cube, mat); m.scale.set(w, h, l); m.position.set(0, y, z); mesh.add(m); }
    return mesh;
  }
  // Terminus roundabout: path = side arm, give way, circle clockwise (keep left), exit. Points are (d, metres from centre).
  const route = (from, to) => {
    const pts = [[from * 78, from * 2.2], [from * 45, from * 2.2], [from * 22, from * 2.3], [from * 15.5, from * 2.8]];
    const t0 = (from > 0 ? 0 : Math.PI) + .6; let t1 = (to > 0 ? 0 : Math.PI) - .6; while (t1 <= t0) t1 += Math.PI * 2;
    const n = Math.ceil((t1 - t0) / .4);
    for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; pts.push([9.5 * Math.cos(t), 9.5 * Math.sin(t)]); }
    pts.push([to * 15.5, -to * 2.8], [to * 22, -to * 2.3], [to * 45, -to * 2.2], [to * 78, -to * 2.2]);
    const curve = new T.CatmullRomCurve3(pts.map(([d, w]) => new T.Vector3(d, 0, w)), false, 'centripetal'), len = curve.getLength();
    let stop = 0; while (stop < len && Math.abs(curve.getPointAt(stop / len).x) > 16.5) stop += .5;
    return { curve, len, stop };
  };
  const ringCars = [ROUNDABOUT, ROUNDABOUT2].flatMap(centre => [[1, -1, 0], [-1, 1, .15], [1, 1, .5], [-1, -1, .65]].map(([a, b, start], i) => {
    const path = route(a, b); return { ...path, centre, mesh: car(i + 1), s: path.len * start, v: 0, at: new T.Vector3(), dir: new T.Vector3() };
  }));
  const sample = c => { const t = Math.min(1, c.s / c.len); c.curve.getPointAt(t, c.at); c.curve.getTangentAt(t, c.dir); };
  ringCars.forEach(sample);
  function roundabout(dt, bus) {
    const at = { x: (bus.x - roadX(bus.z)) * (leg ? -1 : 1), u: leg ? END - bus.z : bus.z };
    const ahead = (c, p, reach) => { const x = p.x - c.at.x, z = p.z - c.at.z, f = x * c.dir.x + z * c.dir.z; return f > 0 && f < reach && Math.abs(x * c.dir.z - z * c.dir.x) < 3; };
    for (const c of ringCars) {
      const busAt = { x: at.x, z: at.u - c.centre }, near = ringCars.filter(o => o.centre === c.centre);
      const main = cars.some(m => m.mesh.visible && Math.abs((leg ? END - m.z : m.z) - c.centre) < 24);
      let go = !ahead(c, busAt, 10) && !near.some(o => o !== c && ahead(c, o.at, 8));
      // Give way at the line to anything already on the roundabout, the main road, or the player.
      if (go && c.s < c.stop && c.s + 1.5 >= c.stop) go = !main && Math.hypot(busAt.x, busAt.z) > 24 && !near.some(o => o !== c && Math.hypot(o.at.x, o.at.z) < 14 && o.s >= o.stop);
      c.v = go ? Math.min(7, c.v + 3 * dt) : 0;
      const spot = () => place(c.at.x, c.centre + c.at.z), was = c.s, from = spot();
      c.s += c.v * dt; if (c.s >= c.len) c.s = 0;
      sample(c);
      if (solid(c, bus, from, spot(), dt)) { c.s = was; c.v = 0; sample(c); }
      const p = place(c.at.x, c.centre + c.at.z), q = place(c.at.x + c.dir.x, c.centre + c.at.z + c.dir.z);
      c.mesh.position.set(p[0], p[1] + .05, p[2]); c.mesh.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
    }
  }
  update.ring = ringCars;
  // Central junction: cross traffic from both sides runs while the main road has its red light.
  const crossCars = [1, 1, -1, -1].map((side, i) => ({ side, mesh: car(i), d: side * (i % 2 ? 42 : 20), v: 0 }));
  function junction(dt, bus) {
    const busD = (bus.x - roadX(bus.z)) * (leg ? -1 : 1), busW = (leg ? END - bus.z : bus.z) - 4900, green = clock % 20 > 12.5 && clock % 20 < 16.5;
    for (const c of crossCars) {
      const s = c.side, w = s * 2.2, at = c.d * s, gapTo = d => (c.d - d) * s;
      let go = !(Math.abs(busW - w) < 6 && gapTo(busD) > 0 && gapTo(busD) < 11) && !crossCars.some(o => o !== c && o.side === s && gapTo(o.d) > 0 && gapTo(o.d) < 8);
      if (at > 14 && at - 9 * dt <= 14 && !green) go = false;
      c.v = go ? Math.min(9, c.v + 6 * dt) : 0;
      const was = c.d, from = place(c.d, 4900 + w);
      c.d -= s * c.v * dt;
      if (solid(c, bus, from, place(c.d, 4900 + w), dt)) { c.d = was; c.v = 0; }
      if (c.d * s < -58) c.d = s * 58;
      const p = place(c.d, 4900 + w), q = place(c.d - s, 4900 + w);
      c.mesh.position.set(p[0], p[1] + .07, p[2]); c.mesh.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
    }
  }
  update.cross = crossCars;
  const locals = STREETS.flatMap(([d, u0, u1]) => Array.from({ length: 5 }, (_, i) => {
    const mesh = car(i), dir = i % 2 ? 1 : -1;
    return { mesh, d: d + dir * 2, dir, u0, u1, u: u0 + (u1 - u0) * (i + .3) / 5 };
  }));
  scene.add(town);
  let builtLeg = -1;
  function streets(dt, bus) {
    if (builtLeg !== leg) {
      builtLeg = leg; town.clear();
      for (const [d, u0, u1] of STREETS) { patch(d - 4, d + 4, u0, u1, .05, tar); for (let u = u0; u < u1; u += 9) patch(d - .08, d + .08, u, u + 3, .08, dash); }
      for (const [d, u] of CROSS) patch(Math.min(d, 9 * Math.sign(d)), Math.max(d, 9 * Math.sign(d)), u - 4, u + 4, .06, tar);
      for (const c of locals) town.add(c.mesh);
      for (const c of [...ringCars, ...crossCars]) town.add(c.mesh);
    }
    town.visible = (leg ? END - bus.z : bus.z) > 4450;
    if (!town.visible) return;
    roundabout(dt, bus); junction(dt, bus);
    for (const c of locals) {
      c.u += c.dir * 8 * dt; if (c.u > c.u1) c.u = c.u0; if (c.u < c.u0) c.u = c.u1;
      c.mesh.position.set(...place(c.d, c.u)); c.mesh.rotation.y = (c.dir > 0 ? 0 : Math.PI) + (leg ? Math.PI : 0);
    }
  }
  update.cars = cars;
  let bumped = 0;
  // Distance from a point to the centre line of the player's bus.
  const reachBus = (bus, x, z) => {
    const h = Math.max(0, bus.len / 2 - 1.2), fx = Math.sin(bus.h), fz = Math.cos(bus.h);
    const t = Math.max(-h, Math.min(h, (x - bus.x) * fx + (z - bus.z) * fz));
    return Math.hypot(x - bus.x - fx * t, z - bus.z - fz * t);
  };
  // A town car is solid: it will not move into the bus, and the bus cannot drive into it. Backing away stays free.
  function solid(c, bus, from, to, dt) {
    c.cool = Math.max(0, (c.cool || 0) - dt);
    const near = reachBus(bus, to[0], to[2]);
    if (near >= 2.4) return false;
    const toward = bus.v * (Math.sin(bus.h) * (from[0] - bus.x) + Math.cos(bus.h) * (from[2] - bus.z)) > 0;
    if (toward) {
      if (c.cool <= 0 && Math.abs(bus.v) > .5) { bumped = Math.max(bumped, Math.abs(bus.v)); c.cool = 1.5; }
      bus.v = 0;
    }
    return near < reachBus(bus, from[0], from[2]) + .001;
  }
  // Swap the placeholder pickups for the GLB models, keeping their lamps.
  ready.then(() => cars.slice(9, 12).forEach((c, n) => {
    const body = model(POOLS.pickup[n]);
    if (!body.children.length) return;
    const lamps = c.mesh.userData.lamps.map(l => l[0]);
    const paint = [0x8ecbea, 0xd4b06a, 0xc0392b][n];
    body.children.forEach(p => { p.material = p.material.clone(); p.material.color.setHex(paint); });
    c.mesh.clear(); c.mesh.add(body, ...lamps);
  }));
  // Each slot gets a model as soon as enough files have arrived.
  loadCars(() => cars.filter(c => c.car && !c.model).slice(0, 1).forEach(c => dressCar(c, cars)))
    .then(() => {
      cars.filter(c => c.car && !c.model).forEach(c => dressCar(c, cars));
      // Town vehicles use the same 16 models; neighbours in a group never share a model.
      const extra = [...ringCars, ...crossCars, ...locals];
      for (let i = 0; i < extra.length; i += 7) { const group = extra.slice(i, i + 7).map(c => ({ mesh: c.mesh })); group.forEach(c => dressCar(c, group)); }
    });
  return update;
}
