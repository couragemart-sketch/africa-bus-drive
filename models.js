import { roadX, roadY, END } from './src/route.js';
// The bus GLBs: player bus, Garage showroom and lightweight traffic copies.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// id → filename (without .glb). Build copies root *.glb into assets/models/.
const FILES = {
  starter: 'Minibus',
  midi: 'Coaster',
  rural: 'rural-bus',
  intercity: 'intercity-coach',
  luxury: 'luxury-coach',
  flagship: 'flagship-coach',
};

const WHEELS = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR', 'Wheel_TL', 'Wheel_TR'];
const X = new T.Vector3(1, 0, 0);
const box = (o) => new T.Box3().setFromObject(o);

// Merge still parts by material so each bus costs a few draw calls instead of hundreds.
function merge(root, keep, skip) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), groups = new Map(), used = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p && p !== root; p = p.parent) if (keep.has(p)) return;
    used.push(o);
    if (skip?.(o)) return;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), g = new T.BufferGeometry(), n = src.attributes.position.count;
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, src.attributes[k] ? src.attributes[k].clone() : new T.BufferAttribute(new Float32Array(n * size), size));
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(g);
  });
  used.forEach((o) => o.removeFromParent());
  for (const [m, list] of groups) {
    m.side = T.DoubleSide;
    root.add(new T.Mesh(mergeGeometries(list), m));
  }
}

// Turn the model (front -X, left +Z) to the game's forward +Z, left +X, wheels on the ground.
function stand(model) {
  const holder = new T.Group();
  model.rotation.y = Math.PI / 2;
  holder.add(model);
  const b = box(holder), c = b.getCenter(new T.Vector3());
  model.position.set(-c.x, -b.min.y, -c.z);
  return holder;
}

function lighten(gltf) {
  const model = gltf.scene.clone(true), whole = box(model), size = whole.getSize(new T.Vector3()), mats = new Map();
  model.updateMatrixWorld(true);
  // Anything wholly inside the shell is interior (seats, floor, dashboard).
  const inner = whole.clone();
  inner.min.add(new T.Vector3(0.25, 0.3, 0.14));
  inner.max.sub(new T.Vector3(0.25, 0.2, 0.14));
  const interior = new Set();
  model.traverse((o) => {
    if (o.isMesh && inner.containsBox(box(o))) interior.add(o);
  });
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (!mats.has(o.material)) {
      const m = o.material.clone();
      if (m.transparent) m.alphaTest = 0.08;
      m.transparent = false;
      m.opacity = 1;
      if (m.map?.image) {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(m.map.image, 0, 0, 256, 256);
        const t = new T.CanvasTexture(c);
        t.flipY = false;
        t.colorSpace = T.SRGBColorSpace;
        t.wrapS = m.map.wrapS;
        t.wrapT = m.map.wrapT;
        m.map = t;
      }
      mats.set(o.material, m);
    }
    o.material = mats.get(o.material);
  });
  const wheels = WHEELS.map((n) => model.getObjectByName(n)).filter(Boolean);
  merge(model, new Set(wheels), (o) => interior.has(o));
  // Distant proxy: bevelled bus profile, window band, windscreens and wheels.
  const far = new T.Group(), L = size.x, H = size.y, W = size.z * 0.94;
  const side = new T.Shape([[-L / 2, H * 0.14], [L / 2, H * 0.14], [L / 2, H * 0.86], [L / 2 - 0.45, H], [-L / 2 + 0.6, H], [-L / 2, H * 0.84]].map((p) => new T.Vector2(...p)));
  const shell = new T.Mesh(new T.ExtrudeGeometry(side, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2), new T.MeshBasicMaterial({ color: 0xd8dcd8 }));
  const dim = new T.MeshBasicMaterial({ color: 0x14232c });
  const part = (w, h, d, x, y) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), dim); m.position.set(x, y, 0); m.userData.keep = true; far.add(m); };
  part(L * 0.86, H * 0.24, W + 0.04, 0, H * 0.66); part(L + 0.04, H * 0.3, W * 0.88, 0, H * 0.62);
  for (const x of [-L * 0.32, L * 0.32]) part(0.9, 0.7, W + 0.06, x, H * 0.13);
  far.add(shell);
  far.position.x = (whole.min.x + whole.max.x) / 2;
  const lod = new T.LOD();
  lod.addLevel(stand(model), 0);
  const farHolder = new T.Group();
  farHolder.add(far);
  farHolder.rotation.y = 0;
  far.rotation.y = Math.PI / 2;
    lod.addLevel(farHolder, 150);
  return { lod, len: size.x };
}

