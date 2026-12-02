// Motor 3D de Vice Leonida (three.js local): texturas procedurais de asfalto,
// fachadas Art Déco, arranha-céus e casas tropicais, água do oceano/baía e
// Abóbada Celeste 3D dinâmica (Dia: céu azul celeste, Sol radiante e nuvens volumétricas;
// Noite: céu preto profundo, constelações estreladas e Lua brilhante!).

import * as THREE from '../../vendor/three.module.min.js';

export { THREE };

// Velocidade oficial do ciclo Dia <-> Noite:
// 12 horas do jogo (ex.: 12:00 meio-dia -> 00:00 meia-noite ou 00:00 -> 12:00) em exatos 10 minutos (600 s).
export const DAY_TO_NIGHT_SECONDS = 600;
export const GAME_HOURS_PER_SECOND = 12 / DAY_TO_NIGHT_SECONDS; // 0.02 h/s (ciclo completo 24h = 20 min)

export const QUALITY_PRESETS = Object.freeze({
  low: {
    id: 'low',
    label: 'Leve (Zero Travamento Mobile)',
    pixelRatio: 0.9,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    trafficCount: 10,
    pedCount: 12,
    drawDistance: 320
  },
  medium: {
    id: 'medium',
    label: 'Equilibrado (60 FPS Recomendado)',
    pixelRatio: 1.15,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    trafficCount: 16,
    pedCount: 18,
    drawDistance: 430
  },
  high: {
    id: 'high',
    label: 'Ultra Vice Neon',
    pixelRatio: 1.35,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    trafficCount: 22,
    pedCount: 24,
    drawDistance: 540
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

    if (style === 'house') {
      // Fachada residencial de casa/mansão em Leonida: varanda, janelas grandes com venezianas e porta dupla
      ctx.fillStyle = accent;
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillRect(0, 0, w, 10);

      const cols = 3;
      const rows = 2;
      const padX = 14;
      const padY = 34;
      const cellW = (w - padX * 2) / cols;
      const cellH = 66;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (r === 1 && c === 1) continue; // espaço para porta principal
          ctx.fillStyle = '#243046';
          ctx.fillRect(padX + c * cellW + 4, padY + r * cellH, cellW - 8, 42);
          ctx.fillStyle = 'rgba(255, 240, 185, 0.9)';
          ctx.fillRect(padX + c * cellW + 7, padY + r * cellH + 3, cellW - 14, 36);
        }
      }

      // Porta residencial e porta de garagem lateral
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(w * 0.41, h - 54, w * 0.18, 54);
      ctx.fillStyle = '#dfe7fd';
      ctx.fillRect(10, h - 46, 28, 46);
      return;
    }

    // Faixas verticais Art Déco ou arranha-céu corporativo
    ctx.fillStyle = accent;
    if (style === 'art-deco' || style === 'strip') {
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(w - 10, 0, 10, h);
      ctx.fillRect(0, 0, w, 14);
      ctx.fillRect(0, h - 28, w, 8);
    } else if (style === 'skyscraper') {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let x = 8; x < w; x += 16) ctx.fillRect(x, 0, 2, h);
    }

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
          ctx.fillStyle = lit ? 'rgba(130, 232, 255, 0.82)' : 'rgba(15, 25, 42, 0.88)';
        } else {
          ctx.fillStyle = lit ? 'rgba(255, 235, 175, 0.9)' : 'rgba(34, 42, 68, 0.72)';
        }
        ctx.fillRect(
          padX + c * cellW + 3,
          padY + r * cellH + 3,
          Math.max(6, cellW - 6),
          Math.max(6, cellH - 6)
        );
      }
    }

    ctx.fillStyle = neon;
    ctx.fillRect(8, 14, w - 16, 4);
    ctx.fillRect(12, h - 34, w - 24, 5);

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
    for (let i = 0; i < 240; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect((i * 37) % w, (i * 53) % h, 2, 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(5, 0, 3, h);
    ctx.fillRect(w - 8, 0, 3, h);
    ctx.fillStyle = '#ffd166';
    for (let y = 8; y < h; y += 32) {
      ctx.fillRect(w * 0.5 - 2, y, 4, 18);
    }
  }, { repeatX: 1, repeatY: 42 });
}

