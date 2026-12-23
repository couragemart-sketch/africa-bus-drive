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
const KEY = 'abd-save-v1', fresh = () => ({ z: 10, pax: 0, cash: 0, hits: 0, leg: 0, fuel: 100, cond: 100, waiting: null, legs: 0, rating: 100, mark: 0, paint: 0, bus: 'starter', owned: ['starter'] });
let save = fresh(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
setLeg(save.leg);
if (save.waiting?.length !== stops.length) save.waiting = stops.map(p => p.waiting);
const world = createWorld(scene), bus = createBus(scene), traffic = createTraffic(scene), env = createEnvironment(scene);
const s = bus.state, $ = q => document.querySelector(q);
const store = () => { save.z = s.z; localStorage.setItem(KEY, JSON.stringify(save)); };
// id, name, price, seats, top km/h, fuel economy, comfort, body
const spec = (id, name, price, seats, top, eco, comfort, len, h, mass, force, power, look = {}) => ({ id, name, price, seats, top, eco, comfort, len, h, mass, force, power, ...look });
const FLEET = [
  spec('starter', 'Starter Commuter Minibus', 35000, 14, 120, 1.4, 2, 5.4, 2.38, 2300, 7000, 90000),
  spec('midi', 'Coaster-class Midi-Bus', 125000, 30, 110, 1.15, 3, 7.4, 2.9, 4800, 13000, 150000, { paint: 0xf2f3f0, trim: 0x14513a }),
  spec('rural', 'Classic Rural Commuter', 75000, 70, 90, .9, 1, 8.6, 3, 7500, 17000, 160000, { paint: 0xeeeadc, trim: 0x2b64a8, nose: 1.6, rack: true }),
  spec('intercity', 'Intercity Coach', 190000, 76, 120, .85, 3, 11, 3.4, 12000, 30000, 320000, { paint: 0xf2f3f0, trim: 0x84233a, tag: true }),
  spec('luxury', 'Luxury Coach', 255000, 80, 130, .8, 4, 11.8, 3.55, 13000, 34000, 380000, { paint: 0xb9bfc4, trim: 0x0f6e6e, tag: true }),
  spec('flagship', 'Flagship Premium Coach', 320000, 90, 135, .75, 5, 12.4, 3.65, 14000, 38000, 430000, { paint: 0x1b2340, trim: 0xb8933f, tag: true })];
let test = null, mirrors = 1, frame = 0;
const model = () => FLEET.find(f => f.id === (test || save.bus)) || FLEET[0];
bus.setModel(model()); bus.reset(save.z);
document.querySelector('#tr .row').insertAdjacentHTML('afterbegin', '<button data-t="garage">Garage</button><button data-t="mirror">Mirrors: side</button>');
const garage = document.createElement('div');
garage.style.cssText = 'position:fixed;z-index:5;inset:6% 12%;overflow:auto;background:#0b2a1df7;padding:12px;border-radius:12px;display:none';
document.body.append(garage);
function showGarage() {
  garage.innerHTML = `<b>Garage. Cash $${save.cash.toLocaleString()}</b> <button data-a="close">Close</button>` + FLEET.map(f => {
    const own = save.owned.includes(f.id);
    const c = document.createElement('canvas'); c.width = 200; c.height = 80; const g = c.getContext('2d');
    const w = f.len * 15, x = (200 - w) / 2, hex = n => '#' + (n ?? 0xf2f3f0).toString(16).padStart(6, '0');
    g.fillStyle = hex(f.paint); g.fillRect(x, 18, w, 44); g.fillStyle = '#1b3440'; g.fillRect(x + 6, 24, w - 12, 16); g.fillStyle = hex(f.trim ?? 0x14513a); g.fillRect(x, 46, w, 6);
    g.fillStyle = '#111'; for (const p of [.18, .82]) { g.beginPath(); g.arc(x + w * p, 63, 9, 0, 7); g.fill(); }
    return `<p><span style="display:block;width:200px;height:80px;border-radius:8px;background:url(assets/buses/${f.id}.jpg) 29% 53%/270% no-repeat,url(${c.toDataURL()}) 0 0/100% 100%,#dde3df"></span><b>${f.name}</b><br>${f.seats} seats, ${f.top} km/h, fuel economy ${f.eco}, comfort ${f.comfort}/5<br><button data-a="get" data-id="${f.id}">${own ? (save.bus === f.id && !test ? 'Driving' : 'Drive') : 'Buy $' + f.price.toLocaleString()}</button> ${own ? '' : `<button data-a="test" data-id="${f.id}">Test drive</button>`}</p>`;
  }).join('') + (test || save.fuel > 99 ? '' : `<p><button data-a="fuel">Refuel Now $${price.fuel()} (${Math.round(litres())} L)</button></p>`);
  garage.style.display = 'block';
}
garage.onclick = e => {
  const { a, id } = e.target.dataset, f = FLEET.find(x => x.id === id);
  if (!a) return;
  if (a === 'fuel') { refuel(); return showGarage(); }
  if (a === 'close') return void (garage.style.display = 'none');
  if (a === 'get' && !save.owned.includes(id)) { if (save.cash < f.price) return; save.cash -= f.price; save.owned.push(id); }
  if (a === 'get') { save.bus = id; test = null; } else test = id;
  save.pax = 0; bus.setModel(model()); save.waiting = queue(); store(); showGarage();
};
// Mirrors: low-resolution rear cameras drawn over the view, one refreshed every other frame.
const over = new T.Scene(), flat = new T.OrthographicCamera(0, 1, 1, 0, -1, 1), rear = new T.PerspectiveCamera(38, 16 / 9, .3, 260);
const views = [[1.45, 2], [-1.45, 2], [0, 0]].map(([x, side]) => {
  const rt = new T.WebGLRenderTarget(256, 144); rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
  const q = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: rt.texture, depthTest: false })), edge = new T.Mesh(q.geometry, new T.MeshBasicMaterial({ color: 0x111111, depthTest: false }));
  edge.scale.set(1.06, 1.1, 1); edge.renderOrder = -1; q.add(edge); over.add(q); return { rt, q, x, side };
});
function drawMirrors() {
  const show = mode > 0 ? mirrors : 0, W = innerWidth, H = innerHeight;
  if (!show) return;
  const mr = map.getBoundingClientRect(), lr = rect('#tl'), h = Math.max(36, Math.min(64, rect('#br').top - mr.bottom - 10));
  const boxes = [[lr.left, lr.bottom + 6, 112, 68], [mr.right - h * 1.65, mr.bottom + 5, h * 1.65, h], [W / 2 - 80, rect('#tr').bottom + 8, 160, 48]];
  views.forEach((v, n) => { const [x, y, w, h] = boxes[n]; v.q.visible = v.side || show === 2; v.q.position.set(x + w / 2, H - y - h / 2, 0); v.q.scale.set(w, h, 1); });
  const n = (frame >> 1) % (show === 2 ? 3 : 2), v = views[n];
  if (frame % 2 === 0) {
    const eye = new T.Vector3(v.x, v.side ? 1.9 : model().h + .6, v.side ? s.len / 2 - .8 : -s.len / 2 - .4), look = new T.Vector3(v.x * 1.8, 1.2, -40);
    bus.mesh.updateMatrixWorld(true); bus.mesh.localToWorld(eye); bus.mesh.localToWorld(look);
    rear.position.copy(eye); rear.lookAt(look);
    bus.cab.visible = false; ren.setRenderTarget(v.rt); ren.render(scene, rear); ren.setRenderTarget(null); bus.cab.visible = true;
  }
  flat.right = W; flat.top = H; flat.updateProjectionMatrix();
  ren.autoClear = false; ren.render(over, flat); ren.autoClear = true;
}
const dash = document.createElement('canvas'); dash.width = 720; dash.height = 160;
dash.style.cssText = 'position:fixed;z-index:1;pointer-events:none;top:auto;right:auto;left:50%;bottom:4px;width:360px;height:80px;transform:translateX(-50%)';
document.body.append(dash);
function drawDash(gas) {
  dash.style.display = mode === 1 ? 'block' : 'none';
  if (mode !== 1) return;
  const g = dash.getContext('2d'), v = Math.abs(s.v), rpm = 800 + (v % 6.5) / 6.5 * 1700 + (gas ? 400 : 0);
  g.clearRect(0, 0, 720, 160); g.fillStyle = '#10161bee'; g.beginPath(); g.roundRect(0, 0, 720, 160, 60); g.fill();
  g.textAlign = 'center'; g.lineCap = 'round';
  const dial = (x, y, r, part, label, value) => {
    g.lineWidth = 8; g.strokeStyle = '#33424d'; g.beginPath(); g.arc(x, y, r, 2.36, 7.07); g.stroke();
    const a = 2.36 + 4.71 * Math.min(1, part);
    g.strokeStyle = '#ff6a3d'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 24px sans-serif'; g.fillText(value, x, y + r * .6); g.font = '16px sans-serif'; g.fillText(label, x, y + r * .95);
  };
  dial(95, 78, 68, v * 3.6 / 160, 'km/h', Math.round(v * 3.6));
  dial(625, 78, 68, rpm / 3500, 'rpm', Math.round(rpm / 100) * 100);
  dial(490, 80, 44, 1 - s.air * .5, 'air', '');
  g.fillStyle = '#7fe0a8'; g.font = 'bold 60px sans-serif'; g.fillText(s.gear, 360, 100);
  g.fillStyle = '#33424d'; g.fillRect(200, 126, 320, 12); g.fillStyle = save.fuel < 20 ? '#ff5040' : '#e8a317'; g.fillRect(200, 126, 3.2 * save.fuel, 12);
  const blink = performance.now() % 700 < 350;
  g.font = 'bold 28px sans-serif';
  for (const [icon, x, on, color] of [['⬅', 210, blink && (s.hazard || s.signal === 1), '#3f3'], ['➡', 420, blink && (s.hazard || s.signal === -1), '#3f3'], ['P', 250, s.park, '#f54'], [s.lights === 2 ? 'HI' : 'LO', 300, s.lights, '#6bf'], ['⚠', 385, s.hazard && blink, '#f54']]) { g.fillStyle = on ? color : '#33424d'; g.fillText(icon, x, 36); }
}
const panel = document.createElement('div'), map = document.createElement('canvas');
panel.style.cssText = 'position:fixed;z-index:3;left:50%;top:50%;transform:translate(-50%,-50%);background:#0b2a1df2;padding:14px;border-radius:12px;text-align:center;display:none';
panel.innerHTML = '<div id="tmsg" style="margin-bottom:10px"></div><button data-t="fuel"></button> <button data-t="fix"></button> <button data-t="paint"></button> <button data-t="turn"></button>';
map.width = 130; map.height = 100;
map.style.cssText = 'position:fixed;left:auto;bottom:auto;width:104px;height:80px;z-index:1;pointer-events:none;background:#000a;border-radius:8px;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 80px)';
document.body.append(panel, map);
const TANK = { starter: 70, midi: 95, rural: 200, intercity: 320, luxury: 360, flagship: 400 }, LITRE = 1.8;
const litres = () => (100 - save.fuel) / 100 * TANK[model().id];
const queue = () => stops.map(p => Math.round(p.waiting * model().seats / 14));
function refuel() {
  if (test) return;
  const cost = price.fuel(), paid = Math.min(cost, save.cash);
  if (cost) { save.fuel += (100 - save.fuel) * paid / cost; save.cash -= paid; }
  if (paid < cost && save.fuel < 20) save.fuel = 20; // free emergency top-up
  store();
}
const price = { fuel: () => Math.ceil(litres() * LITRE), fix: () => Math.ceil((100 - save.cond) * 1.5) };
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
  for (const name of ['engine_idle', 'engine_rev', 'horn', 'air_brake_hiss', 'door_slide', 'indicator_tick', 'rain_loop']) (async () => {
    for (const ext of ['ogg', 'mp3']) try {
      const r = await fetch(`assets/audio/${name}.${ext}`); if (!r.ok) continue;
      A.files[name] = await ctx.decodeAudioData(await r.arrayBuffer());
      if (name.startsWith('engine')) { const g = gain(0); (A.eng ||= {})[name.slice(7)] = { g, p: loop(g, A.files[name]) }; voices.forEach(v => v.o.disconnect()); }
      if (name === 'rain_loop') loop(A.rain, A.files[name]);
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
  burst(.7, 'bandpass', 1400, .2, 'door_slide');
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
  if (A.eng) {
    const { idle, rev: high } = A.eng, mix = idle && high ? Math.min(1, rev * .7 + (gas ? .4 : 0)) : idle ? 0 : 1;
    if (idle) { to(idle.g.gain, .5 * (1 - mix)); to(idle.p.playbackRate, .85 + rev * .5); }
    if (high) { to(high.g.gain, .5 * mix); to(high.p.playbackRate, .75 + rev * .6 + gear * .05); }
  }
  to(A.rumble.gain, [.08, .16, .3][mode] + v * .003);
  to(A.whistle.frequency, 900 + rev * 1800); to(A.turbo.gain, gas && v > 4 ? [.012, .008, .003][mode] : 0);
  to(A.tyres.gain, Math.min(.25, v * .009) * [1, .7, .55][mode]);
  to(A.rain.gain, env.grip() < 1 ? [.08, .12, .16][mode] : 0);
  const sample = A.files.horn;
  if (sample && horn && !A.honk) A.honk = A.loop(A.gain(.4), sample);
  if (!horn && A.honk) { A.honk.stop(); A.honk = null; }
  to(A.horn.gain, horn && !sample ? .12 : 0);
}
bus.onHiss = () => burst(.6, 'highpass', 2500, .25, 'air_brake_hiss');
bus.onTick = () => burst(.04, 'bandpass', 1800, .6, 'indicator_tick');

function tap(t) {
  if (t === 'garage') { if (Math.abs(s.v) < 1) showGarage(); return; }
  if (t === 'mirror') { mirrors = (mirrors + 1) % 3; $('[data-t=mirror]').textContent = 'Mirrors: ' + ['off', 'side', 'full'][mirrors]; }
  if (t === 'cam') { mode = (mode + 1) % 3; bus.view(mode); }
  if (t === 'night') env.toggleNight();
  if (t === 'rain') env.toggleRain();
  if (t === 'reset') { save.pax = 0; save.waiting = queue(); bus.reset(10); store(); }
  if (t === 'fuel') refuel();
  if (t === 'fix') {
    const cost = price[t](), paid = Math.min(cost, save.cash), key = t === 'fuel' ? 'fuel' : 'cond';
    if (cost) { save[key] += (100 - save[key]) * paid / cost; save.cash -= paid; }
    
  }
  if (t === 'turn') {
    save.legs++; save.rating = Math.round(save.rating * .7 + Math.max(0, 100 - 20 * (save.hits - save.mark)) * .3); save.mark = save.hits;
    save.leg = leg ? 0 : 1; setLeg(save.leg); world.clear();
    save.waiting = queue(); bus.reset(10); chime(); store();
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
const low = document.createElement('button');
low.style.cssText = 'position:fixed;z-index:2;left:50%;top:42%;transform:translateX(-50%);background:#a32018;display:none';
low.onclick = refuel; document.body.append(low);
const rect = q => $(q).getBoundingClientRect();
function fit() { $('#tl').style.maxWidth = rect('#tr').left - rect('#tl').left - 8 + 'px'; }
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
  const gas = input.gas && !s.park && s.gear !== 'N' && (test || save.fuel > 0 || Math.abs(s.v) < 6);
  const before = s.z;
  bus.update(dt, { ...input, gas }, env.grip(), save.pax);
  if (!test) save.fuel = Math.max(0, save.fuel - Math.abs(s.z - before) / (85 * model().eco));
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
      if (timer > Math.max(.07, 4.9 / model().seats)) {
        timer = 0;
        if (i === lastStop && save.pax) { save.pax--; if (!test) save.cash += 8; }
        else if (save.waiting[i] && save.pax < model().seats) { save.waiting[i]--; save.pax++; }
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
  sound(gas, input.horn); minimap(); fit();
  low.style.display = !test && save.fuel < 20 && !done && garage.style.display === 'none' ? 'block' : 'none';
  low.textContent = `Fuel ${Math.round(save.fuel)}%. Refuel Now $${price.fuel()}` + (save.cash < price.fuel() ? ` (you have $${save.cash}: part fill)` : '');
  for (const [t, on] of [['left', s.signal === 1], ['right', s.signal === -1], ['hazard', s.hazard], ['park', s.park], ['D', s.gear === 'D'], ['N', s.gear === 'N'], ['R', s.gear === 'R']]) $(`[data-t=${t}]`).classList.toggle('on', on);
  auto += dt; if (auto > 3) { auto = 0; store(); }
  $('#hud').textContent = `${Math.round(Math.abs(s.v) * 3.6)} km/h | ${save.pax} aboard | $${save.cash} | fuel ${Math.round(save.fuel)}% | ${save.hits} crashes. ${note}`;
  ren.render(scene, cam); frame++; drawMirrors(); drawDash(gas); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
