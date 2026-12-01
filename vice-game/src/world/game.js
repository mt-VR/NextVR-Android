// Mundo aberto 3D de Vice Leonida (GTA VI Mobile):
// - Locomoção a pé + pulo + mira + tiro com projéteis traçantes
// - Física de direção com aceleração, freio/ré, derrapagem (drift), dano e Oficinas Customs
// - Tráfego urbano inteligente nas avenidas e ruas
// - Pedestres nas calçadas e praia
// - Sistema Policial VCPD de 1 a 5 estrelas (viaturas com giroflex e policiais táticos)
// - Sistema de Missões de Campanha + entregas rápidas e corridas
// - Exposição em `window.__viceGame` para inspeção e suíte de testes automatizados

import { THREE, createEngine } from './engine.js';
import { buildCityScene } from './city-mesh.js';
import { createCharacterMesh, createVehicleMesh } from './entities.js';
import { preloadAllViceModels } from './glb-loader.js';
import { createTouchAndKeyControls } from './controls.js';
import { drawRadarMinimap, drawFullCityMap } from './minimap.js';
import {
  AVENUES_X,
  STREETS_Z,
  POINTS_OF_INTEREST,
  districtAt,
  isWaterAt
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
  const radarCanvas = el('canvas', { class: 'vc-radar__canvas', width: 170, height: 170 });

  const districtBadge = el('div', { class: 'vc-district', text: 'Ocean Drive · Vice Beach' });
  const wantedStarsNodes = Array.from({ length: 5 }, () => el('span', { class: 'vc-star', text: '★' }));
  const wantedRow = el('div', { class: 'vc-wanted', 'aria-label': 'Nível de procurado' }, ...wantedStarsNodes);

  const moneyLabel = el('div', { class: 'vc-money', text: `$${profile.money.toLocaleString('pt-BR')}` });
  const clockLabel = el('div', { class: 'vc-clock', text: '17:30' });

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
  const charBtn = el('button', {
    type: 'button',
    class: 'vc-pill vc-pill--char',
    title: 'Alternar Lucia / Jason (C)'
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
    el('div', { class: 'vc-hud-tr__pills' }, charBtn, weaponBtn, radioBtn, garageBtn, mapBtn, pauseBtn)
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
    inVehicle: null,
    onGround: true
  };

  let gameHour = profile.settings.timeMode === 'night' ? 22.0
    : profile.settings.timeMode === 'day' ? 12.5
      : 17.35; // Pôr do sol icônico de Leonida

  let wanted = 0;
  let wantedDecayTimer = 0;
  let paused = false;
  let elapsed = 0;
  let garageCooldown = 0;

  // Câmera suave em 3ª pessoa
  let camYaw = Math.PI;
  let camX = player.x;
  let camY = 4;
  let camZ = player.z - 8;

  // ---------------- Veículos Estacionados + Tráfego ----------------
  const vehicles = [];

  function spawnVehicle({ modelId, x, z, yaw = 0, color = null, aiTraffic = false, isCopUnit = false }) {
    const spec = getVehicleModel(modelId);
    const chosenColor = color || spec.colors[Math.floor(Math.random() * spec.colors.length)];
    const meshObj = createVehicleMesh(modelId, chosenColor);
    meshObj.root.position.set(x, 0, z);
    meshObj.root.rotation.y = yaw;
    engine.scene.add(meshObj.root);

    const v = {
      id: `veh-${vehicles.length + 1}`,
      modelId,
      spec,
      color: chosenColor,
      mesh: meshObj,
      x,
      z,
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

  // Showroom completo de todos os 7 veículos .GLB estacionados logo em frente ao jogador na Ocean Drive!
  const showroomVehicles = [
    spawnVehicle({ modelId: 'cheetah-vice', x: 294, z: 26, yaw: -0.22, color: '#ff2a85' }),
    spawnVehicle({ modelId: 'pcj-moto', x: 286.5, z: 31, yaw: 0.35, color: '#ff2a85' }),
    spawnVehicle({ modelId: 'banshee-cabrio', x: 294, z: 36, yaw: -0.18, color: '#00e5ff' }),
    spawnVehicle({ modelId: 'sabre-muscle', x: 294, z: 46, yaw: -0.15, color: '#ff5400' }),
    spawnVehicle({ modelId: 'vcpd-cruiser', x: 294, z: 16, yaw: 0.18, color: '#1b4332' }),
    spawnVehicle({ modelId: 'vice-taxi', x: 294, z: 6, yaw: 0.22, color: '#ffd166' }),
    spawnVehicle({ modelId: 'cavalcade-suv', x: 306, z: 30, yaw: Math.PI, color: '#f1faee' })
  ];

  // Carros adicionais estacionados nos pontos icônicos da cidade (Clube, Banco e Concessionária)
  spawnVehicle({ modelId: 'sabre-muscle', x: 164, z: -185, yaw: Math.PI, color: '#ff5400' });
  spawnVehicle({ modelId: 'cavalcade-suv', x: -234, z: -58, yaw: 0, color: '#1d2d44' });
  spawnVehicle({ modelId: 'cheetah-vice', x: -414, z: 205, yaw: Math.PI * 0.5, color: '#00f5d4' });

  // Tráfego civil circulando pelas avenidas com todos os modelos 3D .GLB
  const trafficPool = ['banshee-cabrio', 'sabre-muscle', 'cavalcade-suv', 'vice-taxi', 'pcj-moto', 'cheetah-vice', 'vcpd-cruiser'];
  for (let i = 0; i < engine.preset.trafficCount; i += 1) {
    const av = AVENUES_X[i % AVENUES_X.length];
    const dir = i % 2 === 0 ? 1 : -1;
    const laneOffset = dir > 0 ? 4.2 : -4.2;
    const zPos = -400 + ((i * 67) % 800);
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

  function spawnNpc({ x, z, isPolice = false }) {
    const charMesh = createCharacterMesh({
      topColor: pedTopColors[npcs.length % pedTopColors.length],
      bottomColor: pedBotColors[npcs.length % pedBotColors.length],
      skinColor: skinPalette[npcs.length % skinPalette.length],
      isPolice,
      hasWeapon: isPolice
    });
    charMesh.root.position.set(x, 0, z);
    engine.scene.add(charMesh.root);

    const npc = {
      mesh: charMesh,
      x,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp: isPolice ? 90 : 50,
      alive: true,
      isPolice,
      panicTimer: 0,
      shootTimer: 0.8 + Math.random() * 0.8,
      respawnTimer: 0
    };
    npcs.push(npc);
    return npc;
  }

  // Pedestres .GLB (Citizen Pack) caminhando já na calçada de Ocean Drive ao redor do spawn!
  const oceanPromenadeSpots = [
    [280, 18], [283, 38], [288, 12], [312, 22], [314, 34], [312, 46], [279, 48], [315, 10]
  ];
  for (const [px, pz] of oceanPromenadeSpots) {
    spawnNpc({ x: px, z: pz, isPolice: false });
  }

  for (let i = 0; i < engine.preset.pedCount; i += 1) {
    const onBoardwalk = i % 3 === 0;
    const x = onBoardwalk ? (322 + (i % 5) * 3.5) : (AVENUES_X[i % AVENUES_X.length] + (i % 2 ? 11.2 : -11.2));
    const z = -380 + ((i * 53) % 760);
    spawnNpc({ x, z, isPolice: false });
  }

  // Unidades policiais dedicadas (ativadas conforme estrelas de procurado)
  const copCars = [];
  for (let i = 0; i < 4; i += 1) {
    const cv = spawnVehicle({
      modelId: 'vcpd-cruiser',
      x: -90 + i * 6,
      z: -230 - i * 10,
      yaw: 0,
      isCopUnit: true
    });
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
    wanted = clamp(Math.round(level), 0, 5);
    wantedDecayTimer = 0;
    if (wanted > profile.stats.maxWantedSurvived) {
      profile.stats.maxWantedSurvived = wanted;
    }
    wantedStarsNodes.forEach((node, idx) => {
      node.classList.toggle('is-active', idx < wanted);
    });
    if (wanted > 0 && prev === 0) {
      toast?.('Polícia VCPD alertada! Fuja ou entre numa Oficina Neon Customs.');
    }
    // Posiciona viaturas ativas nas redondezas quando estrelas sobem
    const activeUnits = Math.min(copCars.length, wanted);
    for (let i = 0; i < copCars.length; i += 1) {
      const cc = copCars[i];
      if (i < activeUnits) {
        if (!cc.mesh.root.visible) {
          const angle = Math.random() * Math.PI * 2;
          cc.x = clamp(player.x + Math.cos(angle) * 78, -440, 320);
          cc.z = clamp(player.z + Math.sin(angle) * 78, -430, 420);
          cc.hp = cc.maxHp;
          cc.speed = 18;
          cc.mesh.root.visible = true;
        }
      } else if (!cc.isPlayerDriving) {
        cc.mesh.root.visible = false;
      }
    }
  }

  // ---------------- Armas, Personagens e Rádio ----------------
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
    charBtn.textContent = protagonist.name.split(' ')[0].toUpperCase();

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

  function switchProtagonist() {
    const nextId = protagonist.id === 'lucia' ? 'jason' : 'lucia';
    protagonist = getCharacter(nextId);
    profile.characterId = nextId;
    player.maxHealth = protagonist.maxHealth;
    player.health = Math.min(player.maxHealth, player.health + 20);
    playerMesh.setColors({
      top: protagonist.outfitTop,
      bottom: protagonist.outfitBottom,
      skin: protagonist.skin,
      hair: protagonist.hair
    });
    saveProfile(profile);
    uiClick();
    toast?.(`Protagonista ativo: ${protagonist.name}`);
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

  // ---------------- Entrar / Sair de Veículos ----------------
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

  function toggleVehicle() {
    if (paused) return;
    if (player.inVehicle) {
      const v = player.inVehicle;
      v.isPlayerDriving = false;
      // Sai ao lado da porta do motorista
      const sideX = v.x + Math.cos(v.yaw) * (v.spec.width * 0.9 + 0.9);
      const sideZ = v.z - Math.sin(v.yaw) * (v.spec.width * 0.9 + 0.9);
      player.x = sideX;
      player.z = sideZ;
      player.y = 0;
      player.yaw = v.yaw;
      player.inVehicle = null;
      playerMesh.root.visible = true;
      controls.setDrivingMode(false);
      speedoBox.setAttribute('hidden', 'hidden');
      carHpWrap.setAttribute('hidden', 'hidden');
      crosshair.style.display = '';
      setRadioStation('off');
      uiClick();
      updateHudPills();
      return;
    }

    const candidate = nearestEnterableVehicle(6.5);
    if (!candidate) {
      toast?.('Aproxime-se de um carro ou moto para entrar.');
      return;
    }

    // Se roubou viatura da polícia ou carro em movimento, pode atrair atenção da VCPD
    if (candidate.isCopUnit && wanted < 2) {
      setWantedLevel(2);
    } else if (candidate.aiTraffic) {
      profile.stats.carsStolen += 1;
      candidate.aiTraffic = false;
      if (Math.random() < 0.35 && wanted === 0) setWantedLevel(1);
    }

    player.inVehicle = candidate;
    candidate.isPlayerDriving = true;
    playerMesh.root.visible = false;
    camYaw = candidate.yaw;
    controls.setDrivingMode(true);
    speedoBox.removeAttribute('hidden');
    carHpWrap.removeAttribute('hidden');
    speedoBox.querySelector('.vc-speedo__car').textContent = candidate.spec.name;
    crosshair.style.display = 'none';
    setRadioStation(profile.radioStation);
    uiClick();
    toast?.(`Dirigindo: ${candidate.spec.name}`);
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

  // ---------------- Colisão com Prédios ----------------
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
      const fullMapCanvas = el('canvas', { class: 'vc-fullmap', width: 460, height: 340 });
      const legend = el('div', { class: 'vc-map-legend' },
        el('h3', { text: 'GPS Vice Leonida' }),
        el('p', { text: `Posição atual: ${districtAt(activeX, activeZ).name}` }),
        ...POINTS_OF_INTEREST.slice(0, 6).map(poi => el('button', {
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
        drawFullCityMap(fullMapCanvas, {
          playerX: activeX,
          playerZ: activeZ,
          target: currentBeaconTarget()
        });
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
            text: `HORÁRIO: ${profile.settings.timeMode.toUpperCase()} (ALTERNAR)`,
            onclick: () => {
              const modes = ['dynamic', 'sunset', 'night', 'day'];
              const next = modes[(modes.indexOf(profile.settings.timeMode) + 1) % modes.length];
              profile.settings.timeMode = next;
              if (next === 'sunset') gameHour = 17.6;
              else if (next === 'night') gameHour = 22.5;
              else if (next === 'day') gameHour = 12.5;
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
    }
    player.inVehicle = candidate;
    candidate.isPlayerDriving = true;
    playerMesh.root.visible = false;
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

  // Liga cliques dos botões de topo do HUD
  weaponBtn.addEventListener('click', cycleWeapon);
  charBtn.addEventListener('click', switchProtagonist);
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
      if (action === 'toggle-vehicle') toggleVehicle();
      else if (action === 'cycle-radio') cycleRadio();
      else if (action === 'cycle-weapon') cycleWeapon();
      else if (action === 'switch-character') switchProtagonist();
      else if (action === 'open-garage') openOverlay('garage3d');
      else if (action === 'open-map') openOverlay('map');
      else if (action === 'pause') {
        if (paused) closeOverlay();
        else openOverlay('pause');
      } else if (action === 'horn') {
        if (player.inVehicle) playHorn(player.inVehicle.spec.isPolice);
      } else if (action === 'jump') {
        if (!player.inVehicle && player.onGround) {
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
    if (player.inVehicle) toggleVehicle();
    const poi = reason.includes('DETIDO')
      ? POINTS_OF_INTEREST.find(p => p.kind === 'police')
      : POINTS_OF_INTEREST.find(p => p.kind === 'hospital');

    player.x = (poi ? poi.x : 40) + 8;
    player.z = poi ? poi.z : 210;
    player.y = 0;
    player.health = player.maxHealth;
    player.armor = Math.max(25, player.armor);
    const fee = Math.min(profile.money, 250);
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

  function tick(dt) {
    if (paused) return;
    const step = Math.min(0.05, Math.max(0.001, dt));
    elapsed += step;
    if (garageCooldown > 0) garageCooldown -= step;
    if (player.fireCooldown > 0) player.fireCooldown -= step;

    // Relógio de Vice Leonida
    if (profile.settings.timeMode === 'dynamic') {
      gameHour = (gameHour + step * 0.14) % 24;
    }
    const hh = String(Math.floor(gameHour)).padStart(2, '0');
    const mm = String(Math.floor((gameHour % 1) * 60)).padStart(2, '0');
    clockLabel.textContent = `${hh}:${mm}`;

    const input = controls.sampleInput();
    camYaw = wrapAngle(camYaw + input.yawDelta);

    // 1. Movimento do Jogador (A Pé ou Dirigindo)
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
      v.yaw = wrapAngle(v.yaw - input.moveX * spec.turnRate * driftBoost * speedFactor * revSign * step);

      const moveDist = v.speed * step;
      const nextX = v.x + Math.sin(v.yaw) * moveDist;
      const nextZ = v.z + Math.cos(v.yaw) * moveDist;

      const col = resolveBuildingCollisions(nextX, nextZ, spec.width * 0.58);
      if (col.collided) {
        const impact = Math.abs(v.speed);
        if (impact > 11) v.hp = Math.max(0, v.hp - impact * 0.85);
        v.speed *= -0.28;
      }
      v.x = clamp(col.x, -545, 452);
      v.z = clamp(col.z, -505, 505);

      // Evita afundar no mar/canal fora das pontes
      if (isWaterAt(v.x, v.z)) {
        v.speed *= -0.4;
        v.x -= Math.sin(v.yaw) * 2.2;
        v.z -= Math.cos(v.yaw) * 2.2;
      }

      profile.stats.distanceDrivenMeters += Math.abs(moveDist);

      v.mesh.root.position.set(v.x, 0, v.z);
      v.mesh.root.rotation.y = v.yaw;
      v.mesh.updateVisuals(step, v.speed, elapsed, spec.isPolice && wanted > 0, v.hp / v.maxHp);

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
        toggleVehicle();
        toast?.('O motor fundiu! Você saltou do veículo a tempo.');
      }
    } else {
      // A Pé
      const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
      const baseSpeed = (input.sprint ? 8.8 : 5.2) * protagonist.speedBonus;
      let actualSpeed = 0;

      if (mag > 0.05) {
        const localAngle = Math.atan2(-input.moveX, input.moveY);
        const worldAngle = wrapAngle(camYaw + localAngle);
        player.yaw = worldAngle;
        actualSpeed = baseSpeed * mag;
        const nx = player.x + Math.sin(worldAngle) * actualSpeed * step;
        const nz = player.z + Math.cos(worldAngle) * actualSpeed * step;
        const col = resolveBuildingCollisions(nx, nz, 0.52);
        if (!isWaterAt(col.x, col.z)) {
          player.x = clamp(col.x, -545, 452);
          player.z = clamp(col.z, -505, 505);
        }
      }

      // Gravidade e pulo
      if (!player.onGround || player.y > 0) {
        player.y += player.vy * step;
        player.vy -= 18.5 * step;
        if (player.y <= 0) {
          player.y = 0;
          player.vy = 0;
          player.onGround = true;
        }
      }

      if (input.firing) fireWeapon();

      const w = currentWeapon();
      playerMesh.root.position.set(player.x, player.y, player.z);
      playerMesh.root.rotation.y = player.yaw;
      playerMesh.animate(step, actualSpeed, input.firing || player.fireCooldown > 0, w.id !== 'fist');

      const nearCar = nearestEnterableVehicle(6.5);
      controls.setCarButtonPrompt(nearCar ? `ENTRAR (${nearCar.spec.name.split(' ')[0].toUpperCase()})` : 'ENTRAR');
    }

    // 2. Tráfego Civil Inteligente
    for (const v of vehicles) {
      if (v.isPlayerDriving || !v.aiTraffic || !v.mesh.root.visible) continue;
      // Reduz velocidade se o jogador estiver bem na frente
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const forwardDot = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw);
      const sideDist = Math.abs(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw));
      const blocked = forwardDot > 0 && forwardDot < 13 && sideDist < 3.5;

      const targetSpd = blocked ? 0 : 14.5;
      v.speed += (targetSpd - v.speed) * Math.min(1, step * 3.0);
      v.x += Math.sin(v.yaw) * v.speed * step;
      v.z += Math.cos(v.yaw) * v.speed * step;

      // Retorno nos limites das avenidas
      if (v.z > 445) { v.z = -445; }
      else if (v.z < -445) { v.z = 445; }

      // Colisão carro-a-carro com o veículo do jogador
      if (player.inVehicle) {
        const pv = player.inVehicle;
        const dist = Math.hypot(pv.x - v.x, pv.z - v.z);
        if (dist < 3.6) {
          const pushX = (pv.x - v.x) / Math.max(0.1, dist);
          const pushZ = (pv.z - v.z) / Math.max(0.1, dist);
          pv.x += pushX * 0.65;
          pv.z += pushZ * 0.65;
          v.x -= pushX * 0.65;
          v.z -= pushZ * 0.65;
          pv.speed *= 0.72;
        }
      }

      v.mesh.root.position.set(v.x, 0, v.z);
      v.mesh.root.rotation.y = v.yaw;
      v.mesh.updateVisuals(step, v.speed, elapsed, false, v.hp / v.maxHp);
    }

    // 3. Perseguição Policial VCPD (Viaturas)
    const activeCopsForRadar = [];
    if (wanted > 0) {
      let seenByCop = false;
      for (const cc of copCars) {
        if (!cc.mesh.root.visible || cc.isPlayerDriving || cc.hp <= 0) continue;
        activeCopsForRadar.push(cc);
        const dx = player.x - cc.x;
        const dz = player.z - cc.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 95) seenByCop = true;

        if (dist > 175) {
          // Reposiciona mais perto para manter perseguição emocionante
          const ang = Math.random() * Math.PI * 2;
          cc.x = clamp(player.x + Math.cos(ang) * 90, -430, 320);
          cc.z = clamp(player.z + Math.sin(ang) * 90, -420, 420);
        }

        const desiredYaw = Math.atan2(dx, dz);
        const diff = wrapAngle(desiredYaw - cc.yaw);
        cc.yaw = wrapAngle(cc.yaw + clamp(diff, -2.2 * step, 2.2 * step));
        const targetSpeed = dist > 9 ? (21 + wanted * 3.2) : 6;
        cc.speed += (targetSpeed - cc.speed) * Math.min(1, step * 2.5);

        const nx = cc.x + Math.sin(cc.yaw) * cc.speed * step;
        const nz = cc.z + Math.cos(cc.yaw) * cc.speed * step;
        const col = resolveBuildingCollisions(nx, nz, 1.2);
        if (col.collided) cc.yaw = wrapAngle(cc.yaw + 0.9);
        cc.x = col.x;
        cc.z = col.z;

        // Colisão tática contra o jogador
        if (dist < 3.8) {
          if (player.inVehicle) {
            player.inVehicle.hp = Math.max(0, player.inVehicle.hp - 14 * step);
            player.inVehicle.speed *= 0.92;
          } else {
            const dmg = (8 + wanted * 2.5) * step;
            if (player.armor > 0) player.armor = Math.max(0, player.armor - dmg);
            else player.health -= dmg;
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

    // 4. Pedestres Civis
    for (const npc of npcs) {
      if (!npc.alive) {
        npc.respawnTimer -= step;
        if (npc.respawnTimer <= 0) {
          npc.alive = true;
          npc.hp = 50;
          npc.mesh.root.rotation.x = 0;
          npc.mesh.root.position.y = 0;
          npc.z = clamp(player.z + (Math.random() > 0.5 ? 85 : -85), -410, 410);
        }
        continue;
      }

      // Atropelamento caso o jogador bata em alta velocidade
      if (player.inVehicle && Math.abs(player.inVehicle.speed) > 9) {
        const dCar = Math.hypot(npc.x - player.inVehicle.x, npc.z - player.inVehicle.z);
        if (dCar < 2.1) {
          npc.alive = false;
          npc.respawnTimer = 14;
          npc.mesh.root.rotation.x = -Math.PI / 2;
          npc.mesh.root.position.y = 0.2;
          if (wanted < 1) setWantedLevel(1);
          continue;
        }
      }

      const spd = npc.panicTimer > 0 ? 5.2 : 1.45;
      if (npc.panicTimer > 0) npc.panicTimer -= step;
      const nx = npc.x + Math.sin(npc.yaw) * spd * step;
      const nz = npc.z + Math.cos(npc.yaw) * spd * step;
      if (isWaterAt(nx, nz) || Math.abs(nz) > 440) {
        npc.yaw = wrapAngle(npc.yaw + Math.PI * 0.85);
      } else {
        npc.x = nx;
        npc.z = nz;
      }
      npc.mesh.root.position.set(npc.x, 0, npc.z);
      npc.mesh.root.rotation.y = npc.yaw;
      npc.mesh.animate(step, spd, false, false);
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

    // 9. Câmera 3ª pessoa (mais afastada e baixa em alta velocidade no carro)
    const driving = Boolean(player.inVehicle);
    const speedBoost = driving ? Math.min(4.2, Math.abs(player.inVehicle.speed) * 0.09) : 0;
    const distBack = (driving ? 8.6 : 5.2) + speedBoost;
    const heightUp = (driving ? 3.2 : 2.35) + input.pitchOffset * 4.2 + speedBoost * 0.2;

    const desiredCamX = player.x - Math.sin(camYaw) * distBack;
    const desiredCamZ = player.z - Math.cos(camYaw) * distBack;
    const desiredCamY = Math.max(1.2, (driving ? 0 : player.y) + heightUp);

    const smooth = Math.min(1, step * (driving ? 10 : 14));
    camX += (desiredCamX - camX) * smooth;
    camY += (desiredCamY - camY) * smooth;
    camZ += (desiredCamZ - camZ) * smooth;

    engine.camera.position.set(camX, camY, camZ);
    engine.camera.lookAt(
      player.x + Math.sin(camYaw) * 3.2,
      (driving ? 1.0 : player.y + 1.35),
      player.z + Math.cos(camYaw) * 3.2
    );

    // 10. Atmosfera, Áudio e Minimapa
    engine.updateAtmosphere(gameHour, player.x, player.z);
    city.tickCity(elapsed);
    updateVehicleLoop({
      inVehicle: driving,
      speed: driving ? player.inVehicle.speed : 0,
      maxSpeed: driving ? player.inVehicle.spec.maxSpeed : 40,
      isBike: Boolean(driving && player.inVehicle.spec.isBike),
      wanted,
      dt: step
    });

    drawRadarMinimap(radarCanvas, {
      playerX: player.x,
      playerZ: player.z,
      playerYaw: driving ? player.inVehicle.yaw : camYaw,
      vehicles,
      cops: activeCopsForRadar,
      target: currentBeaconTarget(),
      wanted
    });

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
    showroomVehicles,
    copCars,
    npcs,
    tick,
    toggleVehicle,
    summonVehicle,
    fireWeapon,
    setWantedLevel,
    switchProtagonist,
    cycleRadio,
    cycleWeapon,
    getWanted: () => wanted,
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