export function createSandTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f7e5be');
    grad.addColorStop(0.5, '#f2d9a2');
    grad.addColorStop(1, '#edd193');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Ondulações sutis do vento na areia + grãos de quartzo e conchas claras
    for (let y = 0; y < h; y += 8) {
      ctx.fillStyle = 'rgba(255, 250, 235, 0.24)';
      ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(180, 145, 92, 0.14)';
      ctx.fillRect(0, y + 4, w, 2);
    }
    let s = 4242;
    for (let i = 0; i < 700; i += 1) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const gx = (s % w);
      const gy = ((s >>> 8) % h);
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.45)' : 'rgba(150,115,68,0.22)';
      ctx.fillRect(gx, gy, 2, 2);
    }
  }, { repeatX: 6, repeatY: 48 });
}

export function createOceanWaterTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#005f87');
    grad.addColorStop(0.5, '#0077a8');
    grad.addColorStop(1, '#005b82');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Cristas direcionais de ondas oceânicas + malha cáustica turquesa/branca realista
    for (let y = 4; y < h; y += 16) {
      ctx.strokeStyle = 'rgba(144, 224, 239, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin((x / w) * Math.PI * 4 + y * 0.1) * 3.5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 72; i += 1) {
      const cx = (i * 53) % w;
      const cy = (i * 89) % h;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(72, 202, 228, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 7, (i % 4) * 0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, { repeatX: 44, repeatY: 44 });
}

export function createBankStoneTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    // Cantaria neoclássica de granito/calcário com juntas de blocos, frisos dourados e janelas espelhadas!
    ctx.fillStyle = '#e7e2d8';
    ctx.fillRect(0, 0, w, h);
    const rowH = 32;
    for (let y = 0; y < h; y += rowH) {
      ctx.fillStyle = (y / rowH) % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(190,180,164,0.20)';
      ctx.fillRect(0, y, w, rowH - 2);
      ctx.fillStyle = 'rgba(115, 105, 92, 0.45)';
      ctx.fillRect(0, y + rowH - 2, w, 2);
      const offset = ((y / rowH) % 2) * 32;
      for (let x = offset; x < w; x += 64) {
        ctx.fillRect(x, y, 2, rowH);
      }
    }
    // Friso imperial dourado e janelas verticais blindadas do edifício bancário
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(0, 12, w, 6);
    ctx.fillRect(0, h - 18, w, 6);
    for (let wx = 20; wx < w - 24; wx += 56) {
      ctx.fillStyle = '#1b263b';
      ctx.fillRect(wx, 38, 30, h - 74);
      ctx.fillStyle = '#415a77';
      ctx.fillRect(wx + 3, 42, 24, h - 82);
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, 38, 30, h - 74);
    }
  }, { repeatX: 2, repeatY: 2 });
}

export function createMarbleFloorTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f1efe9';
    ctx.fillRect(0, 0, w, h);
    const tile = 64;
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        const dark = ((x / tile + y / tile) % 2 === 0);
        ctx.fillStyle = dark ? '#dcd8ce' : '#f6f4ef';
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        // Veios sutis de mármore Carrara
        ctx.strokeStyle = 'rgba(140, 135, 125, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 12);
        ctx.bezierCurveTo(x + 26, y + 28, x + 38, y + 20, x + tile - 8, y + tile - 10);
        ctx.stroke();
      }
    }
  }, { repeatX: 6, repeatY: 6 });
}

export function createRunwayTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#22252e';
    ctx.fillRect(0, 0, w, h);
    // Marcas de pneu de pouso no centro e cabeceira zebrada da pista de aeroporto!
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(w * 0.34, 0, w * 0.32, h);
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(10, 0, 5, h);
    ctx.fillRect(w - 15, 0, 5, h);
    for (let y = 12; y < h; y += 48) {
      ctx.fillRect(w * 0.5 - 4, y, 8, 28);
    }
  }, { repeatX: 1, repeatY: 18 });
}

