import * as T from 'three';
import { roadX } from './route.js';
const MASS = 14000, WHEELBASE = 6.2;
export function createBus(scene) {
  const mesh = new T.Group(), body = new T.Group(), cab = new T.Group(); mesh.add(body, cab); scene.add(mesh);
  const box = (p, w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshPhongMaterial({ color: c, shininess: 80 })); m.position.set(x, y, z); p.add(m); };
  box(body, 2.7, 1.5, 11, 0xf4f4f0, 0, 1.45, 0); box(body, 2.66, 1.15, 10.8, 0x1b3440, 0, 2.75, 0); box(body, 2.7, .3, 11, 0xf4f4f0, 0, 3.45, 0); box(body, 2.74, .25, 11.02, 0x0f6b45, 0, 1.6, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-3.4, 3.6]) box(mesh, .4, 1.1, 1.1, 0x111111, x, .55, z);
  // Right-hand-drive cab for keep-left roads: the driver's right is -x.
  box(cab, 2.7, .45, .7, 0x1c1f22, 0, 1.85, 5.2); for (const x of [-1.33, 0, 1.33]) box(cab, .08, 1.7, .1, 0x22262a, x, 2.7, 5.5);
  box(cab, .6, .08, .08, 0x0a0a0a, -.65, 2.15, 4.75); cab.visible = false;
  const s = { x: 0, z: 0, h: 0, v: 0, steer: 0 };
  function reset(z) { s.z = z; s.x = roadX(z) + 3.5; s.h = Math.atan(roadX(z + 1) - roadX(z)); s.v = 0; s.steer = 0; }
  function update(dt, input, grip) {
    const drive = input.gas ? Math.min(42000, 3200000 / Math.max(s.v, 1) / 10) : 0;
    const resist = s.v > 0 ? 1100 + 4 * s.v * s.v : 0, brake = input.brake ? 85000 * grip : 0;
    s.v += (drive - resist - brake) / MASS * dt;
    if (Math.abs(s.x - roadX(s.z)) > 8) s.v -= s.v * .9 * dt;
    s.v = Math.max(0, Math.min(s.v, 28));
    s.steer += (((input.left ? 1 : 0) - (input.right ? 1 : 0)) * .5 - s.steer) * Math.min(1, dt * 3);
    let yaw = s.v / WHEELBASE * Math.tan(s.steer);
    const limit = 3.2 * grip / Math.max(s.v, 1); yaw = Math.max(-limit, Math.min(limit, yaw));
    s.h += yaw * dt; s.x += Math.sin(s.h) * s.v * dt; s.z = Math.max(0, s.z + Math.cos(s.h) * s.v * dt);
    mesh.position.set(s.x, 0, s.z); mesh.rotation.y = s.h;
  }
  return { mesh, state: s, reset, update, cockpit(on) { body.visible = !on; cab.visible = on; } };
}
