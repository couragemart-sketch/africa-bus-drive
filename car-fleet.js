// The 16 car GLBs used as AI traffic. All are untextured, face +Z and stand on y = 0.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PAINTS = {
  sedan: [0xc3c7cc, 0x6b7078, 0x33363b, 0x1b2a52, 0x7d1620, 0xf2f3f0, 0xc9b47e, 0x1f4a32],
  city: [0xf4f1ea, 0x55708f, 0x7db8e0, 0x6e1f33, 0x45494f, 0x8a5a32],
  offroad: [0xc9ae78, 0x9cc4dc, 0x4f9fd6, 0xb8261f, 0x66702f, 0x1a1b1c, 0xeeeeea]
};
// class: [real length in metres, lamp height]
const CLASSES = { sedan: [4.6, .72], city: [4.7, .9], offroad: [5, 1] };
const list = (prefix, n, kind) => Array.from({ length: n }, (_, i) => [`${prefix}_${i + 1}`, kind]);
export const CARS = [...list('sedan', 7, 'sedan'), ...list('city_suv', 3, 'city'), ...list('offroad', 3, 'offroad'), ...list('offroad_suv', 3, 'offroad')];

// Materials are shared by every car, so nothing is ever cloned or disposed while driving.
const cache = new Map();
function material(src, glass, far) {
  const clear = glass && src.opacity < 1 && !far, key = `${src.color.getHex()}|${clear ? src.opacity : 1}|${glass}`;
  if (!cache.has(key)) cache.set(key, glass
    ? new T.MeshPhongMaterial({ color: src.color, shininess: 90, transparent: clear, opacity: clear ? src.opacity : 1, side: T.DoubleSide })
    : new T.MeshLambertMaterial({ color: src.color, side: T.DoubleSide }));
  return cache.get(key);
}
const paints = new Map();
function paintMaterial(hex, shade) {
  const key = `${hex}|${shade}`;
  if (!paints.has(key)) paints.set(key, new T.MeshPhongMaterial({ color: new T.Color(hex).multiplyScalar(shade), specular: 0x444444, shininess: 55, side: T.DoubleSide }));
  return paints.get(key);
}

// Merge meshes that share a material. Paint meshes are tagged so each car can be recoloured.
function merge(items, parent) {
  const groups = new Map();
  for (const { geo, mat, shade } of items) {
    const key = shade ? `paint${shade}` : mat.uuid;
    if (!groups.has(key)) groups.set(key, { mat, shade, list: [] });
    groups.get(key).list.push(geo);
  }
  for (const { mat, shade, list: geos } of groups.values()) {
    const mesh = new T.Mesh(mergeGeometries(geos), shade ? paintMaterial(0xffffff, shade) : mat);
    mesh.userData.shade = shade;
    parent.add(mesh);
  }
}

