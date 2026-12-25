import * as T from 'three';
import { leg, END } from './route.js';
import { SNOW, coverSnow } from './snow.js';
import { warpPoint } from './warp.js';
// sky, fog colour, fog near/far, light, grip, precipitation
const W = {
  clear: [0x8fc4ee, 0xb4d2e8, 130, 460, 1.6, 1, 0], golden: [0xf0b878, 0xe8b98a, 120, 440, 1.25, 1, 0],
  overcast: [0x9aa6ae, 0xa7b1b8, 100, 380, 1.1, 1, 0], fog: [0xbfc6c9, 0xbfc6c9, 18, 150, 1, .85, 0],
  rain: [0x6f7c87, 0x7d8991, 60, 260, .9, .65, 1], storm: [0x444e58, 0x545f68, 28, 140, .65, .5, 1], snow: [0xc3ccd4, 0xd0d8de, 30, 190, 1.15, .4, 2]
};
const MODES = ['auto', ...Object.keys(W)];
export function createEnvironment(scene) {
  const hemi = new T.HemisphereLight(0xcfe6ff, 0x8a6a40, 1.6), sun = new T.DirectionalLight(0xfff0cf, 1.6);
  sun.position.set(30, 50, -20); scene.add(hemi, sun);
  scene.background = new T.Color(0x8fc4ee); scene.fog = new T.Fog(0xb4d2e8, 130, 460);
  const hills = new T.Group(), far = new T.MeshBasicMaterial({ color: 0x7391a8, fog: false }), cone = new T.ConeGeometry(1, 1, 7);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, h = 25 + (i * 17) % 30, m = new T.Mesh(cone, far);
    m.scale.set(70 + (i * 13) % 40, h, 50); m.position.set(Math.sin(a) * 520, h / 2 - 8, Math.cos(a) * 520); hills.add(m);
  }
  scene.add(hills);
  const pts = new Float32Array(6000).map((_, i) => (i % 3 === 1 ? Math.random() * 25 : Math.random() * 60 - 30));
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pts, 3));
  const pm = new T.PointsMaterial({ color: 0xaaccee, size: .12 }), drops = new T.Points(geo, pm); drops.frustumCulled = false; scene.add(drops);
  let night = false, mode = 0, now = 'clear', clock = 0, amount = 0, road = 1;
  const c = new T.Color();
  // Auto: one Harare-Mutare run goes clear, overcast, rain, golden hour, with mist on Christmas Pass.
  const auto = z => { const u = leg ? END - z : z; if (u > 4200 && u < 4800) return 'fog'; const p = z / END; return p < .35 ? 'clear' : p < .5 ? 'overcast' : p < .65 ? 'rain' : p < .8 ? 'overcast' : 'golden'; };
  return {
    toggleNight() { night = !night; },
    toggleRain() { mode = (mode + 1) % MODES.length; return MODES[mode]; },
    grip: () => road,
    raining: () => W[now][6] === 1,
    dark: () => night || now === 'fog' || now === 'rain' || now === 'storm' || now === 'snow',
    update(dt, z, x, y) {
      now = mode ? MODES[mode] : auto(z);
      const [sky, fog, near, end, light, grip, wet] = W[now], k = Math.min(1, dt * .25);
      road += (grip - road) * Math.min(1, dt * .15);
      // Showers build up and die away over about 15 seconds.
      const goal = now === 'storm' || wet === 2 ? 1 : wet ? .55 : 0;
      amount += Math.max(-dt / 15, Math.min(dt / 15, goal - amount)); geo.setDrawRange(0, Math.floor(2000 * amount));
      scene.background.lerp(c.set(night ? 0x0a1020 : sky), k); scene.fog.color.lerp(c.set(night ? 0x0a1020 : fog), k);
      scene.fog.near += (near - scene.fog.near) * k; scene.fog.far += (end - scene.fog.far) * k;
      hemi.intensity += ((night ? .4 : light) - hemi.intensity) * k; sun.intensity += ((night ? .2 : light) - sun.intensity) * k;
      far.color.lerp(c.set(night ? 0x111a2a : 0x7391a8).lerp(scene.fog.color, .35), k);
      hills.position.set(x, y - 6, z); warpPoint(hills.position); coverSnow(SNOW.value + ((wet === 2 ? 1 : 0) - SNOW.value) * Math.min(1, dt * .25));
      drops.visible = amount > 0; if (!amount) return;
      pm.color.set(wet === 2 ? 0xffffff : 0xaaccee); pm.size = wet === 2 ? .13 : .12;
      drops.position.set(x, y, z); clock += dt;
      for (let i = 0; i < pts.length; i += 3) {
        pts[i + 1] -= (wet === 2 ? 3 : 25) * dt; if (pts[i + 1] < 0) pts[i + 1] += 25;
        if (wet === 2) pts[i] += Math.sin(clock + i) * dt * .5;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}
