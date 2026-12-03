// Salt Dawn 500 - Main entry point
// Parses URL params, wires modules, RAF loop with fixed-step dt=1/60, pause on hidden tab

import * as THREE from 'three';
import { createTrack } from './track.js';
import { createWorld } from './world.js';
import { createCar } from './car.js';

// Mulberry32 seeded RNG
function mulberry32(a) {
  return function() {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Parse URL params
const urlParams = new URLSearchParams(window.location.search);
const shot = urlParams.get('shot') || 'grid';
const seed = parseInt(urlParams.get('seed')) || 1;

// Scene setup
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffaa66);

// Camera
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

// Track
const track = createTrack(scene);

// World
const world = createWorld(scene, renderer, track, seed);

// Car
const car = createCar();

// HUD
import { initHUD } from './hud.js';
const hud = initHUD();

// Shots
import { initShots } from './shots.js';
const shots = initShots();

// Game state
const state = {
  running: true,
  paused: false,
  dt: 1 / 60,
  time: 0,
  currentShot: null,
  shotStep: 0,
  shotMaxSteps: 0,
  shotSeed: seed,
  rng: mulberry32(seed),
};

// Input state
const input = {
  throttle: false,
  brake: false,
  steer: 0,
  boost: false,
};

// Keyboard handling
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  updateInput();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  updateInput();
});

function updateInput() {
  input.throttle = keys['KeyW'] || keys['ArrowUp'];
  input.brake = keys['KeyS'] || keys['ArrowDown'];
  input.steer = (keys['KeyA'] || keys['ArrowLeft'] ? -1 : 0) + (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
  input.boost = keys['Space'];
}

// Start shot
function startShot(shotName) {
  state.currentShot = shotName;
  state.shotStep = 0;
  const shotConfig = shots[shotName];
  if (shotConfig) {
    state.shotMaxSteps = shotConfig.steps || 60;
    state.rng = mulberry32(state.shotSeed);
    state.shotMaxSteps = shotConfig.steps || 60;
    shotConfig.setup(camera, car, track, state.rng);
  }
}

// Initialize shot
if (shots[shot]) {
  startShot(shot);
} else {
  console.error('Unknown shot:', shot);
}

// RAF loop
let lastTime = performance.now();
let accumulator = 0;

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const delta = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  // Pause on hidden tab
  if (document.hidden) {
    return;
  }

  // Fixed-step simulation
  accumulator += delta;
  while (accumulator >= state.dt) {
    if (state.running && !state.paused) {
      if (state.currentShot) {
        // Shot mode
        const shotConfig = shots[state.currentShot];
        if (shotConfig && state.shotStep < state.shotMaxSteps) {
          // keep the world alive and frame a chase camera behind the car
          world.update(state.time, state.dt);
          const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(car.group.quaternion);
          const cp = car.group.position;
          camera.position.set(cp.x - fwd.x * 16, Math.max(cp.y + 7, 6), cp.z - fwd.z * 16);
          camera.lookAt(cp.x, cp.y, cp.z);
          state.shotStep++;
          if (state.shotStep >= state.shotMaxSteps) {
            state.currentShot = null;
          }
        }
      } else {
        // Play mode
        car.step(input, track, state.dt);
        world.update(state.time, state.dt);
      }
    }
    accumulator -= state.dt;
    state.time += state.dt;
  }

  // Render
  renderer.render(scene, camera);

  // Update HUD
  if (!state.currentShot) {
    hud.update(car, track, state.time);
  }
}

// Window resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start
animate();
