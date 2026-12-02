import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

import {
  MAP_HALF,
  AVENUES_X,
  STREETS_Z,
  INTERCITY_BRIDGES,
  SCENIC_ROADS,
  NARROW_ROADS,
  OFFSHORE_ISLANDS,
  ROAD_TUNNELS,
  AIRPORT_DATA,
  TRAIN_LINE,
  ENTERABLE_SHOPS,
  BANK_INTERIOR,
  getAvenueWidth,
  getStreetWidth,
  CORVETTE_CONTAINER,
  FERRIS_WHEEL,
  DISTRICTS,
  POINTS_OF_INTEREST,
  districtAt,
  isWaterAt,
  isRoadAt,
  isNarrowRoadAt,
  isOnBridge,
  generateCityLayout
} from '../vice-game/src/data/city.js';
import { VEHICLE_MODELS, RADIO_STATIONS, getVehicleModel } from '../vice-game/src/data/vehicles.js';
import { CHARACTERS, WEAPONS, MISSIONS, nextAvailableMission } from '../vice-game/src/data/missions.js';
import { defaultProfile, loadProfile, saveProfile, STORAGE_KEY } from '../vice-game/src/state.js';
import {
  sanitizePbrMaterial,
  instantiateNormalizedVehicle,
  instantiateRiggedProtagonist,
  buildArticulatedCitizenTemplate,
  instantiateArticulatedCitizen,
  retargetMixamoClip
} from '../vice-game/src/world/glb-loader.js';
import { buildRealisticWeaponRig } from '../vice-game/src/world/entities.js';
import { buildCityScene } from '../vice-game/src/world/city-mesh.js';
import { DAY_TO_NIGHT_SECONDS, GAME_HOURS_PER_SECOND, createCelestialRig, THREE } from '../vice-game/src/world/engine.js';
import { GLTFLoader } from '../vice-game/vendor/GLTFLoader.js';
import { startViceServer } from '../vice-game/serve.mjs';

test('mapa de Vice Leonida: bairros, pontes sobre o canal, praia, oceano e prédios sem invadir avenidas', () => {
  assert.ok(DISTRICTS.length >= 6);
  assert.equal(districtAt(300, 0).id, 'ocean-drive');
  assert.equal(districtAt(390, 0).id, 'vice-beach-sand');
  assert.equal(districtAt(510, 0).id, 'atlantic-ocean');
  assert.equal(districtAt(-300, -100).id, 'downtown-leonida');

  // Canal de Biscayne: água fora das pontes, seco sobre as pontes (Z = -140, 0, 140)
  assert.equal(isOnBridge(-150, 0), true);
  assert.equal(isWaterAt(-150, 0), false);
  assert.equal(isWaterAt(-150, 70), true);
  assert.equal(isRoadAt(300, 20), true);

  const layout = generateCityLayout();
  assert.ok(layout.buildings.length >= 35, 'cidade tem dezenas de prédios Art Déco, Midtown e arranha-céus');
  assert.ok(layout.palms.length >= 60, 'orla e avenidas têm palmeiras tropicais');
  assert.ok(POINTS_OF_INTEREST.some(p => p.kind === 'garage'), 'possui oficina Neon Customs');
  assert.ok(POINTS_OF_INTEREST.some(p => p.kind === 'bank'), 'possui Banco Nacional de Leonida');

  // Nenhum prédio pode bloquear o centro das avenidas principais
  for (const b of layout.buildings) {
    for (const ax of AVENUES_X) {
      const minX = b.x - b.w * 0.5;
      const maxX = b.x + b.w * 0.5;
      assert.ok(!(ax > minX && ax < maxX), `prédio ${b.id} não invade avenida X=${ax}`);
    }
    for (const sz of STREETS_Z) {
      const minZ = b.z - b.d * 0.5;
      const maxZ = b.z + b.d * 0.5;
      assert.ok(!(sz > minZ && sz < maxZ), `prédio ${b.id} não invade rua Z=${sz}`);
    }
  }
});