export function build(scene, kind) {
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse(o => { if (o.isMesh) meshes.push({ o, box: new T.Box3().setFromObject(o) }); });

  // Body colour: materials called "paint", otherwise whatever the bonnet or body uses.
  let body = meshes.filter(m => m.o.material.name === 'paint').map(m => m.o.material);
  if (!body.length) body = [meshes.find(m => /^(bonnet|body)/i.test(m.o.name))?.o.material].filter(Boolean);
  body = [...new Set(body)];

  const whole = new T.Box3().setFromObject(scene), size = whole.getSize(new T.Vector3()), mid = whole.getCenter(new T.Vector3());
  const [length, lampY] = CLASSES[kind], k = length / size.z;
  const fix = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-mid.x, -whole.min.y, -mid.z));

  // Road wheels are the low tyres at the sides (this skips a spare on the tailgate).
  const wheels = meshes.filter(m => /^tyre/i.test(m.o.name)).map(m => ({ c: m.box.getCenter(new T.Vector3()), r: (m.box.max.y - m.box.min.y) / 2 }))
    .filter(w => Math.abs(w.c.x - mid.x) > .5 && w.c.y < .8);
  const inWheel = (box, w) => Math.abs((box.min.x + box.max.x) / 2 - w.c.x) < .35 &&
    box.min.y >= w.c.y - w.r - .02 && box.max.y <= w.c.y + w.r + .02 && box.min.z >= w.c.z - w.r - .02 && box.max.z <= w.c.z + w.r + .02;

  const near = [], far = [], spin = wheels.map(() => []);
  for (const { o, box } of meshes) {
    const src = o.material, glass = /glass|windscreen|window/i.test(`${src.name} ${o.name}`) || src.transparent;
    const i = body.indexOf(src), shade = i < 0 ? 0 : i ? .45 : 1; // second paint = darker two-tone
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(geo.attributes)) if (a !== 'position' && a !== 'normal') geo.deleteAttribute(a);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(fix.clone().multiply(o.matrixWorld));
    const w = /caliper/i.test(src.name) ? -1 : wheels.findIndex(w => inWheel(box, w));
    if (w < 0) near.push({ geo, mat: material(src, glass), shade });
    else spin[w].push({ geo, mat: material(src, glass), shade });
    // Distant copy: large parts and tyres only.
    const s = box.getSize(new T.Vector3());
    if (Math.max(s.x, s.y, s.z) > .6 || /^tyre/i.test(o.name)) far.push({ geo, mat: material(src, glass, true), shade });
  }

  const close = new T.Group(), distant = new T.Group();
  merge(far, distant); // before the wheel geometry is moved onto its axle
  merge(near, close);
  wheels.forEach((w, i) => {
    const axle = w.c.clone().applyMatrix4(fix), hub = new T.Group();
    hub.name = 'hub'; hub.position.copy(axle); hub.userData.radius = w.r * k;
    spin[i].forEach(p => { p.geo = p.geo.clone().translate(-axle.x, -axle.y, -axle.z); });
    merge(spin[i], hub);
    close.add(hub);
  });
  const lod = new T.LOD();
  lod.addLevel(close, 0);
  lod.addLevel(distant, 45);
  return { lod, len: size.z * k, width: size.x * k, lampY };
}

const ready = new Map(), waiting = [];
// Load one file at a time so parsing does not stall the game.
export function loadCars(onModel) {
  const loader = new GLTFLoader(), failed = [];
  return CARS.reduce((chain, [id, kind]) => chain.then(() =>
    loader.loadAsync(`assets/models/${id}.glb`)
      .then(g => { ready.set(id, { id, kind, ...build(g.scene, kind) }); onModel(); })
      .catch(e => { failed.push(id); console.warn('car model failed', id, e.message); })
  ), Promise.resolve()).then(() => console.log(`cars loaded ${ready.size}/${CARS.length}`, failed.join(' ')));
}

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Give a traffic slot the next model from a shuffled deck, so all 16 take turns, in a colour nobody else is using.
export function dressCar(car, others) {
  const inUse = new Set(others.filter(o => o !== car).map(o => o.model));
  let at = waiting.findIndex(id => ready.has(id) && !inUse.has(id));
  if (at < 0) { waiting.push(...shuffle([...ready.keys()])); at = waiting.findIndex(id => !inUse.has(id)); }
  if (at < 0) return false;
  const [id] = waiting.splice(at, 1), t = ready.get(id);
  const taken = new Set(others.filter(o => o !== car).map(o => o.colour));
  const free = PAINTS[t.kind].filter(c => !taken.has(c)), from = free.length ? free : PAINTS[t.kind];
  const colour = from[Math.floor(Math.random() * from.length)], lod = t.lod.clone(true), hubs = [];
  lod.traverse(o => {
    if (o.userData.shade) o.material = paintMaterial(colour, o.userData.shade);
    if (o.name === 'hub') hubs.push(o);
  });
  const lamps = car.mesh.userData.lamps.map(l => l[0]);
  lamps.forEach(l => { l.scale.set(.24, .1, .05); l.position.set(Math.sign(l.position.x) * t.width * .31, t.lampY, Math.sign(l.position.z) * (t.len / 2 + .02)); });
  car.mesh.clear();
  car.mesh.add(lod, ...lamps);
  Object.assign(car, { model: id, colour, len: t.len, hubs });
  return true;
}
