// Motor 3D de Vice Leonida (three.js local): texturas procedurais de asfalto,
// fachadas Art Déco iluminadas, água do oceano/baía, céu com ciclo dia/pôr do sol/noite neon.

import * as THREE from '../../vendor/three.module.min.js';

export { THREE };

export const QUALITY_PRESETS = Object.freeze({
  low: {
    id: 'low',
    label: 'Leve (60 FPS Mobile)',
    pixelRatio: 1.0,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    trafficCount: 14,
    pedCount: 16,
    drawDistance: 270
  },
  medium: {
    id: 'medium',
    label: 'Médio (Equilibrado)',
    pixelRatio: 1.25,
    antialias: false,
    shadows: true,
    shadowSize: 1024,
    trafficCount: 22,
    pedCount: 24,
    drawDistance: 360
  },
  high: {
    id: 'high',
    label: 'Ultra Vice Neon',
    pixelRatio: 1.5,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    trafficCount: 30,
    pedCount: 32,
    drawDistance: 460
  }
});

export function getQualityPreset(id = 'high') {
  return QUALITY_PRESETS[id] || QUALITY_PRESETS.high;
}

export function makeCanvasTexture(w, h, drawFn, { repeatX = 1, repeatY = 1 } = {}) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

const facadeCache = new Map();

export function buildingFacadeTexture({ wall = '#fff1e6', accent = '#ff4fa3', neon = '#ff2a85', style = 'art-deco' }) {
  const key = `${wall}|${accent}|${neon}|${style}`;
  if (facadeCache.has(key)) return facadeCache.get(key);

  const tex = makeCanvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Faixas verticais Art Déco ou arranha-céu corporativo
    ctx.fillStyle = accent;
    if (style === 'art-deco' || style === 'strip') {
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(w - 10, 0, 10, h);
      ctx.fillRect(0, 0, w, 14);
      ctx.fillRect(0, h - 28, w, 8);
    } else if (style === 'skyscraper') {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = 8; x < w; x += 16) ctx.fillRect(x, 0, 2, h);
    }

    // Grade de janelas iluminadas
    const rows = style === 'skyscraper' ? 16 : 9;
    const cols = 4;
    const padX = 16;
    const padY = 22;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2 - 20) / rows;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const lit = ((r * 7 + c * 13) % 5) !== 0;
        if (style === 'skyscraper') {
          ctx.fillStyle = lit ? 'rgba(130, 232, 255, 0.78)' : 'rgba(15, 25, 42, 0.85)';
        } else {
          ctx.fillStyle = lit ? 'rgba(255, 235, 175, 0.88)' : 'rgba(34, 42, 68, 0.68)';
        }
        ctx.fillRect(
          padX + c * cellW + 3,
          padY + r * cellH + 3,
          Math.max(6, cellW - 6),
          Math.max(6, cellH - 6)
        );
      }
    }

    // Faixa neon luminosa no térreo / topo para dar clima de Vice City / GTA 6
    ctx.fillStyle = neon;
    ctx.fillRect(8, 14, w - 16, 4);
    ctx.fillRect(12, h - 34, w - 24, 5);

    // Porta do lobby no térreo
    ctx.fillStyle = '#141a29';
    ctx.fillRect(w * 0.36, h - 24, w * 0.28, 24);
  });

  facadeCache.set(key, tex);
  return tex;
}

export function createRoadTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#252834';
    ctx.fillRect(0, 0, w, h);
    // Granulado leve de asfalto
    for (let i = 0; i < 240; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect((i * 37) % w, (i * 53) % h, 2, 2);
    }
    // Linhas laterais contínuas
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(5, 0, 3, h);
    ctx.fillRect(w - 8, 0, 3, h);
    // Faixa dupla amarela / tracejada central
    ctx.fillStyle = '#ffd166';
    for (let y = 8; y < h; y += 32) {
      ctx.fillRect(w * 0.5 - 2, y, 4, 18);
    }
  }, { repeatX: 1, repeatY: 42 });
}