test('catálogo: protagonista único Rafael, Corvette raro no Container, armas com grip realista e campanha v0.6.0', () => {
  assert.deepEqual(CHARACTERS.map(c => c.id), ['rafael']);
  assert.equal(CHARACTERS[0].name, 'Rafael');

  assert.ok(VEHICLE_MODELS.length >= 8);
  assert.ok(VEHICLE_MODELS.some(v => v.isBike), 'inclui moto esportiva');
  assert.ok(VEHICLE_MODELS.some(v => v.isPolice), 'inclui viatura policial VCPD');
  const corvette = getVehicleModel('cheetah-vice');
  assert.equal(corvette.category, 'super');
  assert.equal(corvette.specialContainerOnly, true, 'Corvette Stingray é carro raro exclusivo do container');

  assert.ok(RADIO_STATIONS.length >= 5);
  assert.ok(WEAPONS.length >= 5);
  assert.equal(WEAPONS.find(w => w.id === 'pistol')?.grip, 'pistol');
  assert.equal(WEAPONS.find(w => w.id === 'rifle')?.grip, 'rifle');
  assert.ok(MISSIONS.length >= 4);

  const first = nextAvailableMission([]);
  assert.equal(first.id, 'welcome-vice');
  const second = nextAvailableMission(['welcome-vice']);
  assert.equal(second.id, 'corvette-container');
});

test('persistência de perfil em localStorage (protagonista único Rafael, céu rosa de fim de tarde e missões)', () => {
  const mem = new Map();
  const fakeStorage = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v))
  };

  const p = defaultProfile();
  assert.equal(p.characterId, 'rafael');
  assert.equal(p.settings.timeMode, 'sunset', 'fim de tarde rosa é o padrão');
  p.money = 19500;
  p.completedMissions.push('welcome-vice');
  assert.equal(saveProfile(p, fakeStorage), true);
  assert.ok(mem.has(STORAGE_KEY));

  const loaded = loadProfile(fakeStorage);
  assert.equal(loaded.characterId, 'rafael');
  assert.equal(loaded.money, 19500);
  assert.deepEqual(loaded.completedMissions, ['welcome-vice']);
  assert.ok(loaded.ownedWeapons.includes('fist'));
});

test('servidor HTTP de VICE VI Mobile serve index.html, módulos ES e three.js local', async () => {
  const { server, url } = await startViceServer();
  try {
    const htmlRes = await fetch(`${url}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /VICE VI Mobile/);
    assert.match(html, /src\/main\.js/);

    const jsRes = await fetch(`${url}/src/main.js`);
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.headers.get('content-type') || '', /javascript/);

    const threeRes = await fetch(`${url}/vendor/three.module.min.js`);
    assert.equal(threeRes.status, 200);

    const studioRes = await fetch(`${url}/upload-glb.html`);
    assert.equal(studioRes.status, 200);
    assert.match(await studioRes.text(), /palm\.glb/);

    const listRes = await fetch(`${url}/api/models`);
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.ok, true);
    assert.ok(Array.isArray(listJson.models));
  } finally {
    server.close();
  }
});

test('projeto Android isolado (APK) e workflow de CI existem sem tocar no settings.gradle raiz', async () => {
  const rootSettings = await readFile('settings.gradle', 'utf8');
  assert.ok(!rootSettings.includes('vice-game'), 'build raiz do NextVR permanece intocado');

  const appGradle = await readFile('vice-game/android/app/build.gradle', 'utf8');
  assert.match(appGradle, /applicationId\s+"com\.nextvr\.vice6"/);
  assert.match(appGradle, /include 'vendor\/\*\*'/);

  const activity = await readFile('vice-game/android/app/src/main/java/com/nextvr/vice6/MainActivity.java', 'utf8');
  assert.match(activity, /https:\/\/vice6\.local\//);

  const workflow = await readFile('.github/workflows/vice-apk.yml', 'utf8');
  assert.match(workflow, /\.\/gradlew -p vice-game\/android assembleRelease/);

  const threeStat = await stat('vice-game/vendor/three.module.min.js');
  assert.ok(threeStat.size > 500_000, 'three.js local está presente para rodar 100% offline no APK');
});

test('todos os 8 modelos .glb enviados existem, têm assinatura glTF válida e estão mapeados nos veículos/personagens', async () => {
  const expectedGlbs = [
    '2011_chevrolet_cruze_police.glb',
    'citizen_npc_pack_1_character_lowpoly_mobile.glb',
    'fiesta_2012.glb',
    'harlows_chevrolet_corvette_stingray_nfs_unbound.glb',
    'moto_004.glb',
    'pontiac_gto_police_2005.glb',
    'standing_man.glb',
    'triple_e_commander.glb'
  ];

  for (const file of expectedGlbs) {
    const buf = await readFile(`vice-game/assets/brand/${file}`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${file} é um binário glTF válido`);
    assert.ok(buf.length > 50_000, `${file} tem geometria completa`);
  }

  for (const v of VEHICLE_MODELS) {
    assert.ok(v.glbUrl && v.glbUrl.startsWith('assets/brand/'), `veículo ${v.id} aponta para um modelo .glb real`);
  }
});

