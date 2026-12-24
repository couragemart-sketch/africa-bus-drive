import * as T from 'three';
import { roadX, roadY, leg, END } from './route.js';
import { ROUNDABOUT } from './mutare.js';
const L = 3.5, W = 1.95;
export function createBus(scene) {
  const mesh = new T.Group(), sprung = new T.Group(), body = new T.Group(), cab = new T.Group();
  scene.add(mesh); mesh.add(sprung); sprung.add(body, cab);
  const M = (c, o = {}) => new T.MeshPhongMaterial({ color: c, shininess: 70, ...o });
  const white = M(0xf2f3f0), black = M(0x17191b), glass = M(0x1a2a33, { shininess: 140, specular: 0x99aabb }), chrome = M(0xb8bdc2), green = M(0x14513a), gold = M(0xb8933f);
  const head = M(0xdddddd), tail = M(0x8a1010), rev = M(0x999999), ampL = M(0x9a5a00), ampR = M(0x9a5a00);
  const box = (p, w, h, d, m, x, y, z, rx = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; p.add(o); return o; };
  const shape = new T.Shape([[-2.7,.5],[2.62,.5],[2.7,1.15],[2.45,1.38],[1.75,2.08],[1.25,2.38],[-2.52,2.38],[-2.7,2.1]].map(p => new T.Vector2(...p)));
  const shell = new T.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false }); shell.rotateY(-Math.PI / 2); shell.translate(W / 2, 0, 0);
  body.add(new T.Mesh(shell, white));
  box(body, 1.75, .95, .02, glass, 0, 1.745, 2.115, -Math.PI / 4);
  box(body, 1.6, .55, .03, glass, 0, 1.75, -2.71);
  box(body, 1.2, .14, .03, black, 0, 2.2, 1.6, -.54);
  box(body, 1.98, .34, .16, black, 0, .62, 2.66); box(body, 1.98, .3, .16, black, 0, .62, -2.68);
  box(body, 1.1, .22, .03, black, 0, .98, 2.71);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + .006);
    for (const [z, d] of [[-1.75, 1.3], [-.35, 1.3], [1.02, .95]]) box(body, .012, .5, d, glass, x, 1.68, z);
    for (const z of [-1.05, .42, 1.55]) box(body, .014, 1.3, .015, chrome, x, 1.35, z);
    box(body, .016, .09, 3.6, green, x, .92, -.75); box(body, .018, .035, 3.6, gold, x, 1, -.75);
    box(body, .018, .035, .55, gold, x, 1.1, 1.2, -.4);
    box(body, .16, .24, .1, black, s * 1.12, 1.55, 2.05);
    box(body, .3, .18, .04, head, s * .76, 1, 2.71);
    box(body, .16, .6, .05, tail, s * .86, 1.25, -2.71);
    box(body, .16, .1, .05, rev, s * .86, .9, -2.71);
    const amp = s > 0 ? ampL : ampR;
    box(body, .12, .16, .05, amp, s * .93, 1, 2.71); box(body, .16, .14, .06, amp, s * .86, 1.62, -2.71);
    box(body, .16, .025, .02, chrome, s * .1, 1.17, 2.72).rotation.z = s * .25;
  }
  box(body, .07, .07, .03, gold, 0, 1.16, 2.72);
  const tyre = new T.CylinderGeometry(.38, .38, .26, 18), hub = new T.CylinderGeometry(.22, .22, .28, 12);
  tyre.rotateZ(Math.PI / 2); hub.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const x of [-.9, .9]) for (const z of [1.85, -1.75]) {
    const pivot = new T.Group(), spin = new T.Group(); pivot.position.set(x, .38, z); pivot.add(spin); mesh.add(pivot);
    spin.add(new T.Mesh(tyre, black), new T.Mesh(hub, chrome)); box(spin, .29, .07, .34, black, 0, 0, 0);
    wheels.push({ pivot, spin, front: z > 0 });
  }
  // Cab: right-hand drive (driver at -x). Nothing sits between the eye and the windshield.
  const drum = (r, len, x, y, z, m) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, len, 20), m); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); cab.add(o); };
  drum(.17, W, 0, 1.12, 2.15, M(0x2b3035)); drum(.2, .62, -.5, 1.2, 2.05, black); box(cab, W, .03, .04, chrome, 0, 1.2, 1.98); box(cab, W, .05, 4.4, black, 0, .7, -.4);
  box(cab, W, .06, 4, white, 0, 2.38, -.7);
  for (const s of [-1, 1]) {
    for (const z of [-2.4, -.9]) box(cab, .05, 1.1, .08, white, s * .96, 1.8, z);
    box(cab, .05, .6, 4.4, white, s * .96, 1.02, -.4);
    const mz = s < 0 ? 1.7 : 2.5; box(cab, .15, .22, .05, black, s * 1.28, 1.55, mz); box(cab, .12, .18, .01, chrome, s * 1.28, 1.55, mz - .03);
  }
  for (const z of [.55, -.55, -1.45, -2.25]) for (const x of [-.55, .5]) { box(cab, .65, .12, .5, green, x, .95, z); box(cab, .65, .65, .12, green, x, 1.28, z - .25); }
  const hubcap = M(0x33383d);
  const wheel = new T.Group();  wheel.position.set(-.5, 1.3, 1.75); wheel.rotation.x = .4; cab.add(wheel);
  const rim = new T.Mesh(new T.TorusGeometry(.22, .028, 8, 28), black), spoke = new T.Group();
  wheel.add(rim, spoke); box(spoke, .43, .04, .03, black, 0, 0, 0); box(spoke, .12, .09, .05, hubcap, 0, 0, 0); box(spoke, .04, .22, .03, black, 0, -.11, 0);
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 64;
  const ctx = canvas.getContext('2d'), tex = new T.CanvasTexture(canvas);
  const dial = new T.Mesh(new T.PlaneGeometry(.3, .12), new T.MeshBasicMaterial({ map: tex })); dial.position.set(-.5, 1.45, 1.95); dial.rotation.y = Math.PI; cab.add(dial); dial.visible = false;
  let shown = '';
  const beam = new T.SpotLight(0xfff2cc, 0, 50, .5, .5, 0); beam.position.set(0, 1, 2.8); beam.target.position.set(0, 0, 18); mesh.add(beam, beam.target);

  const s = { len: 5.4, air: 0, x: 0, z: 0, h: 0, v: 0, steer: 0, gear: 'D', park: false, lights: 0, signal: 0, hazard: false };
  let air = 0, pitch = 0, pv = 0, roll = 0, rv = 0, clock = 0, blinkOn = false;
  const api = { mesh, sprung, state: s, onHiss() {}, onTick() {} };
  api.reset = z => { Object.assign(s, { z, x: roadX(z) + 3.5, h: Math.atan(roadX(z + 1) - roadX(z)), v: 0, steer: 0, gear: 'D', park: false }); air = 0; };
  api.setGear = g => { if (Math.abs(s.v) < .5) s.gear = g; };
  api.view = mode => { body.visible = mode === 0; cab.visible = mode !== 0; wheels.forEach(w => { w.pivot.visible = mode === 0; }); };
  api.view(0);
  const extra = new T.Group(), std = [...body.children]; body.add(extra); api.cab = cab; api.offset = new T.Vector3();
  api.setModel = m => {
    api.spec = m; s.len = m.len;
    const starter = m.id === 'starter', half = m.len / 2;
    std.forEach(o => (o.visible = starter));
    extra.traverse(o => o.geometry?.dispose()); extra.clear();
    if (!starter) {
      const paint = M(m.paint), trim = M(m.trim), h = m.h - .55, nose = m.nose || 0, len = m.len - nose, mid = -nose / 2;
      box(extra, 2.3, h, len, paint, 0, .55 + h / 2, mid);
      box(extra, 2.33, .8, len - 1, glass, 0, m.h - .75, mid - .3); box(extra, 2.1, 1.1, .04, glass, 0, m.h - .9, half - nose + .02); box(extra, 1.9, .6, .04, glass, 0, m.h - .8, -half - .02);
      for (let z = -half + 1; z < half - nose - 1; z += 1.3) box(extra, 2.35, .82, .08, paint, 0, m.h - .75, z);
      box(extra, 2.34, .16, len, trim, 0, 1.25, mid); box(extra, 2.345, .06, len, gold, 0, 1.42, mid);
      box(extra, 2.36, .3, .2, black, 0, .65, half); box(extra, 2.36, .3, .2, black, 0, .65, -half);
      for (const x of [-.85, .85]) { box(extra, .35, .2, .05, head, x, .95, half + .02); box(extra, .2, .6, .05, tail, x * 1.2, 1.3, -half - .02); box(extra, .16, .14, .05, x > 0 ? ampL : ampR, x * 1.2, .95, half + .02); box(extra, .1, .45, .1, black, x * 1.55, m.h - .9, half - nose + .2); }
      if (nose) { box(extra, 1.7, .8, nose, trim, 0, 1.05, half - nose / 2); box(extra, 1, .6, .05, chrome, 0, 1.05, half + .03); }
      if (m.rack) for (let n = 0; n < 9; n++) box(extra, 1.3, .3 + (n % 3) * .12, .7, M([0x7a5a38, 0x8d8a62, 0x4d4a45][n % 3]), (n % 2 - .5) * .5, m.h + .22, -half + 1 + n * .6);
      else box(extra, 1.6, .2, m.len * .4, chrome, 0, m.h + .1, -.5);
      if (m.tag) for (const x of [-1.05, 1.05]) { const o = new T.Mesh(tyre, black); o.position.set(x, .38, -half + 3); extra.add(o); }
    }
    wheels.forEach((w, n) => { w.pivot.position.x = (n < 2 ? -1 : 1) * (starter ? .9 : 1.05); w.pivot.position.z = starter ? (w.front ? 1.85 : -1.75) : w.front ? half - (m.nose || 1) : -half + 1.8; });
    api.offset.set(0, starter ? 0 : .35, starter ? 0 : half - (m.nose || 0) - 2.5); cab.position.copy(api.offset);
  };
  api.setLivery = c => green.color.setHex(c);
  api.update = (dt, k, grip, pax) => {
    const p = api.spec, mass = p.mass + 75 * pax, old = s.v, dir = s.gear === 'D' ? 1 : s.gear === 'R' ? -1 : 0;
    const before = air; air += ((k.brake ? 1 : 0) - air) * Math.min(1, dt * (k.brake ? 2.8 : 7));
    if (before >= .5 && air < .5) api.onHiss();
    const drive = k.gas && !s.park ? Math.min(p.force, p.power / Math.max(Math.abs(s.v), 1)) : 0;
    s.v += dir * drive / mass * dt;
    // Gravity on the slope: heavy buses lose speed climbing and gain it descending.
    const g = 7.8 * (roadY(s.z + 2) - roadY(s.z - 2)) / 4 * Math.cos(s.h);
    if (Math.abs(s.v) > .05 || Math.abs(g) > .4) s.v -= g * dt;
    let slow = (Math.abs(s.v) > .05 ? .1 + s.v * s.v * 1.1 / mass : 0) + air * 6.5 * grip + (!k.gas && Math.abs(s.v) > 3 ? .25 + p.mass / 40000 : 0) + (s.park ? 6 : 0);
    const rank = (s.z < 75 || s.z > END - 75) && s.x > roadX(s.z) && s.x - roadX(s.z) < 32;
    const circle = Math.abs((leg ? END - s.z : s.z) - ROUNDABOUT) < 22 && Math.abs(s.x - roadX(s.z)) < 15;
    if (!rank && !circle && Math.abs(s.x - roadX(s.z)) > 9.5) slow += Math.abs(s.v) * .7;
    s.v = Math.sign(s.v) * Math.max(0, Math.abs(s.v) - slow * dt);
    s.v = Math.max(-4, Math.min(p.top / 3.6, s.v));
    const lock = .6 / (1 + Math.abs(s.v) * .09);
    s.steer += (((k.left ? 1 : 0) - (k.right ? 1 : 0)) * lock - s.steer) * Math.min(1, dt * (1 + 3600 / p.mass));
    const cap = 4 * grip / Math.max(Math.abs(s.v), 1), yaw = Math.max(-cap, Math.min(cap, s.v / (p.len * .6) * Math.tan(s.steer)));
    s.h += yaw * dt; s.x += Math.sin(s.h) * s.v * dt; s.z = Math.max(0, s.z + Math.cos(s.h) * s.v * dt); if (s.z > END) { s.z = END; s.v = 0; }
    mesh.position.set(s.x, 0, s.z); mesh.rotation.y = s.h;
    s.air = air;
    const accel = dt ? (s.v - old) / dt : 0;
    pv += ((-accel * .012 - pitch) * 45 - pv * 7) * dt; pitch += pv * dt;
    rv += ((yaw * s.v * .012 * (p.h / 2.38) ** 2 - roll) * (30 - p.len) - rv * (4 + p.len / 5)) * dt; roll += rv * dt;
    sprung.rotation.set(pitch, 0, roll); sprung.position.y = Math.sin(s.z * 1.7) * Math.min(Math.abs(s.v), 20) * .0006 + Math.sin(performance.now() * .085) * .006 * Math.max(0, 1 - Math.abs(s.v) / 6);
    for (const w of wheels) { w.spin.rotation.x += s.v * dt / .38; if (w.front) w.pivot.rotation.y = s.steer; }
    spoke.rotation.z = rim.rotation.z = -s.steer * 4;
    clock = (clock + dt) % .7; const on = clock < .35, active = s.hazard || s.signal !== 0;
    if (active && on !== blinkOn) api.onTick(); blinkOn = on;
    ampL.emissive.setHex(on && (s.hazard || s.signal === 1) ? 0xffa000 : 0);
    ampR.emissive.setHex(on && (s.hazard || s.signal === -1) ? 0xffa000 : 0);
    tail.emissive.setHex(k.brake || dir < 0 ? 0xff1010 : s.lights ? 0x550000 : 0);
    rev.emissive.setHex(dir < 0 ? 0xffffff : 0);
    head.emissive.setHex(s.lights ? 0xfff2cc : 0);
    beam.intensity = [0, 3, 6][s.lights]; beam.distance = s.lights === 2 ? 130 : 50; beam.target.position.z = s.lights === 2 ? 40 : 18;
    const text = `${s.gear}  ${Math.round(Math.abs(s.v) * 3.6)} km/h`;
    if (text !== shown) { shown = text; ctx.fillStyle = '#061016'; ctx.fillRect(0, 0, 160, 64); ctx.fillStyle = '#7fe0a8'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(text, 80, 42); tex.needsUpdate = true; }
  };
  return api;
}
