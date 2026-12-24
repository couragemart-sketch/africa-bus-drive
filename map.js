// Mutare 3D map preview. Layers come from assets/map/out/<layer>/tile_<name>.glb.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const LAYERS = ['terrain', 'roads', 'buildings', 'rivers', 'lakes', 'bridges', 'power', 'telecom'];
const TILES = ['130_-76']; // add more tile names here to extend towards Harare
const CELL = 500;
// Global metres: x = (lon - 29) * 105257, z = -(lat + 19) * 110574
const toX = lon => (lon - 29) * 105257, toZ = lat => -(lat + 19) * 110574;
const START = { x: toX(32.6447), z: toZ(-18.9961) }; // Sakubva bus rank: becomes the scene centre
// A tile's files are stored from its south-west corner; its name is that corner in 0.25 degree steps.
const corner = name => { const [i, j] = name.split('_').map(Number); return { x: toX(i * .25), z: toZ(j * .25) }; };

// Cut one big mesh into square blocks that share its vertices, so only what is in view gets drawn.
function split(mesh, offset) {
  const pos = mesh.geometry.attributes.position, index = mesh.geometry.index?.array, n = index ? index.length : pos.count, cells = new Map();
  for (let i = 0; i < n; i += 3) {
    const a = index ? index[i] : i, b = index ? index[i + 1] : i + 1, c = index ? index[i + 2] : i + 2;
    const key = Math.floor((pos.getX(a) + offset.x) / CELL) + ',' + Math.floor((pos.getZ(a) + offset.z) / CELL);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(a, b, c);
  }
  const v = new T.Vector3();
  return [...cells.values()].map(list => {
    const g = new T.BufferGeometry(), bounds = new T.Box3();
    g.setAttribute('position', pos); g.setIndex(list);
    for (const k of list) bounds.expandByPoint(v.fromBufferAttribute(pos, k));
    g.boundingBox = bounds; g.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
    const m = new T.Mesh(g, mesh.material); m.position.set(offset.x, 0, offset.z); return m;
  });
}

export function createMap(ren, onClose) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 2, 9000), loader = new GLTFLoader();
  scene.background = new T.Color(0x9cc8ee); scene.fog = new T.Fog(0x9cc8ee, 2500, 8000);
  const sun = new T.DirectionalLight(0xfff0d0, 1.6); sun.position.set(.4, 1, .3);
  scene.add(new T.HemisphereLight(0xdfeeff, 0x6b5a40, 1.5), sun);
  const pin = new T.Mesh(new T.ConeGeometry(12, 60, 8), new T.MeshBasicMaterial({ color: 0xe02020 })); pin.rotation.x = Math.PI; pin.position.set(0, 1125, 0); scene.add(pin);
  const buildings = [], target = new T.Vector3(0, 1082, 0), fingers = new Map();
  let dist = 500, yaw = 0, loading = false, pending = 0, missing = 0, hidden = [];

  const ui = document.createElement('div');
  ui.style.cssText = 'position:fixed;inset:0;z-index:9;display:none;touch-action:none';
  ui.innerHTML = '<div style="position:absolute;left:50px;top:10px;max-width:40%;background:#000a;padding:8px;border-radius:8px;pointer-events:none"></div>' +
    '<div style="position:absolute;right:50px;top:10px;display:flex;gap:8px"><button>Zoom +</button><button>Zoom −</button><button>Turn</button><button>Back to game</button></div>' +
    '<div style="position:absolute;left:50%;bottom:8px;transform:translateX(-50%);background:#000a;padding:4px 10px;border-radius:6px;white-space:nowrap">© OpenStreetMap contributors</div>';
  document.body.append(ui);
  const status = ui.firstChild, [zin, zout, turn, back] = ui.querySelectorAll('button');
  zin.onclick = () => (dist = Math.max(80, dist / 1.5));
  zout.onclick = () => (dist = Math.min(4000, dist * 1.5));
  turn.onclick = () => (yaw += Math.PI / 4);
  back.onclick = () => { ui.style.display = 'none'; hidden.forEach(([e, d]) => (e.style.display = d)); api.active = false; onClose(); };
  // One finger drags the map, two fingers pinch to zoom.
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  ui.onpointerdown = e => { if (e.target !== ui) return; ui.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  ui.onpointerup = ui.onpointercancel = e => fingers.delete(e.pointerId);
  ui.onpointermove = e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const before = fingers.size === 2 ? spread() : 0, dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (before) { dist = Math.min(4000, Math.max(80, dist * before / Math.max(1, spread()))); return; }
    const k = dist / innerHeight;
    target.x -= (dx * Math.cos(yaw) + dy * Math.sin(yaw)) * k; target.z -= (dy * Math.cos(yaw) - dx * Math.sin(yaw)) * k;
  };

  function load() {
    loading = true;
    for (const tile of TILES) for (const layer of LAYERS) {
      const c = corner(tile), offset = { x: c.x - START.x, z: c.z - START.z };
      pending++;
      loader.load(`assets/map/out/${layer}/tile_${tile}.glb`, gltf => {
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse(o => {
          if (!o.isMesh) return;
          o.material = new T.MeshLambertMaterial({ color: o.material.color, flatShading: true, side: T.DoubleSide });
          for (const part of split(o, offset)) { scene.add(part); if (layer === 'buildings') buildings.push(part); }
        });
        pending--;
      }, undefined, () => { pending--; missing++; }); // a tile may lack a layer
    }
  }
  const api = {
    active: false,
    open() {
      api.active = true;
      hidden = [...document.body.children].filter(e => e !== ren.domElement && e !== ui && e.tagName !== 'SCRIPT').map(e => [e, e.style.display]);
      hidden.forEach(([e]) => (e.style.display = 'none'));
      ui.style.display = 'block';
      if (!loading) load();
    },
    render() {
      cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      cam.position.set(target.x + Math.sin(yaw) * dist * .8, target.y + dist * .65, target.z + Math.cos(yaw) * dist * .8); cam.lookAt(target);
      // Buildings are the heavy layer: draw only the blocks near where you are looking.
      const reach = Math.min(1800, Math.max(900, dist * 1.3));
      for (const b of buildings) { const s = b.geometry.boundingSphere; b.visible = Math.hypot(s.center.x + b.position.x - target.x, s.center.z + b.position.z - target.z) < reach; }
      status.textContent = pending ? `Loading Mutare… ${pending} layers left` : `Sakubva bus rank (red pin). Drag to move.${missing ? ` ${missing} layer(s) not found.` : ''}`;
      ren.render(scene, cam);
    }
  };
  return api;
}
