import * as THREE from 'three';

export const TOTAL_LAPS = 3;
export const GRID_COUNT = 8;

const RIVAL_NAMES = [
  'Zippy', 'Neon', 'Vortex', 'Magma', 'Shade', 'Blitz', 'Nomad', 'Smasher'
];

const LIVERY_COLORS = [
  { body: 0xff3333, accent: 0xffffff, glow: 0xffaaaa },
  { body: 0x3333ff, accent: 0xffaa00, glow: 0xaaaaee },
  { body: 0xcc00cc, accent: 0x00ff00, glow: 0xeeddee },
  { body: 0x00cc00, accent: 0xff3333, glow: 0xccffcc },
  { body: 0xffaa00, accent: 0xff3300, glow: 0xffddaa },
  { body: 0x0088ff, accent: 0x00ccff, glow: 0xaaddff },
  { body: 0x889900, accent: 0x33aa55, glow: 0xccdd99 },
  { body: 0xaa2222, accent: 0x445577, glow: 0xddbbcc },
];

export function createRivals(seed = Date.now()) {
  const rivals = [];
  const rng = seededRandom(seed);

  for (let i = 0; i < RIVAL_NAMES.length; i++) {
    const baseSpeed = 240 + rng() * 60;
    rivals.push({
      name: RIVAL_NAMES[i],
      baseSpeed: baseSpeed,
      currentSpeed: baseSpeed,
      progress: (i * 2) / GRID_COUNT,
      lap: 0,
      lapStart: 0,
      finished: false,
      finishTime: null,
      lastProgress: (i * 2) / GRID_COUNT,
      lastTime: 0,
      color: LIVERY_COLORS[i % LIVERY_COLORS.length],
      targetLaneOffset: 0,
      targetLaneOffsetTime: 0,
    });
  }

  return rivals.sort((a, b) => (seededRandom(seed + i)() - 0.5) * 100);
}

function seededRandom(seed) {
  let s = seed;
  return function() {
    s = Math.sin(s) * 10000;
    return s - Math.floor(s);
  };
}

export function gridSlots(track) {
  const positions = [];
  const spacing = 0.8;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const baseIndex = (row * 2 + col) * 2;
      const p = track.sampleProgress(baseIndex / 240);
      const offsetFromCenter = (col - 1.5) * spacing;
      positions.push({
        position: new THREE.Vector3(
          p.position.x + p.normal.x * offsetFromCenter,
          0,
          p.position.z + p.normal.z * offsetFromCenter
        ),
        lane: row * 2 + col,
        progressIndex: baseIndex / 240,
      });
    }
  }

  return positions;
}

export function poseCarOnGrid(carObj, slot, track) {
  carObj.center.x = slot.position.x;
  carObj.center.z = slot.position.z;
  carObj.group.position.set(slot.position.x, 0, slot.position.z);
  carObj.group.rotation.set(0, 0, 0);
  carObj.progress = slot.progressIndex;
  carObj.laneOffset = 0;
}

export function stepRival(rival, track, dt, gameTime) {
  if (rival.finished) return;

  const trackSegment = track.sampleProgress(rival.progress);
  const totalProgress = rival.lap + rival.progress;
  const totalDistance = totalProgress * 100;

  const segmentLength = trackSegment.arcLength;
  if (segmentLength < 0.001) return;

  const speedFactor = rival.currentSpeed / rival.baseSpeed;

  const turnAngle = trackSegment.curve.handleIn.radians + trackSegment.curve.handleOut.radians;
  const turnRate = turnAngle * rival.currentSpeed / (1000 * Math.cos(turnRate));
  const turnDirection = turnAngle > 0 ? 1 : (turnAngle < 0 ? -1 : 0);

  let targetSpeed = rival.baseSpeed;
  let grip = 0.9;
  let lateralGrip = 0.95;
  let drag = 0.995;
  let rubberBanding = 0;

  if (totalDistance > track.length - 100) {
    const remaining = track.length - totalDistance;
    targetSpeed = rival.baseSpeed * (remaining / 100) * 1.5;
    rubberBanding = 0.5;
  }

  if (rival.lastProgress > rival.progress) {
    const penalty = (rival.lastProgress - rival.progress) * 20;
    rival.currentSpeed = Math.max(rival.currentSpeed - penalty, rival.baseSpeed - 40);
  }

  let acceleration = targetSpeed - rival.currentSpeed;
  acceleration = acceleration * 0.3 + acceleration * 2.5 * (speedFactor - 1);

  rival.currentSpeed += acceleration * dt;
  rival.currentSpeed *= drag;

  const dx = Math.sin(turnRate * dt) * rival.currentSpeed * speedFactor;
  const dz = Math.cos(turnRate * dt) * rival.currentSpeed * speedFactor;

  const turnAmount = (turnRate * dt * 20) * rival.currentSpeed / 200;

  if (turnDirection !== 0) {
    rival.progress += turnAmount * turnDirection * dt * speedFactor;
  }

  dx *= Math.cos(turnAmount);
  dz *= Math.cos(turnAmount);

  rival.center.x += dx * Math.cos(turnAmount * Math.sign(turnDirection));
  rival.center.z += dz * Math.cos(turnAmount * Math.sign(turnDirection));

  rival.group.position.set(rival.center.x, 0, rival.center.z);

  const nextSegment = track.sampleProgress(rival.progress);
  const forward = nextSegment.tangent.threshold(1e-6).normalize();

  const forwardAngle = Math.atan2(forward.x, forward.z);
  const currentAngle = Math.atan2(rival.group.rotation.x, rival.group.rotation.z);
  const rotationAngle = forwardAngle - currentAngle;

  rival.group.rotation.x = Math.sin(rotationAngle) * lateralGrip;
  rival.group.rotation.z = Math.cos(rotationAngle) * lateralGrip;

  let trackAhead = (rival.lap + rival.progress + 0.5) * 100;
  if (trackAhead > track.length) trackAhead = track.length;

  const s2 = track.sampleProgress(rival.lap + rival.progress + 0.5);
  const targetLaneOffset = Math.sin(rival.progress * Math.PI * 16) * 0.3;
  const laneDiff = targetLaneOffset - rival.laneOffset;
  rival.laneOffset += laneDiff * lateralGrip;

  const laneVector = new THREE.Vector3(s2.normal.x * rival.laneOffset, 0, s2.normal.z * rival.laneOffset);
  rival.group.position.add(laneVector);

  if (rival.currentSpeed > rival.baseSpeed * 0.8 && rival.laneOffset > 1.8) {
    rival.currentSpeed *= 0.98;
  }

  if (rival.currentSpeed > trackSampleAhead && competitorIndex > 0) {
    const chasingRandom = seededRandom(gameTime + i)() * 50;
    rival.currentSpeed += chasingRandom * dt;
  }

  rival.lastProgress = rival.progress;
  rival.lastTime = gameTime;
}

function trackSampleAhead(car) {
  const totalDist = (car.lap + car.progress) * 100;
  if (totalDist >= car.track.length - 30) return car.track.length - totalDist;
  return car.track.length - totalDist;
}

export function updateLap(entity, gameTime) {
  lapBefore = entity.lap;
  entity.lapStart = gameTime;
}