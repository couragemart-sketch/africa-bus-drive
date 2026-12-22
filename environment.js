import * as T from 'three';
export function createEnvironment(scene, busMesh) {
  const hemi = new T.HemisphereLight(0xcfe6ff, 0x8a6a40, 1.6), sun = new T.DirectionalLight(0xfff0cf, 1.6);
  sun.position.set(30, 50, -20); scene.add(hemi, sun);
  scene.background = new T.Color(0x8fc4ee); scene.fog = new T.Fog(0x8fc4ee, 100, 380);
  const lamp = new T.SpotLight(0xfff2cc, 0, 90, .55, .5, 0); lamp.position.set(0, 1.4, 5.6); lamp.target.position.set(0, 0, 30); busMesh.add(lamp, lamp.target);
  const pts = new Float32Array(3000).map((_, i) => i % 3 === 1 ? Math.random() * 25 : Math.random() * 60 - 30);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pts, 3));
  const drops = new T.Points(geo, new T.PointsMaterial({ color: 0xaaccee, size: .12 })); drops.visible = false; scene.add(drops);
  let night = false;
  return {
    toggleNight() { night = !night; const c = night ? 0x0a1020 : 0x8fc4ee; scene.background.set(c); scene.fog.color.set(c); hemi.intensity = night ? .4 : 1.6; sun.intensity = night ? .2 : 1.6; lamp.intensity = night ? 4 : 0; },
    toggleRain() { drops.visible = !drops.visible; },
    grip: () => drops.visible ? .65 : 1,
    update(dt, z, x) {
      if (!drops.visible) return;
      drops.position.set(x, 0, z);
      for (let i = 1; i < pts.length; i += 3) { pts[i] -= 25 * dt; if (pts[i] < 0) pts[i] += 25; }
      geo.attributes.position.needsUpdate = true;
    }
  };
}
