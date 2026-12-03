// The track: a closed, flat asphalt road on the salt flats, with white edge lines,
// a darker racing line, red/white kerbs on the corner outsides, a start stripe and
// a ring of boost gates. Everything the car needs about where it is lives here.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

const ASPHALT = 0x97a3b0; // light blue-gray: reads as clean asphalt, not mud, under the warm dawn light
const EDGE_LINE = 0xf2f2f2;
const RACING_LINE = 0x7d8790; // ~17% darker than ASPHALT: a faint center line, not a dark wedge
const KERB_RED = 0xd94a4a;
const KERB_WHITE = 0xf0f0f0;

/** A flat ribbon following `curve`: `width` either side of a lateral `offset`, raised `yOffset`. */
function buildRibbon(curve, width, yOffset, samples, offset = 0) {
  const positions = new Float32Array((samples + 1) * 2 * 3);
  const uvs = new Float32Array((samples + 1) * 2 * 2);
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    const a = p.clone().addScaledVector(normal, offset + width).addScaledVector(UP, yOffset);
    const b = p.clone().addScaledVector(normal, offset - width).addScaledVector(UP, yOffset);
    positions.set([a.x, a.y, a.z], i * 6);
    positions.set([b.x, b.y, b.z], i * 6 + 3);
    const v = (i / samples) * 200;
    uvs.set([0, v], i * 4);
    uvs.set([1, v], i * 4 + 2);
  }
  const index = [];
  for (let i = 0; i < samples; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    index.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Red/white kerb tiles on the OUTSIDE of each corner (where a car is pushed). */
function buildKerbs(curve, halfWidth, samples) {
  const tiles = [];
  for (let i = 0; i < samples; i++) {
    const tan0 = curve.getTangentAt(i / samples);
    const tan1 = curve.getTangentAt((i + 1) / samples);
    const turn = new THREE.Vector3().crossVectors(tan0, tan1).y;
    if (Math.abs(turn) < 0.015) continue;
    const normal = new THREE.Vector3().crossVectors(tan1, UP).normalize();
    const outside = turn < 0 ? normal : normal.clone().negate();
    const pos = curve
      .getPointAt((i + 1) / samples)
      .clone()
      .addScaledVector(outside, halfWidth - 0.1)
      .addScaledVector(UP, 0.05);
    tiles.push({ pos, yaw: Math.atan2(tan1.x, tan1.z), red: (i >> 1) % 2 === 0 });
  }
  const geo = new THREE.BoxGeometry(0.6, 0.1, 1.6);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const mesh = new THREE.InstancedMesh(geo, mat, tiles.length);
  const dummy = new THREE.Object3D();
  const red = new THREE.Color(KERB_RED);
  const white = new THREE.Color(KERB_WHITE);
  tiles.forEach((t, i) => {
    dummy.position.copy(t.pos);
    dummy.rotation.y = t.yaw;
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, t.red ? red : white);
  });
  if (tiles.length) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
  return mesh;
}

/** A boost gate: two posts, a crossbar and a glowing salt crystal the car collects. */
function makeGate(position, tangent, normal, halfWidth) {
  const group = new THREE.Group();

  const postMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd98e,
    emissive: 0xffc68a,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.3,
  });
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3df,
    emissive: 0xffd98e,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.1,
  });

  const half = halfWidth + 0.4;
  const postGeo = new THREE.BoxGeometry(0.5, 5.2, 0.5);
  const left = new THREE.Mesh(postGeo, postMaterial);
  left.position.copy(position).addScaledVector(normal, half).addScaledVector(UP, 2.6);
  const right = new THREE.Mesh(postGeo, postMaterial);
  right.position.copy(position).addScaledVector(normal, -half).addScaledVector(UP, 2.6);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, half * 2), postMaterial);
  bar.position.copy(position).addScaledVector(UP, 5.2);
  bar.rotation.y = Math.atan2(normal.x, normal.z);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), crystalMaterial);
  crystal.position.copy(position).addScaledVector(UP, 2.9);

  group.add(left, right, bar, crystal);
  return {
    position: position.clone(),
    dir: tangent.clone(),
    normal: normal.clone(),
    radius: 5.4,
    taken: false,
    mesh: group,
    crystal,
    postMaterial,
    crystalMaterial,
  };
}

/**
 * Builds the course: a flat 9-unit-wide asphalt loop lying on the salt flat. Returns
 * everything the car and camera need — the centerline curve, the road mesh, the start
 * pose, the boost gates, the road's half width, and sampleProgress(t) -> { position,
 * tangent, normal } (t in [0,1)).
 */
export function createTrack(scene) {
  const halfWidth = 4.5;

  // A flat closed loop (y = 0), so the road sits on the flats, not floating above them.
  const ring = [
    [0, 0, 0],
    [34, 0, 22],
    [62, 0, 6],
    [74, 0, -32],
    [48, 0, -62],
    [10, 0, -66],
    [-30, 0, -44],
    [-66, 0, -20],
    [-72, 0, 16],
    [-44, 0, 42],
    [-16, 0, 56],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

  const curve = new THREE.CatmullRomCurve3(ring, true, 'catmullrom', 0.6);
  const length = curve.getLength();
  const SAMPLES = 480;

  // Asphalt surface.
  const roadMesh = new THREE.Mesh(
    buildRibbon(curve, halfWidth, 0.03, SAMPLES),
    new THREE.MeshStandardMaterial({ color: ASPHALT, roughness: 0.92, metalness: 0.02 })
  );
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // White edge lines, one on each side.
  for (const side of [-1, 1]) {
    const line = new THREE.Mesh(
      buildRibbon(curve, 0.14, 0.07, SAMPLES, side * (halfWidth - 0.35)),
      new THREE.MeshStandardMaterial({ color: EDGE_LINE, roughness: 0.6 })
    );
    scene.add(line);
  }

  // Darker racing line down the middle.
  const racingLine = new THREE.Mesh(
    buildRibbon(curve, 0.85, 0.06, SAMPLES, 0),
    new THREE.MeshStandardMaterial({ color: RACING_LINE, roughness: 0.7 })
  );
  scene.add(racingLine);

  // Red/white kerbs on the corner outsides.
  scene.add(buildKerbs(curve, halfWidth, SAMPLES));

  const sampleProgress = (t) => {
    const w = ((t % 1) + 1) % 1;
    const position = curve.getPointAt(w);
    const tangent = curve.getTangentAt(w);
    const normal = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    return { position, tangent, normal };
  };

  const start = sampleProgress(0);
  const startLinePos = start.position.clone();
  const startLineDir = start.tangent.clone();

  // Start stripe across the road.
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.09, halfWidth * 2 - 0.4),
    new THREE.MeshStandardMaterial({ color: 0x241d3d, roughness: 0.5 })
  );
  stripe.position.copy(startLinePos).addScaledVector(UP, 0.08);
  stripe.rotation.y = Math.atan2(start.normal.x, start.normal.z);
  scene.add(stripe);

  // Boost gates, spaced evenly around the loop.
  const gateCount = 7;
  const boostGates = [];
  for (let i = 0; i < gateCount; i++) {
    const s = sampleProgress((i + 0.5) / gateCount);
    const gate = makeGate(s.position, s.tangent, s.normal, halfWidth);
    scene.add(gate.mesh);
    boostGates.push(gate);
  }

  return { curve, roadMesh, startLinePos, startLineDir, boostGates, halfWidth, sampleProgress, length };
}
