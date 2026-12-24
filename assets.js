import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import './snow.js';
// Manifest: id: [scale, width, depth, height] (metres before scaling), ground offset y.
// All models face +Z and stand on y = 0 (industrial yards sit 0.2 below, so they are lifted).
const office = (w, d, h) => ({ s: .55, w, d, h, y: 0 }), home = (w, d) => ({ s: .65, w, d, h: 6.7, y: 0 }), yard = (w, d, h) => ({ s: .55, w, d, h, y: .12 }), truck = () => ({ s: 1, w: 2.3, d: 5.2, h: 2.1, y: 0 });
export const MANIFEST = {
  french_office: office(19.4, 13.6, 18.5), french_office_2: office(20.6, 15.5, 17.7), french_office_3: office(19.4, 13.4, 19.3), french_office_4: office(19, 15.9, 22), french_office_5: office(22.6, 16.1, 18),
  house_1: home(9.8, 10.3), house_2: home(11.7, 10.3), house_3: home(16.2, 17.2), house_4: home(16.1, 12.9), house_5: home(12.8, 16.1),
  industrial_area: yard(64, 48, 19), industrial_area_2: yard(60, 44, 24), industrial_area_3: yard(73, 50, 30),
  white_pickup_3: truck(), white_pickup_4: truck(), ridgeback_pickup: truck()
};
// Repeats are weights: the light office models (2 and 4) appear more often to save triangles.
export const POOLS = {
  office: ['french_office', 'french_office_2', 'french_office_4', 'french_office_2', 'french_office_3', 'french_office_4', 'french_office_5'],
  house: ['house_1', 'house_2', 'house_3', 'house_4', 'house_5'],
  industrial: ['industrial_area', 'industrial_area_2', 'industrial_area_3'],
  pickup: ['white_pickup_3', 'white_pickup_4', 'ridgeback_pickup']
};
// Zone weights: share of offices on the street front and behind (rest are houses); industrial = yards per 300 m.
export const ZONES = {
  harare: { front: 1, back: .7, industrial: 0 }, mutare: { front: .9, back: .4, industrial: 0 },
  ruwa: { front: .35, back: 0, industrial: 2 }, rusape: { front: .55, back: .15, industrial: 1 }, nyazura: { front: .5, back: .1, industrial: 1 },
  marondera: { front: .55, back: .15, industrial: 1 }, headlands: { front: .3, back: 0, industrial: 0 }, macheke: { front: .3, back: 0, industrial: 0 }
};
const parts = new Map();
// Collapse each model (houses have 270 pieces) into one mesh per texture plus one vertex-coloured mesh.
function bake(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, key = m.map ? m.map.uuid : 'flat', src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), g = new T.BufferGeometry(), n = src.attributes.position.count;
    g.setAttribute('position', src.attributes.position);
    if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal); else g.computeVertexNormals(); // some files ship without normals: black without this
    g.setAttribute('uv', src.attributes.uv || new T.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [m.color.r, m.color.g, m.color.b]).flat(), 3));
    g.applyMatrix4(o.matrixWorld);
    if (!groups.has(key)) groups.set(key, { map: m.map, list: [] });
    groups.get(key).list.push(g);
  });
  return [...groups.values()].map(({ map, list }) => [mergeGeometries(list), new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })]);
}
export let loaded = false;
// Loaded once and shared by every chunk, so geometry is never disposed per chunk. A missing file is skipped.
export const ready = typeof window === 'undefined' ? new Promise(() => {}) : Promise.all(Object.keys(MANIFEST).map(id =>
  new GLTFLoader().loadAsync(`assets/models/${id}.glb`).then(g => parts.set(id, bake(g.scene))).catch(e => console.warn('model missing', id, e.message))
)).then(() => { loaded = true; });
export function model(id) {
  const g = new T.Group();
  for (const [geo, mat] of parts.get(id) || []) g.add(new T.Mesh(geo, mat));
  return g;
}
const cube = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), plain = new T.MeshLambertMaterial(), o = new T.Object3D(), c = new T.Color();
// spots: [id, x, y, z, turn, scale]. near = real models, far = one box per building.
export function scatter(spots) {
  const near = new T.Group(), far = new T.InstancedMesh(cube, plain, spots.length), byId = new Map();
  spots.forEach(([id, x, y, z, turn, k], n) => {
    const a = MANIFEST[id], s = k || a.s;
    o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.set(a.w * s * .9, (id.startsWith('industrial') ? 6 : a.h * s * .85), a.d * s * .9); o.updateMatrix();
    far.setMatrixAt(n, o.matrix); far.setColorAt(n, c.set(id.startsWith('house') ? 0xb98572 : id.startsWith('french') ? 0xb9b4a6 : 0x8b8d90));
    o.position.y = y + a.y * s; o.scale.setScalar(s); o.updateMatrix();
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(o.matrix.clone());
  });
  for (const [id, list] of byId) for (const [geo, mat] of parts.get(id) || []) { const im = new T.InstancedMesh(geo, mat, list.length); list.forEach((m, n) => im.setMatrixAt(n, m)); near.add(im); }
  return { near, far };
}
