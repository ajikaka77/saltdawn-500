// The car: a low-poly racer plus the arcade physics that drive it along the track.
// createCar(colorSet) builds the rig; stepCar(car, input, track, dt) advances it.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Builds the car. colorSet = { body, accent, glow } (hex). The car faces +Z (its
 * nose). Returns a plain object with the group, wheels, body and boost flame plus
 * the live physics state (speed, progress, laneOffset, boost) stepCar mutates.
 */
export function createCar(colorSet = {}) {
  const bodyColor = colorSet.body ?? 0xe0788f;
  const accentColor = colorSet.accent ?? 0xffd98e;
  const glowColor = colorSet.glow ?? 0xffc68a;

  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.4 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x241d3d, roughness: 0.7, metalness: 0.2 });

  // Low hull, nose toward +Z.
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 4.2), bodyMaterial);
  hull.position.y = 0.5;
  hull.castShadow = true;
  group.add(hull);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.36, 1.3), bodyMaterial);
  nose.position.set(0, 0.55, 2.55);
  nose.rotation.x = -0.1;
  group.add(nose);

  // Cockpit canopy.
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.5, 1.7), accentMaterial);
  canopy.position.set(0, 0.92, -0.5);
  canopy.castShadow = true;
  group.add(canopy);

  // Rear spoiler.
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.5), accentMaterial);
  spoiler.position.set(0, 0.95, -2.0);
  group.add(spoiler);

  // Wheels: geometry spun once so the axle lies along X, then rotated in place.
  const wheelGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18);
  wheelGeometry.rotateZ(Math.PI / 2);
  const wheelPositions = [
    [-0.95, 0.42, 1.45],
    [0.95, 0.42, 1.45],
    [-0.95, 0.42, -1.45],
    [0.95, 0.42, -1.45],
  ];
  const wheels = wheelPositions.map(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeometry, darkMaterial);
    w.position.set(x, y, z);
    w.castShadow = true;
    group.add(w);
    return w;
  });

  // Boost flame out the rear (-Z), hidden until the boost is lit.
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.7, 14),
    new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  flame.position.set(0, 0.5, -2.5);
  flame.rotation.x = -Math.PI / 2;
  flame.visible = false;
  group.add(flame);

  return {
    group,
    wheels,
    body: hull,
    flame,
    speed: 0,
    progress: 0,
    laneOffset: 0,
    boost: 1,
  };
}

const _target = new THREE.Vector3();
const _right = new THREE.Vector3();

/**
 * Advances the car. input = { throttle (0..1), brake (0..1), steer (-1..1, + = right),
 * boost (bool) }. Mutates the car and returns the boost gate collected this step, or null.
 */
export function stepCar(car, input, track, dt) {
  const maxSpeed = 46;
  const accel = 22;
  const brakeDecel = 34;
  const drag = 0.55;

  // Throttle, brake and drag.
  const boosting = input.boost && car.boost > 0;
  if (boosting) {
    car.boost = Math.max(0, car.boost - dt * 0.45);
    car.speed += (input.throttle * accel + 26) * dt;
  } else {
    car.boost = Math.min(1, car.boost + dt * 0.07);
    car.speed += input.throttle * accel * dt;
  }
  if (input.brake > 0) car.speed -= input.brake * brakeDecel * dt;
  car.speed -= car.speed * drag * dt;
  car.speed = Math.max(0, Math.min(car.speed, maxSpeed));

  // Steering slides the car across the road, with more authority at speed.
  const authority = 5.4 * (0.3 + 0.7 * (car.speed / maxSpeed));
  car.laneOffset += input.steer * authority * dt;
  const bound = track.halfWidth - 1.3;
  car.laneOffset = Math.max(-bound, Math.min(bound, car.laneOffset));

  // Advance along the loop.
  car.progress += (car.speed * dt) / track.length;
  car.progress -= Math.floor(car.progress);

  // Pose the car: on the road, nose forward, slight yaw into the steer.
  const s = track.sampleProgress(car.progress);
  const position = s.position.clone().addScaledVector(s.normal, car.laneOffset);
  position.y += 0.62;
  car.group.position.copy(position);

  _target.copy(position).add(s.tangent);
  car.group.lookAt(_target);
  car.group.rotateY(input.steer * 0.24);
  car.group.rotateZ(-input.steer * 0.06); // lean into the corner

  // Spin the wheels with speed, flash the flame while boosting.
  const spin = (car.speed * dt) / 0.42;
  for (const wheel of car.wheels) wheel.rotation.x += spin;
  car.flame.visible = boosting;
  car.flame.scale.setScalar(boosting ? 0.8 + Math.random() * 0.5 : 0.4);

  // Collect a boost gate the car drives through.
  let collected = null;
  for (const gate of track.boostGates) {
    if (gate.taken) continue;
    const d = car.group.position.distanceTo(gate.position);
    if (d < gate.radius) {
      gate.taken = true;
      car.boost = 1;
      gate.crystalMaterial.emissiveIntensity = 0.15;
      gate.postMaterial.emissiveIntensity = 0.05;
      collected = gate;
    }
  }
  return collected;
}
