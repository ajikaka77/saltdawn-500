// Salt Dawn 500 - Track module
// Creates a closed Catmull-Rom loop with road ribbon, racing line, kerbs, gantry and boost gates

import * as THREE from 'three';

const TRACK_LENGTH = 500;
const CORNERS = 12;
const LANE_WIDTH = 6;
const RIBBON_WIDTH = 8;
const BOOST_COUNT = 9;

// Generate a closed Catmull-Rom loop with ~12 corners and two long straights
function createTrackPath() {
  const points = [];
  const angleStep = (Math.PI * 2) / CORNERS;

  for (let i = 0; i < CORNERS; i++) {
    const angle = i * angleStep;
    const radius = 80 + Math.sin(i * 0.5) * 20;

    // Two long straights: corners 0-4 and 8-11
    const isStraight = (i >= 0 && i <= 4) || (i >= 8 && i <= 11);
    const curveAmount = isStraight ? 0 : Math.sin(i * 0.5) * 15;

    points.push(new THREE.Vector3(
      Math.cos(angle + Math.PI / 2) * radius + curveAmount,
      0,
      Math.sin(angle + Math.PI / 2) * radius
    ));
  }

  // Close the loop
  points.push(points[0].clone());

  return new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.25);
}

// Create canvas texture with checkered pattern and 'SALTDAWN 500' text
function createGantryTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, 256, 64);

  // Checkered pattern
  const cellSize = 8;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 32; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#000000';
      ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }

  // Text
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SALTDAWN 500', 128, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

// Create a closed road ribbon mesh
function createRoadRibbon(curve, width) {
  const shape = new THREE.Shape();
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();

  curve.getPointAt(0, tangent);
  tangent.cross(curve.getTangentAt(0.5)).normalize();
  normal.copy(tangent).cross(new THREE.Vector3(0, 1, 0)).normalize();

  const segments = 500;
  const halfWidth = width / 2;

  shape.moveTo(halfWidth, 0);

  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const tangentAt = curve.getTangentAt(t);

    tangent.copy(tangentAt);
    tangent.cross(normal).normalize();
    normal.copy(tangent).cross(new THREE.Vector3(0, 1, 0)).normalize();

    const offset = halfWidth * Math.sin(t * Math.PI);
    shape.lineTo(point.x + tangent.x * offset, point.z + tangent.z * offset);
  }

  shape.lineTo(-halfWidth, 0);

  const geometry = new THREE.ShapeGeometry(shape);
  const material = new THREE.MeshStandardMaterial({
    color: 0x333333,
    roughness: 0.8,
    metalness: 0.2,
  });

  return new THREE.Mesh(geometry, material);
}

// Create racing line (center of the road)
function createRacingLine(curve, width) {
  const segments = 500;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(segments * 3);

  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    positions[i * 3] = point.x + normal.x * width * 0.3;
    positions[i * 3 + 1] = 0.02;
    positions[i * 3 + 2] = point.z + normal.z * width * 0.3;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setDrawRange(0, segments);

  const material = new THREE.LineBasicMaterial({ color: 0x00ff00, opacity: 0.5, transparent: true });
  return new THREE.Line(geometry, material);
}

// Create kerb stripes (alternating colors)
function createKerbs(curve, width) {
  const kerbGeometry = new THREE.BufferGeometry();
  const kerbPositions = [];
  const kerbColors = [];

  const segments = 500;
  const halfWidth = width / 2;
  const kerbWidth = 0.8;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const leftPos = new THREE.Vector3(
      point.x + normal.x * (halfWidth + kerbWidth),
      0,
      point.z + normal.z * (halfWidth + kerbWidth)
    );

    const rightPos = new THREE.Vector3(
      point.x + normal.x * (halfWidth - kerbWidth),
      0,
      point.z + normal.z * (halfWidth - kerbWidth)
    );

    const color = (i % 4 < 2) ? 0xff0000 : 0xffffff;
    const colorVec = new THREE.Color(color);

    kerbPositions.push(leftPos.x, 0.05, leftPos.z);
    kerbPositions.push(rightPos.x, 0.05, rightPos.z);

    kerbColors.push(colorVec.r, colorVec.g, colorVec.b);
    kerbColors.push(colorVec.r, colorVec.g, colorVec.b);
  }

  kerbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(kerbPositions, 3));
  kerbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(kerbColors, 3));

  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  return new THREE.LineSegments(kerbGeometry, material);
}

