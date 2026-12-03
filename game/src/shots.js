// Deterministic stills for screenshots: ?shot=grid|start|racing|finish&seed=N renders one
// frame of a scripted scene and then stops — no animation loop runs.
import * as THREE from 'three';
import { stepCar } from './car.js';

export const SHOT_KINDS = ['grid', 'start', 'racing', 'finish'];

/** A tiny, fast, deterministic PRNG (Mulberry32): same seed, same stream. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A plausible autopilot input, so shots advance without a human driver. */
function scriptedInput(rng) {
  return {
    throttle: rng() < 0.9 ? 1 : 0.35,
    brake: 0,
    steer: (rng() - 0.5) * 0.6,
    boost: rng() < 0.012,
  };
}

function pose(car, track) {
  stepCar(car, { throttle: 0, brake: 0, steer: 0, boost: false }, track, 0);
}

/** Places the field at the finish: the player crossing the line, race complete. */
function scriptFinish(ctx, rng) {
  const L = ctx.track.length;
  const { player, playerEntity, rivals } = ctx;

  // Player just crossed the checkered line, P2, race complete.
  player.progress = 0.012;
  player.laneOffset = 0.2;
  player.speed = 26;
  playerEntity.lap = 3;
  playerEntity.lapTimes = [12.3, 12.5, 12.1];
  playerEntity.lapStart = 0;
  playerEntity.lastProgress = 0.999;
  playerEntity.finished = true;
  playerEntity.finishTime = 36.9;

  // One rival finished just ahead; the rest strung out behind the line.
  const leader = rivals[0];
  leader.car.progress = 0.055;
  leader.car.laneOffset = -1.6;
  leader.car.speed = 24;
  leader.lap = 3;
  leader.lapTimes = [12.0, 12.2, 11.9];
  leader.lapStart = 0;
  leader.lastProgress = 0.999;
  leader.finished = true;
  leader.finishTime = 36.1;

  for (let i = 1; i < rivals.length; i++) {
    const r = rivals[i];
    const behind = 16 + i * 14;
    r.car.progress = (((1 - behind / L) % 1) + 1) % 1;
    r.car.laneOffset = (i % 2 ? 1 : -1) * (1.0 + (i % 3) * 0.8);
    r.car.speed = 30 + rng() * 4;
    r.lap = 2;
    r.lapTimes = [12.4 + i * 0.2, 12.6 + i * 0.2];
    r.lapStart = 0;
    r.lastProgress = r.car.progress;
    r.finished = false;
    r.finishTime = null;
  }

  pose(player, ctx.track);
  rivals.forEach((r) => pose(r.car, ctx.track));
}

/** A coherent mid-race state: player on lap 2, P2/8, one rival ahead, six strung out behind. */
function scriptRacing(ctx, rng) {
  const { track, player, playerEntity, rivals, race } = ctx;
  player.progress = 0.55;
  player.laneOffset = 0.2;
  player.speed = 37.2; // ~134 km/h
  playerEntity.lap = 1;
  playerEntity.lapTimes = [12.3];
  playerEntity.lapStart = race.time - 5.0;
  playerEntity.lastProgress = player.progress;
  playerEntity.finished = false;
  playerEntity.finishTime = null;

  const leader = rivals[0];
  leader.car.progress = (player.progress + 0.18) % 1;
  leader.car.laneOffset = -1.5;
  leader.car.speed = 38;
  leader.lap = 1;
  leader.lapTimes = [11.8];
  leader.lapStart = race.time - 4.0;
  leader.lastProgress = leader.car.progress;
  leader.finished = false;
  leader.finishTime = null;

  for (let i = 1; i < rivals.length; i++) {
    const r = rivals[i];
    r.car.progress = Math.max(0.02, player.progress - 0.05 - i * 0.08);
    r.car.laneOffset = (i % 2 ? 1 : -1) * (1.0 + (i % 3) * 0.7);
    r.car.speed = 34 + rng() * 4;
    r.lap = 1;
    r.lapTimes = [12.5 + i * 0.4];
    r.lapStart = race.time - 3.0;
    r.lastProgress = r.car.progress;
    r.finished = false;
    r.finishTime = null;
  }

  pose(player, track);
  rivals.forEach((r) => pose(r.car, track));
}

/** A fixed camera pose per scene, all derived from the track so they are reproducible. */
function setCamera(ctx, kind) {
  const { track, camera, player } = ctx;
  const start = track.sampleProgress(0);
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

  if (kind === 'grid') {
    // Three-quarter front view from ahead-left: the 8 cars and gantry fill the frame,
    // and the road (with any stripe) recedes behind the camera, out of view.
    const left = new THREE.Vector3().copy(start.normal).negate();
    pos.copy(start.position).addScaledVector(start.tangent, 11).addScaledVector(left, 8).add(new THREE.Vector3(0, 3.2, 0));
    look.copy(start.position).addScaledVector(start.tangent, -12).add(new THREE.Vector3(0, 0.6, 0));
  } else if (kind === 'start') {
    pos.copy(start.position).addScaledVector(start.tangent, 4).addScaledVector(start.normal, 6).add(new THREE.Vector3(0, 1.7, 0));
    look.copy(start.position).addScaledVector(start.tangent, -3).add(new THREE.Vector3(0, 0.8, 0));
  } else if (kind === 'finish') {
    // Behind and above the car, looking slightly down at it crossing the line.
    const s = track.sampleProgress(player.progress);
    pos.copy(player.group.position).addScaledVector(s.tangent, -11).add(new THREE.Vector3(0, 4, 0));
    look.copy(player.group.position).add(new THREE.Vector3(0, 1, 0));
  } else {
    const s = track.sampleProgress(player.progress);
    pos.copy(player.group.position).addScaledVector(s.tangent, -8.5).add(new THREE.Vector3(0, 3, 0));
    look.copy(player.group.position).addScaledVector(s.tangent, 6).add(new THREE.Vector3(0, 1, 0));
  }

  camera.position.copy(pos);
  camera.lookAt(look);
}

/**
 * Renders one deterministic frame. ctx is the game context main.js builds:
 * { renderer, scene, camera, world, track, player, playerEntity, rivals, race,
 *   resetToGrid, step }. `kind` scripts the scene, `ctx.step` advances it a fixed
 * number of 1/60s steps, then the camera is placed and a single frame rendered.
 */
export function renderShot(ctx, kind, seed) {
  const rng = mulberry32(seed);
  ctx.resetToGrid();
  ctx.world.update(0, 0);

  let steps = 0;
  if (kind === 'grid') {
    steps = 0;
  } else if (kind === 'start') {
    ctx.race.state = 'racing';
    ctx.race.time = 0;
    steps = 40;
  } else if (kind === 'racing') {
    ctx.race.state = 'racing';
    ctx.race.time = 20;
    scriptRacing(ctx, rng);
    ctx.world.update(ctx.race.time, 0);
    ctx.hud.setMessage('Lap 2/3');
    steps = 0;
  } else {
    ctx.race.state = 'finished';
    ctx.race.time = 36.9;
    scriptFinish(ctx, rng);
    ctx.world.update(ctx.race.time, 0);
    ctx.hud.showResults({
      title: 'Race Complete',
      position: 2,
      totalCars: 8,
      totalTime: 36.9,
      bestLap: 12.1,
      lapTimes: [12.3, 12.5, 12.1],
    });
    steps = 0;
  }

  for (let i = 0; i < steps; i++) {
    ctx.step(1 / 60, scriptedInput(rng));
  }

  setCamera(ctx, kind);
  ctx.updateHud();
  ctx.renderer.render(ctx.scene, ctx.camera);
}
