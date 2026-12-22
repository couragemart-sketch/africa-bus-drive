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
const world = createWorld(scene), bus = createBus(scene), traffic = createTraffic(scene);
const env = createEnvironment(scene, new T.Group()); // headlights are now controlled by the bus
const KEY = 'abd-save-v1', fresh = () => ({ z: 10, pax: 0, cash: 0, hits: 0, waiting: stops.map(p => p.waiting) });
let save = fresh(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const s = bus.state, $ = q => document.querySelector(q);
const store = () => { save.z = s.z; localStorage.setItem(KEY, JSON.stringify(save)); };
bus.reset(save.z);

let audio, engine, horn;
function unlock() {
  if (audio) return void audio.resume();
  audio = new AudioContext();
  const tone = (type, freq, out) => { const o = audio.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(out); o.start(); return o; };
  const gain = v => { const g = audio.createGain(); g.gain.value = v; g.connect(audio.destination); return g; };
  engine = tone('sawtooth', 40, gain(.03)); horn = gain(0); tone('square', 350, horn); tone('square', 440, horn);
}
function burst(seconds, type, freq, volume) {
  if (!audio) return;
  const buf = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = volume;
  src.connect(f); f.connect(g); g.connect(audio.destination); src.start();
}
bus.onHiss = () => burst(.6, 'highpass', 2500, .15);
bus.onTick = () => burst(.03, 'bandpass', 1800, .5);

let mode = 0, timer = 0, auto = 0, last = performance.now();
function tap(t) {
  if (t === 'cam') { mode = (mode + 1) % 3; bus.view(mode); }
  if (t === 'night') env.toggleNight();
  if (t === 'rain') env.toggleRain();
  if (t === 'reset') { save = { ...fresh(), cash: save.cash }; bus.reset(10); store(); }
  if (t === 'left') s.signal = s.signal === 1 ? 0 : 1;
  if (t === 'right') s.signal = s.signal === -1 ? 0 : -1;
  if (t === 'hazard') s.hazard = !s.hazard;
  if (t === 'lights') { s.lights = (s.lights + 1) % 3; $('[data-t=lights]').textContent = ['Lights off', 'Low beam', 'High beam'][s.lights]; }
  if (t === 'park') s.park = !s.park;
  if ('DNR'.includes(t)) bus.setGear(t);
}
const input = createInput(tap, unlock);
document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); audio?.suspend(); } else audio?.resume(); });
function loop(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  bus.update(dt, input, env.grip(), save.pax); world(s.z);
  if (traffic(dt, s)) { s.v = 0; save.hits++; }
  env.update(dt, s.z, s.x); updateCamera(cam, bus, mode);
  const i = stops.findIndex(p => Math.abs(p.z - s.z) < 18);
  let note = 'Keep left. Stop beside the town signs.';
  if (i >= 0) {
    note = stops[i].name + ': stop on the left';
    if (Math.abs(s.v) < .5) {
      note = stops[i].name + ': doors open'; timer += dt;
      if (timer > .5) {
        timer = 0;
        if (stops[i].z === END && save.pax) { save.pax--; save.cash += 8; }
        else if (save.waiting[i] && save.pax < 14) { save.waiting[i]--; save.pax++; }
      }
    }
  }
  if (audio) { engine.frequency.value = 40 + (Math.abs(s.v) % 8) * 8 + Math.abs(s.v) * 1.5 + (input.gas ? 12 : 0); horn.gain.value = input.horn ? .08 : 0; }
  for (const [t, on] of [['left', s.signal === 1], ['right', s.signal === -1], ['hazard', s.hazard], ['park', s.park], ['D', s.gear === 'D'], ['N', s.gear === 'N'], ['R', s.gear === 'R']]) $(`[data-t=${t}]`).classList.toggle('on', on);
  auto += dt; if (auto > 3) { auto = 0; store(); }
  $('#hud').textContent = `${Math.round(Math.abs(s.v) * 3.6)} km/h | ${save.pax} aboard | $${save.cash} | ${save.hits} crashes | ${Math.max(0, Math.round(END - s.z))} m to Mutare. ${note}`;
  ren.render(scene, cam); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