// Traffic liveries: [body paint, stripe colour, stripe design]. Includes white / pale variants.
const LIVERIES = [
  [0xc0392b, 0xf4f4f4, 0],
  [0x2467b0, 0xf2c230, 1],
  [0xe8b21e, 0x1b1b1b, 2],
  [0x1f7a4d, 0xf4f4f4, 1],
  [0x7a1f3d, 0xd8b45a, 0],
  [0xd96a17, 0x14304f, 2],
  [0xf2f3f0, 0x84233a, 0], // white / cream
  [0xcfd8e3, 0x0f6e6e, 1], // silver-grey
  [0xb9bfc4, 0x1b2340, 2], // light steel
];

// Repaint only the pale, colourless pixels (the bodywork), so glass, lamps and trim stay as they are.
function repaint(texture, paint, dark) {
  const c = document.createElement('canvas'), src = texture.image;
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data, rgb = [paint >> 16, (paint >> 8) & 255, paint & 255];
  for (let i = 0; i < d.length; i += 4) {
    const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
    if (hi > 110 && hi - lo < 40) for (let k = 0; k < 3; k++) d[i + k] = (rgb[k] * d[i + k]) / 235;
    else if (dark && hi > 12 && hi < 80 && hi - lo < 28) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, rgb[k] * (0.72 + hi / 170));
  }
  g.putImageData(img, 0, 0);
  const out = texture.clone();
  out.source = new T.Source(c);
  out.needsUpdate = true;
  return out;
}

