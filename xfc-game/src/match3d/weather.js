// Efeitos de tempo da partida: precipitação em coordenadas da câmera e
// marcas de carrinho acumuladas sobre a neve, sem criar objetos por quadro.

import { THREE } from './engine.js';
import { normalizeMatchConditions } from './conditions.js';

const TRAIL_CAPACITY = 420;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createWeatherEffects(scene, { weather = 'sun', lowPower = false } = {}) {
  const root = new THREE.Group();
  root.name = 'xfc-weather-effects';
  root.userData.weather = 'sun';
  root.frustumCulled = false;
  scene.add(root);

  let currentWeather = 'sun';
  let precipitation = null;
  let precipitationData = [];
  let precipitationAttribute = null;
  let elapsed = 0;
  let trailCount = 0;
  let trailCursor = 0;
  let trailSeed = 0x5a0f27;

  const trailPositions = new Float32Array(TRAIL_CAPACITY * 6 * 3);
  const trailColors = new Float32Array(TRAIL_CAPACITY * 6 * 3);
  const trailGeometry = new THREE.BufferGeometry();
  const trailPositionAttribute = new THREE.BufferAttribute(trailPositions, 3);
  const trailColorAttribute = new THREE.BufferAttribute(trailColors, 3);
  trailPositionAttribute.setUsage(THREE.DynamicDrawUsage);
  trailColorAttribute.setUsage(THREE.DynamicDrawUsage);
  trailGeometry.setAttribute('position', trailPositionAttribute);
  trailGeometry.setAttribute('color', trailColorAttribute);
  trailGeometry.setDrawRange(0, 0);
  const trailMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const trails = new THREE.Mesh(trailGeometry, trailMaterial);
  trails.name = 'xfc-snow-slide-trails';
  trails.frustumCulled = false;
  trails.renderOrder = 5;
  trails.visible = false;
  trails.userData.trailCapacity = TRAIL_CAPACITY;
  scene.add(trails);

  function discardPrecipitation() {
    if (!precipitation) return;
    root.remove(precipitation);
    precipitation.geometry.dispose();
    precipitation.material.dispose();
    precipitation = null;
    precipitationData = [];
    precipitationAttribute = null;
  }

  function makeParticlePosition(data, index, values) {
    const offset = index * 3;
    values[offset] = data.x;
    values[offset + 1] = data.y;
    values[offset + 2] = data.z;
  }

  function createRain() {
    const count = lowPower ? 560 : 1150;
    const positions = new Float32Array(count * 2 * 3);
    const geometry = new THREE.BufferGeometry();
    precipitationData = [];
    for (let index = 0; index < count; index += 1) {
      precipitationData.push({
        x: (Math.random() - 0.5) * 116,
        y: (Math.random() - 0.5) * 70,
        z: -12 - Math.random() * 112,
        speed: 28 + Math.random() * 30,
        length: 0.55 + Math.random() * 0.75,
        drift: 1.2 + Math.random() * 2.2
      });
    }
    for (let index = 0; index < count; index += 1) {
      const particle = precipitationData[index];
      makeParticlePosition(particle, index * 2, positions);
      positions.set([particle.x + 0.12, particle.y - particle.length, particle.z - 0.06], index * 6 + 3);
    }
    precipitationAttribute = new THREE.BufferAttribute(positions, 3);
    precipitationAttribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', precipitationAttribute);
    geometry.setDrawRange(0, count * 2);
    const material = new THREE.LineBasicMaterial({
      color: 0xb8ddeb,
      transparent: true,
      opacity: lowPower ? 0.34 : 0.43,
      depthWrite: false,
      toneMapped: false
    });
    precipitation = new THREE.LineSegments(geometry, material);
    precipitation.name = 'xfc-rain-streaks';
    precipitation.frustumCulled = false;
    precipitation.renderOrder = 20;
    root.add(precipitation);
  }

  function createSnow() {
    const count = lowPower ? 440 : 900;
    const positions = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    precipitationData = [];
    for (let index = 0; index < count; index += 1) {
      const particle = {
        x: (Math.random() - 0.5) * 112,
        y: (Math.random() - 0.5) * 68,
        z: -10 - Math.random() * 116,
        speed: 2.1 + Math.random() * 4.4,
        drift: 0.3 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2
      };
      precipitationData.push(particle);
      makeParticlePosition(particle, index, positions);
    }
    precipitationAttribute = new THREE.BufferAttribute(positions, 3);
    precipitationAttribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', precipitationAttribute);
    geometry.setDrawRange(0, count);
    const material = new THREE.PointsMaterial({
      color: 0xf2f8ff,
      size: lowPower ? 2 : 2.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      toneMapped: false
    });
    precipitation = new THREE.Points(geometry, material);
    precipitation.name = 'xfc-falling-snow';
    precipitation.frustumCulled = false;
    precipitation.renderOrder = 20;
    root.add(precipitation);
  }

  function setWeather(value) {
    const next = normalizeMatchConditions({ weather: value }).weather;
    if (next === currentWeather) return next;
    discardPrecipitation();
    currentWeather = next;
    root.userData.weather = next;
    if (next === 'rain') createRain();
    else if (next === 'snow') createSnow();
    if (next !== 'snow') {
      trailCount = 0;
      trailCursor = 0;
      trailGeometry.setDrawRange(0, 0);
      trails.visible = false;
      trails.userData.trailCount = 0;
    }
    return next;
  }

  function update(dt, camera) {
    const step = clamp(Number(dt) || 0, 0, 0.1);
    elapsed += step;
    if (camera) {
      root.position.copy(camera.position);
      root.quaternion.copy(camera.quaternion);
    }
    if (!precipitation || !precipitationAttribute) return;
    const array = precipitationAttribute.array;
    for (let index = 0; index < precipitationData.length; index += 1) {
      const particle = precipitationData[index];
      if (currentWeather === 'rain') {
        particle.y -= particle.speed * step;
        particle.x += particle.drift * step;
        if (particle.y < -39) {
          particle.y = 33 + Math.random() * 8;
          particle.x = (Math.random() - 0.5) * 116;
          particle.z = -12 - Math.random() * 112;
        }
        const offset = index * 6;
        array[offset] = particle.x;
        array[offset + 1] = particle.y;
        array[offset + 2] = particle.z;
        array[offset + 3] = particle.x + 0.12;
        array[offset + 4] = particle.y - particle.length;
        array[offset + 5] = particle.z - 0.06;
      } else {
        particle.y -= particle.speed * step;
        particle.x += Math.sin(elapsed * 1.25 + particle.phase) * particle.drift * step;
        if (particle.y < -38) {
          particle.y = 32 + Math.random() * 9;
          particle.x = (Math.random() - 0.5) * 112;
          particle.z = -10 - Math.random() * 116;
        }
        makeParticlePosition(particle, index, array);
      }
    }
    precipitationAttribute.needsUpdate = true;
  }

  function addSlideTrail(x, z, directionX, directionZ) {
    if (currentWeather !== 'snow' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    let dx = Number(directionX) || 0;
    let dz = Number(directionZ) || 0;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) return false;
    dx /= length;
    dz /= length;
    const px = -dz, pz = dx;
    const halfLength = 0.34, halfWidth = 0.54, y = 0.046;
    const vertices = [
      [x - dx * halfLength - px * halfWidth, y, z - dz * halfLength - pz * halfWidth],
      [x - dx * halfLength + px * halfWidth, y, z - dz * halfLength + pz * halfWidth],
      [x + dx * halfLength - px * halfWidth, y, z + dz * halfLength - pz * halfWidth],
      [x + dx * halfLength - px * halfWidth, y, z + dz * halfLength - pz * halfWidth],
      [x - dx * halfLength + px * halfWidth, y, z - dz * halfLength + pz * halfWidth],
      [x + dx * halfLength + px * halfWidth, y, z + dz * halfLength + pz * halfWidth]
    ];
    trailSeed = (Math.imul(trailSeed, 1664525) + 1013904223) >>> 0;
    const shade = 0.82 + (trailSeed / 4294967296) * 0.22;
    const color = new THREE.Color(0x617b69).multiplyScalar(shade);
    const first = trailCursor * 6;
    for (let vertex = 0; vertex < 6; vertex += 1) {
      const offset = (first + vertex) * 3;
      trailPositions[offset] = vertices[vertex][0];
      trailPositions[offset + 1] = vertices[vertex][1];
      trailPositions[offset + 2] = vertices[vertex][2];
      trailColors[offset] = color.r;
      trailColors[offset + 1] = color.g;
      trailColors[offset + 2] = color.b;
    }
    trailPositionAttribute.needsUpdate = true;
    trailColorAttribute.needsUpdate = true;
    trailCursor = (trailCursor + 1) % TRAIL_CAPACITY;
    trailCount = Math.min(TRAIL_CAPACITY, trailCount + 1);
    trailGeometry.setDrawRange(0, trailCount * 6);
    trails.visible = true;
    trails.userData.trailCount = trailCount;
    return true;
  }

  setWeather(weather);

  return {
    root,
    precipitation: () => precipitation,
    setWeather,
    update,
    addSlideTrail,
    get weather() { return currentWeather; },
    get trailCount() { return trailCount; },
    dispose() {
      discardPrecipitation();
      root.parent?.remove(root);
      trails.parent?.remove(trails);
      trailGeometry.dispose();
      trailMaterial.dispose();
    }
  };
}
