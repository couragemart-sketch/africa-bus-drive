import * as T from 'three';
import { stops, roadX, roadY, END, leg, setLeg, zoneAt } from './route.js';
import { createWorld } from './world.js';
import { createBus } from './bus.js';
import { createTraffic } from './traffic.js';
import { createEnvironment } from './environment.js';
import { updateCamera } from './camera.js';
import { createInput } from './input.js';
const ren = new T.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 1.5)); document.body.appendChild(ren.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, .1, 900);
const resize = () => { ren.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const KEY = 'abd-save-v1', fresh = () => ({ z: 10, pax: 0, cash: 0, hits: 0, leg: 0, fuel: 100, cond: 100, waiting: null, legs: 0, rating: 100, mark: 0, paint: 0 });
let save = fresh(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
setLeg(save.leg);
if (save.waiting?.length !== stops.length) save.waiting = stops.map(p => p.waiting);
const world = createWorld(scene), bus = createBus(scene), traffic = createTraffic(scene), env = createEnvironment(scene);
const s = bus.state, $ = q => document.querySelector(q);
const store = () => { save.z = s.z; localStorage.setItem(KEY, JSON.stringify(save)); };
bus.reset(save.z);
const panel = document.createElement('div'), map = document.createElement('canvas');
panel.style.cssText = 'position:fixed;z-index:3;left:50%;top:50%;transform:translate(-50%,-50%);background:#0b2a1df2;padding:14px;border-radius:12px;text-align:center;display:none';
panel.innerHTML = '<div id="tmsg" style="margin-bottom:10px"></div><button data-t="fuel"></button> <button data-t="fix"></button> <button data-t="paint"></button> <button data-t="turn"></button>';
map.width = 130; map.height = 100;
map.style.cssText = 'position:fixed;left:auto;bottom:auto;width:130px;height:100px;z-index:1;pointer-events:none;background:#000a;border-radius:8px;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 80px)';
document.body.append(panel, map);
const price = { fuel: () => Math.ceil((100 - save.fuel) * 1.2), fix: () => Math.ceil((100 - save.cond) * 1.5) };
const PAINT = [['Green', 0x14513a, 0], ['Blue', 0x1d4f91, 1], ['Red', 0x9c2b22, 3]];
bus.setLivery(PAINT[save.paint][1]);

let mode = 0, timer = 0, auto = 0, open = -1, last = performance.now(), A;
function unlock() {
  if (A) return void A.ctx.resume();
  const ctx = new AudioContext(), cabin = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor();
  cabin.type = 'lowpass'; cabin.connect(comp); comp.connect(ctx.destination);
  const gain = (v, to = cabin) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.connect(to); return n; };
  const osc = (type, to) => { const o = ctx.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (to, buffer = noise) => { const n = ctx.createBufferSource(); n.buffer = buffer; n.loop = true; n.connect(to); n.start(); return n; };
  const engine = gain(.12), tone = filter('lowpass', 300, engine), lump = gain(1, tone);
  const voices = [['sawtooth', 1, .5], ['square', .5, .35], ['triangle', 2, .3], ['sawtooth', 1.01, .3]].map(([type, ratio, v]) => ({ o: osc(type, gain(v, lump)), ratio }));
  const lfoGain = ctx.createGain(); lfoGain.gain.value = .35; lfoGain.connect(lump.gain); const lfo = osc('sine', lfoGain);
  const rumble = gain(.1); loop(filter('lowpass', 110, rumble));
  const turbo = gain(0), whistle = osc('sine', turbo);
  const tyres = gain(0); loop(filter('bandpass', 700, tyres));
  const rain = gain(0); loop(filter('highpass', 3000, rain));
  const horn = gain(0), h = filter('lowpass', 1800, horn); osc('sawtooth', h).frequency.value = 349; osc('sawtooth', h).frequency.value = 440;
  A = { ctx, cabin, gain, filter, noise, engine, tone, voices, lfo, rumble, turbo, whistle, tyres, rain, horn, files: {}, loop };
  // Optional offline recordings: assets/audio/engine|horn|brake|door .ogg or .mp3
  for (const name of ['engine', 'horn', 'brake', 'door', 'rain']) (async () => {
    for (const ext of ['ogg', 'mp3']) try {
      const r = await fetch(`assets/audio/${name}.${ext}`); if (!r.ok) continue;
      A.files[name] = await ctx.decodeAudioData(await r.arrayBuffer());
      if (name === 'engine') { A.sample = gain(.4); A.player = loop(A.sample, A.files.engine); voices.forEach(v => v.o.disconnect()); }
      if (name === 'rain') loop(A.rain, A.files.rain);
      return;
    } catch {}
  })();
}
function burst(seconds, type, freq, volume, name) {
  if (!A) return;
  const src = A.ctx.createBufferSource(), g = A.gain(volume), t = A.ctx.currentTime;
  if (A.files[name]) { src.buffer = A.files[name]; src.connect(g); return src.start(); }
  src.buffer = A.noise; src.connect(A.filter(type, freq, g));
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds); src.start(t); src.stop(t + seconds);
}
function chime() {
  if (!A) return;
  burst(.7, 'bandpass', 1400, .2, 'door');
  [880, 660].forEach((f, i) => { const o = A.ctx.createOscillator(); o.frequency.value = f; o.connect(A.gain(.12)); const t = A.ctx.currentTime + i * .25; o.start(t); o.stop(t + .22); });
}
function sound(gas, horn) {
  if (!A) return;
  const t = A.ctx.currentTime, to = (p, v) => p.setTargetAtTime(v, t, .08);
  const v = Math.abs(s.v), gear = Math.min(4, Math.floor(v / 6.5)), rev = Math.min(1, (v - gear * 6.5) / 6.5), f = 34 + rev * 45 + gear * 4 + (gas ? 8 : 0);
  // Chase cam hears the open road; cockpit and cabin are muffled with more body rumble.
  to(A.cabin.frequency, [7000, 1500, 800][mode]);
  A.voices.forEach(x => to(x.o.frequency, f * x.ratio));
  to(A.lfo.frequency, f / 4); to(A.tone.frequency, 200 + f * 4 + (gas ? 500 : 0));
  to(A.engine.gain, (gas ? .16 : .1) * [1, .85, .65][mode]);
  if (A.player) to(A.player.playbackRate, .7 + rev * .7 + gear * .05);
  to(A.rumble.gain, [.08, .16, .3][mode] + v * .003);
  to(A.whistle.frequency, 900 + rev * 1800); to(A.turbo.gain, gas && v > 4 ? [.012, .008, .003][mode] : 0);
  to(A.tyres.gain, Math.min(.25, v * .009) * [1, .7, .55][mode]);
  to(A.rain.gain, env.grip() < 1 ? [.08, .12, .16][mode] : 0);
  const sample = A.files.horn;
  if (sample && horn && !A.honk) A.honk = A.loop(A.gain(.4), sample);
  if (!horn && A.honk) { A.honk.stop(); A.honk = null; }
  to(A.horn.gain, horn && !sample ? .12 : 0);
}
bus.onHiss = () => burst(.6, 'highpass', 2500, .25, 'brake');
bus.onTick = () => burst(.04, 'bandpass', 1800, .6);

function tap(t) {
  if (t === 'cam') { mode = (mode + 1) % 3; bus.view(mode); }
  if (t === 'night') env.toggleNight();
  if (t === 'rain') env.toggleRain();
  if (t === 'reset') { save.pax = 0; save.waiting = stops.map(p => p.waiting); bus.reset(10); store(); }
  if (t === 'fuel' || t === 'fix') {
    const cost = price[t](), paid = Math.min(cost, save.cash), key = t === 'fuel' ? 'fuel' : 'cond';
    if (cost) { save[key] += (100 - save[key]) * paid / cost; save.cash -= paid; }
    if (key === 'fuel' && save.cash === 0 && save.fuel < 20) save.fuel = 20; // emergency ration
  }
  if (t === 'turn') {
    save.legs++; save.rating = Math.round(save.rating * .7 + Math.max(0, 100 - 20 * (save.hits - save.mark)) * .3); save.mark = save.hits;
    save.leg = leg ? 0 : 1; setLeg(save.leg); world.clear();
    save.waiting = stops.map(p => p.waiting); bus.reset(10); chime(); store();
  }
  if (t === 'paint') { const open = PAINT.filter(p => save.legs >= p[2] * 2); save.paint = (save.paint + 1) % open.length; bus.setLivery(PAINT[save.paint][1]); store(); }
  if (t === 'left') s.signal = s.signal === 1 ? 0 : 1;
  if (t === 'right') s.signal = s.signal === -1 ? 0 : -1;
  if (t === 'hazard') s.hazard = !s.hazard;
  if (t === 'lights') { s.lights = (s.lights + 1) % 3; $('[data-t=lights]').textContent = ['Lights off', 'Low beam', 'High beam'][s.lights]; }
  if (t === 'park') s.park = !s.park;
  if ('DNR'.includes(t)) bus.setGear(t);
}
const input = createInput(tap, unlock);
document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); A?.ctx.suspend(); } else A?.ctx.resume(); });
function minimap() {
  const g = map.getContext('2d'), end = stops[stops.length - 1];
  g.clearRect(0, 0, 130, 100);
  const point = d => [65 - (roadX(s.z + d) - roadX(s.z)) * .7, 80 - d * .1];
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath();
  for (let d = 0; d <= 700 && s.z + d <= END; d += 25) g.lineTo(...point(d));
  g.stroke(); g.font = '10px sans-serif'; g.fillStyle = '#e8a317';
  for (const p of stops) { const d = p.z - s.z; if (d >= 0 && d <= 700) { const [x, y] = point(d); g.fillRect(x - 3, y - 3, 6, 6); g.fillText(p.name, x > 65 ? x - 55 : x + 6, y + 3); } }
  g.fillStyle = '#6f6'; g.fillRect(62, 77, 6, 6);
  g.fillStyle = '#fff'; g.fillText(`${end.name} ${(Math.max(0, end.z - s.z) / 1000).toFixed(1)} km`, 6, 96);
}
function loop(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  const gas = input.gas && !s.park && s.gear !== 'N' && (save.fuel > 0 || Math.abs(s.v) < 6);
  const before = s.z;
  bus.update(dt, { ...input, gas }, env.grip(), save.pax);
  save.fuel = Math.max(0, save.fuel - Math.abs(s.z - before) / 120);
  const y = roadY(s.z);
  if (Math.abs(s.v) > 1) s.v -= (roadY(s.z + 2) - roadY(s.z - 2)) / 4 * 4 * dt; // gravity on climbs
  bus.mesh.position.y = y; bus.mesh.rotation.x = -(roadY(s.z + 2) - roadY(s.z - 2)) / 4;
  world(s.z);
  if (traffic(dt, s)) { s.v = 0; save.hits++; save.cond = Math.max(0, save.cond - 5); burst(.5, 'lowpass', 500, .8); }
  env.update(dt, s.z, s.x, y, zoneAt(s.z));
  updateCamera(cam, bus, mode); if (mode === 0) cam.position.y += y;
  const lastStop = stops.length - 1, terminus = s.z > END - 40, stopped = Math.abs(s.v) < .5;
  const i = terminus ? lastStop : stops.findIndex(p => Math.abs(p.z - s.z) < 18);
  let note = 'Keep left. Stop beside the town signs.';
  if (i >= 0) {
    note = stops[i].name + ': stop on the left';
    if (stopped) {
      note = stops[i].name + ': doors open'; timer += dt;
      if (open !== i && (i === lastStop ? save.pax : save.waiting[i])) { open = i; chime(); }
      if (timer > .35) {
        timer = 0;
        if (i === lastStop && save.pax) { save.pax--; save.cash += 8; }
        else if (save.waiting[i] && save.pax < 14) { save.waiting[i]--; save.pax++; }
      }
    }
  } else open = -1;
  const done = terminus && stopped && !save.pax;
  panel.style.display = done ? 'block' : 'none';
  if (done) {
    $('#tmsg').textContent = `${stops[lastStop].name} terminus. Cash $${save.cash}. Fuel ${Math.round(save.fuel)}%, condition ${Math.round(save.cond)}%. Round trips ${Math.floor(save.legs / 2)}, safety ${save.rating}%.`;
    $('[data-t=paint]').textContent = `Paint: ${PAINT[save.paint][0]}`;
    $('[data-t=fuel]').textContent = price.fuel() ? `Refuel $${price.fuel()}` : 'Tank full'; $('[data-t=fix]').textContent = price.fix() ? `Repair $${price.fix()}` : 'No damage';
    $('[data-t=turn]').textContent = `Turn around for ${stops[0].name}`;
  }
  sound(gas, input.horn); minimap();
  for (const [t, on] of [['left', s.signal === 1], ['right', s.signal === -1], ['hazard', s.hazard], ['park', s.park], ['D', s.gear === 'D'], ['N', s.gear === 'N'], ['R', s.gear === 'R']]) $(`[data-t=${t}]`).classList.toggle('on', on);
  auto += dt; if (auto > 3) { auto = 0; store(); }
  $('#hud').textContent = `${Math.round(Math.abs(s.v) * 3.6)} km/h | ${save.pax} aboard | $${save.cash} | fuel ${Math.round(save.fuel)}% | ${save.hits} crashes. ${note}`;
  ren.render(scene, cam); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
