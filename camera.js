import * as T from 'three';
const eye = new T.Vector3(), look = new T.Vector3();
export function updateCamera(cam, bus, mode) {
  const s = bus.state;
  if (mode === 0) {
    const fx = Math.sin(s.h), fz = Math.cos(s.h);
    const back = 10 + (s.len - 5.4) * 1.3; eye.set(s.x - fx * back, 4.2 + (s.len - 5.4) * .3, s.z - fz * back); look.set(s.x + fx * 5, 1.4, s.z + fz * 5);
  } else {
    bus.mesh.updateMatrixWorld(true);
    if (mode === 1) { eye.set(-.5, 1.85, .9); look.set(-.5, 1.65, 10); }
    else { eye.set(.1, 2.1, -.9); look.set(-.1, 1.5, 5); }
    bus.sprung.localToWorld(eye.add(bus.offset)); bus.sprung.localToWorld(look.add(bus.offset));
  }
  cam.position.copy(eye); cam.lookAt(look);
}