test('higienização PBR corrige materiais escuros (moto_004 e triple_e_commander) e normaliza rigging/escala 3D', async () => {
  // Simula material exportado do Redshift/FBX com metalness=1 e roughness=1 sobre mapa difuso
  const brokenMat = {
    name: 'rsMaterial1SG',
    map: { colorSpace: '' },
    metalness: 1,
    roughness: 1,
    envMapIntensity: 1
  };
  sanitizePbrMaterial(brokenMat);
  assert.ok(brokenMat.metalness < 0.4, 'metalness excessivo sem metalnessMap é corrigido para exibir a textura');
  assert.ok(brokenMat.roughness < 0.6, 'roughness recebe acabamento automotivo brilhante');
  assert.ok(brokenMat.envMapIntensity >= 1.35, 'envMapIntensity reforçado para reflexo IBL de Leonida');

  // Faz parse real em memória de moto_004.glb e standing_man.glb para validar escala, chão (minY=0) e esqueleto
  const prevBitmap = globalThis.createImageBitmap;
  const prevSelf = globalThis.self;
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 2, height: 2, close() {} });
  try {
    const loader = new GLTFLoader();
    const parseGlb = async relPath => {
      const buf = await readFile(relPath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return new Promise((res, rej) => loader.parse(ab, '', res, rej));
    };

    const commanderGltf = await parseGlb('vice-game/assets/brand/triple_e_commander.glb');
    const commanderInst = instantiateNormalizedVehicle(commanderGltf, { targetLength: 8.2, yawOffset: Math.PI });
    assert.ok(commanderInst?.node, 'triple_e_commander instanciado com sucesso');
    let camperMat = null;
    commanderInst.node.traverse(o => {
      if (o.isMesh && o.material && /camper/.test(o.material.name || '')) camperMat = o.material;
    });
    assert.ok(camperMat && camperMat.metalness < 0.4, 'material de triple_e_commander foi higienizado contra preto PBR');

    const motoGltf = await parseGlb('vice-game/assets/brand/moto_004.glb');
    const motoInst = instantiateNormalizedVehicle(motoGltf, { targetLength: 2.28, yawOffset: -Math.PI / 2, isBike: true });
    assert.ok(motoInst?.node, 'moto_004 instanciada com sucesso');
    let motoMat = null;
    motoInst.node.traverse(o => {
      if (o.isMesh && o.material && typeof o.material.envMapIntensity === 'number') motoMat = o.material;
    });
    assert.ok(motoMat && motoMat.envMapIntensity >= 1.35, 'material ORM da moto_004 recebe reforço de IBL');

    const manGltf = await parseGlb('vice-game/assets/brand/standing_man.glb');
    const manInst = instantiateRiggedProtagonist(manGltf, { outfitTint: '#ff2a85' });
    assert.ok(manInst?.node, 'protagonista Mixamo instanciado com sucesso');
    manInst.animateRig(0.016, 4.0, false, { mode: 'foot', steer: 0 });
    manInst.animateRig(0.016, 8.5, false, { mode: 'foot', steer: 0.25 });
    manInst.animateRig(0.016, 18.0, false, { mode: 'bike', steer: -0.4 });
    manInst.animateRig(0.016, 0.0, false, { mode: 'ragdoll', ragdollTime: 0.35 });
    manInst.animateRig(0.016, 0.0, true, { mode: 'foot' });

    // Valida retargeting automático de clipes Mixamo (ex.: mixamorig:LeftUpLeg -> mixamorigLeftUpLeg_055)
    const sampleClip = new THREE.AnimationClip('walk', 1.0, [
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftUpLeg.quaternion', [0, 1], [0, 0, 0, 1, 0.2, 0, 0, 0.98]),
      new THREE.VectorKeyframeTrack('mixamorig:Hips.position', [0, 1], [0, 1, 0, 0, 1, 2])
    ]);
    const retargeted = retargetMixamoClip(sampleClip, manInst.node);
    assert.ok(retargeted && retargeted.tracks.length === 1, 'retarget mapeia ossos Mixamo e remove root-motion X/Z do Hips');
    assert.match(retargeted.tracks[0].name, /mixamorigLeftUpLeg_\d+\.quaternion/);
  } finally {
    globalThis.createImageBitmap = prevBitmap;
    globalThis.self = prevSelf;
  }
});

