// The game: wires the world, track, player, rivals, HUD and audio into a fixed-step
// simulation loop, or renders a single deterministic screenshot frame for ?shot=...
import * as THREE from 'three';
import { createTrack } from './track.js';
import { createWorld } from './world.js';
import { createCar, stepCar } from './car.js';
import { createRivals, stepRival, updateLap, gridSlots, poseCarOnGrid, TOTAL_LAPS, GRID_COUNT } from './rivals.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { renderShot, SHOT_KINDS } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const seed = seedParam !== null ? (Number(seedParam) >>> 0 || 0) : (Date.now() >>> 0);
const shotMode = shot !== null && SHOT_KINDS.includes(shot);

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

const track = createTrack(scene);
const world = createWorld(scene, renderer, track, seed);

const rivals = createRivals(seed);
for (const r of rivals) scene.add(r.car.group);

const player = createCar({ body: 0xe0788f, accent: 0xffd98e, glow: 0xffc68a });
scene.add(player.group);

const playerEntity = {
  car: player,
  lap: 0,
  lapStart: 0,
  lapTimes: [],
  lastProgress: 0,
  finished: false,
  finishTime: null,
};

const audio = createAudio();
const hud = createHud(document.getElementById('hud'));

const minimapTrack = buildOutline(track);

const race = { state: 'countdown', countdown: 3.0, goTimer: 0, time: 0, finishedAtSim: null };
let simTime = 0;

function buildOutline(track) {
  const pts = [];
  const N = 240;
  for (let i = 0; i < N; i++) {
    const p = track.sampleProgress(i / N).position;
    pts.push({ x: p.x, z: p.z });
  }
  return pts;
}

function resetToGrid() {
  const slots = gridSlots(track);
  poseCarOnGrid(player, slots[GRID_COUNT - 1], track);
  playerEntity.lap = 0;
  playerEntity.lapStart = 0;
  playerEntity.lapTimes = [];
  playerEntity.finished = false;
  playerEntity.finishTime = null;
  playerEntity.lastProgress = player.progress;
  rivals.forEach((r, i) => {
    poseCarOnGrid(r.car, slots[i], track);
    r.lap = 0;
    r.lapStart = 0;
    r.lapTimes = [];
    r.finished = false;
    r.finishTime = null;
    r.lastProgress = r.car.progress;
  });
  race.state = 'countdown';
  race.countdown = 3.0;
  race.goTimer = 0;
  race.time = 0;
  race.finishedAtSim = null;
}

function computePositions() {
  const entries = [
    { id: 'player', entity: playerEntity, car: player },
    ...rivals.map((r) => ({ id: r.name, entity: r, car: r.car })),
  ];
  for (const e of entries) {
    e.finished = e.entity.finished;
    e.finishTime = e.entity.finishTime;
    e.progress = e.entity.lap + e.car.progress;
  }
  entries.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return entries.map((e, i) => ({ ...e, position: i + 1 }));
}

function stepCars(dt, input) {
  const wasBoosting = player.flame.visible;
  const gate = stepCar(player, input, track, dt);
  if (!wasBoosting && player.flame.visible) audio.boostOn();
  if (gate) {
    audio.collect();
    hud.setMessage('Salt gate! Boost refilled');
  }

  const lapBefore = playerEntity.lap;
  updateLap(playerEntity, race.time);
  if (playerEntity.lap > lapBefore && !playerEntity.finished) {
    audio.lap();
    hud.setMessage(`Lap ${playerEntity.lap}/${TOTAL_LAPS}`);
  }
  if (playerEntity.finished) {
    race.state = 'finished';
    audio.finish();
  }

  for (const r of rivals) {
    if (r.finished) continue;
    stepRival(r, track, dt, race.time);
  }
}

