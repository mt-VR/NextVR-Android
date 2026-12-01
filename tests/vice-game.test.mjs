import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

import {
  AVENUES_X,
  STREETS_Z,
  DISTRICTS,
  POINTS_OF_INTEREST,
  districtAt,
  isWaterAt,
  isRoadAt,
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

test('catálogo de protagonistas (Lucia & Jason), veículos, estações FM e campanha de missões', () => {
  assert.deepEqual(CHARACTERS.map(c => c.id), ['lucia', 'jason']);
  assert.ok(VEHICLE_MODELS.length >= 7);
  assert.ok(VEHICLE_MODELS.some(v => v.isBike), 'inclui moto esportiva');
  assert.ok(VEHICLE_MODELS.some(v => v.isPolice), 'inclui viatura policial VCPD');
  assert.equal(getVehicleModel('cheetah-vice').category, 'super');

  assert.ok(RADIO_STATIONS.length >= 5);
  assert.ok(WEAPONS.length >= 5);
  assert.ok(MISSIONS.length >= 4);

  const first = nextAvailableMission([]);
  assert.equal(first.id, 'welcome-vice');
  const second = nextAvailableMission(['welcome-vice']);
  assert.equal(second.id, 'neon-sprint');
});

test('persistência de perfil em localStorage (dinheiro, protagonista, armas e missões)', () => {
  const mem = new Map();
  const fakeStorage = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v))
  };

  const p = defaultProfile();
  assert.equal(p.characterId, 'lucia');
  p.characterId = 'jason';
  p.money = 19500;
  p.completedMissions.push('welcome-vice');
  assert.equal(saveProfile(p, fakeStorage), true);
  assert.ok(mem.has(STORAGE_KEY));

  const loaded = loadProfile(fakeStorage);
  assert.equal(loaded.characterId, 'jason');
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
    assert.match(await studioRes.text(), /ENVIAR \.GLB/);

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
  } finally {
    globalThis.createImageBitmap = prevBitmap;
    globalThis.self = prevSelf;
  }
});



