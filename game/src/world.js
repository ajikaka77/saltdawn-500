// The world: a bright rose-gold/cyan dawn sky, drifting fog, a low warm sun, and the
// salt flats with living props — striped hot-air balloons, a bird flock, waved flags,
// drifting mist and a pit-lane tent cluster with flickering lights.
// createWorld(scene, renderer, track, seed) wires it all and returns { update, sun, fog }.
import * as THREE from 'three';
import { mulberry32 } from './shots.js';

const COLORS = {
  rose: 0xe0788f,
  coral: 0xf2a17d,
  peach: 0xffc68a,
  gold: 0xffd98e,
  cream: 0xfff3df,
  salt: 0xf8f4ec,
};

/** A bright dawn gradient: cyan-blue zenith falling to a warm rose-gold horizon. */
function makeSkyCanvas() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#3f8ec4');
  g.addColorStop(0.25, '#7fb6d6');
  g.addColorStop(0.5, '#f4cdb8');
  g.addColorStop(0.68, '#f7a58a');
  g.addColorStop(0.82, '#ffc98f');
  g.addColorStop(1.0, '#fff3c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  return c;
}

/** A warm radial glow for the low sun disc. */
function makeGlowCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,223,150,0.95)');
  g.addColorStop(0.55, 'rgba(255,198,138,0.4)');
  g.addColorStop(1.0, 'rgba(255,198,138,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/** Vertical stripes for a hot-air balloon envelope. */
function makeStripeCanvas() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const colors = ['#fff3df', '#f2a17d', '#ffd98e', '#e0788f', '#fff3df', '#ffc68a'];
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[i];
    ctx.fillRect((i * 64) / n, 0, 64 / n + 1, 128);
  }
  return c;
}

/** A soft white puff for the drifting mist planes. */
function makeMistCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/** A simple "V" bird built from two triangles. */
function birdGeometry() {
  const w = 0.45;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0, 0.35, -w, 0, -0.35, 0, 0, -0.05,
        0, 0, 0.35, 0, 0, -0.05, w, 0, -0.35,
      ]),
      3
    )
  );
  geo.computeVertexNormals();
  return geo;
}

function makeBalloon() {
  const g = new THREE.Group();
  const envelope = new THREE.Mesh(
    new THREE.SphereGeometry(3.0, 24, 16),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(makeStripeCanvas()), roughness: 0.9 })
  );
  envelope.scale.y = 1.15;
  envelope.position.y = 6.5;
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x5a3b2a, roughness: 0.9 })
  );
  basket.position.y = 2.9;
  const ropeMat = new THREE.LineBasicMaterial({ color: 0x5a3b2a });
  const ropes = [];
  for (const [sx, sz] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(sx, 2.9, sz),
      new THREE.Vector3(sx * 0.7, 5.7, sz * 0.7),
    ]);
    ropes.push(new THREE.Line(geo, ropeMat));
  }
  g.add(envelope, basket, ...ropes);
  return g;
}

/** A flag: a pole plus a cloth plane whose vertices wave in update(). */
function makeFlag(height, color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, height, 8),
    new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.4, metalness: 0.3 })
  );
  pole.position.y = height / 2;
  const cw = 1.5;
  const ch = 0.85;
  const geo = new THREE.PlaneGeometry(cw, ch, 14, 6);
  geo.translate(cw / 2, 0, 0); // pole edge at x=0, free edge at x=cw
  const cloth = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide })
  );
  cloth.position.y = height - ch / 2 - 0.08;
  g.add(pole, cloth);
  g.userData = { cloth, base: Float32Array.from(geo.attributes.position.array), cw };
  return g;
}

/** A teepee tent with a flickering light at its opening. */
function makeTent(color, rng) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(1.7, 2.6, 3),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
  );
  body.position.y = 1.3;
  body.rotation.y = rng() * Math.PI * 2;
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x241d3d, emissive: 0xffd98e, emissiveIntensity: 2.2 })
  );
  light.position.set(0.8, 0.5, 0.9);
  g.add(body, light);
  g.userData.light = light;
  return g;
}