// Create start/finish gantry
function createGantry(curve, texture) {
  const gantryGroup = new THREE.Group();

  // Main beam
  const beamGeometry = new THREE.BoxGeometry(16, 0.8, 1);
  const beamMaterial = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  const beam = new THREE.Mesh(beamGeometry, beamMaterial);
  gantryGroup.add(beam);

  // Vertical supports
  const supportGeometry = new THREE.BoxGeometry(0.6, 8, 0.6);
  const supportMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.5, metalness: 0.6 });

  const leftSupport = new THREE.Mesh(supportGeometry, supportMaterial);
  leftSupport.position.set(-7.5, 4, 0);
  gantryGroup.add(leftSupport);

  const rightSupport = new THREE.Mesh(supportGeometry, supportMaterial);
  rightSupport.position.set(7.5, 4, 0);
  gantryGroup.add(rightSupport);

  // Banner
  const bannerGeometry = new THREE.PlaneGeometry(12, 3);
  const bannerMaterial = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(bannerGeometry, bannerMaterial);
  banner.position.set(0, 7.5, 0.5);
  gantryGroup.add(banner);

  // Position at start/finish line
  const startPoint = curve.getPointAt(0);
  const startTangent = curve.getTangentAt(0);
  const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x).normalize();

  gantryGroup.position.copy(startPoint);
  gantryGroup.lookAt(startPoint.clone().add(startTangent));

  return gantryGroup;
}

// Create glowing cyan boost-gate arches
function createBoostGates(curve) {
  const gates = [];
  const gateGeometry = new THREE.TorusGeometry(3, 0.3, 16, 32);
  const gateMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff });

  for (let i = 0; i < BOOST_COUNT; i++) {
    const t = (i + 1) / (BOOST_COUNT + 1);
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const gate = new THREE.Mesh(gateGeometry, gateMaterial.clone());
    gate.position.copy(point);
    gate.lookAt(point.clone().add(tangent));
    gate.rotateY(Math.PI / 2);

    // Add glow
    const glowGeometry = new THREE.TorusGeometry(3.5, 0.1, 16, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.5 });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    gate.add(glow);

    gates.push({ mesh: gate, position: point.clone(), normal: normal.clone() });
  }

  return gates;
}

// Export track creation function
export function createTrack(scene) {
  const track = {
    curve: null,
    roadRibbon: null,
    racingLine: null,
    kerbs: null,
    gantry: null,
    boostGates: [],
    sampleProgress: null,
  };

  track.curve = createTrackPath();

  track.roadRibbon = createRoadRibbon(track.curve, RIBBON_WIDTH);
  track.roadRibbon.receiveShadow = true;
  scene.add(track.roadRibbon);

  track.racingLine = createRacingLine(track.curve, LANE_WIDTH);
  scene.add(track.racingLine);

  track.kerbs = createKerbs(track.curve, RIBBON_WIDTH);
  scene.add(track.kerbs);

  const gantryTexture = createGantryTexture();
  track.gantry = createGantry(track.curve, gantryTexture);
  scene.add(track.gantry);

  track.boostGates = createBoostGates(track.curve);
  track.boostGates.forEach((gate) => scene.add(gate.mesh));

  // Sample progress along the track
  track.sampleProgress = function(progress) {
    const t = progress % 1;
    const position = track.curve.getPointAt(t);
    const tangent = track.curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const binormal = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();

    return { position, tangent, normal, binormal, t };
  };

  return track;
}