// Destination board with fleet number, front and back.
function board(to, no, len) {
  const pair = new T.Group(), company = ['SAKUBVA EXPRESS', 'EASTERN LINES', 'BVUMBA COACHES'][no % 3];
  const plate = (text, w, h, ink, bg) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w);
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${c.height * 0.68}px sans-serif`; g.fillText(text, 512, c.height / 2, 980);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t }));
  };
  for (const s of [-1, 1]) {
    const end = plate(`${no}  ${to}`, 1.7, 0.32, '#ffc14d', '#0b0b0b'); end.position.set(0, 2.05, s * (len / 2 + 0.04)); if (s < 0) end.rotation.y = Math.PI;
    const side = plate(`${company}  ${no}`, Math.min(3.4, len * 0.45), 0.42, '#14213d', '#ffffff'); side.position.set(s * 1.29, 1.45, 0); side.rotation.y = (s * Math.PI) / 2;
    pair.add(end, side);
  }
  return pair;
}

function dress(lod, [paint, accent, design], len, half, dark) {
  const mats = new Map(), near = lod.levels[0].object;
  near.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (WHEELS.includes(p.name)) return;
    if (!mats.has(o.material)) {
      const m = o.material.clone();
      if (m.map) m.map = repaint(m.map, paint, len > 10 && dark);
      else if (m.color.r > 0.4) m.color.set(paint);
      mats.set(o.material, m);
    }
    o.material = mats.get(o.material);
  });
  const stripe = new T.MeshBasicMaterial({ color: accent });
  for (const [y, h] of [[[1.05, 0.16]], [[1.12, 0.07], [0.94, 0.07]], [[0.72, 0.42]]][design])
    for (const side of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(0.02, h, len * 0.5), stripe);
      m.position.set(side * half, y, 0);
      near.add(m);
    }
  lod.levels[1].object.traverse((o) => {
    if (o.isMesh && !o.userData.keep) {
      o.material = o.material.clone();
      o.material.color.set(paint);
    }
  });
}

export function createModels({ scene, bus, fleet, traffic, onReady }) {
  const loaded = {}, loader = new GLTFLoader();
  let current = null, shown = null, pick = 'starter', doorsShown = false;
  const lamp = (c) => new T.Mesh(new T.BoxGeometry(0.18, 0.14, 0.06), new T.MeshBasicMaterial({ color: c }));

  function rig(id) {
    const { gltf } = loaded[id], model = gltf.scene.clone(true), mixer = new T.AnimationMixer(model);
    const keep = new Set([...WHEELS, 'Steering_Wheel'].map((n) => model.getObjectByName(n)).filter(Boolean));
    for (const clip of gltf.animations)
      for (const t of clip.tracks) {
        const n = T.PropertyBinding.findNode(model, T.PropertyBinding.parseTrackName(t.name).nodeName);
        if (n) keep.add(n);
      }
    // The seat mesh gets merged away, so remember where it is first.
    const seat = new T.Object3D();
    model.updateMatrixWorld(true);
    model.getObjectByName('Driver_Seat')?.getWorldPosition(seat.position);
    merge(model, keep);
    model.add(seat);
    // The shell's own materials, copied so the windscreen can be cut away in the driver view.
    const shell = new Map();
    model.traverse((o) => {
      const mat = o.material;
      if (o.isMesh) {
        if (!shell.has(mat)) shell.set(mat, Object.assign(mat.clone(), { clipIntersection: true }));
        o.material = shell.get(mat);
      }
    });
    const holder = stand(model),
      wheels = WHEELS.map((n) => model.getObjectByName(n)).filter(Boolean),
      steer = model.getObjectByName('Steering_Wheel');
    wheels.forEach((w) => (w.rotation.order = 'YXZ'));
    const doors = gltf.animations.map((c) => {
      const a = mixer.clipAction(c);
      a.setLoop(T.LoopOnce);
      a.clampWhenFinished = true;
      return { a, name: c.name, open: false };
    });
    const set = (open, passengersOnly) =>
      doors.forEach((d) => {
        const want = open && !(passengersOnly && /Driver|_R$|_R_/.test(d.name));
        if (want === d.open) return;
        d.open = want;
        d.a.paused = false;
        d.a.timeScale = want ? 1 : -1;
        d.a.play();
      });
    return { id, shell: [...shell.values()], cuts: [new T.Plane(), new T.Plane(new T.Vector3(0, -1, 0))], holder, mixer, wheels, steer, rest: steer?.quaternion.clone(), seat, set, spin: 0 };
  }

  // Showroom: one small renderer with a lit, slowly turning floor.
  const stage = document.createElement('div'),
    ren = new T.WebGLRenderer({ antialias: true }),
    room = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 2.4, 0.1, 100),
    turn = new T.Group(),
    shows = {};
  ren.setPixelRatio(1);
  ren.setSize(480, 200);
  ren.domElement.style.cssText = 'position:static;width:100%;max-width:480px;border-radius:10px;display:block';
  room.background = new T.Color(0x202a26);
  room.add(new T.HemisphereLight(0xffffff, 0x333333, 1.2), turn);
  const floor = new T.Mesh(new T.CircleGeometry(6, 40), new T.MeshStandardMaterial({ color: 0x8a918d }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  room.add(floor);
  const spot = new T.SpotLight(0xffffff, 120, 30, 0.8, 0.6);
  spot.position.set(2, 8, 4);
  room.add(spot);
  cam.position.set(0, 3.6, 13);
  cam.lookAt(0, 1.2, 0);
  const bar = document.createElement('div');
  stage.append(ren.domElement, bar);
  for (const [id, label] of [
    ['starter', 'Minibus'],
    ['midi', 'Midi Bus'],
    ['rural', 'Rural Commuter'],
    ['intercity', 'Intercity Coach'],
    ['luxury', 'Luxury Coach'],
    ['flagship', 'Flagship Coach'],
    ['doors', 'Open / close doors'],
  ]) {
    const b = document.createElement('button');
    b.textContent = label;
    bar.append(b);
    b.onclick = () => {
      if (id === 'doors') doorsShown = !doorsShown;
      else {
        pick = id;
        doorsShown = false;
      }
    };
  }

  // Traffic slot index → model id. Coaches replace some of the old box cars.
  const parked = [];
  const park = () => {
    if (!parked.length) {
      if (Object.keys(loaded).length < 6) return;
      const ids = ['intercity', 'luxury', 'rural', 'flagship', 'midi', 'starter'];
      for (let n = 0; n < 12; n++) {
        const id = ids[n % 6], { light } = loaded[id], lod = light.lod.clone(true);
        lod.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
        dress(lod, LIVERIES[(n * 4 + 6) % LIVERIES.length], light.len, 1.25, id === 'flagship');
        lod.rotation.y = Math.PI / 2; scene.add(lod); parked.push(lod);
      }
    }
    parked.forEach((p, n) => { const z = (n < 6 ? 20 : END - 20) + ((n % 6) - 2.5) * 9; p.position.set(roadX(z) + 21, roadY(z), z); });
  };
  const cars = traffic.cars;
  const plan = [
    [0, 'starter'],
    [1, 'midi'],
    [2, 'rural'],
    [3, 'intercity'],
    [4, 'luxury'],
    [5, 'flagship'],
    [6, 'luxury'],
    [7, 'flagship'],
    [8, 'intercity'],
  ];

  for (const [id, file] of Object.entries(FILES))
    loader.load(
      `assets/models/${file}.glb`,
      (gltf) => {
        // Some files are saved with doors open: start every door at the first (closed) keyframe.
        for (const clip of gltf.animations)
          for (const track of clip.tracks) {
            const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(track.name),
              node = T.PropertyBinding.findNode(gltf.scene, nodeName);
            node?.[{ position: 'position', quaternion: 'quaternion', scale: 'scale' }[propertyName]]?.fromArray(track.values, 0);
          }
        const size = box(gltf.scene).getSize(new T.Vector3());
        loaded[id] = { gltf, light: lighten(gltf) };
        const fleetEntry = fleet.find((f) => f.id === id);
        if (fleetEntry) Object.assign(fleetEntry, { len: size.x, h: size.y });
        for (const [i, kind] of plan)
          if (kind === id) {
            const c = cars[i];
            if (!c) continue;
            const lamps = c.mesh.userData.lamps || [],
              keep = lamps.map((l) => l[0]),
              lod = loaded[id].light.lod.clone(true);
            c.mesh.clear();
            c.mesh.add(lod, ...keep);
            c.len = loaded[id].light.len;
            const wheel = gltf.scene.getObjectByName('Wheel_FL') || gltf.scene.getObjectByName('Wheel_FR');
            dress(lod, LIVERIES[[0, 1, 3, 4, 6, 2, 2, 6, 7][i]], c.len, (wheel ? Math.abs(wheel.position.z) : 0.9) + 0.17, kind === 'flagship');
            lod.levels[0].object.add(board(['HARARE', 'MUTARE', 'RUSAPE'][i % 3], 101 + i * 7, c.len));
            keep.forEach((l) => (l.position.z = Math.sign(l.position.z) * (c.len / 2 + 0.03)));
            c.wheels = [];
            lod.traverse((o) => {
              if (WHEELS.includes(o.name)) {
                o.rotation.order = 'YXZ';
                c.wheels.push(o);
              }
            });
          }
        onReady();
      },
      undefined,
      (e) => console.error('model failed', file, e)
    );

  const lights = new T.Group(),
    ambers = [
      [lamp(0x553300), 1],
      [lamp(0x553300), 1],
      [lamp(0x553300), -1],
      [lamp(0x553300), -1],
    ],
    reds = [lamp(0x550000), lamp(0x550000)];
  ambers.forEach(([m]) => lights.add(m));
  reds.forEach((m) => lights.add(m));

  return {
    // id of the bus being driven, frame time, camera mode, and whether it is parked at a stop
    update(dt, id, mode, atStop, garageOpen) {
      park();
      if (current?.id !== id) {
        if (current) {
          bus.sprung.remove(current.holder, lights);
          current = null;
          bus.view(mode);
          bus.sprung.children.forEach((c) => (c.visible = c !== bus.cab || mode !== 0));
        }
        if (loaded[id]) {
          current = rig(id);
          bus.sprung.add(current.holder, lights);
          const f = fleet.find((x) => x.id === id),
            w = f.id === 'starter' ? 0.75 : 0.9;
          ambers.forEach(([m, side], i) => m.position.set(side * w, 1, (i % 2 ? -1 : 1) * (f.len / 2 + 0.02)));
          reds.forEach((m, i) => m.position.set((i ? -1 : 1) * (w - 0.22), 1, -f.len / 2 - 0.02));
        }
      }
      const s = bus.state;
      if (current) {
        bus.sprung.children.forEach((c) => (c.visible = c === current.holder || c === lights));
        bus.mesh.children.forEach((c) => {
          if (c.isGroup && c !== bus.sprung) c.visible = false;
        });
        current.spin += (s.v * dt) / 0.4;
        current.wheels.forEach((w) => w.rotation.set(0, /_F/.test(w.name) ? s.steer : 0, current.spin));
        if (current.steer) current.steer.quaternion.copy(current.rest).multiply(new T.Quaternion().setFromAxisAngle(X, s.steer * 4));
        current.set(atStop, true);
        current.mixer.update(dt);
        const inside = mode > 0 && current.seat;
        if (inside) {
          current.holder.updateWorldMatrix(true, true);
          const e = current.seat.getWorldPosition(new T.Vector3()),
            f = new T.Vector3(Math.sin(s.h), 0, Math.cos(s.h));
          current.cuts[0].normal.copy(f).negate();
          current.cuts[0].constant = f.dot(e) + 0.35;
          current.cuts[1].constant = e.y + 0.42;
        }
        current.shell.forEach((x) => (x.clippingPlanes = inside ? current.cuts : null));
        const blink = performance.now() % 700 < 350;
        ambers.forEach(([m, side]) => m.material.color.setHex(blink && (s.hazard || s.signal === side) ? 0xffaa00 : 0x553300));
        reds.forEach((m) => m.material.color.setHex(s.air > 0.1 || s.gear === 'R' ? 0xff2020 : 0x550000));
      }
      for (const c of cars)
        if (c.wheels) {
          c.spin = (c.spin || 0) + ((c.speed || 0) * dt) / 0.4;
          c.wheels.forEach((w) => (w.rotation.z = c.spin));
        }
      if (garageOpen && loaded[pick]) {
        if (shown !== pick) {
          turn.clear();
          shows[pick] ||= rig(pick);
          turn.add(shows[pick].holder);
          shown = pick;
        }
        turn.rotation.y += dt * 0.5;
        shows[pick].set(doorsShown);
        shows[pick].mixer.update(dt);
        ren.render(room, cam);
      }
    },
    showroom(panel) {
      panel.prepend(stage);
    },
    // Driver's eye point from the model's Driver_Seat.
    eye(camera) {
      if (!current?.seat) return;
      const p = current.seat.getWorldPosition(new T.Vector3()),
        h = bus.state.h,
        fx = Math.sin(h),
        fz = Math.cos(h);
      camera.position.set(p.x + fx * 0.1, p.y + 0.8, p.z + fz * 0.1);
      camera.lookAt(p.x + fx * 12, p.y + 0.5, p.z + fz * 12);
    },
  };
}