function makeMist(size) {
  const tex = new THREE.CanvasTexture(makeMistCanvas());
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size * 0.45),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.2, depthWrite: false, fog: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function createWorld(scene, renderer, track, seed = 1) {
  const rng = mulberry32(seed);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const skyTexture = new THREE.CanvasTexture(makeSkyCanvas());
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTexture;

  const fog = new THREE.Fog(0xf6cfc0, 70, 260);
  scene.fog = fog;

  // Lights: a bright sky fill, a high warm sun (short soft shadows) and a faint warm
  // kicker from the opposite side so shadows stay mid-gray, never near-black.
  scene.add(new THREE.HemisphereLight(COLORS.cream, COLORS.rose, 1.5));
  const sun = new THREE.DirectionalLight(COLORS.gold, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 6; // soft penumbra
  sun.position.set(60, 75, -60); // ~42 degrees: shadows are short and soft
  scene.add(sun);

  const fill = new THREE.DirectionalLight(COLORS.peach, 0.6);
  fill.position.set(-60, 30, 60);
  scene.add(fill);

  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(makeGlowCanvas()),
      color: COLORS.gold,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      transparent: true,
    })
  );
  sunDisc.scale.set(120, 120, 1);
  scene.add(sunDisc);

  // Salt flats.
  // The flats: the road (not this huge plane) is the shadow receiver, so the car's
  // shadow stays small and soft instead of a clamped dark slab across the sand.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshStandardMaterial({ color: COLORS.salt, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Scattered salt crystals across the flats.
  const rockGeometry = new THREE.OctahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.cream,
    roughness: 0.3,
    metalness: 0.1,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, 160);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 16 + rng() * 230;
    const s = 0.5 + rng() * 2.4;
    dummy.position.set(Math.cos(ang) * dist, s * 0.5, Math.sin(ang) * dist);
    dummy.scale.setScalar(s);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  scene.add(rocks);

  // Three striped hot-air balloons, high and just off the track.
  const balloons = [];
  for (const t of [0.12, 0.4, 0.7]) {
    const s = track.sampleProgress(t);
    const b = makeBalloon();
    b.position.copy(s.position).addScaledVector(s.normal, 16).add(new THREE.Vector3(0, 15 + rng() * 5, 0));
    b.userData.baseY = b.position.y;
    scene.add(b);
    balloons.push(b);
  }

  // An instanced bird flock drifting above the track.
  const birds = new THREE.InstancedMesh(
    birdGeometry(),
    new THREE.MeshStandardMaterial({ color: 0x2a2c38, roughness: 0.8, side: THREE.DoubleSide }),
    42
  );
  const flockCenter = track.sampleProgress(0.35).position.clone().add(new THREE.Vector3(0, 20, 0));
  for (let i = 0; i < birds.count; i++) {
    dummy.position.set((rng() - 0.5) * 12, (rng() - 0.5) * 4, (rng() - 0.5) * 12);
    dummy.rotation.set(rng() * 0.6, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rng() * 0.7);
    dummy.updateMatrix();
    birds.setMatrixAt(i, dummy.matrix);
  }
  birds.instanceMatrix.needsUpdate = true;
  birds.position.copy(flockCenter);
  scene.add(birds);

  // Vertex-waved flags along the start straight, alternating sides.
  const flags = [];
  for (let i = 0; i < 10; i++) {
    const s = track.sampleProgress((0.97 + (i / 10) * 0.06) % 1);
    const side = i % 2 === 0 ? 1 : -1;
    const flag = makeFlag(3.4, i % 2 ? 0xe0788f : 0xffd98e);
    flag.position.copy(s.position).addScaledVector(s.normal, side * (track.halfWidth + 2.8));
    scene.add(flag);
    flags.push(flag);
  }

  // Pit-lane tent cluster beside the main straight, with flickering lights.
  const tentColors = [0xf2a17d, 0xffc68a, 0x7a5ba6, 0x3c3a72, 0xe0788f];
  const tents = [];
  for (let i = 0; i < 6; i++) {
    const s = track.sampleProgress((0.94 + (i / 6) * 0.12) % 1);
    const tent = makeTent(tentColors[i % tentColors.length], rng);
    tent.position
      .copy(s.position)
      .addScaledVector(s.normal, -(track.halfWidth + 7) + (i % 2) * 2.5)
      .addScaledVector(new THREE.Vector3(0, 1, 0), 0);
    scene.add(tent);
    tents.push(tent);
  }

  // Drifting mist planes low over the flats.
  const mists = [];
  const mistSpots = [0.15, 0.4, 0.62, 0.8, 0.05];
  mistSpots.forEach((t, i) => {
    const s = track.sampleProgress(t);
    const mist = makeMist(26 + (i % 3) * 6);
    mist.position
      .copy(s.position)
      .addScaledVector(s.normal, (i % 2 ? 1 : -1) * (track.halfWidth + 4))
      .add(new THREE.Vector3(0, 1.1, 0));
    mist.userData = { baseX: mist.position.x, baseZ: mist.position.z, phase: i * 1.7 };
    scene.add(mist);
    mists.push(mist);
  });

  const FOG_START = new THREE.Color(0xf6cfc0);
  const FOG_END = new THREE.Color(0xfff0d0);

  /**
   * Advance the dawn. `t` is seconds since start; over a four-minute loop the sun
   * climbs, its light warms, the fog thins, and the props come alive.
   */
  function update(t, dt) {
    const p = (t % 240) / 240;
    const light = Math.pow(Math.sin(p * Math.PI), 1.2); // dawn warmth 0..1..0

    // The lighting sun stays high (~42 degrees) so shadows stay short and soft; the
    // low-sun look comes from the glow sprite riding the horizon below.
    sun.intensity = 2.1 + light * 0.5;

    const glowElev = 0.15 + 0.14 * light;
    const glowAz = 0.9 + p * Math.PI * 0.8;
    sunDisc.position
      .set(Math.cos(glowAz) * Math.cos(glowElev), Math.sin(glowElev), Math.sin(glowAz) * Math.cos(glowElev))
      .multiplyScalar(300);

    fog.color.copy(FOG_START).lerp(FOG_END, light);
    fog.near = 60 + light * 50;
    fog.far = 240 + light * 220;

    // Birds drift in a lazy circle.
    birds.position.x = flockCenter.x + Math.sin(t * 0.14) * 7;
    birds.position.y = flockCenter.y + Math.sin(t * 0.25) * 1.5;
    birds.position.z = flockCenter.z + Math.cos(t * 0.12) * 7;

    // Balloons bob gently.
    balloons.forEach((b, i) => {
      b.position.y = b.userData.baseY + Math.sin(t * 0.3 + i * 2.1) * 0.6;
    });

    // Flags wave out of plane.
    for (const f of flags) {
      const { cloth, base, cw } = f.userData;
      const arr = cloth.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 2] = Math.sin(t * 5 + base[i + 1] * 6) * 0.22 * (base[i] / cw);
      }
      cloth.geometry.attributes.position.needsUpdate = true;
    }

    // Tent lights flicker.
    for (const tent of tents) {
      tent.userData.light.material.emissiveIntensity = 1.6 + rng() * 1.6;
    }

    // Mist drifts.
    for (const mist of mists) {
      mist.position.x = mist.userData.baseX + Math.sin(t * 0.12 + mist.userData.phase) * 6;
      mist.position.z = mist.userData.baseZ + Math.cos(t * 0.1 + mist.userData.phase) * 5;
    }
  }

  return { update, sun, fog };
}