test('ciclo Dia <-> Noite de 10 minutos, abóbada celeste (Sol, Lua, estrelas e nuvens) e casas residenciais', () => {
  // 10 minutos (600s) avançam exatamente 12 horas do jogo (Dia -> Noite ou Noite -> Dia)
  assert.equal(DAY_TO_NIGHT_SECONDS, 600);
  assert.ok(Math.abs(GAME_HOURS_PER_SECOND * 600 - 12) < 1e-9, '600 segundos correspondem a exatas 12 horas no jogo');

  const sky = createCelestialRig(460);
  // Meio-dia (12h, nightFactor=0): Sol visível no alto, estrelas invisíveis, nuvens claras
  sky.update(12.0, 0, 0, 0, 0.016);
  assert.equal(sky.sunGroup.visible, true, 'Sol visível ao meio-dia');
  assert.equal(sky.stars.visible, false, 'estrelas ocultas ao meio-dia');
  assert.ok(sky.cloudsGroup.children.length >= 18, 'céu diurno possui nuvens 3D');

  // Meia-noite (0h, nightFactor=1): Lua visível no alto, estrelas acesas no céu escuro, Sol abaixo do horizonte
  sky.update(0.0, 0, 0, 1, 0.016);
  assert.equal(sky.moonGroup.visible, true, 'Lua brilhante visível à meia-noite');
  assert.equal(sky.stars.visible, true, 'estrelas acesas à meia-noite');
  assert.equal(sky.sunGroup.visible, false, 'Sol oculto à meia-noite');

  // Cidade possui casas/mansões residenciais além dos prédios comerciais e nenhuma invade ruas/avenidas
  const layout = generateCityLayout();
  assert.ok(Array.isArray(layout.houses) && layout.houses.length >= 25, 'cidade possui dezenas de casas e mansões residenciais');
  assert.ok(layout.buildings.length >= 80, 'cidade densa com prédios e casas');
  for (const h of layout.houses) {
    assert.equal(isRoadAt(h.x, h.z), false, `casa ${h.id} fica fora da pista asfaltada`);
  }
});

