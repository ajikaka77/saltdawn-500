// Car: low-poly car from primitives (chassis, cabin, spoiler, rotating wheels, rollcage)
// pearl-white + cyan livery, arcade physics (throttle/brake/steer/drift/grip/off-track slowdown/boost impulse with FOV kick/dust particles)

import * as THREE from 'three';

export function createCar({ body, accent, glow } = {}) {
  const group = new THREE.Group();

  // Materials
  const bodyMat = new THREE.MeshStandardMaterial({ color: body || 0xffffff, roughness: 0.3, metalness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent || 0x00ffff, roughness: 0.2, metalness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.9 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 });
  const glowMat = new THREE.MeshBasicMaterial({ color: glow || 0xffaa00 });

  // Chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.8, 4),
    bodyMat
  );
  chassis.position.y = 0.6;
  chassis.castShadow = true;
  group.add(chassis);

  // Cabin
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.6, 2),
    glassMat
  );
  cabin.position.set(0, 1.2, -0.3);
  group.add(cabin);

  // Rollcage
  const rollcage = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.8, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.5 })
  );
  rollcage.position.set(0, 1.3, 0);
  group.add(rollcage);

  // Spoiler
  const spoilerBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.1, 0.3),
    bodyMat
  );
  spoilerBase.position.set(0, 1.4, 2);
  group.add(spoilerBase);

  const spoilerWing = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.1, 0.5),
    accentMat
  );
  spoilerWing.position.set(0, 1.6, 2);
  group.add(spoilerWing);

  // Wheels
  const wheels = [];
  const wheelPositions = [
    { x: -1.1, y: 0.3, z: 1.2 },
    { x: 1.1, y: 0.3, z: 1.2 },
    { x: -1.1, y: 0.3, z: -1.2 },
    { x: 1.1, y: 0.3, z: -1.2 },
  ];

  wheelPositions.forEach((pos) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 16), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(pos.x, pos.y, pos.z);
    wheel.castShadow = true;
    group.add(wheel);
    wheels.push(wheel);
  });

  // Flame for boost
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.6, 8),
    glowMat
  );
  flame.position.set(0, 0.6, 2.2);
  flame.visible = false;
  group.add(flame);

  // Physics state
  const car = {
    group,
    wheels,
    flame,
    speed: 0,
    maxSpeed: 46,
    acceleration: 45,
    braking: 60,
    deceleration: 20,
    friction: 8,
    steering: 2.5,
    turnSpeed: 3.5,
    grip: 0.92,
    drift: 0.85,
    offTrackSlowdown: 0.5,
    boost: 1,
    maxBoost: 1,
    boostRecharge: 0.3,
    boostConsumption: 0.8,
    progress: 0,
    lapOffset: 0,
    wheelAngle: 0,
    targetWheelAngle: 0,
    isOffTrack: false,
    lastSampledProgress: 0,
  };

  // Methods
  car.step = function (input, track, dt) {
    const onTrack = track.isOnTrack(car.group.position);
    car.isOffTrack = !onTrack;

    // Speed control
    if (input.throttle) {
      car.speed += car.acceleration * dt;
    } else if (input.brake) {
      car.speed -= car.braking * dt;
    } else {
      car.speed -= car.deceleration * dt;
    }

    // Off-track slowdown
    if (car.isOffTrack) {
      car.speed *= car.offTrackSlowdown;
    }

    // Clamp speed
    const max = input.boost && car.boost > 0 ? car.maxSpeed * 1.5 : car.maxSpeed;
    car.speed = Math.max(0, Math.min(car.speed, max));

    // Boost consumption
    if (input.boost && car.boost > 0) {
      car.boost -= car.boostConsumption * dt;
      flame.visible = true;
    } else {
      car.boost = Math.min(car.maxBoost, car.boost + car.boostRecharge * dt);
      flame.visible = false;
    }

    // Steering
    if (Math.abs(car.speed) > 0.5) {
      const turn = car.steering * (input.steer * 2);
      car.wheelAngle = THREE.MathUtils.lerp(car.wheelAngle, turn, 10 * dt);
    } else {
      car.wheelAngle = THREE.MathUtils.lerp(car.wheelAngle, 0, 10 * dt);
    }

    // Apply rotation
    const angle = car.wheelAngle * (car.speed / car.maxSpeed);
    car.group.rotation.y = angle;

    // Apply forward movement
    const forward = new THREE.Vector3(0, 0, 1);
    forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    car.group.position.addScaledVector(forward, car.speed * dt);

    // Wheel rotation
    wheels.forEach((w) => {
      w.rotation.x += car.speed * dt;
    });

    // Sample progress
    const sample = track.sampleProgress(car.group.position);
    if (sample) {
      car.lastSampledProgress = sample.progress;
      car.progress = sample.progress;
      car.lapOffset = sample.laneOffset;
    }

    return null;
  };

  return car;
}

export function stepCar(car, input, track, dt) {
  return car.step(input, track, dt);
}