export function createLeonidaEnvironmentMap(renderer) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#2a3d66');

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#56b4f5', side: THREE.BackSide })
  );
  envScene.add(skyDome);

  const horizonBand = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 26, 9, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd6a5', side: THREE.BackSide })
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

  const studioPanels = [
    { pos: [0, 16, 8], rot: [Math.PI / 2.3, 0, 0], size: [18, 9], color: '#ffffff' },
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

/**
 * Constrói o Domo Celeste 3D que acompanha a câmera:
 * - Estrelas cintilantes no céu preto à noite (`Points`);
 * - Lua cheia com halo prateado e crateras sutis à noite;
 * - Sol dourado radiante com corona durante o dia;
 * - Nuvens 3D fofas brancas navegando pelo céu azul durante o dia!
 */
export function createCelestialRig(drawDistance = 460) {
  const skyRadius = Math.max(220, drawDistance * 0.78); // chamado com ~6100 => domo ~4760m (além do oceano até o horizonte)
  const rig = new THREE.Group();
  rig.name = 'vice-celestial-sky';

  // 1. Campo de estrelas (850 estrelas distribuídas no hemisfério superior)
  const starCount = 850;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  let seed = 90210;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < starCount; i += 1) {
    const theta = rnd() * Math.PI * 2;
    const phi = Math.acos(0.06 + rnd() * 0.94); // apenas acima do horizonte
    const r = skyRadius * (0.92 + rnd() * 0.05);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = rnd();
    const c = tint < 0.2 ? [0.75, 0.88, 1.0] : tint < 0.35 ? [1.0, 0.94, 0.78] : [1.0, 1.0, 1.0];
    starColors[i * 3] = c[0];
    starColors[i * 3 + 1] = c[1];
    starColors[i * 3 + 2] = c[2];
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 2.3,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false
  });
  const stars = new THREE.Points(starGeo, starMat);
  rig.add(stars);

  // 2. Sol 3D + halo luminoso (fog: false para brilhar sempre nítido no horizonte e no zênite)
  const sunGroup = new THREE.Group();
  const sunCoreMat = new THREE.MeshBasicMaterial({ color: '#fff8d6', fog: false, depthWrite: false });
  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: '#ffd166',
    transparent: true,
    opacity: 0.42,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(skyRadius * 0.052, 20, 20), sunCoreMat);
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(skyRadius * 0.095, 20, 20), sunHaloMat);
  sunGroup.add(sunCore, sunHalo);
  rig.add(sunGroup);

  // 3. Lua 3D prateada + halo noturno azulado
  const moonGroup = new THREE.Group();
  const moonTex = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f4f6fb';
    ctx.fillRect(0, 0, w, h);
    // Crateras lunares suaves
    const craters = [[38, 44, 14], [84, 52, 18], [58, 86, 12], [30, 88, 9], [92, 92, 10], [66, 28, 8]];
    for (const [cx, cy, cr] of craters) {
      ctx.fillStyle = 'rgba(175, 186, 210, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const moonCoreMat = new THREE.MeshBasicMaterial({
    map: moonTex || null,
    color: '#f8f9ff',
    fog: false,
    depthWrite: false
  });
  const moonHaloMat = new THREE.MeshBasicMaterial({
    color: '#a8dadc',
    transparent: true,
    opacity: 0.3,
    fog: false,
    depthWrite: false
  });
  const moonCore = new THREE.Mesh(new THREE.SphereGeometry(skyRadius * 0.044, 20, 20), moonCoreMat);
  const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(skyRadius * 0.082, 20, 20), moonHaloMat);
  moonGroup.add(moonCore, moonHalo);
  rig.add(moonGroup);

  // 4. Anel de Nuvens 3D fofas no céu diurno
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.9,
    fog: false,
    depthWrite: false
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);

  const cloudCount = 22;
  for (let i = 0; i < cloudCount; i += 1) {
    const cluster = new THREE.Group();
    const ang = (i / cloudCount) * Math.PI * 2 + rnd() * 0.22;
    const dist = skyRadius * (0.48 + rnd() * 0.36);
    const height = skyRadius * (0.22 + rnd() * 0.28);

    const puffs = 4 + (i % 3);
    for (let p = 0; p < puffs; p += 1) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const w = 13 + rnd() * 14;
      const h = 5.5 + rnd() * 4.5;
      puff.scale.set(w, h, w * 0.72);
      puff.position.set((p - (puffs - 1) * 0.5) * 11, (p % 2 === 0 ? 1.5 : -0.5), (rnd() - 0.5) * 6);
      cluster.add(puff);
    }
    cluster.position.set(Math.cos(ang) * dist, height, Math.sin(ang) * dist);
    cluster.lookAt(0, height * 0.85, 0);
    cloudsGroup.add(cluster);
  }
  rig.add(cloudsGroup);

  function update(hour, focusX, focusZ, nightFactor, dt = 0.016) {
    rig.position.set(focusX, 0, focusZ);

    // Orbita solar/lunar (6h nasce a leste +X, 12h topo +Y, 18h põe-se a oeste -X, 0h Lua no topo!)
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const orbitR = skyRadius * 0.86;
    const sx = Math.cos(sunAngle) * orbitR;
    const sy = Math.sin(sunAngle) * orbitR;
    const sz = -orbitR * 0.28;

    sunGroup.position.set(sx, sy, sz);
    sunGroup.visible = sy > -18;
    if (sy < 35) {
      sunCoreMat.color.set('#ffb703');
      sunHaloMat.color.set('#ff4fa3');
    } else {
      sunCoreMat.color.set('#fffbe6');
      sunHaloMat.color.set('#ffd166');
    }

    // Lua exatamente oposta ao Sol (brilha alta das 18h às 6h!)
    const mx = -sx;
    const my = -sy;
    const mz = -sz;
    moonGroup.position.set(mx, my, mz);
    moonGroup.visible = my > -12;
    moonHaloMat.opacity = 0.16 + nightFactor * 0.24;

    // Estrelas aparecem nítidas no céu preto noturno e somem de dia
    starMat.opacity = Math.max(0, Math.min(1, (nightFactor - 0.18) / 0.65));
    stars.visible = starMat.opacity > 0.02;
    stars.rotation.y += dt * 0.004;

    // Nuvens brancas de dia -> ficam tênues/azuladas no crepúsculo e discretas à noite
    cloudsGroup.rotation.y += dt * 0.012;
    const dayVisibility = 1 - nightFactor;
    cloudMat.opacity = 0.14 + dayVisibility * 0.78;
    if (nightFactor > 0.65) {
      cloudMat.color.set('#1b263b');
    } else if (nightFactor > 0.2) {
      cloudMat.color.set('#ffc8dd');
    } else {
      cloudMat.color.set('#ffffff');
    }
  }

  return { rig, stars, sunGroup, moonGroup, cloudsGroup, update };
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
  scene.background = new THREE.Color('#38a3f1');
  scene.fog = new THREE.FogExp2('#38a3f1', 0.00045); // névoa atmosférica leve: água visível até o horizonte!

  const envRT = createLeonidaEnvironmentMap(renderer);
  if (envRT) {
    scene.environment = envRT.texture;
  }

  const camera = new THREE.PerspectiveCamera(
    60,
    (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720),
    0.4,
    Math.max(5200, preset.drawDistance * 8) // Horizonte completo: o mar se estende até onde a vista alcança!
  );

  const hemi = new THREE.HemisphereLight('#dff6ff', '#2b3a4a', 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff6df', 1.65);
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

  const celestial = createCelestialRig(Math.max(6100, preset.drawDistance * 10)); // Domo celeste gigante p/ horizonte do oceano
  scene.add(celestial.rig);

  function resize() {
    const w = window.innerWidth || 1280;
    const h = Math.max(1, window.innerHeight || 720);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  // Paleta Dia Azul / Fim de Tarde Meio Rosa de Leonida / Noite Preta Estrelada
  const cDaySky = new THREE.Color('#2ea8ff');
  const cSunsetSky = new THREE.Color('#e85d99'); // Céu meio rosa/coral icônico de fim de tarde em Vice!
  const cNightSky = new THREE.Color('#02030a'); // Céu preto real à noite!
  const cSunDay = new THREE.Color('#fff8e6');
  const cSunSet = new THREE.Color('#ff8c69');
  const cMoonNight = new THREE.Color('#8ecae6');
  const workSky = new THREE.Color();
  const workLight = new THREE.Color();

  function updateAtmosphere(hour, focusX, focusZ, dt = 0.016) {
    // 6h30–17h00: Dia azul celeste com Sol e nuvens brancas
    // 17h00–19h30: Pôr do sol tropical
    // 19h30–05h00: Noite de céu preto (#02030a), estrelas e Lua brilhante
    // 05h00–06h30: Amanhecer dourado
    let nightFactor = 0;

    if (hour >= 6.5 && hour < 17.0) {
      const late = Math.max(0, (hour - 15.5) / 1.5);
      workSky.copy(cDaySky).lerp(cSunsetSky, late * 0.35);
      workLight.copy(cSunDay);
      sun.intensity = 1.72;
      hemi.intensity = 1.18;
      hemi.color.set('#e0f4ff');
      scene.environmentIntensity = 1.15;
    } else if (hour >= 17.0 && hour < 19.5) {
      const t = (hour - 17.0) / 2.5;
      if (t < 0.5) {
        const k = t / 0.5;
        workSky.copy(cDaySky).lerp(cSunsetSky, 0.35 + k * 0.65);
        workLight.copy(cSunDay).lerp(cSunSet, k);
        nightFactor = k * 0.25;
      } else {
        const k = (t - 0.5) / 0.5;
        workSky.copy(cSunsetSky).lerp(cNightSky, k);
        workLight.copy(cSunSet).lerp(cMoonNight, k);
        nightFactor = 0.25 + k * 0.75;
      }
      sun.intensity = 1.65 - t * 1.05;
      hemi.intensity = 1.12 - t * 0.48;
      hemi.color.set('#ffd6e8');
      scene.environmentIntensity = 1.05 - nightFactor * 0.45;
    } else if (hour >= 5.0 && hour < 6.5) {
      const t = (hour - 5.0) / 1.5;
      if (t < 0.5) {
        const k = t / 0.5;
        workSky.copy(cNightSky).lerp(cSunsetSky, k);
        workLight.copy(cMoonNight).lerp(cSunSet, k);
        nightFactor = 1 - k * 0.65;
      } else {
        const k = (t - 0.5) / 0.5;
        workSky.copy(cSunsetSky).lerp(cDaySky, k);
        workLight.copy(cSunSet).lerp(cSunDay, k);
        nightFactor = 0.35 * (1 - k);
      }
      sun.intensity = 0.6 + t * 1.1;
      hemi.intensity = 0.64 + t * 0.52;
      hemi.color.set('#ffe5ec');
      scene.environmentIntensity = 0.65 + (1 - nightFactor) * 0.5;
    } else {
      // Noite profunda: céu preto estrelado + luz da Lua
      nightFactor = 1;
      workSky.copy(cNightSky);
      workLight.copy(cMoonNight);
      sun.intensity = 0.62;
      hemi.intensity = 0.62;
      hemi.color.set('#485680');
      scene.environmentIntensity = 0.58;
    }

    scene.background.copy(workSky);
    scene.fog.color.copy(workSky);
    sun.color.copy(workLight);

    const orbitAngle = ((hour - 6) / 24) * Math.PI * 2;
    const isNightLight = nightFactor > 0.65;
    const lightAngle = isNightLight ? orbitAngle + Math.PI : orbitAngle;
    sun.position.set(
      focusX + Math.cos(lightAngle) * 140,
      Math.max(52, Math.sin(lightAngle) * 150 + 60),
      focusZ - 85
    );
    sun.target.position.set(focusX, 0, focusZ);

    celestial.update(hour, focusX, focusZ, nightFactor, dt);
    return nightFactor;
  }

  function dispose() {
    envRT?.dispose?.();
    renderer.dispose();
  }

  return { renderer, scene, camera, sun, hemi, celestial, preset, resize, updateAtmosphere, dispose };
}