function updateHud() {
  const positions = computePositions();
  const pp = positions.find((e) => e.id === 'player').position;
  const bestLap = playerEntity.lapTimes.length ? Math.min(...playerEntity.lapTimes) : null;
  const currentLap = race.state === 'racing' ? race.time - playerEntity.lapStart : null;
  const dots = [{ x: player.group.position.x, z: player.group.position.z, isPlayer: true }];
  for (const r of rivals) dots.push({ x: r.car.group.position.x, z: r.car.group.position.z, isPlayer: false });

  let countdown = null;
  if (race.state === 'countdown') countdown = { text: String(Math.max(1, Math.ceil(race.countdown))) };
  else if (race.state === 'go') countdown = { text: 'GO!' };

  hud.update({
    speedKmh: Math.round(player.speed * 3.6),
    lap: Math.min(playerEntity.lap + 1, TOTAL_LAPS),
    totalLaps: TOTAL_LAPS,
    position: pp,
    totalCars: GRID_COUNT,
    boost: player.boost,
    bestLap,
    currentLap,
    lapTimes: playerEntity.lapTimes,
    countdown,
    state: race.state,
    minimap: { track: minimapTrack, cars: dots },
  });
}

function step(dt, input) {
  simTime += dt;
  world.update(simTime, dt);

  if (race.state === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.max(0, Math.ceil(race.countdown));
    if (after < before && after > 0) audio.countdown();
    if (race.countdown <= 0) {
      race.state = 'go';
      race.goTimer = 0.9;
      audio.go();
    }
  } else if (race.state === 'go') {
    race.goTimer -= dt;
    if (race.goTimer <= 0) {
      race.state = 'racing';
      race.time = 0;
      playerEntity.lapStart = 0;
      for (const r of rivals) r.lapStart = 0;
    }
  } else if (race.state === 'racing') {
    race.time += dt;
    stepCars(dt, input);
    if (race.state === 'finished' && race.finishedAtSim === null) race.finishedAtSim = simTime;
  }

  updateHud();
}

// --- input ---
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code.startsWith('Arrow')) e.preventDefault();
  audio.resume();
  if (e.code === 'KeyR' && race.state === 'finished') {
    resetToGrid();
    hud.hideResults();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('pointerdown', () => audio.resume());

function readInput() {
  const throttle = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
  const brake = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
  const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  return { throttle, brake, steer: right - left, boost };
}

// --- camera ---
function updateCamera() {
  const s = track.sampleProgress(player.progress);
  const desired = s.position
    .clone()
    .addScaledVector(s.normal, player.laneOffset * 0.55)
    .add(new THREE.Vector3(0, 2.7, 0))
    .addScaledVector(s.tangent, -8.5);
  camera.position.lerp(desired, 0.08);
  camera.lookAt(player.group.position.clone().addScaledVector(s.tangent, 6).add(new THREE.Vector3(0, 1, 0)));
}

addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- run ---
const ctx = { renderer, scene, camera, world, track, player, playerEntity, rivals, race, hud, resetToGrid, step, updateHud };

if (shotMode) {
  resetToGrid();
  renderShot(ctx, shot, seed);
} else {
  resetToGrid();
  const DT = 1 / 60;
  let last = performance.now();
  let acc = 0;
  let resultsShown = false;

  function frame(now) {
    let frameDt = (now - last) / 1000;
    last = now;
    if (frameDt > 0.25) frameDt = 0.25;
    if (!document.hidden) {
      acc += frameDt;
      while (acc >= DT) {
        step(DT, readInput());
        acc -= DT;
      }
      updateCamera();
      audio.update(player.speed / 46, player.flame.visible ? 1 : 0);

      if (race.state === 'finished' && !resultsShown && race.finishedAtSim !== null && simTime - race.finishedAtSim > 1.2) {
        resultsShown = true;
        const pp = computePositions().find((e) => e.id === 'player').position;
        const bestLap = playerEntity.lapTimes.length ? Math.min(...playerEntity.lapTimes) : null;
        hud.showResults({
          position: pp,
          totalCars: GRID_COUNT,
          totalTime: playerEntity.finishTime,
          bestLap,
          lapTimes: playerEntity.lapTimes,
        });
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