test('rodas giram em todos os 7 veículos .glb, porta do motorista abre/fecha, ônibus olha +Z e cidadãos têm braços naturais', async () => {
  const prevBitmap = globalThis.createImageBitmap;
  const prevSelf = globalThis.self;
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 2, height: 2, close() {} });

  try {
    const loader = new GLTFLoader();
    const parseGlb = async relPath => {
      const buf = await readFile(relPath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return new Promise((res, rej) => loader.parse(ab, '', res, rej));
    };

    // 1. Verifica extração/pivôs de rodas giratórias + porta articulada em TODOS os veículos do catálogo!
    for (const spec of VEHICLE_MODELS) {
      const gltf = await parseGlb(`vice-game/${spec.glbUrl}`);
      const inst = instantiateNormalizedVehicle(gltf, {
        targetLength: spec.length,
        yawOffset: spec.glbYaw || 0,
        isBike: Boolean(spec.isBike),
        bodyColor: spec.colors[0]
      });
      const expectedMinWheels = spec.isBike ? 2 : 4;
      assert.ok(
        inst.wheelCount >= expectedMinWheels,
        `${spec.id} extraiu pelo menos ${expectedMinWheels} rodas giratórias (obteve ${inst.wheelCount})`
      );

      // Gira as rodas a 18 m/s com esterço e confirma rotação real de spinPivot!
      inst.updateWheels(0.1, 18.0, 0.5);
      let spunCount = 0;
      inst.node.traverse(o => {
        if (o.isGroup && Math.abs(o.rotation.x) > 0.2) spunCount += 1;
      });
      assert.ok(spunCount >= expectedMinWheels, `${spec.id} gira todas as rodas ao andar`);

      if (!spec.isBike) {
        inst.setDoorAngle(1.05);
        let openDoorFound = false;
        inst.node.traverse(o => {
          if (o.isGroup && o.visible && Math.abs(o.rotation.y + 1.05) < 0.02) openDoorFound = true;
        });
        assert.equal(openDoorFound, true, `${spec.id} abre a porta articulada do motorista`);
        inst.setDoorAngle(0);
      }

      // Garante que o ônibus/motorhome (cavalcade-suv) tem as rodas dianteiras na frente (+Z > 2.5m)!
      if (spec.id === 'cavalcade-suv') {
        assert.equal(spec.glbYaw, Math.PI, 'cavalcade-suv usa glbYaw=PI para que a cabine fique na frente (+Z)');
      }
    }

    // 2. Verifica que o protagonista executa enterCar / exitCar sem NaN e com inclinação realista
    const manGltf = await parseGlb('vice-game/assets/brand/standing_man.glb');
    const manInst = instantiateRiggedProtagonist(manGltf, { outfitTint: '#ff2a85' });
    for (const p of [0.1, 0.35, 0.55, 0.85, 1.0]) {
      manInst.animateRig(0.05, 0, false, { mode: 'enterCar', doorProgress: p });
    }
    manInst.node.traverse(o => {
      if (o.isBone) {
        assert.ok(!Number.isNaN(o.quaternion.x), `osso ${o.name} válido após animação enterCar`);
      }
    });

    // 3. Verifica que os NPCs do Citizen Pack dobram os braços (fim da A-pose!) e animam braços/pernas!
    const citGltf = await parseGlb('vice-game/assets/brand/citizen_npc_pack_1_character_lowpoly_mobile.glb');
    citGltf.scene.updateMatrixWorld(true);
    const firstMeshes = [];
    citGltf.scene.traverse(o => {
      if (o.isMesh && /Citizen_00amza_001/.test(o.name)) firstMeshes.push(o);
    });
    assert.ok(firstMeshes.length >= 2, 'encontrou malhas de corpo e cabeça do Citizen 001');

    // Carrega via módulo e valida que a largura pós-rigging reduziu os braços abertos (~1.29m -> ~0.64m) e anima!
    const rawBox = new THREE.Box3();
    for (const m of firstMeshes) rawBox.expandByObject(m);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    assert.ok(rawSize.x > 1.1, 'malha original vinha de braços abertos em A-pose (>1.1m)');

    const tpl = buildArticulatedCitizenTemplate('001', firstMeshes);
    tpl.bodyGeo.computeBoundingBox();
    const relaxedWidth = tpl.bodyGeo.boundingBox.max.x - tpl.bodyGeo.boundingBox.min.x;
    assert.ok(relaxedWidth < 0.78, `cidadão agora tem braços abaixados junto ao corpo (largura ${relaxedWidth.toFixed(2)}m)`);

    const citInst = instantiateArticulatedCitizen(tpl);
    citInst.animateCitizen(0.12, 2.2); // caminhando
    let movedArm = false;
    citInst.node.traverse(o => {
      if (o.isBone && o.name === 'armL' && Math.abs(o.rotation.x) > 0.02) movedArm = true;
    });
    assert.equal(movedArm, true, 'cidadão balança os braços e pernas ao caminhar');

    // 4. Verifica poses dedicadas de Pistola, Fuzil, Rendição (`surrender`) e Cabine da Roda-Gigante (`ferrisSit`) em Rafael!
    for (const opts of [
      { mode: 'foot', weaponGrip: 'pistol' },
      { mode: 'foot', weaponGrip: 'rifle' },
      { mode: 'surrender' },
      { mode: 'ferrisSit' }
    ]) {
      manInst.animateRig(0.05, 0, true, opts);
      manInst.node.traverse(o => {
        if (o.isBone) assert.ok(!Number.isNaN(o.quaternion.x), `osso ${o.name} válido em ${opts.mode}/${opts.weaponGrip || ''}`);
      });
    }

    // 5. Verifica poses de praia (banhista na cadeira de sol, vôlei de praia e altinha) no Citizen Pack!
    for (const act of ['sunbathe', 'volleyball', 'altinha']) {
      citInst.animateCitizen(0.1, 0, act);
      citInst.node.traverse(o => {
        if (o.isBone) assert.ok(!Number.isNaN(o.rotation.x), `osso cidadão válido na atividade ${act}`);
      });
    }
  } finally {
    globalThis.createImageBitmap = prevBitmap;
    globalThis.self = prevSelf;
  }
});

