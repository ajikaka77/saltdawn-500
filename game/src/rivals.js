// The rivals: seven AI racers that fill out the 8-car grid and drive themselves.
// Every choice is seeded, so one seed always produces the same race.
import { createCar, stepCar } from './car.js';
import { mulberry32 } from './shots.js';

export const TOTAL_LAPS = 3;
export const GRID_COUNT = 8;

const RIVAL_COLORS = [
  { body: 0xf2a17d, accent: 0x3c3a72, glow: 0xffc68a },
  { body: 0xffc68a, accent: 0x7a5ba6, glow: 0xffd98e },
  { body: 0xffd98e, accent: 0xe0788f, glow: 0xfff3df },
  { body: 0x7a5ba6, accent: 0xffd98e, glow: 0xe0788f },
  { body: 0x3c3a72, accent: 0xffc68a, glow: 0xffd98e },
  { body: 0x4fa3b8, accent: 0xfff3df, glow: 0xf2a17d },
  { body: 0xf8f4ec, accent: 0xf2a17d, glow: 0xffd98e },
];

export function createRivals(seed = 1) {
  return RIVAL_COLORS.map((color, i) => {
    const car = createCar(color);
    const rng = mulberry32((seed + i * 7919) >>> 0);
    return {
      car,
      name: `Rival ${i + 2}`,
      color,
      rng,
      skill: 0.85 + rng() * 0.14,
      lanePhase: rng() * Math.PI * 2,
      laneAmp: 1.2 + rng() * 3.6,
      boostPeriod: 7 + rng() * 7,
      lap: 0,
      lapStart: 0,
      lapTimes: [],
      lastProgress: 0,
      finished: false,
      finishTime: null,
    };
  });
}

export function stepRival(rival, track, dt, raceTime) {
  const { car } = rival;
  const maxSpeed = 46;
  const target = rival.skill * maxSpeed * (0.92 + 0.08 * Math.sin(raceTime * 0.45 + rival.lanePhase));
  const err = target - car.speed;
  const throttle = err > 1.5 ? 1 : err > 0 ? 0.55 : 0;
  const brake = err < -4 ? 0.7 : 0;
  const targetLane = Math.sin(raceTime * 0.55 + rival.lanePhase) * rival.laneAmp;
  const steer = Math.max(-1, Math.min(1, (targetLane - car.laneOffset) * 0.45));
  const boost = car.boost > 0.9 && (raceTime % rival.boostPeriod) < 0.8;

  stepCar(car, { throttle, brake, steer, boost }, track, dt);
  updateLap(rival, raceTime);
}

/** Advances an entity's lap bookkeeping after its car has been stepped. */
export function updateLap(entity, raceTime) {
  if (entity.car.progress < entity.lastProgress) {
    entity.lap += 1;
    entity.lapTimes.push(raceTime - entity.lapStart);
    entity.lapStart = raceTime;
    if (entity.lap >= TOTAL_LAPS) {
      entity.finished = true;
      entity.finishTime = raceTime;
    }
  }
  entity.lastProgress = entity.car.progress;
}

/** Eight starting slots (pole first): two columns, four rows, just behind the line. */
export function gridSlots(track) {
  const slots = [];
  const rowSpacing = 4.8;
  const laneSpacing = 2.1;
  for (let i = 0; i < GRID_COUNT; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2;
    const behind = 7 + row * rowSpacing;
    const progress = (((1 - behind / track.length) % 1) + 1) % 1;
    slots.push({ progress, laneOffset: (col === 0 ? -1 : 1) * laneSpacing });
  }
  return slots;
}

/** Puts a car on a grid slot: at rest, boost full, posed at its progress/lane offset. */
export function poseCarOnGrid(car, slot, track) {
  car.progress = slot.progress;
  car.laneOffset = slot.laneOffset;
  car.speed = 0;
  car.boost = 1;
  stepCar(car, { throttle: 0, brake: 0, steer: 0, boost: false }, track, 0);
}
