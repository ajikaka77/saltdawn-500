// Salt Dawn 500 - Shots module
// Deterministic scenes: shot=grid|start|racing|finish&seed=1 with seeded mulberry32 RNG, fixed cameras, pre-scripted state, advance a fixed number of steps then render one frame and STOP the loop

import * as THREE from 'three';

// Mulberry32 seeded RNG
function mulberry32(a) {
  return function() {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Grid shot - car on grid
function gridShot(camera, car, track, rng) {
  const gridPos = track.curve.getPointAt(0);
  const gridTangent = track.curve.getTangentAt(0);
  const gridNormal = new THREE.Vector3(-gridTangent.z, 0, gridTangent.x).normalize();

  car.group.position.copy(gridPos);
  car.group.position.add(gridNormal.clone().multiplyScalar(2));
  car.group.lookAt(gridPos.clone().add(gridTangent));

  camera.position.set(gridPos.x + 20, 8, gridPos.z + 20);
  camera.lookAt(gridPos);

  return { steps: 30 };
}

// Start shot - countdown sequence
function startShot(camera, car, track, rng) {
  const startPos = track.curve.getPointAt(0.12);
  const startTangent = track.curve.getTangentAt(0.12);
  const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x).normalize();

  car.group.position.copy(startPos);
  car.group.position.add(startNormal.clone().multiplyScalar(2));
  car.group.lookAt(startPos.clone().add(startTangent));

  camera.position.set(startPos.x + 20, 8, startPos.z + 20);
  camera.lookAt(startPos);

  return { steps: 60 };
}

// Racing shot - follow camera
function racingShot(camera, car, track, rng) {
  const startPos = track.curve.getPointAt(0.35);
  const startTangent = track.curve.getTangentAt(0.35);
  const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x).normalize();

  car.group.position.copy(startPos);
  car.group.position.add(startNormal.clone().multiplyScalar(2));
  car.group.lookAt(startPos.clone().add(startTangent));

  return { steps: 120 };
}

// Finish shot - at finish line
function finishShot(camera, car, track, rng) {
  const finishPos = track.curve.getPointAt(0.9);
  const finishTangent = track.curve.getTangentAt(0.9);
  const finishNormal = new THREE.Vector3(-finishTangent.z, 0, finishTangent.x).normalize();

  car.group.position.copy(finishPos);
  car.group.position.add(finishNormal.clone().multiplyScalar(2));
  car.group.lookAt(finishPos.clone().add(finishTangent));

  camera.position.set(finishPos.x + 15, 5, finishPos.z + 15);
  camera.lookAt(finishPos);

  return { steps: 60 };
}

// Shot configurations
const shots = {
  grid: {
    name: 'Grid',
    setup: gridShot,
    step: null,
  },
  start: {
    name: 'Start',
    setup: startShot,
    step: null,
  },
  racing: {
    name: 'Racing',
    setup: racingShot,
    step: null,
  },
  finish: {
    name: 'Finish',
    setup: finishShot,
    step: null,
  },
};

export function initShots() {
  return shots;
}

export function getShotConfig(shotName) {
  return shots[shotName];
}