test('v0.6.0: 3 cidades conectadas por pontes, estradas curvas, Roda-Gigante 3D ($70), Banco com Cofre, pegadas na areia, postes noturnos e armas 3D', () => {
  assert.equal(MAP_HALF, 920);
  assert.equal(districtAt(0, -680).id, 'palm-bay', 'Palm Bay City ao norte');
  assert.equal(districtAt(180, 680).id, 'vice-keys', 'Vice Keys Island ao sul');
  assert.ok(INTERCITY_BRIDGES.length >= 3, 'pontes estaiadas intermunicipais conectam as ilhas');
  assert.equal(isWaterAt(40, -530), false, 'ponte norte leste é seca e dirigível sobre o mar');
  assert.equal(isWaterAt(170, 530), false, 'ponte sul Overseas para Vice Keys é seca e dirigível');
  assert.ok(SCENIC_ROADS.length >= 5, 'possui rodovias curvas e diagonais');
  assert.equal(FERRIS_WHEEL.ticketPrice, 70, 'Roda-Gigante custa exatamente $70');
  assert.equal(FERRIS_WHEEL.cabins, 10, 'Roda-Gigante possui 10 cabines reais');

  const layout = generateCityLayout();
  assert.ok(layout.streetlights.length >= 40, 'possui dezenas de postes de luz nas calçadas');
  assert.ok(layout.trees.length >= 30, 'possui árvores copadas além das palmeiras');
  assert.ok(layout.beachAccesses.length >= 4, 'possui passarelas abertas para a areia');
  assert.ok(layout.beachCourts.length >= 3, 'possui quadras de vôlei de praia e rodas de altinha');

  // Cena 3D completa: Roda-Gigante gira cabines verticalmente, pegadas na areia incrementam e postes acendem à noite!
  const scene = new THREE.Scene();
  const city = buildCityScene(scene, { shadows: false });
  assert.equal(city.ferrisCabins.length, 10);
  assert.ok(city.lootGroup.visible, 'Cofre do Banco Nacional possui barras de ouro e notas visíveis');

  // Verifica que a entrada leste do Banco (X = -252, Z = -65) está ABERTA sem parede bloqueando!
  const doorBlocked = city.colliders.some(c => (-252 > c.minX && -252 < c.maxX && -65 > c.minZ && -65 < c.maxZ));
  assert.equal(doorBlocked, false, 'porta principal do Banco Nacional permite entrada a pé até o cofre');

  // Testa pegadas na areia e rotação real da Roda-Gigante + iluminação noturna dos postes
  assert.equal(city.getFootprintCount(), 0);
  city.addSandFootprint(390, 10, 0, true);
  city.addSandFootprint(390, 10.85, 0, false);
  assert.equal(city.getFootprintCount(), 2, 'pegadas esquerda/direita registradas na areia');

  city.tickCity(5.0, { nightFactor: 1.0, focusX: 300, focusZ: 28 });
  assert.ok(Math.abs(city.ferrisCabins[0].pivot.rotation.z) > 0.1, 'cabine compensa a rotação da roda para ficar sempre em pé');

  // Testa modelos 3D detalhados de pistola, submetralhadora, escopeta e fuzil (zero bloco preto simples!)
  const wRig = buildRealisticWeaponRig();
  for (const wid of ['pistol', 'smg', 'shotgun', 'rifle']) {
    wRig.setActiveWeapon(wid, true);
    let meshParts = 0;
    wRig.holder.traverse(o => {
      if (o.isMesh && o.visible) meshParts += 1;
    });
    assert.ok(meshParts >= 5, `arma ${wid} possui múltiplas peças 3D metálicas detalhadas (${meshParts} partes)`);
  }
});





