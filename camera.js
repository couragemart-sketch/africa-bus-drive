export function updateCamera(cam, s, cockpit) {
  const fx = Math.sin(s.h), fz = Math.cos(s.h);
  if (cockpit) {
    cam.position.set(s.x - fz * .65 + fx * 3.9, 2.75, s.z + fx * .65 + fz * 3.9);
    cam.lookAt(cam.position.x + fx * 20, 2.2, cam.position.z + fz * 20);
  } else {
    cam.position.set(s.x - fx * 17, 6.5, s.z - fz * 17);
    cam.lookAt(s.x + fx * 6, 2, s.z + fz * 6);
  }
}
