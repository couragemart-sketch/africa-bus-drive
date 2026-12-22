import * as T from 'three';
export function createEnvironment(scene) {
  const hemi = new T.HemisphereLight(0xcfe6ff, 0x8a6a40, 1.6), sun = new T.DirectionalLight(0xfff0cf, 1.6);
  sun.position.set(30, 50, -20); scene.add(hemi, sun);
  scene.background = new T.Color(0x8fc4ee); scene.fog = new T.Fog(0xb4d2e8, 110, 420);
  const hills = new T.Group(), far = new T.MeshBasicMaterial({ color: 0x7391a8, fog: false }), cone = new T.ConeGeometry(1, 1, 7);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, h = 25 + (i * 17) % 30, m = new T.Mesh(cone, far);
    m.scale.set(70 + (i * 13) % 40, h, 50); m.position.set(Math.sin(a) * 520, h / 2 - 8, Math.cos(a) * 520); hills.add(m);
  }
  scene.add(hills);
  const pts = new Float32Array(3000).map((_, i) => (i % 3 === 1 ? Math.random() * 25 : Math.random() * 60 - 30));
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pts, 3));
  const drops = new T.Points(geo, new T.PointsMaterial({ color: 0xaaccee, size: .12 })); drops.visible = false; scene.add(drops);
  let night = false;
  return {
    toggleNight() { night = !night; scene.background.set(night ? 0x0a1020 : 0x8fc4ee); scene.fog.color.set(night ? 0x0a1020 : 0xb4d2e8); far.color.set(night ? 0x111a2a : 0x7391a8); hemi.intensity = night ? .4 : 1.6; sun.intensity = night ? .2 : 1.6; },
    toggleRain() { drops.visible = !drops.visible; },
    grip: () => (drops.visible ? .65 : 1),
    update(dt, z, x, y, zone) {
      const mist = zone === 'pass' || zone === 'mutare';
      scene.fog.near += ((mist ? 45 : 110) - scene.fog.near) * dt; scene.fog.far += ((mist ? 260 : 420) - scene.fog.far) * dt;
      hills.position.set(x, y, z);
      if (!drops.visible) return;
      drops.position.set(x, y, z);
      for (let i = 1; i < pts.length; i += 3) { pts[i] -= 25 * dt; if (pts[i] < 0) pts[i] += 25; }
      geo.attributes.position.needsUpdate = true;
    }
  };
}
