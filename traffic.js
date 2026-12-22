import * as T from 'three';
import { roadX } from './route.js';
export function createTraffic(scene) {
  const geo = new T.BoxGeometry(2, 1.4, 4.2);
  const cars = Array.from({ length: 9 }, (_, i) => {
    const mesh = new T.Mesh(geo, new T.MeshPhongMaterial({ color: [0xd35400, 0x2c3e50, 0xecf0f1, 0xc0392b][i % 4] }));
    scene.add(mesh); return { mesh, dir: i < 3 ? 1 : -1, z: 150 + i * 220, v: i < 3 ? 12 : 19 };
  });
  return function update(dt, bus) {
    let hit = false;
    for (const c of cars) {
      const gap = bus.z - c.z, queued = c.dir > 0 && gap > 0 && gap < 15 && Math.abs(roadX(c.z) + 3.5 - bus.x) < 2.3;
      if (!queued) c.z += c.v * c.dir * dt;
      if (c.z < bus.z - 150) c.z = bus.z + 300 + Math.random() * 350;
      if (c.z > bus.z + 800) c.z = bus.z - 120;
      const x = roadX(c.z) + 3.5 * c.dir;
      c.mesh.position.set(x, .9, c.z); c.mesh.rotation.y = Math.atan((roadX(c.z + 2) - roadX(c.z - 2)) / 4);
      if (Math.abs(c.z - bus.z) < 7.5 && Math.abs(x - bus.x) < 2.3) { hit = true; c.z = bus.z + (c.z > bus.z ? 40 : -40); }
    }
    return hit;
  };
}
