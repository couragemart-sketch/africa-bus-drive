import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const COACH_ROSTER = [
  {
    id: 'intercity',
    label: 'Intercity Coach',
    url: './intercity-coach.glb',
    heightMeters: 3.5,
    maxTrafficCount: 3,
  },
  {
    id: 'luxury',
    label: 'Luxury Coach',
    url: './luxury-coach.glb',
    heightMeters: 3.8,
    maxTrafficCount: 2,
  },
  {
    id: 'flagship',
    label: 'Flagship Premium Coach',
    url: './flagship-coach.glb',
    heightMeters: 4.35, // Double-decker: verify gantry & bridge clearance
    maxTrafficCount: 2,
  },
];

const TRAFFIC_TINTS = [0xffffff, 0xcfd8e3, 0xd8c39e, 0x9fb3a8, 0xe3b8b8];

export class CoachFleetManager {
  constructor(loader = new GLTFLoader()) {
    this.loader = loader;
    this.cache = new Map(); // url -> { scene, animations }
  }

  async loadCoach(entry) {
    if (this.cache.has(entry.url)) return this.cache.get(entry.url);
    const gltf = await this.loader.loadAsync(entry.url);
    const record = { scene: gltf.scene, animations: gltf.animations || [] };
    this.cache.set(entry.url, record);
    return record;
  }

  /**
   * Wraps the GLB so its -X front aligns with wrapper +Z forward,
   * grounds the lowest wheel/bounding box at y = 0, and extracts rigs.
   */
  async createRig(entry, { isTraffic = false, tintHex = null } = {}) {
    const { scene, animations } = await this.loadCoach(entry);
    const model = scene.clone(true);

    // Front faces -X, left is +Z -> rotate +90 deg around Y so -X points to +Z.
    model.rotation.y = Math.PI / 2;

    const parts = {
      wheelsSpin: [],
      steerWheels: [],
      steeringWheel: null,
      driverSeat: null,
      doorMeshes: [],
    };

    const wheelNames = new Set([
      'Wheel_FL',
      'Wheel_FR',
      'Wheel_RL',
      'Wheel_RR',
      'Wheel_TL',
      'Wheel_TR',
    ]);

    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !isTraffic;
        obj.receiveShadow = !isTraffic;

        if (isTraffic && tintHex !== null) {
          // Clone material only for tinted AI instances so cached base stays clean.
          obj.material = obj.material.clone();
          if (obj.material.color) {
            obj.material.color.multiply(new THREE.Color(tintHex));
          }
        }
      }

      if (wheelNames.has(obj.name)) {
        parts.wheelsSpin.push(obj);
        if (obj.name === 'Wheel_FL' || obj.name === 'Wheel_FR') {
          parts.steerWheels.push(obj);
        }
      } else if (obj.name === 'Steering_Wheel') {
        parts.steeringWheel = obj;
      } else if (obj.name === 'Driver_Seat') {
        parts.driverSeat = obj;
      } else if (obj.name.includes('Open_Door_Passenger')) {
        parts.doorMeshes.push(obj);
      }
    });

    const root = new THREE.Group();
    root.add(model);

    // Ground pivot at y = 0.
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    if (Number.isFinite(box.min.y)) {
      model.position.y -= box.min.y;
    }

    // Optional glTF clip support if Open_Door_Passenger is baked as an animation.
    let mixer = null;
    let doorAction = null;
    if (animations.length > 0) {
      const clip =
        animations.find((a) => a.name.toLowerCase().includes('door')) || animations[0];
      mixer = new THREE.Mixer(model);
      doorAction = mixer.clipAction(clip);
      doorAction.setLoop(THREE.LoopOnce, 1);
      doorAction.clampWhenFinished = true;
    }

    let doorOpen = false;
    const setDoorOpen = (open) => {
      if (isTraffic) open = false; // AI doors stay closed
      doorOpen = open;
      if (doorAction) {
        doorAction.paused = false;
        doorAction.timeScale = open ? 1 : -1;
        if (!doorAction.isRunning()) doorAction.play();
      } else {
        const targetAngle = open ? -1.35 : 0;
        for (const d of parts.doorMeshes) d.rotation.y = targetAngle;
      }
    };

    const update = (dt, speedMps = 0, steerAngleRad = 0, wheelRadius = 0.5) => {
      if (mixer) mixer.update(dt);

      const spinDelta = (speedMps * dt) / Math.max(wheelRadius, 0.1);
      for (const w of parts.wheelsSpin) {
        w.rotation.z -= spinDelta;
      }
      for (const sw of parts.steerWheels) {
        sw.rotation.y = steerAngleRad;
      }
      if (parts.steeringWheel) {
        parts.steeringWheel.rotation.z = -steerAngleRad * 3.5;
      }
    };

    const getDriverCameraPose = () => {
      const target = parts.driverSeat || model;
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      target.getWorldPosition(pos);
      target.getWorldQuaternion(quat);
      pos.y += 1.15;
      return { position: pos, quaternion: quat };
    };

    return {
      root,
      entry,
      isTraffic,
      doorOpen: () => doorOpen,
      setDoorOpen,
      update,
      getDriverCameraPose,
    };
  }

  pickTrafficTint(index) {
    return TRAFFIC_TINTS[index % TRAFFIC_TINTS.length];
  }
}
