// Mundo aberto 3D de Vice Leonida (GTA VI Mobile):
// - Locomoção a pé + pulo + mira + tiro com projéteis traçantes
// - Física de direção com aceleração, freio/ré, derrapagem (drift), dano e Oficinas Customs
// - Tráfego urbano inteligente nas avenidas e ruas
// - Pedestres nas calçadas e praia
// - Sistema Policial VCPD de 1 a 5 estrelas (viaturas com giroflex e policiais táticos)
// - Sistema de Missões de Campanha + entregas rápidas e corridas
// - Exposição em `window.__viceGame` para inspeção e suíte de testes automatizados

import { THREE, createEngine, GAME_HOURS_PER_SECOND } from './engine.js';
import { buildCityScene } from './city-mesh.js';
import { createCharacterMesh, createVehicleMesh } from './entities.js';
import { preloadAllViceModels } from './glb-loader.js';
import { createTouchAndKeyControls } from './controls.js';
import { renderMinimap, renderFullCityMap } from './minimap.js';
import {
  MAP_HALF,
  AVENUES_X,
  STREETS_Z,
  ROAD_WIDTH,
  BEACH_SAND_X,
  OCEAN_WATER_X,
  BANK_INTERIOR,
  CORVETTE_CONTAINER,
  FERRIS_WHEEL,
  ENTERABLE_SHOPS,
  TRAIN_LINE,
  POINTS_OF_INTEREST,
  districtAt,
  isWaterAt,
  isRoadAt
} from '../data/city.js';
import { VEHICLE_MODELS, RADIO_STATIONS, getVehicleModel } from '../data/vehicles.js';
import { CHARACTERS, WEAPONS, MISSIONS, getCharacter, getWeapon, nextAvailableMission } from '../data/missions.js';
import {
  configureAudio,
  playGunshot,
  playHorn,
  playMissionFanfare,
  playSpraySound,
  setRadioStation,
  stopVehicleLoop,
  uiClick,
  updateVehicleLoop
} from '../audio.js';
import { saveProfile } from '../state.js';
import { el } from '../ui/dom.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function mountViceWorld({
  host,
  profile,
  initialMissionId = null,
  initialVehicleId = null,
  initialVehicleColor = null,
  onExitToMenu,
  toast
}) {
  // ---------------- DOM & HUD ----------------
  const canvas = el('canvas', { class: 'vc-canvas' });
  const radarCanvas = el('canvas', { class: 'vc-radar__canvas', width: 264, height: 264 });

  const districtBadge = el('div', { class: 'vc-district', text: 'Ocean Drive · Vice Beach' });
  // 6 estrelas máximas de procurado (o assalto ao Cofre do Banco dispara 6 estrelas na hora!)
  const wantedStarsNodes = Array.from({ length: 6 }, () => el('span', { class: 'vc-star', text: '★' }));
  const wantedRow = el('div', { class: 'vc-wanted', 'aria-label': 'Nível de procurado' }, ...wantedStarsNodes);

  const moneyLabel = el('div', { class: 'vc-money', text: `$${profile.money.toLocaleString('pt-BR')}` });
  const clockLabel = el('div', { class: 'vc-clock', text: '17:36' });

  const hpFill = el('div', { class: 'vc-bar__fill vc-bar__fill--hp' });
  const armorFill = el('div', { class: 'vc-bar__fill vc-bar__fill--armor' });
  const carHpWrap = el('div', { class: 'vc-bar vc-bar--car', hidden: 'hidden' },
    el('div', { class: 'vc-bar__fill vc-bar__fill--car' })
  );
  const carHpFill = carHpWrap.firstChild;

  const weaponBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--weapon',
    title: 'Trocar arma (Q)'
  });
  const charBtn = el('span', {
    class: 'vc-pill vc-pill--char',
    text: 'RAFAEL',
    title: 'Protagonista Único: Rafael'
  });
  const surrenderBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--surrender',
    hidden: 'hidden',
    style: { background: 'linear-gradient(90deg, #ff1e56, #ff9f1c)', color: '#fff', fontWeight: '800' },
    text: '🙌 SE RENDER',
    title: 'Levantar as mãos e se render à Polícia VCPD (X)'
  });
  // Botão contextual na tela para embarcar na Roda-Gigante ($70) ou Roubar o Cofre do Banco!
  const contextActionBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--context',
    hidden: 'hidden',
    style: {
      position: 'fixed',
      left: '50%',
      bottom: '112px',
      transform: 'translateX(-50%)',
      zIndex: '45',
      padding: '12px 22px',
      fontSize: '14px',
      fontWeight: '900',
      borderRadius: '999px',
      border: '2px solid #ffd166',
      background: 'linear-gradient(90deg, #ff2a85, #7209b7)',
      color: '#fff',
      boxShadow: '0 8px 24px rgba(0,0,0,0.55)'
    },
    text: ''
  });
  const radioBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--radio',
    title: 'Estação de Rádio FM (R)'
  });
  const garageBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--garage',
    text: '🚗 CARROS 3D',
    title: 'Chamar qualquer modelo 3D (.GLB) na hora (G)'
  });
  const mapBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--map',
    text: 'MAPA GPS',
    title: 'Abrir Mapa de Vice Leonida (M)'
  });
  const pauseBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--pause',
    text: 'PAUSA',
    title: 'Menu de Pausa (Esc)'
  });

  const speedoBox = el('div', { class: 'vc-speedo', hidden: 'hidden' },
    el('strong', { class: 'vc-speedo__val', text: '0' }),
    el('span', { class: 'vc-speedo__unit', text: 'KM/H' }),
    el('small', { class: 'vc-speedo__car', text: '' })
  );

  const missionBanner = el('div', { class: 'vc-mission-box' },
    el('div', { class: 'vc-mission-box__tag', text: 'OBJETIVO ATUAL' }),
    el('div', { class: 'vc-mission-box__title', text: '' }),
    el('div', { class: 'vc-mission-box__prompt', text: '' })
  );

  // Banner cinematográfico estilo GTA ("MISSÃO CONCLUÍDA" / "PROCURADO" / "DETIDO")
  const splashOverlay = el('div', { class: 'vc-splash', hidden: 'hidden' },
    el('div', { class: 'vc-splash__title', text: '' }),
    el('div', { class: 'vc-splash__sub', text: '' })
  );

  // Mira central discreta quando armado a pé
  const crosshair = el('div', { class: 'vc-crosshair' });

  // Modal de Mapa / Pausa / Concessionária Rápida
  const modalBackdrop = el('div', { class: 'vc-modal', hidden: 'hidden' });

  const radarWrap = el('div', { class: 'vc-radar' },
    radarCanvas,
    el('div', { class: 'vc-bars' },
      el('div', { class: 'vc-bar' }, hpFill),
      el('div', { class: 'vc-bar' }, armorFill),
      carHpWrap
    )
  );
  radarWrap.addEventListener('click', () => openOverlay('map'));

  const topRightHud = el('div', { class: 'vc-hud-tr' },
    el('div', { class: 'vc-hud-tr__row' }, clockLabel, moneyLabel),
    wantedRow,
    el('div', { class: 'vc-hud-tr__pills' }, surrenderBtn, charBtn, weaponBtn, radioBtn, garageBtn, mapBtn, pauseBtn)
  );

  const topLeftHud = el('div', { class: 'vc-hud-tl' },
    districtBadge,
    missionBanner
  );

  const worldRoot = el('div', { class: 'vc-world-screen' },
    canvas,
    crosshair,
    topLeftHud,
    topRightHud,
    radarWrap,
    speedoBox,
    contextActionBtn,
    splashOverlay,
    modalBackdrop
  );
  host.appendChild(worldRoot);

  // ---------------- Motor 3D e Cidade ----------------
  configureAudio(profile.settings);
  const engine = createEngine(canvas, profile.settings.quality);
  const city = buildCityScene(engine.scene, { shadows: engine.preset.shadows });
  preloadAllViceModels();

  // ---------------- Estado Vivo da Sessão ----------------
  let protagonist = getCharacter(profile.characterId);
  const playerMesh = createCharacterMesh({
    characterId: protagonist.id,
    topColor: protagonist.outfitTop,
    bottomColor: protagonist.outfitBottom,
    skinColor: protagonist.skin,
    hairColor: protagonist.hair,
    isProtagonist: true
  });
  engine.scene.add(playerMesh.root);

  const player = {
    x: 282,
    y: 0,
    z: 28,
    vy: 0,
    yaw: 0,
    health: protagonist.maxHealth,
    maxHealth: protagonist.maxHealth,
    armor: 65,
    maxArmor: protagonist.maxArmor,
    weaponIndex: 1, // Pistola por padrão
    fireCooldown: 0,
    muzzleFlashTimer: 0,
    inVehicle: null,
    doorTransition: null,
    ferrisRide: null, // { cabinIdx, timer, duration } — volta panorâmica 3D real na cabine da Roda-Gigante!
    surrenderTimer: 0,
    footprintDistAcc: 0,
    lastFootLeft: false,
    onGround: true,
    ragdollTimer: 0,
    ragdollDuration: 0,
    ragdollVx: 0,
    ragdollVz: 0
  };

  let gameHour = profile.settings.timeMode === 'night' ? 23.0
    : profile.settings.timeMode === 'day' ? 11.5
      : 17.65; // Céu meio rosa de fim de tarde de Vice por padrão!

  let wanted = 0;
  let wantedDecayTimer = 0;
  let bankVaultCooldown = 0;
  let trainHitCooldown = 0;
  let paused = false;
  let elapsed = 0;
  let garageCooldown = 0;

  // Câmera suave em 3ª pessoa
  let camYaw = Math.PI;
  let camX = player.x;
  let camY = 4;
  let camZ = player.z - 8;

  // ---------------- Colisão com Prédios e Casas ----------------
  function resolveBuildingCollisions(x, z, radius = 0.65) {
    let nx = x;
    let nz = z;
    let collided = false;
    for (const c of city.colliders) {
      if (nx + radius > c.minX && nx - radius < c.maxX && nz + radius > c.minZ && nz - radius < c.maxZ) {
        collided = true;
        const penLeft = (nx + radius) - c.minX;
        const penRight = c.maxX - (nx - radius);
        const penTop = (nz + radius) - c.minZ;
        const penBot = c.maxZ - (nz - radius);
        const minPen = Math.min(penLeft, penRight, penTop, penBot);
        if (minPen === penLeft) nx = c.minX - radius;
        else if (minPen === penRight) nx = c.maxX + radius;
        else if (minPen === penTop) nz = c.minZ - radius;
        else nz = c.maxZ + radius;
      }
    }
    return { x: nx, z: nz, collided };
  }

  // ---------------- Veículos Estacionados + Tráfego (zero carros grudados!) ----------------
  const vehicles = [];

  /**
   * Garante espaçamento mínimo real entre qualquer veículo novo e todos os já existentes
   * (levando em conta o comprimento real de ônibus/motorhomes de 8.2m vs carros de 4.5m).
   */
  function findClearVehicleSpot(rawX, rawZ, spec, {
    aiTraffic = false,
    yaw = 0,
    ignoreHidden = true
  } = {}) {
    let x = rawX;
    let z = rawZ;

    const myRadius = Math.max(spec.length * 0.56, spec.width * 0.7) + 1.4;
    const stepDirZ = Math.cos(yaw) >= 0 ? -1 : 1;

    for (let attempt = 0; attempt < 18; attempt += 1) {
      let conflict = null;
      for (const other of vehicles) {
        if (ignoreHidden && !other.mesh.root.visible) continue;
        const otherRadius = Math.max(other.spec.length * 0.56, other.spec.width * 0.7) + 1.4;
        const minGap = myRadius + otherRadius + (aiTraffic && other.aiTraffic ? 6.5 : 1.2);
        const dx = x - other.x;
        const dz = z - other.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minGap) {
          conflict = { other, minGap, dist, dx, dz };
          break;
        }
      }
      if (!conflict) break;

      if (aiTraffic) {
        // Desloca o veículo de tráfego ao longo da própria faixa sem encostar em ninguém
        z += stepDirZ * (conflict.minGap + 4.0);
        if (z > 435) z -= 870;
        if (z < -435) z += 870;
      } else {
        const ang = conflict.dist > 0.1 ? Math.atan2(conflict.dx, conflict.dz) : (attempt * 1.1);
        x += Math.sin(ang) * (conflict.minGap - conflict.dist + 1.2);
        z += Math.cos(ang) * (conflict.minGap - conflict.dist + 1.2);
        const col = resolveBuildingCollisions(x, z, Math.max(1.1, spec.width * 0.6));
        x = col.x;
        z = col.z;
      }
    }

    return { x, z };
  }

  function spawnVehicle({ modelId, x, z, yaw = 0, color = null, aiTraffic = false, isCopUnit = false }) {
    const spec = getVehicleModel(modelId);
    const clearSpot = isCopUnit ? { x, z } : findClearVehicleSpot(x, z, spec, { aiTraffic, yaw });
    const fx = clearSpot.x;
    const fz = clearSpot.z;

    const chosenColor = color || spec.colors[Math.floor(Math.random() * spec.colors.length)];
    const meshObj = createVehicleMesh(modelId, chosenColor);
    meshObj.root.position.set(fx, 0, fz);
    meshObj.root.rotation.y = yaw;
    engine.scene.add(meshObj.root);

    const v = {
      id: `veh-${vehicles.length + 1}`,
      modelId,
      spec,
      color: chosenColor,
      mesh: meshObj,
      x: fx,
      z: fz,
      yaw,
      speed: 0,
      steer: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      aiTraffic,
      isCopUnit,
      isPlayerDriving: false
    };
    vehicles.push(v);
    return v;
  }

  // Showroom de carros comuns na Ocean Drive + CORVETTE STINGRAY EXCLUSIVO ESCONDIDO NO CONTAINER DO PORTO!
  const containerCorvette = spawnVehicle({
    modelId: 'cheetah-vice',
    x: CORVETTE_CONTAINER.x,
    z: CORVETTE_CONTAINER.z,
    yaw: CORVETTE_CONTAINER.yaw,
    color: '#ff2a85',
    isCopUnit: true // preserva coordenada exata dentro do container sem deslocar!
  });
  containerCorvette.isCopUnit = false;
  containerCorvette.isSpecialContainerCar = true;

  const showroomVehicles = [
    spawnVehicle({ modelId: 'leonida-gt-custom', x: 291.2, z: 26, yaw: 0, color: '#00bbf9' }),
    spawnVehicle({ modelId: 'pcj-moto', x: 286.2, z: 30, yaw: 0.28, color: '#ff2a85' }),
    spawnVehicle({ modelId: 'banshee-cabrio', x: 291.2, z: 40, yaw: 0, color: '#00e5ff' }),
    spawnVehicle({ modelId: 'sabre-muscle', x: 291.2, z: 54, yaw: 0, color: '#ff5400' }),
    spawnVehicle({ modelId: 'vcpd-cruiser', x: 291.2, z: 12, yaw: 0, color: '#1b4332' }),
    spawnVehicle({ modelId: 'vice-taxi', x: 308.8, z: 12, yaw: Math.PI, color: '#ffd166' }),
    spawnVehicle({ modelId: 'cavalcade-suv', x: 311.5, z: 34, yaw: Math.PI, color: '#f1faee' }),
    containerCorvette
  ];

  // Carros estacionados em Palm Bay City (Norte), Banco Nacional e Ilha de Vice Keys (Sul)
  spawnVehicle({ modelId: 'sabre-muscle', x: 161.2, z: -185, yaw: Math.PI, color: '#ff5400' });
  spawnVehicle({ modelId: 'leonida-gt-custom', x: -238.5, z: -58, yaw: 0, color: '#ff2a85' }); // Carro de fuga na porta do Banco!
  spawnVehicle({ modelId: 'banshee-cabrio', x: 40, z: -690, yaw: 0, color: '#06d6a0' }); // Palm Bay City (Norte)
  spawnVehicle({ modelId: 'pcj-moto', x: 235, z: 685, yaw: -0.6, color: '#ffd166' }); // Ilha de Vice Keys (Sul)

  // Tráfego civil circulando pelas avenidas (SEM o Corvette `cheetah-vice`, que agora é raridade exclusiva do Container!)
  const trafficPool = ['banshee-cabrio', 'sabre-muscle', 'vice-taxi', 'leonida-gt-custom', 'vcpd-cruiser', 'cavalcade-suv'];
  for (let i = 0; i < engine.preset.trafficCount; i += 1) {
    const av = AVENUES_X[i % AVENUES_X.length];
    const dir = i % 2 === 0 ? 1 : -1;
    const laneOffset = dir > 0 ? 4.2 : -4.2;
    const zPos = -390 + ((i * 83) % 780);
    const modelId = trafficPool[i % trafficPool.length];
    spawnVehicle({
      modelId,
      x: av + laneOffset,
      z: zPos,
      yaw: dir > 0 ? 0 : Math.PI,
      aiTraffic: true
    });
  }

  // ---------------- Pedestres & Policiais a Pé ----------------
  const npcs = [];
  const pedTopColors = ['#ff4fa3', '#00bbf9', '#ffd166', '#06d6a0', '#f15bb5', '#ffffff', '#9b5de5'];
  const pedBotColors = ['#1d3557', '#2b2d42', '#e9c46a', '#457b9d', '#343a40'];
  const skinPalette = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];

  // Garante que todo pedestre spawne e caminhe na calçada ou no calçadão da praia (nunca no meio do asfalto!)
  function snapToSidewalk(rawX, rawZ) {
    let sx = rawX;
    let sz = rawZ;
    const roadHalf = ROAD_WIDTH * 0.5 + 2.4;
    for (const ax of AVENUES_X) {
      if (Math.abs(sx - ax) < roadHalf) {
        sx = sx >= ax ? ax + roadHalf : ax - roadHalf;
      }
    }
    for (const stz of STREETS_Z) {
      if (Math.abs(sz - stz) < roadHalf) {
        sz = sz >= stz ? stz + roadHalf : stz - roadHalf;
      }
    }
    const col = resolveBuildingCollisions(sx, sz, 0.7);
    return { x: col.x, z: col.z };
  }

  function spawnNpc({ x, z, isPolice = false, activity = 'walk', fixedYaw = null, parentCar = null }) {
    const isStaticBeach = activity === 'sunbathe' || activity === 'volleyball' || activity === 'altinha';
    const safePos = (isPolice || isStaticBeach || x > BEACH_SAND_X) ? { x, z } : snapToSidewalk(x, z);
    const charMesh = createCharacterMesh({
      topColor: pedTopColors[npcs.length % pedTopColors.length],
      bottomColor: pedBotColors[npcs.length % pedBotColors.length],
      skinColor: skinPalette[npcs.length % skinPalette.length],
      isPolice,
      hasWeapon: isPolice
    });
    charMesh.root.position.set(safePos.x, activity === 'sunbathe' ? 0.24 : 0, safePos.z);
    engine.scene.add(charMesh.root);

    const sidewalkYaw = fixedYaw !== null
      ? fixedYaw
      : isPolice ? (Math.random() * Math.PI * 2) : (npcs.length % 2 === 0 ? 0 : Math.PI);

    const npc = {
      mesh: charMesh,
      x: safePos.x,
      z: safePos.z,
      sidewalkX: safePos.x,
      yaw: sidewalkYaw,
      hp: isPolice ? 105 : 50,
      alive: true,
      isPolice,
      activity,
      parentCar,
      weaponId: isPolice ? (wanted >= 4 ? 'rifle' : 'pistol') : 'pistol',
      panicTimer: 0,
      shootTimer: 0.7 + Math.random() * 0.7,
      muzzleTimer: 0,
      respawnTimer: 0
    };
    npcs.push(npc);
    return npc;
  }

  // Pedestres .GLB (Citizen Pack) caminhando nas calçadas laterais de Ocean Drive + caminhantes na beira da areia!
  const oceanPromenadeSpots = [
    [280, 18], [283, 38], [313, 22], [315, 34],
    [438, -25], [442, 45], [436, 115], [440, -95] // Pessoas caminhando descalças na beira do mar!
  ];
  for (const [px, pz] of oceanPromenadeSpots) {
    spawnNpc({ x: px, z: pz, isPolice: false });
  }

  // Vida na Praia: Banhistas deitados nas cadeiras de sol, Jogadores de Vôlei de Praia e Roda de Altinha!
  for (let i = 0; i < Math.min(8, city.layout.beachSets.length); i += 1) {
    const bs = city.layout.beachSets[i * 2 % city.layout.beachSets.length];
    spawnNpc({ x: bs.x + 0.35, z: bs.z - 1.45, activity: 'sunbathe', fixedYaw: Math.PI * 0.5 });
  }
  for (const court of city.layout.beachCourts) {
    if (court.kind === 'volleyball') {
      spawnNpc({ x: court.x - 3.6, z: court.z - 1.2, activity: 'volleyball', fixedYaw: Math.PI * 0.5 });
      spawnNpc({ x: court.x + 3.6, z: court.z + 1.2, activity: 'volleyball', fixedYaw: -Math.PI * 0.5 });
    } else {
      for (let a = 0; a < 3; a += 1) {
        const ang = (a / 3) * Math.PI * 2;
        spawnNpc({
          x: court.x + Math.cos(ang) * 2.4,
          z: court.z + Math.sin(ang) * 2.4,
          activity: 'altinha',
          fixedYaw: wrapAngle(ang + Math.PI)
        });
      }
    }
  }

  for (let i = 0; i < engine.preset.pedCount; i += 1) {
    const onBoardwalk = i % 3 === 0;
    const x = onBoardwalk ? (324 + (i % 4) * 3.5) : (AVENUES_X[i % AVENUES_X.length] + (i % 2 ? 11.8 : -11.8));
    const z = -380 + ((i * 53) % 760);
    spawnNpc({ x, z, isPolice: false });
  }

  // 5 Unidades policiais VCPD dedicadas (suportam até 6 estrelas + policiais que saem da viatura para trocar tiro a pé!)
  const copCars = [];
  for (let i = 0; i < 5; i += 1) {
    const cv = spawnVehicle({
      modelId: 'vcpd-cruiser',
      x: -90 + i * 6,
      z: -230 - i * 10,
      yaw: 0,
      isCopUnit: true
    });
    cv.hasDeployedOfficer = false;
    cv.ramCooldown = 0;
    cv.mesh.root.visible = false;
    copCars.push(cv);
  }

  // Traçantes visuais de disparos
  const tracers = [];
  function addTracer(x0, y0, z0, x1, y1, z1, color = '#ffd166') {
    const points = [new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    engine.scene.add(line);
    tracers.push({ line, geo, mat, ttl: 0.09 });
  }

  // ---------------- Sistema de Missões ----------------
  let activeMission = initialMissionId
    ? (MISSIONS.find(m => m.id === initialMissionId) || nextAvailableMission(profile.completedMissions))
    : nextAvailableMission(profile.completedMissions);
  let missionStageIndex = -1; // -1 = ir até o marcador de início da missão
  let missionTimer = 0;

  function showSplash(title, sub = '', color = '#ffd166', durationMs = 3100) {
    splashOverlay.removeAttribute('hidden');
    const tNode = splashOverlay.querySelector('.vc-splash__title');
    const sNode = splashOverlay.querySelector('.vc-splash__sub');
    tNode.textContent = title;
    tNode.style.color = color;
    sNode.textContent = sub;
    clearTimeout(showSplash._timer);
    showSplash._timer = setTimeout(() => {
      splashOverlay.setAttribute('hidden', 'hidden');
    }, durationMs);
  }

  function currentBeaconTarget() {
    if (!activeMission) return null;
    if (missionStageIndex < 0) {
      return {
        x: activeMission.start.x,
        z: activeMission.start.z,
        color: '#ff2a85',
        radius: 9.5
      };
    }
    const st = activeMission.stages[missionStageIndex];
    if (!st) return null;
    return {
      x: st.x,
      z: st.z,
      color: '#ffd166',
      radius: st.radius || 13
    };
  }

  function refreshMissionHud() {
    const titleEl = missionBanner.querySelector('.vc-mission-box__title');
    const promptEl = missionBanner.querySelector('.vc-mission-box__prompt');
    const tagEl = missionBanner.querySelector('.vc-mission-box__tag');

    if (!activeMission) {
      tagEl.textContent = 'MODO LIVRE';
      titleEl.textContent = 'Vice Leonida Dominada';
      promptEl.textContent = 'Explore a cidade, troque de carros ou rejogue missões no menu.';
      city.setBeaconTarget(0, 0, '#ff2a85', false);
      return;
    }

    if (missionStageIndex < 0) {
      tagEl.textContent = `MISSÃO #${activeMission.number} DISPONÍVEL`;
      titleEl.textContent = activeMission.title;
      promptEl.textContent = `Vá até o marcador rosa (${activeMission.giver}) · Recompensa $${activeMission.reward.toLocaleString('pt-BR')}`;
      city.setBeaconTarget(activeMission.start.x, activeMission.start.z, '#ff2a85', true);
    } else {
      const st = activeMission.stages[missionStageIndex];
      const timerTxt = activeMission.timeLimit ? ` · ⏱ ${Math.ceil(missionTimer)}s` : '';
      tagEl.textContent = `EM MISSÃO (${missionStageIndex + 1}/${activeMission.stages.length})${timerTxt}`;
      titleEl.textContent = activeMission.title;
      promptEl.textContent = st.prompt;
      city.setBeaconTarget(st.x, st.z, '#ffd166', true);
    }
  }

  function startActiveMission() {
    if (!activeMission) return;
    missionStageIndex = 0;
    missionTimer = activeMission.timeLimit || 0;
    uiClick();
    showSplash(activeMission.title.toUpperCase(), `Iniciada · Recompensa $${activeMission.reward.toLocaleString('pt-BR')}`, '#ff2a85', 2500);
    refreshMissionHud();
  }

  // Se o jogador abriu direto uma missão específica no menu, inicia-a imediatamente perto do ponto
  if (initialMissionId) {
    player.x = activeMission.start.x + 3;
    player.z = activeMission.start.z + 3;
    startActiveMission();
  } else {
    refreshMissionHud();
  }

  function setWantedLevel(level) {
    const prev = wanted;
    wanted = clamp(Math.round(level), 0, 6);
    wantedDecayTimer = 0;
    if (wanted > profile.stats.maxWantedSurvived) {
      profile.stats.maxWantedSurvived = wanted;
    }
    wantedStarsNodes.forEach((node, idx) => {
      node.classList.toggle('is-active', idx < wanted);
    });
    if (wanted > 0) {
      surrenderBtn.removeAttribute('hidden');
      if (prev === 0) {
        toast?.('Polícia VCPD em perseguição! Meta fuga, enfrente ou toque em SE RENDER.');
      }
    } else {
      surrenderBtn.setAttribute('hidden', 'hidden');
      // Recolhe policiais desembarcados quando a perseguição termina
      for (let i = npcs.length - 1; i >= 0; i -= 1) {
        if (npcs[i].isPolice) {
          engine.scene.remove(npcs[i].mesh.root);
          npcs.splice(i, 1);
        }
      }
    }

    const activeUnits = Math.min(copCars.length, wanted);
    for (let i = 0; i < copCars.length; i += 1) {
      const cc = copCars[i];
      if (i < activeUnits) {
        if (!cc.mesh.root.visible) {
          const angle = (i / Math.max(1, activeUnits)) * Math.PI * 2 + Math.random() * 0.5;
          cc.x = clamp(player.x + Math.cos(angle) * 72, -520, 330);
          cc.z = clamp(player.z + Math.sin(angle) * 72, -760, 760);
          cc.hp = cc.maxHp;
          cc.speed = 18;
          cc.hasDeployedOfficer = false;
          cc.mesh.setDoorAngle?.(0);
          cc.mesh.root.visible = true;
        }
      } else if (!cc.isPlayerDriving) {
        cc.hasDeployedOfficer = false;
        cc.mesh.setDoorAngle?.(0);
        cc.mesh.root.visible = false;
      }
    }
  }

  // ---------------- Rendição Voluntária (`SE RENDER`) ----------------
  function surrenderToPolice() {
    if (wanted <= 0 || player.surrenderTimer > 0 || player.ferrisRide) return;
    if (player.inVehicle) {
      toggleVehicle({ instant: true });
    }
    player.surrenderTimer = 2.1;
    uiClick();
    toast?.('🙌 Rafael levantou as mãos e se rendeu à Polícia VCPD...');
  }

  // ---------------- Roubo do Cofre do Banco Nacional -> 6 ESTRELAS IMEDIATAS! ----------------
  function robBankVault() {
    if (bankVaultCooldown > 0) {
      toast?.(`Cofre em bloqueio térmico! Aguarde ${Math.ceil(bankVaultCooldown)}s.`);
      return false;
    }
    bankVaultCooldown = 75;
    const lootAmount = 50000;
    profile.money += lootAmount;
    profile.stats.banksRobbed = (profile.stats.banksRobbed || 0) + 1;
    saveProfile(profile);
    city.lootGroup.visible = false;
    playMissionFanfare();
    setWantedLevel(6); // 6 ESTRELAS MÁXIMAS NA HORA!
    updateHudPills();
    showSplash(
      '★★★★★★ COFRE ARROMBADO!',
      `+$${lootAmount.toLocaleString('pt-BR')} roubados! Alerta Máximo 6 Estrelas VCPD — META FUGA!`,
      '#ffd166',
      4200
    );
    return true;
  }

  // ---------------- Roda-Gigante 3D Real ($70 — embarca na cabine e gira de verdade sem tela preta!) ----------------
  function boardFerrisWheel() {
    if (player.ferrisRide) {
      // Permite desembarcar de volta no píer quando quiser
      if (playerMesh.root.parent !== engine.scene) engine.scene.add(playerMesh.root);
      player.ferrisRide = null;
      player.x = FERRIS_WHEEL.boardX;
      player.y = FERRIS_WHEEL.baseY;
      player.z = FERRIS_WHEEL.boardZ;
      playerMesh.root.position.set(player.x, player.y, player.z);
      playerMesh.root.rotation.set(0, Math.PI, 0);
      crosshair.style.display = '';
      toast?.('Você desembarcou no Píer de Vice Beach!');
      return true;
    }
    if (player.inVehicle) {
      toast?.('Saia do veículo antes de embarcar na Roda-Gigante!');
      return false;
    }
    if (profile.money < FERRIS_WHEEL.ticketPrice) {
      toast?.(`Você precisa de $${FERRIS_WHEEL.ticketPrice} para o ingresso da Roda-Gigante!`);
      return false;
    }

    profile.money -= FERRIS_WHEEL.ticketPrice;
    profile.stats.ferrisRides = (profile.stats.ferrisRides || 0) + 1;
    saveProfile(profile);
    updateHudPills();
    uiClick();

    // Escolhe a cabine que está mais baixa (próxima à plataforma de embarque no Píer!)
    let bestIdx = 0;
    let lowestY = Infinity;
    const tmpWorld = new THREE.Vector3();
    city.ferrisCabins.forEach((cab, idx) => {
      cab.seatAnchor.getWorldPosition(tmpWorld);
      if (tmpWorld.y < lowestY) {
        lowestY = tmpWorld.y;
        bestIdx = idx;
      }
    });

    const chosenCabin = city.ferrisCabins[bestIdx];
    chosenCabin.seatAnchor.add(playerMesh.root);
    playerMesh.root.position.set(0, 0.05, 0);
    playerMesh.root.rotation.set(0, 0, 0);
    playerMesh.root.visible = true;
    crosshair.style.display = 'none';

    player.ferrisRide = {
      cabinIdx: bestIdx,
      timer: 0,
      duration: 26.5 // Uma volta panorâmica completa real de ~26s (arraste a tela para olhar 360°!)
    };
    toast?.(`🎡 Ingresso pago (-$${FERRIS_WHEEL.ticketPrice})! Rafael embarcou na cabine — gire a câmera para curtir a vista!`);
    return true;
  }

  // ---------------- Compras nas LOJAS ENTRÁVEIS (a pé, dentro do interior 3D!) ----------------
  function purchaseInsideShop(shop) {
    if (profile.money < shop.itemPrice) {
      toast?.(`Dinheiro insuficiente! ${shop.name} custa $${shop.itemPrice}.`);
      return false;
    }
    profile.money -= shop.itemPrice;

    if (shop.rewardType === 'heal') {
      player.health = player.maxHealth;
      player.armor = player.maxArmor;
      profile.stats.medKitsBought = (profile.stats.medKitsBought || 0) + 1;
      toast?.('💊 Kit Completo do Vice Mart! Vida e Colete 100% restaurados!');
    } else if (shop.rewardType === 'arsenal') {
      for (const weaponId of ['smg', 'shotgun', 'rifle']) {
        if (!profile.ownedWeapons.includes(weaponId)) profile.ownedWeapons.push(weaponId);
        const weapon = WEAPONS.find(w => w.id === weaponId);
        profile.ammo[weaponId] = (profile.ammo[weaponId] || 0) + (weapon?.defaultAmmo || 60);
      }
      player.armor = player.maxArmor;
      profile.stats.arsenalsBought = (profile.stats.arsenalsBought || 0) + 1;
      toast?.('🔫 Pacote Tático Ammu-Nation: SMG + Espingarda + Fuzil M4-AR + Colete + Munição!');
    } else if (shop.rewardType === 'outfit') {
      setWantedLevel(0);
      profile.stats.outfitsBought = (profile.stats.outfitsBought || 0) + 1;
      toast?.('👔 Traje de Gala Neon Threads! Rafael está irreconhecível — nível de procurado zerado!');
    }
    saveProfile(profile);
    updateHudPills();
    uiClick();
    return true;
  }

  // Retorna a loja cujo interior contém o ponto (x, z), ou null
  function shopInteriorAt(x, z) {
    for (const shop of ENTERABLE_SHOPS) {
      const hw = shop.width * 0.5;
      const hd = shop.depth * 0.5;
      if (x >= shop.centerX - hw && x <= shop.centerX + hw && z >= shop.centerZ - hd && z <= shop.centerZ + hd) {
        return shop;
      }
    }
    return null;
  }

  // ---------------- Estações de Trem METRORAIL (embarque rápido!) ----------------
  function stationAt(x, z) {
    for (const st of TRAIN_LINE.stations) {
      if (Math.abs(x - st.x) <= 13.5 && Math.abs(z - st.z) <= st.platformLength * 0.5 + 6) return st;
    }
    return null;
  }

  function rideMetrorail() {
    const current = stationAt(player.x, player.z);
    if (!current) return false;
    const other = TRAIN_LINE.stations.find(st => st.id !== current.id);
    if (!other) return false;
    player.x = other.x + 6.5;
    player.z = other.z;
    player.y = 0;
    player.vy = 0;
    player.onGround = true;
    camX = player.x - Math.sin(player.yaw) * 7;
    camZ = player.z - Math.cos(player.yaw) * 7;
    camY = 4;
    playMissionFanfare();
    toast?.(`🚆 Rafael embarcou no Metrorail e desceu na ${other.name}! (viagem grátis)`);
    return true;
  }

  // ---------------- Armas, Protagonista Rafael e Rádio ----------------
  function ownedWeaponList() {
    return WEAPONS.filter(w => profile.ownedWeapons.includes(w.id));
  }

  function currentWeapon() {
    const list = ownedWeaponList();
    return list[player.weaponIndex % list.length] || WEAPONS[0];
  }

  function updateHudPills() {
    const w = currentWeapon();
    const ammoTxt = w.ammoCost ? ` · ${profile.ammo[w.id] ?? 0}` : '';
    weaponBtn.textContent = `${w.name}${ammoTxt}`;
    charBtn.textContent = 'RAFAEL';

    const st = RADIO_STATIONS.find(r => r.id === profile.radioStation) || RADIO_STATIONS[0];
    radioBtn.textContent = player.inVehicle ? `📻 ${st.name.split(' ')[0]}` : '📻 RÁDIO';
    moneyLabel.textContent = `$${profile.money.toLocaleString('pt-BR')}`;
  }

  function cycleWeapon() {
    const list = ownedWeaponList();
    player.weaponIndex = (player.weaponIndex + 1) % list.length;
    uiClick();
    updateHudPills();
  }

  function cycleRadio() {
    const idx = RADIO_STATIONS.findIndex(s => s.id === profile.radioStation);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    profile.radioStation = next.id;
    saveProfile(profile);
    if (player.inVehicle) setRadioStation(next.id);
    uiClick();
    toast?.(`Sintonizado: ${next.name} (${next.genre})`);
    updateHudPills();
  }

  // ---------------- Entrar / Sair de Veículos (com animação de abrir/fechar porta!) ----------------
  function computeVehicleDoorGeometry(v) {
    // Em Three.js, com o veículo olhando para +Z em yaw=0:
    // fwd = (sin(yaw), cos(yaw)), lado esquerdo do motorista (+X local) = (cos(yaw), -sin(yaw))
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const leftX = Math.cos(v.yaw);
    const leftZ = -Math.sin(v.yaw);

    const doorOutDist = v.spec.width * 0.56 + 0.52;
    const seatLatDist = Math.min(0.45, v.spec.width * 0.22);
    const zOffset = v.spec.category === 'suv' ? (v.spec.length * 0.24) : 0.12;

    const doorX = v.x + leftX * doorOutDist + fwdX * zOffset;
    const doorZ = v.z + leftZ * doorOutDist + fwdZ * zOffset;
    const seatX = v.x + leftX * seatLatDist + fwdX * zOffset;
    const seatZ = v.z + leftZ * seatLatDist + fwdZ * zOffset;
    // Olhando em direção à porta do motorista (-X local do carro) -> yaw - PI/2
    const faceCarYaw = wrapAngle(v.yaw - Math.PI * 0.5);

    return { doorX, doorZ, seatX, seatZ, faceCarYaw };
  }

  function nearestEnterableVehicle(maxDist = 6.2) {
    let best = null;
    let bestD = maxDist;
    for (const v of vehicles) {
      if (!v.mesh.root.visible || v.hp <= 0) continue;
      const d = Math.hypot(v.x - player.x, v.z - player.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  function startVehicleDoorTransition(v, type = 'enter') {
    if (!v) return;
    v.speed = 0;
    const geom = computeVehicleDoorGeometry(v);
    if (playerMesh.root.parent !== engine.scene) {
      engine.scene.add(playerMesh.root);
    }
    playerMesh.root.visible = true;

    player.doorTransition = {
      type,
      vehicle: v,
      timer: 0,
      duration: type === 'enter' ? 1.18 : 0.92,
      startX: type === 'enter' ? geom.doorX : geom.seatX,
      startZ: type === 'enter' ? geom.doorZ : geom.seatZ,
      doorX: geom.doorX,
      doorZ: geom.doorZ,
      seatX: geom.seatX,
      seatZ: geom.seatZ,
      faceCarYaw: geom.faceCarYaw,
      carYaw: v.yaw
    };

    if (type === 'enter') {
      player.x = geom.doorX;
      player.z = geom.doorZ;
      player.y = 0;
      player.yaw = geom.faceCarYaw;
    } else {
      player.x = geom.seatX;
      player.z = geom.seatZ;
      player.y = 0;
      player.yaw = v.yaw;
    }
  }

  function toggleVehicle({ instant = false } = {}) {
    if (paused || player.ragdollTimer > 0 || player.doorTransition) return;
    if (player.inVehicle) {
      const v = player.inVehicle;
      v.isPlayerDriving = false;
      v.mesh.setDoorAngle?.(0);
      if (v.spec.isBike && playerMesh.root.parent === v.mesh.root) {
        engine.scene.add(playerMesh.root);
      }

      player.inVehicle = null;
      controls.setDrivingMode(false);
      speedoBox.setAttribute('hidden', 'hidden');
      carHpWrap.setAttribute('hidden', 'hidden');
      crosshair.style.display = '';
      setRadioStation('off');
      uiClick();
      updateHudPills();

      if (!instant && !v.spec.isBike) {
        startVehicleDoorTransition(v, 'exit');
        return;
      }

      const geom = computeVehicleDoorGeometry(v);
      const safeExit = resolveBuildingCollisions(geom.doorX, geom.doorZ, 0.55);
      player.x = safeExit.x;
      player.z = safeExit.z;
      player.y = 0;
      player.yaw = v.yaw;
      playerMesh.root.visible = true;
      playerMesh.root.rotation.set(0, player.yaw, 0);
      return;
    }

    const candidate = nearestEnterableVehicle(6.5);
    if (!candidate) {
      toast?.('Aproxime-se de um carro ou moto para entrar.');
      return;
    }

    if (candidate.isCopUnit && wanted < 2) {
      setWantedLevel(2);
    } else if (candidate.aiTraffic) {
      profile.stats.carsStolen += 1;
      candidate.aiTraffic = false;
      if (Math.random() < 0.35 && wanted === 0) setWantedLevel(1);
    }

    uiClick();
    if (!instant && !candidate.spec.isBike) {
      startVehicleDoorTransition(candidate, 'enter');
    } else {
      enterSpecificVehicle(candidate);
      toast?.(`Dirigindo: ${candidate.spec.name}`);
    }
  }

  // Arremessa o personagem da moto quando bate forte num prédio, casa ou carro!
  function ejectFromBikeCrash(bike, impactSpeed, dirX, dirZ) {
    if (!bike) return;
    bike.isPlayerDriving = false;
    bike.speed *= -0.18;
    bike.mesh.root.rotation.z = 0.68; // moto tombada no asfalto após o impacto
    if (playerMesh.root.parent !== engine.scene) {
      engine.scene.add(playerMesh.root);
    }

    player.inVehicle = null;
    playerMesh.root.visible = true;
    controls.setDrivingMode(false);
    speedoBox.setAttribute('hidden', 'hidden');
    carHpWrap.setAttribute('hidden', 'hidden');
    crosshair.style.display = '';
    setRadioStation('off');

    const launchSpeed = clamp(impactSpeed * 0.55, 6.5, 16.5);
    player.x = bike.x + dirX * 1.1;
    player.z = bike.z + dirZ * 1.1;
    player.y = 0.55;
    player.vy = 5.4;
    player.onGround = false;
    player.ragdollVx = dirX * launchSpeed;
    player.ragdollVz = dirZ * launchSpeed;
    player.ragdollDuration = 1.65;
    player.ragdollTimer = 1.65;

    const dmg = Math.round(clamp(impactSpeed * 1.1, 10, 38));
    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, dmg * 0.7);
      player.armor -= absorbed;
      player.health -= (dmg - absorbed);
    } else {
      player.health -= dmg;
    }

    toast?.('💥 Acidente de moto! Você foi arremessado no asfalto!');
    updateHudPills();
  }

  // ---------------- Combate / Tiro ----------------
  function fireWeapon() {
    if (paused || player.inVehicle || player.fireCooldown > 0) return;
    const w = currentWeapon();
    if (w.ammoCost > 0) {
      const currentAmmo = profile.ammo[w.id] || 0;
      if (currentAmmo <= 0) {
        player.weaponIndex = 0; // Volta para punhos
        updateHudPills();
        toast?.('Sem munição! Trocado para Punhos.');
        return;
      }
      profile.ammo[w.id] = currentAmmo - w.ammoCost;
    }

    player.fireCooldown = w.fireRate;
    player.muzzleFlashTimer = 0.065;
    playGunshot(w.id);
    updateHudPills();

    // Orienta o personagem para onde a câmera aponta
    player.yaw = camYaw;

    const pellets = w.pellets || 1;
    let hitPoliceOrCivilian = false;

    for (let p = 0; p < pellets; p += 1) {
      const angle = camYaw + (Math.random() - 0.5) * w.spread;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      const maxR = w.range;

      let hitDist = maxR;
      let hitNpc = null;
      let hitCar = null;

      for (const npc of npcs) {
        if (!npc.alive) continue;
        const vx = npc.x - player.x;
        const vz = npc.z - player.z;
        const proj = vx * dx + vz * dz;
        if (proj <= 0 || proj > hitDist) continue;
        const perp = Math.abs(vx * dz - vz * dx);
        if (perp < 0.85) {
          hitDist = proj;
          hitNpc = npc;
          hitCar = null;
        }
      }

      for (const v of vehicles) {
        if (!v.mesh.root.visible || v === player.inVehicle || v.hp <= 0) continue;
        const vx = v.x - player.x;
        const vz = v.z - player.z;
        const proj = vx * dx + vz * dz;
        if (proj <= 0 || proj > hitDist) continue;
        const perp = Math.abs(vx * dz - vz * dx);
        if (perp < v.spec.width * 0.85) {
          hitDist = proj;
          hitCar = v;
          hitNpc = null;
        }
      }

      if (w.id !== 'fist') {
        addTracer(
          player.x + dx * 0.6,
          1.32,
          player.z + dz * 0.6,
          player.x + dx * hitDist,
          1.25,
          player.z + dz * hitDist,
          w.color
        );
      }

      if (hitNpc) {
        hitNpc.hp -= w.damage;
        hitNpc.panicTimer = 8;
        hitPoliceOrCivilian = true;
        if (hitNpc.hp <= 0) {
          hitNpc.alive = false;
          hitNpc.respawnTimer = 14;
          hitNpc.mesh.root.rotation.x = -Math.PI / 2;
          hitNpc.mesh.root.position.y = 0.2;
          const cashDrop = hitNpc.isPolice ? 120 : 45;
          profile.money += cashDrop;
          if (hitNpc.isPolice && wanted < 3) setWantedLevel(3);
          else if (wanted < 1) setWantedLevel(1);
        }
      } else if (hitCar) {
        hitCar.hp = Math.max(0, hitCar.hp - w.damage);
        if (hitCar.isCopUnit && wanted < 2) setWantedLevel(2);
      }
    }

    if (hitPoliceOrCivilian) {
      for (const n of npcs) {
        if (!n.isPolice && Math.hypot(n.x - player.x, n.z - player.z) < 35) {
          n.panicTimer = 9;
        }
      }
    }
  }

  // ---------------- Modal de Mapa GPS, Missões, Loja de Armas e Pausa ----------------
  function closeOverlay() {
    paused = false;
    modalBackdrop.setAttribute('hidden', 'hidden');
    modalBackdrop.innerHTML = '';
  }

  function openOverlay(tab = 'pause') {
    paused = true;
    modalBackdrop.removeAttribute('hidden');
    modalBackdrop.innerHTML = '';

    const activeX = player.inVehicle ? player.inVehicle.x : player.x;
    const activeZ = player.inVehicle ? player.inVehicle.z : player.z;

    const headerTabs = el('div', { class: 'vc-modal__tabs' },
      el('button', {
        type: 'button',
        class: `vc-tab ${tab === 'map' ? 'is-active' : ''}`,
        text: 'MAPA DE LEONIDA',
        onclick: () => openOverlay('map')
      }),
      el('button', {
        type: 'button',
        class: `vc-tab ${tab === 'missions' ? 'is-active' : ''}`,
        text: 'MISSÕES',
        onclick: () => openOverlay('missions')
      }),
      el('button', {
        type: 'button',
        class: `vc-tab ${tab === 'garage3d' ? 'is-active' : ''}`,
        text: '🚗 CARROS 3D',
        onclick: () => openOverlay('garage3d')
      }),
      el('button', {
        type: 'button',
        class: `vc-tab ${tab === 'shop' ? 'is-active' : ''}`,
        text: 'AMMU-NATION',
        onclick: () => openOverlay('shop')
      }),
      el('button', {
        type: 'button',
        class: `vc-tab ${tab === 'pause' ? 'is-active' : ''}`,
        text: 'SISTEMA',
        onclick: () => openOverlay('pause')
      })
    );

    const body = el('div', { class: 'vc-modal__body' });

    if (tab === 'map') {
      // Mapa GPS expandido RENDERIZADO EM devicePixelRatio (HiDPI — zero serrilhado em telas Retina/AMOLED!)
      const viewportW = (typeof window !== 'undefined' && window.innerWidth) || 900;
      const mapCssSize = Math.max(340, Math.min(680, Math.floor(viewportW * 0.62)));
      const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      const fullMapCanvas = el('canvas', {
        class: 'vc-fullmap',
        width: Math.floor(mapCssSize * dpr),
        height: Math.floor(mapCssSize * dpr)
      });
      fullMapCanvas.style.width = `${mapCssSize}px`;
      fullMapCanvas.style.height = `${mapCssSize}px`;
      const legend = el('div', { class: 'vc-map-legend' },
        el('h3', { text: 'GPS Vice Leonida' }),
        el('p', { text: `Posição atual: ${districtAt(activeX, activeZ).name}` }),
        ...POINTS_OF_INTEREST.slice(0, 9).map(poi => el('button', {
          type: 'button',
          class: 'vc-poi-btn',
          text: `${poi.icon} ${poi.name}`,
          onclick: () => {
            city.setBeaconTarget(poi.x, poi.z, poi.color, true);
            toast?.(`Rota GPS marcada para ${poi.name}`);
            closeOverlay();
          }
        }))
      );
      body.append(fullMapCanvas, legend);
      requestAnimationFrame(() => {
        const ctxMap = fullMapCanvas.getContext('2d');
        if (ctxMap) {
          renderFullCityMap(ctxMap, {
            width: fullMapCanvas.width,
            height: fullMapCanvas.height,
            playerX: activeX,
            playerZ: activeZ,
            target: currentBeaconTarget()
          });
        }
      });
    } else if (tab === 'missions') {
      const list = el('div', { class: 'vc-card-grid' },
        ...MISSIONS.map(m => {
          const done = profile.completedMissions.includes(m.id);
          return el('div', { class: 'vc-item-card' },
            el('div', { class: 'vc-item-card__badge', text: done ? 'CONCLUÍDA ✓' : `MISSÃO #${m.number}` }),
            el('h4', { text: m.title }),
            el('p', { text: m.summary }),
            el('div', { class: 'vc-item-card__footer' },
              el('strong', { text: `$${m.reward.toLocaleString('pt-BR')}` }),
              el('button', {
                type: 'button',
                class: 'vc-action-btn',
                text: 'JOGAR AGORA',
                onclick: () => {
                  activeMission = m;
                  startActiveMission();
                  closeOverlay();
                }
              })
            )
          );
        })
      );
      body.appendChild(list);
    } else if (tab === 'garage3d') {
      const fleetCards = VEHICLE_MODELS.map(v => {
        const glbFile = (v.glbUrl || '').split('/').pop();
        return el('div', { class: 'vc-item-card' },
          el('div', { class: 'vc-item-card__badge', text: `MODELO 3D · ${glbFile}` }),
          el('h4', { text: v.name }),
          el('p', {
            text: `${v.brand} · ${Math.round(v.maxSpeed * 3.6)} km/h · ${v.maxHp} HP`
          }),
          el('div', { class: 'vc-color-dots', style: { marginBottom: '6px' } },
            ...v.colors.map(c => el('span', { class: 'vc-dot', style: { background: c } }))
          ),
          el('div', { class: 'vc-item-card__footer', style: { gap: '8px', flexWrap: 'wrap' } },
            el('button', {
              type: 'button',
              class: 'vc-action-btn',
              text: 'ENTREGAR AO LADO',
              onclick: () => {
                summonVehicle(v.id, { enterImmediately: false });
                closeOverlay();
              }
            }),
            el('button', {
              type: 'button',
              class: 'vc-action-btn is-active',
              text: '▶ DIRIGIR AGORA',
              onclick: () => {
                summonVehicle(v.id, { enterImmediately: true });
                closeOverlay();
              }
            })
          )
        );
      });

      body.append(
        el('div', { class: 'vc-shop-bar' },
          el('strong', { text: 'FROTA COMPLETA .GLB — Entrega instantânea gratuita na sua rua' }),
          el('a', {
            href: './upload-glb.html',
            class: 'vc-action-btn',
            style: { textDecoration: 'none' },
            text: '📦 ENVIAR NOVO .GLB'
          })
        ),
        el('div', { class: 'vc-card-grid' }, ...fleetCards)
      );
    } else if (tab === 'shop') {
      const armorBtn = el('button', {
        type: 'button',
        class: 'vc-action-btn',
        text: 'Colete Balístico Completo ($400)',
        onclick: () => {
          if (profile.money < 400) { toast?.('Dinheiro insuficiente!'); return; }
          profile.money -= 400;
          player.armor = player.maxArmor;
          saveProfile(profile);
          updateHudPills();
          toast?.('Colete 100% equipado!');
          openOverlay('shop');
        }
      });

      const weaponCards = WEAPONS.filter(w => w.price > 0).map(w => {
        const owned = profile.ownedWeapons.includes(w.id);
        return el('div', { class: 'vc-item-card' },
          el('h4', { text: w.name }),
          el('p', { text: owned ? `Munição atual: ${profile.ammo[w.id] || 0}` : `Dano ${w.damage} · Alcance ${w.range}m` }),
          el('button', {
            type: 'button',
            class: 'vc-action-btn',
            text: owned ? 'Recarregar +80 ($250)' : `Comprar ($${w.price})`,
            onclick: () => {
              const cost = owned ? 250 : w.price;
              if (profile.money < cost) { toast?.('Dinheiro insuficiente!'); return; }
              profile.money -= cost;
              if (!owned) profile.ownedWeapons.push(w.id);
              profile.ammo[w.id] = (profile.ammo[w.id] || 0) + (owned ? 80 : w.defaultAmmo);
              saveProfile(profile);
              updateHudPills();
              toast?.(`${w.name} pronta!`);
              openOverlay('shop');
            }
          })
        );
      });

      const carDeliveryCards = VEHICLE_MODELS.filter(v => v.price > 0).slice(0, 4).map(v => el('div', { class: 'vc-item-card' },
        el('h4', { text: v.name }),
        el('p', { text: `Entrega expressa na sua rua · Vel. máx ${Math.round(v.maxSpeed * 3.6)} km/h` }),
        el('button', {
          type: 'button',
          class: 'vc-action-btn',
          text: `Chamar Entrega ($${Math.round(v.price * 0.1)})`,
          onclick: () => {
            const fee = Math.round(v.price * 0.1);
            if (profile.money < fee) { toast?.('Dinheiro insuficiente para o manobrista!'); return; }
            profile.money -= fee;
            spawnVehicle({
              modelId: v.id,
              x: activeX + 4.5,
              z: activeZ + 4.5,
              yaw: player.yaw
            });
            saveProfile(profile);
            updateHudPills();
            toast?.(`${v.name} entregue ao seu lado!`);
            closeOverlay();
          }
        })
      ));

      body.append(
        el('div', { class: 'vc-shop-bar' },
          el('strong', { text: `Saldo: $${profile.money.toLocaleString('pt-BR')}` }),
          armorBtn
        ),
        el('div', { class: 'vc-card-grid' }, ...weaponCards, ...carDeliveryCards)
      );
    } else {
      body.append(
        el('div', { class: 'vc-pause-actions' },
          el('button', { type: 'button', class: 'vc-big-btn vc-big-btn--primary', text: 'CONTINUAR EM LEONIDA', onclick: closeOverlay }),
          el('button', {
            type: 'button',
            class: 'vc-big-btn',
            text: `CLIMA / CÉU: ${{
              dynamic: 'CICLO 10 MIN (DIA ↔ NOITE)',
              day: '☀️ DIA AZUL (SOL & NUVENS)',
              night: '🌙 NOITE PRETA (LUA & ESTRELAS)',
              sunset: '🌅 PÔR DO SOL TROPICAL'
            }[profile.settings.timeMode] || 'CICLO 10 MIN'} (TOQUE PARA TROCAR)`,
            onclick: () => {
              const modes = ['dynamic', 'day', 'night', 'sunset'];
              const next = modes[(modes.indexOf(profile.settings.timeMode) + 1) % modes.length];
              profile.settings.timeMode = next;
              if (next === 'day') gameHour = 12.0;
              else if (next === 'night') gameHour = 0.0;
              else if (next === 'sunset') gameHour = 17.8;
              saveProfile(profile);
              openOverlay('pause');
            }
          }),
          el('button', {
            type: 'button',
            class: 'vc-big-btn',
            text: 'LIMPAR PROCURADO (SUBORNO VCPD $800)',
            onclick: () => {
              if (wanted === 0) { toast?.('Você não está sendo procurado.'); return; }
              if (profile.money < 800) { toast?.('Sem saldo para subornar a central ($800)!'); return; }
              profile.money -= 800;
              setWantedLevel(0);
              saveProfile(profile);
              updateHudPills();
              closeOverlay();
            }
          }),
          el('button', {
            type: 'button',
            class: 'vc-big-btn vc-big-btn--danger',
            text: 'VOLTAR AO MENU PRINCIPAL',
            onclick: () => {
              closeOverlay();
              onExitToMenu?.();
            }
          })
        )
      );
    }

    const panel = el('div', { class: 'vc-modal__card' },
      el('div', { class: 'vc-modal__top' },
        headerTabs,
        el('button', { type: 'button', class: 'vc-close-btn', text: '✕ FECHAR', onclick: closeOverlay })
      ),
      body
    );
    modalBackdrop.appendChild(panel);
  }

  function enterSpecificVehicle(candidate) {
    if (!candidate) return;
    if (player.inVehicle && player.inVehicle !== candidate) {
      player.inVehicle.isPlayerDriving = false;
      if (playerMesh.root.parent !== engine.scene) engine.scene.add(playerMesh.root);
    }
    player.inVehicle = candidate;
    candidate.isPlayerDriving = true;
    candidate.mesh.root.rotation.z = 0; // levanta a moto caso estivesse tombada!

    if (candidate.spec.isBike) {
      // Na moto, o personagem 3D fica visível montado no selim e segurando o guidão!
      candidate.mesh.root.add(playerMesh.root);
      playerMesh.root.position.set(0, 0.04, -0.1);
      playerMesh.root.rotation.set(0, 0, 0);
      playerMesh.root.visible = true;
      playerMesh.animate(0.016, 0, false, false, { mode: 'bike', steer: 0 });
    } else {
      if (playerMesh.root.parent !== engine.scene) engine.scene.add(playerMesh.root);
      playerMesh.root.visible = false;
    }

    camYaw = candidate.yaw;
    controls.setDrivingMode(true);
    speedoBox.removeAttribute('hidden');
    carHpWrap.removeAttribute('hidden');
    speedoBox.querySelector('.vc-speedo__car').textContent = candidate.spec.name;
    crosshair.style.display = 'none';
    setRadioStation(profile.radioStation);
    updateHudPills();
  }

  function summonVehicle(modelId, { color = null, enterImmediately = true } = {}) {
    const baseYaw = player.inVehicle ? player.inVehicle.yaw : camYaw;
    const refX = player.inVehicle ? player.inVehicle.x : player.x;
    const refZ = player.inVehicle ? player.inVehicle.z : player.z;
    const spawnDist = enterImmediately ? 0.5 : 4.6;
    const rawX = refX + Math.sin(baseYaw) * spawnDist;
    const rawZ = refZ + Math.cos(baseYaw) * spawnDist;
    const safe = resolveBuildingCollisions(rawX, rawZ, 1.4);

    if (enterImmediately && player.inVehicle) {
      player.inVehicle.isPlayerDriving = false;
      player.inVehicle = null;
    }

    const v = spawnVehicle({
      modelId,
      x: safe.x,
      z: safe.z,
      yaw: baseYaw,
      color,
      aiTraffic: false,
      isCopUnit: false
    });

    if (enterImmediately) {
      player.x = v.x;
      player.z = v.z;
      enterSpecificVehicle(v);
      uiClick();
      toast?.(`Dirigindo modelo 3D: ${v.spec.name}`);
    } else {
      uiClick();
      toast?.(`${v.spec.name} entregue na sua frente!`);
    }
    return v;
  }

  // Liga cliques dos botões de topo e ações contextuais do HUD
  let activeContextCallback = null;
  contextActionBtn.addEventListener('click', () => {
    if (activeContextCallback) activeContextCallback();
  });

  weaponBtn.addEventListener('click', cycleWeapon);
  surrenderBtn.addEventListener('click', surrenderToPolice);
  radioBtn.addEventListener('click', cycleRadio);
  garageBtn.addEventListener('click', () => openOverlay('garage3d'));
  mapBtn.addEventListener('click', () => openOverlay('map'));
  pauseBtn.addEventListener('click', () => openOverlay('pause'));
  updateHudPills();

  // ---------------- Controles Touch + Teclado ----------------
  const controls = createTouchAndKeyControls({
    host: worldRoot,
    sensitivity: profile.settings.touchSensitivity || 1.0,
    onAction: action => {
      if (action === 'toggle-vehicle') {
        if (player.ferrisRide) boardFerrisWheel();
        else if (activeContextCallback && !player.inVehicle && !nearestEnterableVehicle(5.8)) activeContextCallback();
        else toggleVehicle();
      } else if (action === 'cycle-radio') cycleRadio();
      else if (action === 'cycle-weapon') cycleWeapon();
      else if (action === 'surrender') surrenderToPolice();
      else if (action === 'open-garage') openOverlay('garage3d');
      else if (action === 'open-map') openOverlay('map');
      else if (action === 'pause') {
        if (paused) closeOverlay();
        else openOverlay('pause');
      } else if (action === 'horn') {
        if (player.inVehicle) playHorn(player.inVehicle.spec.isPolice);
      } else if (action === 'jump') {
        if (!player.inVehicle && !player.ferrisRide && player.onGround) {
          player.vy = 6.8;
          player.onGround = false;
        }
      } else if (action === 'fire-once') {
        fireWeapon();
      }
    }
  });

  // ---------------- Respawn no Hospital / Delegacia ----------------
  function respawnPlayer(reason = 'WASTED · HOSPITALIZADO') {
    if (player.ferrisRide) {
      if (playerMesh.root.parent !== engine.scene) engine.scene.add(playerMesh.root);
      player.ferrisRide = null;
      crosshair.style.display = '';
    }
    player.surrenderTimer = 0;
    if (player.doorTransition) {
      player.doorTransition.vehicle?.mesh.setDoorAngle?.(0);
      player.doorTransition = null;
    }
    if (player.inVehicle) toggleVehicle({ instant: true });
    const poi = reason.includes('DETIDO')
      ? POINTS_OF_INTEREST.find(p => p.kind === 'police')
      : POINTS_OF_INTEREST.find(p => p.kind === 'hospital');

    player.x = (poi ? poi.x : 40) + 8;
    player.z = poi ? poi.z : 210;
    player.y = 0;
    player.health = player.maxHealth;
    player.armor = Math.max(25, player.armor);
    const fee = Math.min(profile.money, reason.includes('RENDIÇÃO') ? 150 : 250);
    profile.money -= fee;
    setWantedLevel(0);
    if (missionStageIndex >= 0) {
      missionStageIndex = -1;
      refreshMissionHud();
    }
    updateHudPills();
    showSplash(reason, `Atendimento médico/fiança: -$${fee}`, '#ff1e56', 3200);
  }

  // ---------------- Loop Físico Principal (`tick`) ----------------
  let lastDistrictId = '';
  const ferrisSeatWorldPos = new THREE.Vector3();

  function tick(dt) {
    if (paused) return;
    const step = Math.min(0.05, Math.max(0.001, dt));
    elapsed += step;
    if (garageCooldown > 0) garageCooldown -= step;
    if (player.fireCooldown > 0) player.fireCooldown -= step;
    if (player.muzzleFlashTimer > 0) player.muzzleFlashTimer = Math.max(0, player.muzzleFlashTimer - step);
    if (bankVaultCooldown > 0) {
      bankVaultCooldown = Math.max(0, bankVaultCooldown - step);
      if (bankVaultCooldown <= 0) city.lootGroup.visible = true;
    }
    if (trainHitCooldown > 0) {
      trainHitCooldown = Math.max(0, trainHitCooldown - step);
    }

    // Relógio de Vice Leonida: Dia -> Noite em exatos 10 minutos (600s) e Noite -> Dia em 10 minutos!
    if (profile.settings.timeMode === 'dynamic') {
      gameHour = (gameHour + step * GAME_HOURS_PER_SECOND) % 24;
    }
    const hh = String(Math.floor(gameHour)).padStart(2, '0');
    const mm = String(Math.floor((gameHour % 1) * 60)).padStart(2, '0');
    const isNightClock = gameHour >= 19.0 || gameHour < 6.0;
    clockLabel.textContent = `${isNightClock ? '🌙' : '☀️'} ${hh}:${mm}`;

    const input = controls.sampleInput();
    camYaw = wrapAngle(camYaw + input.yawDelta);

    // 1. Movimento do Jogador (A Pé, Queda/Ragdoll ou Dirigindo Carro/Moto)
    if (player.inVehicle) {
      const v = player.inVehicle;
      const spec = v.spec;

      if (input.throttle > 0) {
        v.speed += spec.accel * input.throttle * step;
      } else if (input.brake > 0) {
        if (v.speed > 1.5) v.speed -= spec.brake * input.brake * step;
        else v.speed -= spec.accel * 0.65 * input.brake * step;
      } else {
        v.speed *= Math.max(0, 1 - 1.35 * step);
      }

      if (input.handbrake) {
        v.speed *= Math.max(0, 1 - 2.6 * step);
      }

      v.speed = clamp(v.speed, -spec.reverseSpeed, spec.maxSpeed);

      // Esterçamento proporcional à velocidade e drift com freio de mão
      const speedFactor = Math.min(1, Math.abs(v.speed) / 6.5);
      const revSign = v.speed >= -0.2 ? 1 : -1;
      const driftBoost = input.handbrake ? 1.48 : 1.0;
      v.steer = input.moveX;
      v.yaw = wrapAngle(v.yaw - input.moveX * spec.turnRate * driftBoost * speedFactor * revSign * step);

      const preImpactSpeed = Math.abs(v.speed);
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const moveDist = v.speed * step;
      const nextX = v.x + fwdX * moveDist;
      const nextZ = v.z + fwdZ * moveDist;

      const col = resolveBuildingCollisions(nextX, nextZ, Math.max(0.72, spec.width * 0.58));
      let crashedBike = false;
      if (col.collided) {
        if (preImpactSpeed > 11) v.hp = Math.max(0, v.hp - preImpactSpeed * 0.85);
        v.x = clamp(col.x, -MAP_HALF + 20, MAP_HALF - 20);
        v.z = clamp(col.z, -MAP_HALF + 20, MAP_HALF - 20);
        v.mesh.root.position.set(v.x, 0, v.z);
        // Se estiver de moto e bater forte na parede/prédio/casa, o personagem voa e cai no chão!
        if (spec.isBike && preImpactSpeed >= 10.5) {
          ejectFromBikeCrash(v, preImpactSpeed, fwdX, fwdZ);
          crashedBike = true;
        } else {
          v.speed *= -0.28;
        }
      } else {
        v.x = clamp(col.x, -MAP_HALF + 20, MAP_HALF - 20);
        v.z = clamp(col.z, -MAP_HALF + 20, MAP_HALF - 20);
      }

      // Colisão contra carros estacionados na rua/calçada (também derruba a moto ou empurra o carro!)
      if (!crashedBike) {
        for (const other of vehicles) {
          if (other === v || !other.mesh.root.visible || other.aiTraffic) continue;
          const dist = Math.hypot(v.x - other.x, v.z - other.z);
          const minDist = (spec.width + other.spec.width) * 0.52 + 0.55;
          if (dist < minDist) {
            const nx = (v.x - other.x) / Math.max(0.1, dist);
            const nz = (v.z - other.z) / Math.max(0.1, dist);
            v.x += nx * (minDist - dist);
            v.z += nz * (minDist - dist);
            if (spec.isBike && preImpactSpeed >= 9.5) {
              v.mesh.root.position.set(v.x, 0, v.z);
              ejectFromBikeCrash(v, preImpactSpeed, fwdX, fwdZ);
              crashedBike = true;
              break;
            } else {
              v.speed *= -0.25;
              other.x -= nx * 0.35;
              other.z -= nz * 0.35;
              other.mesh.root.position.set(other.x, 0, other.z);
            }
          }
        }
      }

      if (!crashedBike) {
        // Evita afundar no mar/canal fora das pontes
        if (isWaterAt(v.x, v.z)) {
          v.speed *= -0.4;
          v.x -= Math.sin(v.yaw) * 2.2;
          v.z -= Math.cos(v.yaw) * 2.2;
        }

        profile.stats.distanceDrivenMeters += Math.abs(moveDist);

        v.mesh.root.position.set(v.x, 0, v.z);
        v.mesh.root.rotation.y = v.yaw;
        v.mesh.updateVisuals(step, v.speed, elapsed, spec.isPolice && wanted > 0, v.hp / v.maxHp, input.moveX);

        // Atualiza a pose do piloto montado na moto (segurando o guidão e inclinando nas curvas!)
        if (spec.isBike) {
          playerMesh.root.position.set(0, 0.04, -0.1);
          playerMesh.root.rotation.set(0, 0, 0);
          playerMesh.animate(step, Math.abs(v.speed), false, false, { mode: 'bike', steer: input.moveX });
        }

        player.x = v.x;
        player.z = v.z;
        player.yaw = v.yaw;

        // Câmera acompanha traseira do veículo suavemente quando não arrastada
        if (Math.abs(input.yawDelta) < 0.0005 && Math.abs(v.speed) > 2.2) {
          const diff = wrapAngle(v.yaw - camYaw);
          camYaw = wrapAngle(camYaw + diff * Math.min(1, step * 3.4));
        }

        // Velocímetro e barra de integridade do carro
        const kmh = Math.round(Math.abs(v.speed) * 3.6);
        speedoBox.querySelector('.vc-speedo__val').textContent = String(kmh);
        carHpFill.style.width = `${Math.round((v.hp / v.maxHp) * 100)}%`;

        // Oficina Pay & Spray (repara veículo, pinta cor nova e limpa polícia!)
        if (garageCooldown <= 0) {
          for (const poi of POINTS_OF_INTEREST) {
            if (poi.kind !== 'garage') continue;
            if (Math.hypot(v.x - poi.x, v.z - poi.z) < 9.5 && Math.abs(v.speed) < 16) {
              garageCooldown = 7;
              v.hp = v.maxHp;
              const newColor = spec.colors[Math.floor(Math.random() * spec.colors.length)];
              v.mesh.setBodyColor(newColor);
              if (wanted > 0) setWantedLevel(0);
              playSpraySound();
              toast?.('Oficina Neon Customs: Veículo 100% reparado, nova pintura e VCPD despistada!');
            }
          }
        }

        if (v.hp <= 0) {
          player.health -= 45;
          toggleVehicle({ instant: true });
          toast?.('O motor fundiu! Você saltou do veículo a tempo.');
        }
      }
    } else if (player.doorTransition) {
      // Animação completa de abrir a porta do carro, entrar/sentar e fechar a porta (ou sair!)
      const dtState = player.doorTransition;
      const v = dtState.vehicle;
      dtState.timer += step;
      const p = Math.min(1, dtState.timer / dtState.duration);

      // Curva de abertura da porta: abre rápido até ~62° (1.08 rad), mantém aberta para passagem e fecha!
      let doorAngle = 0;
      if (p < 0.32) {
        doorAngle = Math.sin((p / 0.32) * (Math.PI * 0.5)) * 1.08;
      } else if (p < 0.74) {
        doorAngle = 1.08;
      } else {
        doorAngle = Math.cos(((p - 0.74) / 0.26) * (Math.PI * 0.5)) * 1.08;
      }
      v.mesh.setDoorAngle?.(doorAngle);

      if (dtState.type === 'enter') {
        const slideT = Math.max(0, Math.min(1, (p - 0.30) / 0.44));
        const smoothSlide = slideT * slideT * (3 - 2 * slideT);
        player.x = dtState.doorX + (dtState.seatX - dtState.doorX) * smoothSlide;
        player.z = dtState.doorZ + (dtState.seatZ - dtState.doorZ) * smoothSlide;
        const yawDiff = wrapAngle(dtState.carYaw - dtState.faceCarYaw);
        player.yaw = wrapAngle(dtState.faceCarYaw + yawDiff * smoothSlide);

        playerMesh.root.position.set(player.x, 0, player.z);
        playerMesh.root.rotation.set(0, player.yaw, 0);
        playerMesh.animate(step, 0, false, false, { mode: 'enterCar', doorProgress: p });

        if (p >= 1) {
          v.mesh.setDoorAngle?.(0);
          player.doorTransition = null;
          enterSpecificVehicle(v);
          toast?.(`Dirigindo: ${v.spec.name}`);
        }
      } else {
        const slideT = Math.max(0, Math.min(1, (p - 0.24) / 0.46));
        const smoothSlide = slideT * slideT * (3 - 2 * slideT);
        player.x = dtState.seatX + (dtState.doorX - dtState.seatX) * smoothSlide;
        player.z = dtState.seatZ + (dtState.doorZ - dtState.seatZ) * smoothSlide;
        player.yaw = dtState.carYaw;

        playerMesh.root.position.set(player.x, 0, player.z);
        playerMesh.root.rotation.set(0, player.yaw, 0);
        playerMesh.animate(step, 0, false, false, { mode: 'exitCar', doorProgress: p });

        if (p >= 1) {
          v.mesh.setDoorAngle?.(0);
          const safeExit = resolveBuildingCollisions(dtState.doorX, dtState.doorZ, 0.55);
          player.x = safeExit.x;
          player.z = safeExit.z;
          player.doorTransition = null;
        }
      }
    } else if (player.surrenderTimer > 0) {
      // Estado de Rendição Voluntária (`SE RENDER`): Rafael com as mãos levantadas acima da cabeça!
      player.surrenderTimer -= step;
      playerMesh.root.position.set(player.x, 0, player.z);
      playerMesh.root.rotation.y = player.yaw;
      playerMesh.animate(step, 0, false, false, { mode: 'surrender' });
      contextActionBtn.setAttribute('hidden', 'hidden');
      activeContextCallback = null;
      if (player.surrenderTimer <= 0) {
        respawnPlayer('DETIDO · RENDIÇÃO À VCPD');
      }
    } else if (player.ferrisRide) {
      // Roda-Gigante 3D Real ($70): Rafael sentado dentro da cabine enquanto ela gira em tempo real lá no alto!
      player.ferrisRide.timer += step;
      const cab = city.ferrisCabins[player.ferrisRide.cabinIdx];
      cab.seatAnchor.getWorldPosition(ferrisSeatWorldPos);
      player.x = ferrisSeatWorldPos.x;
      player.y = ferrisSeatWorldPos.y;
      player.z = ferrisSeatWorldPos.z;
      playerMesh.root.position.set(0, 0.05, 0);
      playerMesh.root.rotation.set(0, 0, 0);
      playerMesh.animate(step, 0, false, false, { mode: 'ferrisSit' });

      contextActionBtn.removeAttribute('hidden');
      contextActionBtn.textContent = '🎡 SAIR DA RODA-GIGANTE (F)';
      activeContextCallback = boardFerrisWheel;
      controls.setCarButtonPrompt('SAIR CABINE');

      if (player.ferrisRide.timer >= player.ferrisRide.duration && ferrisSeatWorldPos.y < FERRIS_WHEEL.baseY + 5.8) {
        boardFerrisWheel();
      }
    } else if (player.ragdollTimer > 0) {
      // Estado de Queda / Ragdoll após batida de moto ou atropelamento!
      player.ragdollTimer = Math.max(0, player.ragdollTimer - step);
      const slideCol = resolveBuildingCollisions(
        player.x + player.ragdollVx * step,
        player.z + player.ragdollVz * step,
        0.52
      );
      if (!isWaterAt(slideCol.x, slideCol.z)) {
        player.x = clamp(slideCol.x, -MAP_HALF + 20, MAP_HALF - 20);
        player.z = clamp(slideCol.z, -MAP_HALF + 20, MAP_HALF - 20);
      }
      if (slideCol.collided) {
        player.ragdollVx *= -0.35;
        player.ragdollVz *= -0.35;
      }
      const friction = player.y <= 0.02 ? 4.2 : 1.1;
      player.ragdollVx *= Math.max(0, 1 - friction * step);
      player.ragdollVz *= Math.max(0, 1 - friction * step);

      player.y += player.vy * step;
      player.vy -= 19.5 * step;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.onGround = true;
      }

      const ragElapsed = player.ragdollDuration - player.ragdollTimer;
      playerMesh.root.position.set(player.x, player.y, player.z);
      playerMesh.root.rotation.y = player.yaw;
      playerMesh.animate(step, 0, false, false, { mode: 'ragdoll', ragdollTime: ragElapsed });
    } else {
      // A Pé (com caminhada/corrida biomecânica + pegadas na areia + armas 3D realistas!)
      const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
      const baseSpeed = (input.sprint ? 8.8 : 5.2) * protagonist.speedBonus;
      let actualSpeed = 0;

      if (mag > 0.05) {
        const localAngle = Math.atan2(-input.moveX, input.moveY);
        const worldAngle = wrapAngle(camYaw + localAngle);
        player.yaw = worldAngle;
        actualSpeed = baseSpeed * mag;
        const prevX = player.x;
        const prevZ = player.z;
        let nx = player.x + Math.sin(worldAngle) * actualSpeed * step;
        let nz = player.z + Math.cos(worldAngle) * actualSpeed * step;

        // Impede atravessar carros estacionados a pé
        for (const v of vehicles) {
          if (!v.mesh.root.visible) continue;
          const d = Math.hypot(nx - v.x, nz - v.z);
          const minR = v.spec.width * 0.55 + 0.45;
          if (d < minR) {
            nx = v.x + ((nx - v.x) / Math.max(0.08, d)) * minR;
            nz = v.z + ((nz - v.z) / Math.max(0.08, d)) * minR;
          }
        }

        const col = resolveBuildingCollisions(nx, nz, 0.52);
        // No Píer da Roda-Gigante (X = 342..512, |Z - (-140)| < 14), Rafael caminha sobre o deck de madeira acima do mar!
        const onPierDeck = col.x >= 342 && col.x <= 512 && Math.abs(col.z - FERRIS_WHEEL.z) < 13.5;
        if (onPierDeck || !isWaterAt(col.x, col.z)) {
          player.x = clamp(col.x, -MAP_HALF + 20, MAP_HALF - 20);
          player.z = clamp(col.z, -MAP_HALF + 20, MAP_HALF - 20);
        }

        // Pegadas na areia quando Rafael caminha/corre na faixa de areia de Vice Beach (fora do Píer)!
        const movedStep = Math.hypot(player.x - prevX, player.z - prevZ);
        const onBeachSand = !onPierDeck && player.onGround
          && player.x >= BEACH_SAND_X + 1.5 && player.x <= OCEAN_WATER_X - 0.5
          && Math.abs(player.z) < 480;
        if (onBeachSand && movedStep > 0.01) {
          player.footprintDistAcc += movedStep;
          if (player.footprintDistAcc >= 0.85) {
            player.footprintDistAcc = 0;
            player.lastFootLeft = !player.lastFootLeft;
            city.addSandFootprint(player.x, player.z, player.yaw, player.lastFootLeft);
          }
        }
      }

      // Altura do piso (sobe suavemente no deck do Píer da Roda-Gigante!)
      const onPierNow = player.x >= 342 && player.x <= 512 && Math.abs(player.z - FERRIS_WHEEL.z) < 13.5;
      const groundLevelY = onPierNow ? FERRIS_WHEEL.baseY : 0;

      // Gravidade e pulo
      if (!player.onGround || player.y > groundLevelY) {
        player.y += player.vy * step;
        player.vy -= 18.5 * step;
        if (player.y <= groundLevelY) {
          player.y = groundLevelY;
          player.vy = 0;
          player.onGround = true;
        }
      } else {
        player.y = groundLevelY;
      }

      if (input.firing) fireWeapon();

      const w = currentWeapon();
      playerMesh.root.position.set(player.x, player.y, player.z);
      playerMesh.root.rotation.y = player.yaw;
      playerMesh.animate(
        step,
        actualSpeed,
        input.firing || player.fireCooldown > 0,
        w.id !== 'fist',
        {
          mode: player.onGround ? 'foot' : 'jump',
          steer: input.moveX,
          weaponId: w.id,
          weaponGrip: w.grip || 'none',
          muzzleFlash: player.muzzleFlashTimer > 0
        }
      );

      // Interações contextuais a pé: LOJAS ENTRÁVEIS (comprare dentro!), ESTAÇÕES DE TREM, Cofre do Banco (6★) e Roda-Gigante!
      const dVault = Math.hypot(player.x - BANK_INTERIOR.vaultX, player.z - BANK_INTERIOR.vaultZ);
      const dFerris = Math.hypot(player.x - FERRIS_WHEEL.boardX, player.z - FERRIS_WHEEL.boardZ);
      const insideShop = shopInteriorAt(player.x, player.z);
      const nearStation = stationAt(player.x, player.z);

      if (insideShop) {
        contextActionBtn.removeAttribute('hidden');
        contextActionBtn.textContent = `🛒 ${insideShop.itemLabel} ($${insideShop.itemPrice}) [F]`;
        activeContextCallback = () => purchaseInsideShop(insideShop);
      } else if (nearStation) {
        const other = TRAIN_LINE.stations.find(st => st.id !== nearStation.id);
        contextActionBtn.removeAttribute('hidden');
        contextActionBtn.textContent = `🚆 EMBARCAR NO METRORAIL → ${other ? other.name.split(' Metrorail')[0].toUpperCase() : 'OUTRA ESTAÇÃO'} [F]`;
        activeContextCallback = rideMetrorail;
      } else if (dVault < BANK_INTERIOR.vaultRadius + 1.4 && bankVaultCooldown <= 0) {
        contextActionBtn.removeAttribute('hidden');
        contextActionBtn.textContent = '💰 ROUBAR COFRE (+$50.000 · 6 ESTRELAS!) [F]';
        activeContextCallback = robBankVault;
      } else if (dFerris < 8.5) {
        contextActionBtn.removeAttribute('hidden');
        contextActionBtn.textContent = `🎡 ANDAR NA RODA-GIGANTE ($${FERRIS_WHEEL.ticketPrice}) [F]`;
        activeContextCallback = boardFerrisWheel;
      } else {
        contextActionBtn.setAttribute('hidden', 'hidden');
        activeContextCallback = null;
      }

      const nearCar = nearestEnterableVehicle(6.5);
      controls.setCarButtonPrompt(nearCar ? `ENTRAR (${nearCar.spec.name.split(' ')[0].toUpperCase()})` : 'ENTRAR');
    }

    if (player.inVehicle || player.doorTransition) {
      contextActionBtn.setAttribute('hidden', 'hidden');
      activeContextCallback = null;
    }

    // Metrorail em tempo real: a buzina soa quando o trem passa perto e ATROPELA quem estiver nos trilhos!
    if (city.train && typeof city.train.consumeHorn === 'function' && city.train.consumeHorn()) {
      playHorn(false);
    }
    if (city.train && trainHitCooldown <= 0) {
      const tz = city.train.getZ();
      const onTrack = Math.abs(player.x - city.train.trackX) < 2.45;
      const trainOverlaps = Math.abs(tz - player.z) < city.train.halfLength + 1.6;
      if (onTrack && trainOverlaps && city.train.getSpeed() > 3) {
        trainHitCooldown = 2.5;
        const pushDir = player.x >= city.train.trackX ? 1 : -1;
        player.ragdollVx = pushDir * 9.5;
        player.ragdollVz = (Math.random() - 0.5) * 6;
        player.y = 0.45;
        player.vy = 4.6;
        player.onGround = false;
        player.ragdollDuration = 1.5;
        player.ragdollTimer = 1.5;
        player.health -= 32;
        toast?.('🚆🚆 ATROPELADO PELO METRORAIL! Saia dos trilhos!');
      }
    }

    // 2. Tráfego Civil Inteligente (freia atrás de outros carros/ônibus e NUNCA gruda um no outro!)
    for (const v of vehicles) {
      if (v.isPlayerDriving || !v.aiTraffic || !v.mesh.root.visible) continue;
      if (player.doorTransition?.vehicle === v) continue;

      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);

      // Reduz velocidade se o jogador a pé estiver na faixa à frente
      const dxP = player.x - v.x;
      const dzP = player.z - v.z;
      const forwardDotP = dxP * fwdX + dzP * fwdZ;
      const sideDistP = Math.abs(dxP * fwdZ - dzP * fwdX);
      let blocked = forwardDotP > 0 && forwardDotP < 14 && sideDistP < 3.4;

      // Sensor de distância frontal contra TODOS os outros veículos visíveis (tráfego, estacionados e jogador!)
      let desiredSpd = v.spec.category === 'suv' ? 12.2 : 14.5;
      const safeGapBase = (v.spec.length * 0.5) + 5.5;

      for (const other of vehicles) {
        if (other === v || !other.mesh.root.visible) continue;
        const odx = other.x - v.x;
        const odz = other.z - v.z;
        const fwdDot = odx * fwdX + odz * fwdZ;
        if (fwdDot <= 0) continue;
        const reqGap = safeGapBase + other.spec.length * 0.5;
        if (fwdDot > reqGap + 14) continue;
        const latDist = Math.abs(odx * fwdZ - odz * fwdX);
        if (latDist < (v.spec.width + other.spec.width) * 0.55 + 0.9) {
          if (fwdDot < reqGap) {
            blocked = true;
            desiredSpd = 0;
            break;
          } else {
            // Iguala suavemente à velocidade do veículo da frente antes de encostar
            desiredSpd = Math.min(desiredSpd, Math.max(0, other.speed * 0.9));
          }
        }
      }

      const targetSpd = blocked ? 0 : desiredSpd;
      const accelRate = targetSpd < v.speed ? 6.5 : 2.8;
      v.speed += (targetSpd - v.speed) * Math.min(1, step * accelRate);
      v.x += fwdX * v.speed * step;
      v.z += fwdZ * v.speed * step;

      // Retorno nos limites das avenidas — verifica se a ponta oposta está livre antes de reposicionar!
      if (v.z > 445 || v.z < -445) {
        const wrappedZ = v.z > 445 ? -445 : 445;
        let wrapBlocked = false;
        for (const other of vehicles) {
          if (other === v || !other.mesh.root.visible) continue;
          if (Math.abs(other.x - v.x) < 3.5 && Math.abs(other.z - wrappedZ) < (v.spec.length + other.spec.length) * 0.6 + 6) {
            wrapBlocked = true;
            break;
          }
        }
        if (!wrapBlocked) {
          v.z = wrappedZ;
        } else {
          v.z = clamp(v.z, -445, 445);
          v.speed = 0;
        }
      }

      // Separação física carro-a-carro entre todos os veículos não-controlados para NUNCA ficarem grudados!
      for (const other of vehicles) {
        if (other === v || other.isPlayerDriving || !other.mesh.root.visible) continue;
        const sdx = v.x - other.x;
        const sdz = v.z - other.z;
        const dist = Math.hypot(sdx, sdz);
        const minSep = (v.spec.length + other.spec.length) * 0.46 + 1.2;
        if (dist < minSep) {
          const latCheck = Math.abs(sdx * fwdZ - sdz * fwdX);
          const minLat = (v.spec.width + other.spec.width) * 0.52 + 0.55;
          if (latCheck < minLat) {
            // Afasta ao longo do eixo entre os dois veículos sem jamais sobrepor!
            const nx = dist > 0.05 ? (sdx / dist) : -fwdX;
            const nz = dist > 0.05 ? (sdz / dist) : -fwdZ;
            const push = (minSep - dist) * 0.55;
            v.x += nx * push;
            v.z += nz * push;
            v.speed = 0;
            if (other.aiTraffic) {
              other.x -= nx * push * 0.45;
              other.z -= nz * push * 0.45;
            }
          }
        }
      }

      // Colisão carro-a-carro (ou carro batendo na moto / jogador a pé!)
      if (player.inVehicle) {
        const pv = player.inVehicle;
        const dist = Math.hypot(pv.x - v.x, pv.z - v.z);
        const minCarDist = (pv.spec.width + v.spec.width) * 0.54 + 0.85;
        if (dist < minCarDist) {
          const pushX = (pv.x - v.x) / Math.max(0.1, dist);
          const pushZ = (pv.z - v.z) / Math.max(0.1, dist);
          const relSpeed = Math.hypot(
            Math.sin(pv.yaw) * pv.speed - fwdX * v.speed,
            Math.cos(pv.yaw) * pv.speed - fwdZ * v.speed
          );
          if (pv.spec.isBike && relSpeed >= 8.5) {
            ejectFromBikeCrash(pv, relSpeed, pushX, pushZ);
          } else {
            pv.x += pushX * (minCarDist - dist) * 0.65;
            pv.z += pushZ * (minCarDist - dist) * 0.65;
            v.x -= pushX * (minCarDist - dist) * 0.55;
            v.z -= pushZ * (minCarDist - dist) * 0.55;
            v.speed = 0;
            pv.speed *= 0.68;
          }
        }
      } else if (!player.doorTransition && player.ragdollTimer <= 0 && Math.abs(v.speed) > 7.5) {
        const dPed = Math.hypot(player.x - v.x, player.z - v.z);
        if (dPed < 1.85) {
          const hitDirX = (player.x - v.x) / Math.max(0.1, dPed);
          const hitDirZ = (player.z - v.z) / Math.max(0.1, dPed);
          player.ragdollVx = hitDirX * 8.5;
          player.ragdollVz = hitDirZ * 8.5;
          player.y = 0.4;
          player.vy = 4.2;
          player.onGround = false;
          player.ragdollDuration = 1.35;
          player.ragdollTimer = 1.35;
          player.health -= 14;
          toast?.('💥 Cuidado ao atravessar a avenida! Um carro atingiu você.');
        }
      }

      v.mesh.root.position.set(v.x, 0, v.z);
      v.mesh.root.rotation.y = v.yaw;
      v.mesh.updateVisuals(step, v.speed, elapsed, false, v.hp / v.maxHp, 0);
    }

    // 3. Perseguição Policial VCPD Reformulada:
    //    - Distância tática de perseguição (~13m a ~18m, sem empilhar no para-choque!);
    //    - Colisão elástica real sem grudar nunca no carro do jogador (dá para meter fuga livremente!);
    //    - Quando Rafael está a pé, os policiais estacionam a viatura, abrem a porta, descem armados e trocam tiros a pé!
    const activeCopsForRadar = [];
    const activeFootCopsForRadar = [];
    if (wanted > 0) {
      let seenByCop = false;
      for (let cIdx = 0; cIdx < copCars.length; cIdx += 1) {
        const cc = copCars[cIdx];
        if (!cc.mesh.root.visible || cc.isPlayerDriving || cc.hp <= 0) continue;
        activeCopsForRadar.push(cc);
        if (cc.ramCooldown > 0) cc.ramCooldown = Math.max(0, cc.ramCooldown - step);

        const dx = player.x - cc.x;
        const dz = player.z - cc.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 115) seenByCop = true;

        if (dist > 210 && !cc.hasDeployedOfficer) {
          const ang = (cIdx / copCars.length) * Math.PI * 2 + Math.random() * 0.4;
          cc.x = clamp(player.x + Math.cos(ang) * 95, -520, 330);
          cc.z = clamp(player.z + Math.sin(ang) * 95, -760, 760);
        }

        // Se o policial desta viatura já desembarcou e Rafael voltou para um carro longe (>32m), reembarca!
        if (cc.hasDeployedOfficer) {
          cc.speed *= Math.max(0, 1 - 4.5 * step);
          if (player.inVehicle && dist > 32) {
            cc.hasDeployedOfficer = false;
            cc.mesh.setDoorAngle?.(0);
            for (let k = npcs.length - 1; k >= 0; k -= 1) {
              if (npcs[k].parentCar === cc) {
                engine.scene.remove(npcs[k].mesh.root);
                npcs.splice(k, 1);
              }
            }
          }
          cc.mesh.root.position.set(cc.x, 0, cc.z);
          cc.mesh.root.rotation.y = cc.yaw;
          cc.mesh.updateVisuals(step, cc.speed, elapsed, true, cc.hp / cc.maxHp);
          continue;
        }

        // Se Rafael está A PÉ (ex.: saindo do carro para trocar tiro ou fugindo do Banco!) e a viatura chegou a < 24m:
        // a viatura freia, abre a porta e os policiais saem armados para trocar tiro!
        if (!player.inVehicle && !player.ferrisRide && dist < 24 && dist > 7.5) {
          cc.speed = 0;
          cc.hasDeployedOfficer = true;
          cc.mesh.setDoorAngle?.(0.92);
          const geom = computeVehicleDoorGeometry(cc);
          const safeDoor = resolveBuildingCollisions(geom.doorX, geom.doorZ, 0.6);
          spawnNpc({
            x: safeDoor.x,
            z: safeDoor.z,
            isPolice: true,
            fixedYaw: Math.atan2(dx, dz),
            parentCar: cc
          });
          // Em 5 ou 6 estrelas, sai também o parceiro tático pelo lado direito da viatura!
          if (wanted >= 5) {
            const rightX = cc.x - Math.cos(cc.yaw) * 1.9;
            const rightZ = cc.z + Math.sin(cc.yaw) * 1.9;
            const safeRight = resolveBuildingCollisions(rightX, rightZ, 0.6);
            spawnNpc({
              x: safeRight.x,
              z: safeRight.z,
              isPolice: true,
              fixedYaw: Math.atan2(dx, dz),
              parentCar: cc
            });
          }
          cc.mesh.root.position.set(cc.x, 0, cc.z);
          cc.mesh.root.rotation.y = cc.yaw;
          cc.mesh.updateVisuals(step, 0, elapsed, true, cc.hp / cc.maxHp);
          continue;
        }

        // Mirar num ponto de escolta tática desplazado lateralmente por viatura para manter distância e NÃO grudar!
        const flankSign = (cIdx % 2 === 0 ? 1 : -1);
        const standoffDist = player.inVehicle ? (13.5 + (cIdx % 3) * 3.5) : 15.0;
        const pYaw = player.inVehicle ? player.inVehicle.yaw : player.yaw;
        const targetX = player.x - Math.sin(pYaw) * standoffDist + Math.cos(pYaw) * flankSign * (3.2 + cIdx * 1.1);
        const targetZ = player.z - Math.cos(pYaw) * standoffDist - Math.sin(pYaw) * flankSign * (3.2 + cIdx * 1.1);

        const tdx = targetX - cc.x;
        const tdz = targetZ - cc.z;
        const distToSlot = Math.hypot(tdx, tdz);

        if (cc.ramCooldown <= 0) {
          const desiredYaw = dist > standoffDist + 4 ? Math.atan2(tdx, tdz) : Math.atan2(dx, dz);
          const diff = wrapAngle(desiredYaw - cc.yaw);
          cc.yaw = wrapAngle(cc.yaw + clamp(diff, -2.35 * step, 2.35 * step));
        }

        const playerSpd = player.inVehicle ? Math.abs(player.inVehicle.speed) : 5.5;
        let targetSpeed = 0;
        if (dist < 8.8) {
          // Muito perto: desacelera / recua levemente para manter distância de perseguição sem colar!
          targetSpeed = Math.max(0, playerSpd * 0.65 - 4);
        } else if (distToSlot > 8) {
          targetSpeed = Math.min(39 + wanted * 1.2, Math.max(20, playerSpd + 6 + wanted * 1.4));
        } else {
          targetSpeed = Math.max(8, playerSpd * 0.96);
        }

        cc.speed += (targetSpeed - cc.speed) * Math.min(1, step * 3.2);

        const nx = cc.x + Math.sin(cc.yaw) * cc.speed * step;
        const nz = cc.z + Math.cos(cc.yaw) * cc.speed * step;
        const col = resolveBuildingCollisions(nx, nz, 1.25);
        if (col.collided) {
          cc.yaw = wrapAngle(cc.yaw + 0.95);
          cc.speed *= 0.45;
        }
        cc.x = col.x;
        cc.z = col.z;

        // Separação entre as próprias viaturas policiais para nunca empilharem umas nas outras!
        for (let j = 0; j < copCars.length; j += 1) {
          if (j === cIdx || !copCars[j].mesh.root.visible) continue;
          const o = copCars[j];
          const cdx = cc.x - o.x;
          const cdz = cc.z - o.z;
          const cDist = Math.hypot(cdx, cdz);
          if (cDist < 5.6) {
            const cnx = cdx / Math.max(0.1, cDist);
            const cnz = cdz / Math.max(0.1, cDist);
            cc.x += cnx * (5.6 - cDist) * 0.55;
            cc.z += cnz * (5.6 - cDist) * 0.55;
          }
        }

        // Colisão Física Limpa e Anti-Grude contra o veículo do jogador (permite meter fuga sem travar!)
        if (player.inVehicle) {
          const pv = player.inVehicle;
          const pDist = Math.hypot(pv.x - cc.x, pv.z - cc.z);
          const minSep = (pv.spec.width + cc.spec.width) * 0.56 + 1.35;
          if (pDist < minSep) {
            const pushX = (pv.x - cc.x) / Math.max(0.1, pDist);
            const pushZ = (pv.z - cc.z) / Math.max(0.1, pDist);
            const overlap = minSep - pDist + 0.45;
            // Empurra a viatura para trás com impulso firme e libera o carro do jogador imediatamente!
            pv.x += pushX * overlap * 0.35;
            pv.z += pushZ * overlap * 0.35;
            cc.x -= pushX * overlap * 0.85;
            cc.z -= pushZ * overlap * 0.85;
            cc.speed = -5.5;
            cc.ramCooldown = 1.15; // Impede a viatura de acelerar contra o carro por 1.15s após o toque!

            if (pv.spec.isBike && (Math.abs(cc.speed) > 12 || Math.abs(pv.speed) > 12)) {
              ejectFromBikeCrash(pv, 13, pushX, pushZ);
            } else {
              pv.hp = Math.max(0, pv.hp - 4.5);
              pv.speed *= 0.94;
            }
          }
        }

        cc.mesh.root.position.set(cc.x, 0, cc.z);
        cc.mesh.root.rotation.y = cc.yaw;
        cc.mesh.updateVisuals(step, cc.speed, elapsed, true, cc.hp / cc.maxHp);
      }

      if (!seenByCop) {
        wantedDecayTimer += step;
        if (wantedDecayTimer > 18) {
          setWantedLevel(wanted - 1);
        }
      } else {
        wantedDecayTimer = 0;
      }
    }

    // 4. Pedestres Civis, Banhistas/Vôlei na Praia + Policiais VCPD Táticos Trocando Tiros a Pé!
    for (const npc of npcs) {
      if (!npc.alive) {
        npc.respawnTimer -= step;
        if (npc.respawnTimer <= 0 && !npc.isPolice) {
          npc.alive = true;
          npc.hp = 50;
          npc.mesh.root.rotation.x = 0;
          npc.mesh.root.position.y = npc.activity === 'sunbathe' ? 0.24 : 0;
        }
        continue;
      }

      // Atropelamento caso o jogador suba na calçada/areia ou atinja policial em alta velocidade
      if (player.inVehicle && Math.abs(player.inVehicle.speed) > 9) {
        const dCar = Math.hypot(npc.x - player.inVehicle.x, npc.z - player.inVehicle.z);
        if (dCar < 2.15) {
          npc.alive = false;
          npc.respawnTimer = 16;
          npc.mesh.root.rotation.x = -Math.PI / 2;
          npc.mesh.root.position.y = 0.2;
          if (npc.isPolice && wanted < 3) setWantedLevel(3);
          else if (wanted < 1) setWantedLevel(1);
          continue;
        }
      }

      // 4a. Policiais VCPD desembarcados a pé: avançam taticamente até distância de tiro e trocam tiros com Rafael!
      if (npc.isPolice) {
        activeFootCopsForRadar.push(npc);
        if (npc.muzzleTimer > 0) npc.muzzleTimer = Math.max(0, npc.muzzleTimer - step);

        const dx = player.x - npc.x;
        const dz = player.z - npc.z;
        const dist = Math.hypot(dx, dz);
        npc.yaw = Math.atan2(dx, dz);

        let moveSpd = 0;
        if (dist > 14.5) {
          moveSpd = 4.4;
          const col = resolveBuildingCollisions(
            npc.x + Math.sin(npc.yaw) * moveSpd * step,
            npc.z + Math.cos(npc.yaw) * moveSpd * step,
            0.55
          );
          if (!isWaterAt(col.x, col.z)) {
            npc.x = col.x;
            npc.z = col.z;
          }
        } else if (dist < 7.0) {
          moveSpd = 2.2;
          const col = resolveBuildingCollisions(
            npc.x - Math.sin(npc.yaw) * moveSpd * step,
            npc.z - Math.cos(npc.yaw) * moveSpd * step,
            0.55
          );
          npc.x = col.x;
          npc.z = col.z;
        }

        // Disparo policial real com traçante luminoso contra Rafael ou contra o carro de fuga!
        npc.shootTimer -= step;
        if (npc.shootTimer <= 0 && dist < 38 && player.surrenderTimer <= 0 && !player.ferrisRide) {
          npc.shootTimer = Math.max(0.55, 1.35 - wanted * 0.12) + Math.random() * 0.35;
          npc.muzzleTimer = 0.07;
          const spread = (Math.random() - 0.5) * 0.16;
          const shotYaw = npc.yaw + spread;
          const sx = Math.sin(shotYaw);
          const sz = Math.cos(shotYaw);
          addTracer(
            npc.x + sx * 0.5,
            1.32,
            npc.z + sz * 0.5,
            npc.x + sx * Math.min(dist + 2, 34),
            1.22,
            npc.z + sz * Math.min(dist + 2, 34),
            '#ff9f1c'
          );
          playGunshot(npc.weaponId === 'rifle' ? 'rifle' : 'pistol');

          // Probabilidade realista de acerto (permite esquivar correndo/pulando ou meter fuga!)
          if (Math.random() < 0.48) {
            const shotDmg = npc.weaponId === 'rifle' ? 7 : 4.5;
            if (player.inVehicle) {
              player.inVehicle.hp = Math.max(0, player.inVehicle.hp - shotDmg * 1.4);
            } else if (player.armor > 0) {
              player.armor = Math.max(0, player.armor - shotDmg);
            } else {
              player.health -= shotDmg;
            }
          }
        }

        npc.mesh.root.position.set(npc.x, 0, npc.z);
        npc.mesh.root.rotation.y = npc.yaw;
        npc.mesh.animate(step, moveSpd, true, true, {
          weaponId: npc.weaponId,
          weaponGrip: npc.weaponId === 'rifle' ? 'rifle' : 'pistol',
          muzzleFlash: npc.muzzleTimer > 0
        });
        continue;
      }

      // 4b. Banhistas nas cadeiras de sol, Vôlei de Praia e Roda de Altinha!
      if (npc.activity === 'sunbathe' || npc.activity === 'volleyball' || npc.activity === 'altinha') {
        if (npc.panicTimer <= 0) {
          npc.mesh.root.position.set(npc.x, npc.activity === 'sunbathe' ? 0.24 : 0, npc.z);
          npc.mesh.root.rotation.y = npc.yaw;
          npc.mesh.animate(step, 0, false, false, { activity: npc.activity });
          continue;
        }
        // Se houver tiroteio perto, levantam e correm!
        npc.mesh.root.position.y = 0;
      }

      const spd = npc.panicTimer > 0 ? 5.2 : 1.45;
      if (npc.panicTimer > 0) npc.panicTimer -= step;
      const nx = npc.x + Math.sin(npc.yaw) * spd * step;
      const nz = npc.z + Math.cos(npc.yaw) * spd * step;
      const col = resolveBuildingCollisions(nx, nz, 0.55);

      const steppedIntoRoad = isRoadAt(col.x, col.z);
      if (steppedIntoRoad || col.collided || isWaterAt(col.x, col.z) || Math.abs(col.z) > 450) {
        npc.yaw = wrapAngle(npc.yaw + Math.PI);
      } else {
        npc.x = col.x;
        npc.z = col.z;
      }
      npc.mesh.root.position.set(npc.x, 0, npc.z);
      npc.mesh.root.rotation.y = npc.yaw;
      npc.mesh.animate(step, spd, false, false, { activity: 'walk' });
    }

    // 5. Traçantes de tiro
    for (let i = tracers.length - 1; i >= 0; i -= 1) {
      const tr = tracers[i];
      tr.ttl -= step;
      if (tr.ttl <= 0) {
        engine.scene.remove(tr.line);
        tr.geo.dispose();
        tr.mat.dispose();
        tracers.splice(i, 1);
      }
    }

    // 6. Verificação de Missão e Checkpoints
    if (activeMission) {
      if (missionStageIndex < 0) {
        const dStart = Math.hypot(player.x - activeMission.start.x, player.z - activeMission.start.z);
        if (dStart < 9.5) startActiveMission();
      } else {
        if (activeMission.timeLimit) {
          missionTimer -= step;
          missionBanner.querySelector('.vc-mission-box__tag').textContent =
            `EM MISSÃO (${missionStageIndex + 1}/${activeMission.stages.length}) · ⏱ ${Math.max(0, Math.ceil(missionTimer))}s`;
          if (missionTimer <= 0) {
            missionStageIndex = -1;
            showSplash('MISSÃO FALHOU', 'O tempo esgotou! Volte ao marcador para tentar de novo.', '#ff1e56', 2800);
            refreshMissionHud();
          }
        }

        const st = activeMission.stages[missionStageIndex];
        if (st) {
          const dist = Math.hypot(player.x - st.x, player.z - st.z);
          let satisfied = false;
          if (st.type === 'enter-vehicle') {
            satisfied = Boolean(player.inVehicle);
          } else if (st.type === 'rob-vault') {
            if (dist < (st.radius || 5.2) && !player.inVehicle) {
              robBankVault();
              satisfied = true;
            }
          } else if (st.type === 'escape-wanted') {
            satisfied = wanted === 0 || dist < (st.radius || 14);
            if (satisfied && wanted > 0) setWantedLevel(0);
          } else {
            satisfied = dist < (st.radius || 13);
          }

          if (satisfied) {
            if (st.addWanted) setWantedLevel(Math.max(wanted, st.addWanted));
            if (st.clearWanted) setWantedLevel(0);

            missionStageIndex += 1;
            if (missionStageIndex >= activeMission.stages.length) {
              // Missão Concluída!
              const completed = activeMission;
              profile.money += completed.reward;
              profile.stats.missionsPassed += 1;
              if (!profile.completedMissions.includes(completed.id)) {
                profile.completedMissions.push(completed.id);
              }
              saveProfile(profile);
              playMissionFanfare();
              showSplash(
                'MISSÃO CONCLUÍDA',
                `${completed.title} · +$${completed.reward.toLocaleString('pt-BR')} RESPEITO +`,
                '#ffd166',
                3800
              );

              const allDone = MISSIONS.every(m => profile.completedMissions.includes(m.id));
              activeMission = allDone ? null : nextAvailableMission(profile.completedMissions);
              missionStageIndex = -1;
              updateHudPills();
              refreshMissionHud();
            } else {
              uiClick();
              refreshMissionHud();
            }
          }
        }
      }
    }

    // 7. Saúde / Wasted
    hpFill.style.width = `${clamp(Math.round((player.health / player.maxHealth) * 100), 0, 100)}%`;
    armorFill.style.width = `${clamp(Math.round((player.armor / player.maxArmor) * 100), 0, 100)}%`;
    if (player.health <= 0) {
      respawnPlayer(wanted >= 2 ? 'DETIDO · DELEGACIA VCPD' : 'WASTED · HOSPITAL CENTRAL');
    }

    // 8. Bairro atual no HUD
    const district = districtAt(player.x, player.z);
    if (district.id !== lastDistrictId) {
      lastDistrictId = district.id;
      districtBadge.textContent = district.name;
      districtBadge.style.borderColor = district.color;
    }

    // 9. Câmera 3ª pessoa (com vista panorâmica dedicada quando sentado na cabine da Roda-Gigante!)
    const driving = Boolean(player.inVehicle);
    const inDoorAnim = Boolean(player.doorTransition);
    const inFerris = Boolean(player.ferrisRide);
    const speedBoost = driving ? Math.min(4.2, Math.abs(player.inVehicle.speed) * 0.09) : 0;
    const distBack = (inFerris ? 7.2 : driving ? 8.6 : inDoorAnim ? 6.4 : 5.2) + speedBoost;
    const heightUp = (inFerris ? 2.15 : driving ? 3.2 : inDoorAnim ? 2.55 : 2.35) + input.pitchOffset * 4.2 + speedBoost * 0.2;

    const desiredCamX = player.x - Math.sin(camYaw) * distBack;
    const desiredCamZ = player.z - Math.cos(camYaw) * distBack;
    const desiredCamY = Math.max(1.2, (driving ? 0 : player.y) + heightUp);

    const smooth = Math.min(1, step * (driving ? 10 : 14));
    camX += (desiredCamX - camX) * smooth;
    camY += (desiredCamY - camY) * smooth;
    camZ += (desiredCamZ - camZ) * smooth;

    engine.camera.position.set(camX, camY, camZ);
    engine.camera.lookAt(
      player.x + Math.sin(camYaw) * (inFerris ? 4.5 : 3.2),
      (driving ? 1.0 : player.y + (inFerris ? 1.0 : 1.35)),
      player.z + Math.cos(camYaw) * (inFerris ? 4.5 : 3.2)
    );

    // 10. Atmosfera (Céu rosa fim de tarde / Sol / Lua / Postes acesos à noite!) e Minimapa
    engine.updateAtmosphere(gameHour, player.x, player.z, step);
    const nightFactor = (gameHour >= 19.2 || gameHour < 5.3)
      ? 1
      : (gameHour >= 17.5 && gameHour < 19.2)
        ? ((gameHour - 17.5) / 1.7)
        : (gameHour >= 5.3 && gameHour < 6.4)
          ? (1 - (gameHour - 5.3) / 1.1)
          : 0;
    city.tickCity(elapsed, { nightFactor, focusX: player.x, focusZ: player.z });

    updateVehicleLoop({
      inVehicle: driving,
      speed: driving ? player.inVehicle.speed : 0,
      maxSpeed: driving ? player.inVehicle.spec.maxSpeed : 40,
      isBike: Boolean(driving && player.inVehicle.spec.isBike),
      wanted,
      dt: step
    });

    const radarCtx = radarCanvas.getContext('2d');
    if (radarCtx) {
      renderMinimap(radarCtx, {
        width: radarCanvas.width,
        height: radarCanvas.height,
        playerX: player.x,
        playerZ: player.z,
        playerYaw: driving ? player.inVehicle.yaw : camYaw,
        vehicles,
        cops: activeCopsForRadar,
        copFootUnits: activeFootCopsForRadar,
        target: currentBeaconTarget()
      });
    }

    engine.renderer.render(engine.scene, engine.camera);
  }

  // Se o jogador escolheu "DIRIGIR AGORA" na Garagem 3D do Menu Principal, inicia já ao volante!
  if (initialVehicleId) {
    const existing = showroomVehicles.find(v => v.modelId === initialVehicleId);
    if (existing) {
      if (initialVehicleColor) {
        existing.color = initialVehicleColor;
        existing.mesh.setBodyColor(initialVehicleColor);
      }
      player.x = existing.x;
      player.z = existing.z;
      enterSpecificVehicle(existing);
    } else {
      summonVehicle(initialVehicleId, { color: initialVehicleColor, enterImmediately: true });
    }
  }

  // ---------------- Animation Frame Loop ----------------
  let rafId = 0;
  let lastNow = performance.now();

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = (now - lastNow) / 1000;
    lastNow = now;
    tick(dt);
  }

  window.addEventListener('resize', engine.resize);
  rafId = requestAnimationFrame(frame);

  function dispose() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', engine.resize);
    stopVehicleLoop();
    setRadioStation('off');
    controls.dispose();
    engine.dispose();
    worldRoot.remove();
    if (window.__viceGame === api) delete window.__viceGame;
  }

  const api = {
    player,
    vehicles,
    containerCorvette,
    showroomVehicles,
    copCars,
    npcs,
    city,
    tick,
    toggleVehicle,
    summonVehicle,
    fireWeapon,
    setWantedLevel,
    surrenderToPolice,
    robBankVault,
    boardFerrisWheel,
    cycleRadio,
    cycleWeapon,
    getWanted: () => wanted,
    getFootprintCount: () => city.getFootprintCount(),
    getActiveMission: () => activeMission,
    getMissionStage: () => missionStageIndex,
    setPaused: v => { paused = Boolean(v); },
    dispose
  };

  if (typeof window !== 'undefined') {
    window.__viceGame = api;
  }

  return api;
}