export function createLeonidaEnvironmentMap(renderer) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#2a1d44');

  // Cúpula celeste tropical pôr do sol (rosa/dourado no topo, turquesa na linha d'água, asfalto escuro abaixo)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#ff758f', side: THREE.BackSide })
  );
  envScene.add(skyDome);

  const horizonBand = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 26, 9, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffb482', side: THREE.BackSide })
  );
  horizonBand.position.y = 3.5;
  envScene.add(horizonBand);

  const groundDisc = new THREE.Mesh(
    new THREE.CircleGeometry(27, 24),
    new THREE.MeshBasicMaterial({ color: '#1b2236', side: THREE.DoubleSide })
  );
  groundDisc.rotation.x = -Math.PI / 2;
  groundDisc.position.y = -4;
  envScene.add(groundDisc);

  // Painéis luminosos estúdio/neon para reflexos vivos na lataria, cromados e vidros dos carros .GLB
  const studioPanels = [
    { pos: [0, 16, 8], rot: [Math.PI / 2.3, 0, 0], size: [18, 9], color: '#fff6e0' },
    { pos: [-14, 7, 6], rot: [0, Math.PI / 2.4, 0], size: [12, 5], color: '#00f5d4' },
    { pos: [14, 7, -4], rot: [0, -Math.PI / 2.4, 0], size: [12, 5], color: '#ff2a85' },
    { pos: [0, 9, -15], rot: [0, 0, 0], size: [16, 6], color: '#ffd166' }
  ];
  for (const p of studioPanels) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide })
    );
    panel.position.set(p.pos[0], p.pos[1], p.pos[2]);
    panel.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(panel);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return envRT;
}

export function createEngine(canvas, qualityId = 'high') {
  const preset = getQualityPreset(qualityId);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: preset.antialias,
    powerPreference: 'high-performance',
    alpha: false
  });
  const dpr = Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = preset.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ff8566');
  scene.fog = new THREE.FogExp2('#ff8566', 0.0022);

  const envRT = createLeonidaEnvironmentMap(renderer);
  if (envRT) {
    scene.environment = envRT.texture;
  }

  const camera = new THREE.PerspectiveCamera(
    60,
    (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720),
    0.4,
    preset.drawDistance
  );

  const hemi = new THREE.HemisphereLight('#ffd6e8', '#28364a', 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffb482', 1.55);
  sun.position.set(140, 165, -90);
  if (preset.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 360;
    const range = 95;
    sun.shadow.camera.left = -range;
    sun.shadow.camera.right = range;
    sun.shadow.camera.top = range;
    sun.shadow.camera.bottom = -range;
  }
  scene.add(sun);
  scene.add(sun.target);

  function resize() {
    const w = window.innerWidth || 1280;
    const h = Math.max(1, window.innerHeight || 720);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  // Atualiza cores do céu/luz conforme horário (0..24h) em Leonida
  const cDaySky = new THREE.Color('#56cfe1');
  const cSunsetSky = new THREE.Color('#ff6b8b');
  const cNightSky = new THREE.Color('#0b1026');
  const cSunDay = new THREE.Color('#fff3d6');
  const cSunSet = new THREE.Color('#ff7b54');
  const cSunNight = new THREE.Color('#5e60ce');
  const workSky = new THREE.Color();
  const workSun = new THREE.Color();

  function updateAtmosphere(hour, focusX, focusZ) {
    // 6h-16h: dia ensolarado tropical; 16h-20h: pôr do sol rosa/laranja GTA 6; 20h-6h: noite neon
    let nightFactor = 0;
    if (hour >= 6 && hour < 16) {
      const t = (hour - 6) / 10;
      workSky.copy(cDaySky).lerp(cSunsetSky, Math.max(0, t - 0.75) * 2.2);
      workSun.copy(cSunDay);
      sun.intensity = 1.65;
      hemi.intensity = 1.15;
    } else if (hour >= 16 && hour < 20.5) {
      const t = (hour - 16) / 4.5;
      if (t < 0.55) {
        workSky.copy(cDaySky).lerp(cSunsetSky, t / 0.55);
        workSun.copy(cSunDay).lerp(cSunSet, t / 0.55);
      } else {
        const k = (t - 0.55) / 0.45;
        workSky.copy(cSunsetSky).lerp(cNightSky, k);
        workSun.copy(cSunSet).lerp(cSunNight, k);
        nightFactor = k;
      }
      sun.intensity = 1.55 - t * 0.9;
      hemi.intensity = 1.05 - t * 0.35;
    } else {
      nightFactor = 1;
      const dawn = hour >= 4.5 && hour < 6 ? (hour - 4.5) / 1.5 : 0;
      workSky.copy(cNightSky).lerp(cSunsetSky, dawn * 0.7);
      workSun.copy(cSunNight).lerp(cSunSet, dawn);
      sun.intensity = 0.58 + dawn * 0.5;
      hemi.intensity = 0.72 + dawn * 0.25;
    }

    scene.background.copy(workSky);
    scene.fog.color.copy(workSky);
    sun.color.copy(workSun);

    const angle = ((hour - 6) / 24) * Math.PI * 2;
    sun.position.set(
      focusX + Math.cos(angle) * 140,
      Math.max(48, Math.sin(angle) * 150 + 65),
      focusZ - 85
    );
    sun.target.position.set(focusX, 0, focusZ);
    return nightFactor;
  }

  function dispose() {
    envRT?.dispose?.();
    renderer.dispose();
  }

  return { renderer, scene, camera, sun, hemi, preset, resize, updateAtmosphere, dispose };
}
