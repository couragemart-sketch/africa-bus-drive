import * as THREE from 'three';
import { roadX, roadY, stops } from './route.js';

// Place cross-roads at key corridor marks and slip-road bays at stops.
export function buildCorridorJunctions(scene, marks = [580, 1480, 2040, 2490, 3380, 3990]) {
  const group = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.9 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3f, roughness: 0.95 });

  for (const z of marks) {
    const x = roadX(z);
    const y = roadY(z);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(46, 0.12, 9), roadMat);
    cross.position.set(x, y + 0.03, z);
    group.add(cross);
  }

  for (const stop of stops) {
    const x = roadX(stop.z);
    const y = roadY(stop.z);
    const bay = new THREE.Mesh(new THREE.BoxGeometry(7, 0.14, 34), apronMat);
    // Left side matches your Mutare rank/shelter side in the screenshot.
    bay.position.set(x - 10.5, y + 0.04, stop.z);
    group.add(bay);
  }

  scene.add(group);
  return group;
}