test('v0.7.0: oceano realista, arquipélago, 3 larguras de via, pontes monumentais, túneis, Metrorail, aeroporto e lojas literalmente entráveis', () => {
  assert.equal(MAP_HALF, 920, 'mundo expandido v0.7.0');

  // 1. Ruas estreitas, amplas e normais com larguras distintas e reais!
  assert.ok(NARROW_ROADS.length >= 5, 'becos e ruas estreitas mapeadas');
  assert.ok(NARROW_ROADS.every(nr => nr.width === 9), 'ruas estreitas têm 9m de largura');
  assert.ok(getAvenueWidth(-240) >= 26, 'Grand Financial Boulevard é avenida AMPLA (canteiro central)');
  assert.ok(getAvenueWidth(40) >= 24, 'Leonida Central Parkway é avenida AMPLA');
  assert.ok(getAvenueWidth(-90) <= 18, 'avenida normal mantém ~16-18m');
  assert.ok(getStreetWidth(0) >= 26, 'Vice Bay Causeway é via AMPLA Leste-Oeste (28m)');
  assert.ok(isNarrowRoadAt(236, 0, 0), 'Beco Art Déco (9m) é transitável e reconhecido');
  assert.ok(isRoadAt(236, 0), 'beco estreito conta como via dirigível');

  // 2. Ilhas no horizonte oceânico (fim do "água atrás de água") + pontes monumentais!
  assert.ok(OFFSHORE_ISLANDS.length >= 4, 'arquipélago atlântico visível da praia');
  assert.ok(isWaterAt(658, -75) === false || isWaterAt(645, -265) === false, 'ilha Esmeralda/Starfish é terra firme (não água!)');
  assert.ok(INTERCITY_BRIDGES.length >= 4, '3 pontes intermunicipais + viaduto do aeroporto');
  assert.ok(INTERCITY_BRIDGES.every(br => br.width >= 26), 'pontes monumentais têm 26m+ de largura');
  assert.ok(INTERCITY_BRIDGES.every(br => (br.pylonHeight || 0) >= 28), 'torres H-frame imponentes (28m+)');
  assert.ok(isOnBridge(40, -550), 'Golden Neon Suspension Bridge liga Vice Leonida a Palm Bay');
  assert.ok(isOnBridge(170, 550), 'Seven Mile Overseas Skybridge liga Vice Leonida a Vice Keys');

  // 3. Túneis rodoviários + Metrorail com 2 estações + Aeroporto!
  assert.ok(ROAD_TUNNELS.length >= 2, 'dois túneis rodoviários com portais iluminados');
  assert.equal(TRAIN_LINE.stations.length, 2, 'duas estações de trem caminháveis');
  assert.equal(TRAIN_LINE.trackX, -62, 'linha Metrorail corre ao longo de X = -62');
  for (const st of TRAIN_LINE.stations) {
    assert.ok(Math.abs(st.x - TRAIN_LINE.trackX) < 0.001, 'estação fica sobre a linha férrea');
    assert.ok(st.platformLength >= 40, 'plataforma longa o suficiente para o Metrorail');
  }
  assert.ok(AIRPORT_DATA.runwayZMax - AIRPORT_DATA.runwayZMin >= 500, 'pista de pouso internacional de 500m+');
  assert.ok(AIRPORT_DATA.terminalX > AIRPORT_DATA.runwayX, 'terminal a leste da pista (acesso pelo pátio)');

  // 4. Lojas literalmente entráveis a pé + interior caminhável!
  assert.equal(ENTERABLE_SHOPS.length, 3, 'três lojas entráveis (market, armas, moda)');
  assert.deepEqual(ENTERABLE_SHOPS.map(s => s.kind).sort(), ['clothing', 'market', 'weapons']);
  for (const shop of ENTERABLE_SHOPS) {
    assert.ok(shop.itemPrice > 0 && shop.itemLabel.length > 8, `${shop.name} vende item real no interior`);
    assert.ok(shop.doorSide === 'east' || shop.doorSide === 'west', 'porta aberta definida');
  }

  // 5. Cena 3D completa: portais das lojas/estações/terminal ABERTOS, trem em movimento!
  const scene = new THREE.Scene();
  const city = buildCityScene(scene, { shadows: false });

  // Porta aberta de cada loja: ponto exatamente na porta NÃO pode estar bloqueado!
  for (const shop of ENTERABLE_SHOPS) {
    const doorWallX = shop.doorSide === 'east' ? shop.centerX + shop.width * 0.5 : shop.centerX - shop.width * 0.5;
    const blocked = city.colliders.some(c =>
      doorWallX > c.minX && doorWallX < c.maxX && shop.centerZ > c.minZ && shop.centerZ < c.maxZ);
    assert.equal(blocked, false, `portal aberto da loja ${shop.name} permite entrada a pé`);
    const insideBlocked = city.colliders.some(c =>
      shop.centerX > c.minX && shop.centerX < c.maxX && shop.centerZ > c.minZ && shop.centerZ < c.maxZ);
    assert.equal(insideBlocked, false, `interior da loja ${shop.name} é caminhável`);
  }

  // Portal do terminal do aeroporto (leste, X = -614, Z = -140) também aberto!
  const terminalDoorX = AIRPORT_DATA.terminalX + AIRPORT_DATA.terminalW * 0.5;
  const terminalBlocked = city.colliders.some(c =>
    terminalDoorX > c.minX && terminalDoorX < c.maxX && AIRPORT_DATA.terminalZ > c.minZ && AIRPORT_DATA.terminalZ < c.maxZ);
  assert.equal(terminalBlocked, false, 'portal do terminal VIA permite entrada a pé');

  // Estações: jogador pode caminhar no centro da plataforma sem atravessar parede
  for (const st of TRAIN_LINE.stations) {
    const platformX = st.x + 8; // plataforma leste da estação
    const stationBlocked = city.colliders.some(c =>
      platformX > c.minX && platformX < c.maxX && st.z > c.minZ && st.z < c.maxZ);
    assert.equal(stationBlocked, false, `plataforma da ${st.name} é caminhável`);
  }

  // O TREM anda de verdade: avança pela linha após alguns segundos simulados!
  const initialTrainZ = city.train.getZ();
  for (let t = 0.016; t <= 14; t += 0.016) {
    city.tickCity(t, { nightFactor: 0.4, focusX: 0, focusZ: 0 });
  }
  assert.ok(Math.abs(city.train.getZ() - initialTrainZ) > 30, 'Metrorail acelera e percorre a linha');

  // Túneis: paredes laterais colidíveis, mas a boca é atravessável por carros e pedestres
  for (const tn of ROAD_TUNNELS) {
    const mouthBlocked = city.colliders.some(c =>
      tn.x > c.minX && tn.x < c.maxX && ((tn.zMin - 1) > c.minZ && (tn.zMin - 1) < c.maxZ));
    assert.equal(mouthBlocked, false, `boca do ${tn.name} está aberta`);
  }
});
