import * as T from 'three';
import { stops, END } from './route.js';
import { createWorld } from './world.js';
import { createBus } from './bus.js';
import { createTraffic } from './traffic.js';
import { createEnvironment } from './environment.js';
import { updateCamera } from './camera.js';
import { createInput } from './input.js';
const ren = new T.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 1.5)); document.body.appendChild(ren.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, .1, 600);
const resize = () => { ren.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const world = createWorld(scene), bus = createBus(scene), traffic = createTraffic(scene), env = createEnvironment(scene, bus.mesh), input = createInput();
const KEY = 'abd-save-v1', fresh = () => ({ z: 10, pax: 0, cash: 0, hits: 0, waiting: stops.map(s => s.waiting) });
let save = fresh(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const store = () => { save.z = bus.state.z; localStorage.setItem(KEY, JSON.stringify(save)); };
bus.reset(save.z);
let cockpit = false, timer = 0, auto = 0, last = performance.now();
const $ = id => document.getElementById(id);
$('cam').onclick = () => { cockpit = !cockpit; bus.cockpit(cockpit); };
$('night').onclick = () => env.toggleNight();
$('rain').onclick = () => env.toggleRain();
$('reset').onclick = () => { save = { ...fresh(), cash: save.cash }; bus.reset(10); store(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) store(); });
renderLoop(last);
function renderLoop(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  const s = bus.state;
  bus.update(dt, input, env.grip()); world(s.z);
  if (traffic(dt, s)) { s.v = 0; save.hits++; }
  env.update(dt, s.z, s.x); updateCamera(cam, s, cockpit);
  const i = stops.findIndex(p => Math.abs(p.z - s.z) < 18);
  let note = 'Keep left. Stop beside the town signs.';
  if (i >= 0) {
    note = stops[i].name + ': stop on the left';
    if (s.v < .5) {
      timer += dt; note = stops[i].name + ': doors open';
      if (timer > .5) {
        timer = 0;
        if (stops[i].z === END && save.pax) { save.pax--; save.cash += 8; }
        else if (save.waiting[i] && save.pax < 55) { save.waiting[i]--; save.pax++; }
      }
    }
  }
  auto += dt; if (auto > 3) { auto = 0; store(); }
  $('hud').textContent = `${Math.round(s.v * 3.6)} km/h | ${save.pax} aboard | $${save.cash} | ${save.hits} crashes | ${Math.max(0, Math.round(END - s.z))} m to Mutare. ${note}`;
  ren.render(scene, cam); requestAnimationFrame(renderLoop);
}
