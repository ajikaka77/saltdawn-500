// Dawn environment: sky dome, sun, fog, salt-pan ground, atmospheric effects
import * as THREE from 'three';

export function createWorld(scene, renderer, track, seed = 0) {
  const rng = seededRandom(seed);

  // Sky dome with gradient shader
  const skyGeo = new THREE.SphereGeometry(500, 32, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(0x1a2b4a) },
      middleColor: { value: new THREE.Color(0xff7b4a) },
      bottomColor: { value: new THREE.Color(0xffaa55) },
      offset: { value: 20 },
      exponent: { value: 0.4 }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 middleColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + offset).y;
        vec3 color;
        if (h < 0.0) {
          color = mix(bottomColor, middleColor, smoothstep(-1.0, 0.0, h));
        } else {
          color = mix(middleColor, topColor, smoothstep(0.0, 1.0, h));
        }
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    side: THREE.BackSide
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Low sun with shadow map
  const sunLight = new THREE.DirectionalLight(0xffaa44, 1.5);
  sunLight.position.set(50, 10, -80);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 500;
  sunLight.shadow.camera.left = -100;
  sunLight.shadow.camera.right = 100;
  sunLight.shadow.camera.top = 100;
  sunLight.shadow.camera.bottom = -100;
  scene.add(sunLight);

  const ambientLight = new THREE.AmbientLight(0x334466, 0.4);
  scene.add(ambientLight);

  // Fog
  scene.fog = new THREE.FogExp2(0xffaa66, 0.008);

  // Salt-pan ground with shimmer
  const groundGeo = new THREE.PlaneGeometry(1000, 1000, 64, 64);
  const groundPos = groundGeo.attributes.position;
  for (let i = 0; i < groundPos.count; i++) {
    const x = groundPos.getX(i);
    const z = groundPos.getZ(i);
    const shimmer = Math.sin(x * 0.02 + seed) * Math.cos(z * 0.02 + seed * 0.5) * 0.3;
    groundPos.setY(i, shimmer);
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.8,
    metalness: 0.1
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 3 bobbing hot-air balloons
  const balloonColors = [0xff5533, 0x3388ff, 0x55aa33];
  const balloons = [];
  for (let i = 0; i < 3; i++) {
    const balloonGroup = new THREE.Group();
    const balloonGeo = new THREE.SphereGeometry(3 + rng() * 2, 16, 16);
    const balloonMat = new THREE.MeshStandardMaterial({ color: balloonColors[i], roughness: 0.9 });
    const balloon = new THREE.Mesh(balloonGeo, balloonMat);
    balloon.position.y = 15;
    balloon.castShadow = true;
    balloonGroup.add(balloon);

    const basketGeo = new THREE.BoxGeometry(1.5, 1, 1);
    const basketMat = new THREE.MeshStandardMaterial({ color: 0x4a3728 });
    const basket = new THREE.Mesh(basketGeo, basketMat);
    basket.position.y = -3;
    balloonGroup.add(basket);

    balloonGroup.position.set(
      (rng() - 0.5) * 200,
      0,
      (rng() - 0.5) * 200
    );
    balloonGroup.userData = { speed: 0.3 + rng() * 0.5, offset: rng() * Math.PI * 2 };
    scene.add(balloonGroup);
    balloons.push(balloonGroup);
  }

  // Instanced bird flock
  const birdCount = 50;
  const birdGeo = new THREE.ConeGeometry(0.3, 1, 8);
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, birdCount);
  const birdDummy = new THREE.Object3D();
  for (let i = 0; i < birdCount; i++) {
    birdDummy.position.set(
      (rng() - 0.5) * 150,
      10 + rng() * 30,
      (rng() - 0.5) * 150
    );
    birdDummy.rotation.y = rng() * Math.PI * 2;
    birdDummy.updateMatrix();
    birds.setMatrixAt(i, birdDummy.matrix);
  }
  birds.castShadow = true;
  scene.add(birds);

  // Drifting mist
  const mistParticles = [];
  const mistGeo = new THREE.PlaneGeometry(20, 20);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  for (let i = 0; i < 30; i++) {
    const mist = new THREE.Mesh(mistGeo, mistMat.clone());
    mist.position.set(
      (rng() - 0.5) * 300,
      0.5,
      (rng() - 0.5) * 300
    );
    mist.userData = {
      speed: 0.5 + rng() * 1.5,
      rotation: rng() * Math.PI * 2
    };
    scene.add(mist);
    mistParticles.push(mist);
  }

  // Pit tents with flickering lights
  const tentColors = [0x8b4513, 0x654321, 0x556b2f];
  const pitTents = [];
  for (let i = 0; i < 6; i++) {
    const tentGroup = new THREE.Group();
    const tentGeo = new THREE.ConeGeometry(4, 5, 4);
    const tentMat = new THREE.MeshStandardMaterial({ color: tentColors[i % 3], roughness: 0.9 });
    const tent = new THREE.Mesh(tentGeo, tentMat);
    tent.position.y = 2.5;
    tent.castShadow = true;
    tentGroup.add(tent);

    const light = new THREE.PointLight(0xffaa44, 1, 15);
    light.position.y = 4.5;
    light.castShadow = true;
    tentGroup.add(light);

    const groundLight = new THREE.RectAreaLight(0xffaa44, 1, 6, 6);
    groundLight.position.y = 0.1;
    groundLight.lookAt(0, 1, 0);
    tentGroup.add(groundLight);

    tentGroup.position.set(
      -80 + (i % 3) * 20,
      0,
      -60 + Math.floor(i / 3) * 30
    );
    tentGroup.userData = { light, flickerOffset: rng() * Math.PI * 2, flickerSpeed: 2 + rng() * 3 };
    scene.add(tentGroup);
    pitTents.push(tentGroup);
  }

  // Waving vertex-animated flags
  const flagPoles = [];
  for (let i = 0; i < 8; i++) {
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.1, 8, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3728 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 4;
    pole.castShadow = true;

    const flagGeo = new THREE.PlaneGeometry(3, 2, 1, 20);
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0xcc4422,
      side: THREE.DoubleSide,
      roughness: 0.7
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(1.5, 8, 0);
    flag.userData = { phase: i * 0.5, windSpeed: 3 + rng() * 2 };

    const poleGroup = new THREE.Group();
    poleGroup.add(pole);
    poleGroup.add(flag);

    poleGroup.position.set(
      (rng() - 0.5) * 200,
      0,
      (rng() - 0.5) * 200
    );
    scene.add(poleGroup);
    flagPoles.push(flag);
  }

  // Distant mesas
  const mesaGeo = new THREE.ConeGeometry(30, 60, 8);
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 1.0 });
  for (let i = 0; i < 12; i++) {
    const mesa = new THREE.Mesh(mesaGeo, mesaMat);
    mesa.position.set(
      (rng() - 0.5) * 500,
      30,
      (rng() - 0.5) * 500
    );
    mesa.scale.set(1 + rng() * 0.5, 0.5 + rng() * 0.5, 1 + rng() * 0.5);
    mesa.rotation.y = rng() * Math.PI * 2;
    mesa.castShadow = true;
    scene.add(mesa);
  }

  // Update function for animations
  function update(time, dt) {
    // Animate balloons
    for (const balloon of balloons) {
      balloon.position.y += Math.sin(time * balloon.userData.speed + balloon.userData.offset) * 0.02;
      balloon.position.x += Math.sin(time * 0.1 + balloon.userData.offset) * 0.01;
      balloon.position.z += Math.cos(time * 0.1 + balloon.userData.offset) * 0.01;
    }

    // Animate bird flock (subtle movement)
    for (let i = 0; i < birdCount; i++) {
      birds.getMatrixAt(i, birdDummy.matrix);
      birdDummy.matrix.decompose(birdDummy.position, birdDummy.quaternion, birdDummy.scale);
      birdDummy.position.x += Math.sin(time * 0.2 + i) * 0.02;
      birdDummy.position.z += Math.cos(time * 0.2 + i) * 0.02;
      birdDummy.updateMatrix();
      birds.setMatrixAt(i, birdDummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;

    // Animate mist
    for (const mist of mistParticles) {
      mist.position.x += mist.userData.speed * dt * 10;
      mist.rotation.z += dt * 0.1;
      mist.position.y = 0.5 + Math.sin(time + mist.userData.rotation) * 0.2;
      if (mist.position.x > 300) mist.position.x = -300;
    }

    // Animate pit tent lights
    for (const tent of pitTents) {
      const flicker = 0.8 + Math.sin(time * tent.userData.flickerSpeed + tent.userData.flickerOffset) * 0.4;
      tent.userData.light.intensity = flicker;
    }

    // Animate flags
    const flagPos = flagPoles[0].geometry.attributes.position;
    for (let i = 0; i < flagPos.count; i++) {
      const x = flagPos.getX(i);
      const wave = Math.sin(x * 2 + time * flagPoles[0].userData.windSpeed) * 0.5;
      flagPos.setY(i, wave);
    }
    flagPos.needsUpdate = true;
    for (let i = 1; i < flagPoles.length; i++) {
      const flagPos = flagPoles[i].geometry.attributes.position;
      const phase = flagPoles[i].userData.phase;
      for (let j = 0; j < flagPos.count; j++) {
        const x = flagPos.getX(j);
        const wave = Math.sin(x * 2 + time * flagPoles[i].userData.windSpeed + phase) * 0.5;
        flagPos.setY(j, wave);
      }
      flagPos.needsUpdate = true;
    }
  }

  return { update };
}

function seededRandom(seed) {
  return function() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}
