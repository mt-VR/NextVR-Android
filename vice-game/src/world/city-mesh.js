// Construção 3D otimizada (60 FPS Mobile, InstancedMesh para zero travamento!) do Estado de Leonida:
// - Três cidades conectadas por pontes estaiadas (Vice Leonida, Palm Bay City ao Norte e Ilha de Vice Keys ao Sul);
// - Rodovias curvas e diagonais reais (`SCENIC_ROADS`) além das avenidas urbanas;
// - Praia de Vice Beach realista: acesso aberto por passarelas, areia texturizada + areia molhada reflexiva,
//   oceano turquesa com cáusticas em movimento, 3 faixas de ondas 3D quebrando na beira e pegadas na areia (`addFootprint`)!
// - Vida na praia: guarda-sóis, cadeiras de sol, quadras de vôlei de praia com rede + bola voando e rodas de altinha!
// - Roda-Gigante 3D real no Píer de Vice Beach ($70 para entrar na cabine e dar a volta panorâmica completa!);
// - Banco Nacional de Leonida com interior caminhável (portas abertas, colunas, balcões e COFRE nos fundos!);
// - Container marítimo especial aberto no Porto guardando o Corvette Stingray exclusivo;
// - Postes de luz nas calçadas (`InstancedMesh`) que acendem automaticamente à noite e iluminam a rua!
// - Suporte automático a `.glb` extras de árvore, palmeira e prédio enviados pelo usuário!

import {
  THREE,
  buildingFacadeTexture,
  createRoadTexture,
  createSandTexture,
  createOceanWaterTexture
} from './engine.js';
import { loadGlbOnce, resolveEnvironmentPropGlbs } from './glb-loader.js';
import {
  AVENUES_X,
  STREETS_Z,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  BEACH_SAND_X,
  OCEAN_WATER_X,
  CANAL_MIN_X,
  CANAL_MAX_X,
  BRIDGE_ZS,
  INTERCITY_BRIDGES,
  SCENIC_ROADS,
  BANK_INTERIOR,
  CORVETTE_CONTAINER,
  FERRIS_WHEEL,
  POINTS_OF_INTEREST,
  generateCityLayout
} from '../data/city.js';

export function buildCityScene(scene, { shadows = false } = {}) {
  const root = new THREE.Group();
  root.name = 'vice-leonida-city';

  const layout = generateCityLayout();
  const colliders = []; // Caixas { minX, maxX, minZ, maxZ } para colisão rápida

  // 1. Oceano Atlântico Cristalino + Cáusticas Animadas + Areia Molhada + 3 Ondas Quebrando!
  const waterTex = createOceanWaterTexture();
  const waterGeo = new THREE.PlaneGeometry(3400, 3400);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex || null,
    color: '#00a6d6',
    roughness: 0.14,
    metalness: 0.42,
    envMapIntensity: 1.55
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.32;
  root.add(water);

  // Água rasa turquesa translúcida junto à arrebentação da praia
  const shallowMat = new THREE.MeshStandardMaterial({
    color: '#48cae4',
    roughness: 0.10,
    metalness: 0.35,
    transparent: true,
    opacity: 0.78
  });
  const shallowWater = new THREE.Mesh(new THREE.PlaneGeometry(32, 980), shallowMat);
  shallowWater.rotation.x = -Math.PI / 2;
  shallowWater.position.set(OCEAN_WATER_X + 12, -0.18, 0);
  root.add(shallowWater);

  // 2. Massas de Terra: Vice Leonida (Leste/Oeste), Palm Bay City (Norte) e Ilha de Vice Keys (Sul)
  const grassMat = new THREE.MeshStandardMaterial({ color: '#3b6e52', roughness: 0.92 });
  const sandTex = createSandTexture();
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex || null,
    color: '#f7e5be',
    roughness: 0.86,
    metalness: 0.02
  });
  const wetSandMat = new THREE.MeshStandardMaterial({
    color: '#c9a978',
    roughness: 0.22,
    metalness: 0.25,
    envMapIntensity: 1.25
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b8b8c4', roughness: 0.85 });

  // Massa Leste (Midtown + Washington + Ocean Drive)
  const eastLand = new THREE.Mesh(new THREE.BoxGeometry(474, 0.8, 980), grassMat);
  eastLand.position.set((-128 + 346) * 0.5, -0.4, 0);
  root.add(eastLand);

  // Massa Oeste (Downtown Leonida & Porto)
  const westLand = new THREE.Mesh(new THREE.BoxGeometry(378, 0.8, 980), grassMat);
  westLand.position.set((-556 + CANAL_MIN_X) * 0.5, -0.4, 0);
  root.add(westLand);

  // Cidade Norte: PALM BAY CITY (X: -330..235, Z: -795..-582)
  const northCityLand = new THREE.Mesh(new THREE.BoxGeometry(565, 0.8, 214), grassMat);
  northCityLand.position.set((-330 + 235) * 0.5, -0.4, (-795 + -582) * 0.5);
  root.add(northCityLand);

  // Ilha Sul: VICE KEYS (X: 25..315, Z: 582..795) com orla de areia tropical!
  const keysSandBase = new THREE.Mesh(new THREE.BoxGeometry(304, 0.72, 226), sandMat);
  keysSandBase.position.set((25 + 315) * 0.5, -0.42, (582 + 795) * 0.5);
  root.add(keysSandBase);
  const keysGrassCore = new THREE.Mesh(new THREE.BoxGeometry(225, 0.8, 175), grassMat);
  keysGrassCore.position.set(145, -0.38, 688);
  root.add(keysGrassCore);

  // Faixa de Areia Principal de Vice Beach (X = 344 até 462, nivelada suavemente para acesso livre!)
  const sandWidth = OCEAN_WATER_X - BEACH_SAND_X;
  const beachMesh = new THREE.Mesh(new THREE.BoxGeometry(sandWidth, 0.76, 976), sandMat);
  beachMesh.position.set(BEACH_SAND_X + sandWidth * 0.5, -0.38, 0);
  beachMesh.receiveShadow = shadows;
  root.add(beachMesh);

  // Faixa de Areia Molhada espelhada na beira d'água
  const wetSand = new THREE.Mesh(new THREE.PlaneGeometry(11, 976), wetSandMat);
  wetSand.rotation.x = -Math.PI / 2;
  wetSand.position.set(OCEAN_WATER_X - 4.2, 0.015, 0);
  root.add(wetSand);

  // 3 Faixas de Ondas 3D rolantes + espuma branca chegando na areia!
  const waveCrests = [];
  const waveBodyMat = new THREE.MeshStandardMaterial({
    color: '#00b4d8',
    roughness: 0.12,
    metalness: 0.3,
    transparent: true,
    opacity: 0.82
  });
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#f1fcff',
    transparent: true,
    opacity: 0.82
  });

  for (let wIdx = 0; wIdx < 3; wIdx += 1) {
    const wg = new THREE.Group();
    const waveTube = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 970, 8), waveBodyMat);
    waveTube.rotation.x = Math.PI / 2;
    waveTube.scale.set(1.8, 1, 0.62);
    const foamStrip = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 970), foamMat.clone());
    foamStrip.rotation.x = -Math.PI / 2;
    foamStrip.position.set(-1.8, 0.08, 0);
    wg.add(waveTube, foamStrip);
    wg.position.set(OCEAN_WATER_X + wIdx * 9, -0.04, 0);
    root.add(wg);
    waveCrests.push({ group: wg, foam: foamStrip, phaseOffset: (wIdx / 3) * Math.PI * 2 });
  }

  // Calçadão rosa/pastel estilo Ocean Drive + Rampas largas de madeira até a areia!
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: '#e6ccb2', roughness: 0.8 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.08, 960), boardwalkMat);
  boardwalk.position.set(328, 0.04, 0);
  root.add(boardwalk);

  const pierWoodMat = new THREE.MeshStandardMaterial({ color: '#8d6346', roughness: 0.84 });
  for (const acc of layout.beachAccesses) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(acc.length, 0.07, acc.width), pierWoodMat);
    walk.position.set(acc.x + acc.length * 0.35, 0.045, acc.z);
    root.add(walk);
  }

  // 3. Píer de Vice Beach + RODA-GIGANTE 3D REAL ($70 para embarcar de verdade!)
  const pier = new THREE.Mesh(new THREE.BoxGeometry(168, 0.65, 28), pierWoodMat);
  pier.position.set(428, 0.38, FERRIS_WHEEL.z);
  root.add(pier);

  // Guarda-corpos iluminados do Píer (deixando a entrada oeste livre!)
  const pierNeonMat = new THREE.MeshBasicMaterial({ color: '#ff2a85' });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(164, 1.05, 0.35), pierNeonMat);
    rail.position.set(428, 1.15, FERRIS_WHEEL.z + side * 13.6);
    root.add(rail);
  }

  // Construção da Roda-Gigante giratória com 10 cabines suspensas que se mantêm sempre na vertical!
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(FERRIS_WHEEL.x, FERRIS_WHEEL.baseY, FERRIS_WHEEL.z);
  root.add(ferrisGroup);

  const steelWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8f9fa', metalness: 0.55, roughness: 0.32 });
  const rimNeonCyan = new THREE.MeshBasicMaterial({ color: '#00f5d4' });
  const rimNeonPink = new THREE.MeshBasicMaterial({ color: '#ff2a85' });

  // Pilares em "A" de sustentação nos dois lados (Z - 3.6 e Z + 3.6)
  const legLen = 22.5;
  const legGeo = new THREE.CylinderGeometry(0.32, 0.45, legLen, 8);
  for (const zSide of [-3.6, 3.6]) {
    for (const xTilt of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, steelWhiteMat);
      leg.position.set(xTilt * 5.2, 9.8, zSide);
      leg.rotation.z = xTilt * 0.26;
      ferrisGroup.add(leg);
    }
  }
  // Plataforma de embarque + bilheteria "$70"
  const platform = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 9), concreteMat);
  platform.position.set(0, 0.45, 0);
  const booth = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.8, 2.4),
    new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.45 })
  );
  booth.position.set(-7.5, 1.7, 8.2);
  const boothSign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 2.6), rimNeonCyan);
  boothSign.position.set(-7.5, 3.35, 8.2);
  ferrisGroup.add(platform, booth, boothSign);

  // Roda giratória no plano X-Y (eixo de rotação em Z)
  const ferrisWheelSpinner = new THREE.Group();
  ferrisWheelSpinner.position.set(0, FERRIS_WHEEL.wheelCenterY - FERRIS_WHEEL.baseY, 0);
  ferrisGroup.add(ferrisWheelSpinner);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 7.6, 16), rimNeonPink);
  hub.rotation.x = Math.PI / 2;
  ferrisWheelSpinner.add(hub);

  const rimGeo = new THREE.TorusGeometry(FERRIS_WHEEL.radius, 0.28, 10, 40);
  for (const zSide of [-2.6, 2.6]) {
    const rim = new THREE.Mesh(rimGeo, zSide < 0 ? rimNeonCyan : rimNeonPink);
    rim.position.z = zSide;
    ferrisWheelSpinner.add(rim);
  }

  const spokeGeo = new THREE.CylinderGeometry(0.10, 0.10, FERRIS_WHEEL.radius * 2, 6);
  for (let s = 0; s < FERRIS_WHEEL.cabins / 2; s += 1) {
    const ang = (s / (FERRIS_WHEEL.cabins / 2)) * Math.PI;
    for (const zSide of [-2.6, 2.6]) {
      const spoke = new THREE.Mesh(spokeGeo, steelWhiteMat);
      spoke.rotation.z = ang;
      spoke.position.z = zSide;
      ferrisWheelSpinner.add(spoke);
    }
  }

  const cabinColors = ['#ff2a85', '#00f5d4', '#ffd166', '#9b5de5', '#00bbf9'];
  const ferrisCabins = [];
  for (let c = 0; c < FERRIS_WHEEL.cabins; c += 1) {
    const baseAngle = (c / FERRIS_WHEEL.cabins) * Math.PI * 2;
    const cabinPivot = new THREE.Group();
    cabinPivot.position.set(
      Math.cos(baseAngle) * FERRIS_WHEEL.radius,
      Math.sin(baseAngle) * FERRIS_WHEEL.radius,
      0
    );

    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), steelWhiteMat);
    hanger.rotation.x = Math.PI / 2;
    const gondolaMat = new THREE.MeshStandardMaterial({
      color: cabinColors[c % cabinColors.length],
      roughness: 0.32,
      metalness: 0.35
    });
    // Gondola aberta na metade superior para enxergar Rafael sentado lá dentro e apreciar a vista 360°!
    const gondolaFloor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 2.6), gondolaMat);
    gondolaFloor.position.set(0, -1.65, 0);
    const gondolaRoof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 2.7), steelWhiteMat);
    gondolaRoof.position.set(0, 0.25, 0);
    for (const [px, pz] of [[-1.08, -1.15], [1.08, -1.15], [-1.08, 1.15], [1.08, 1.15]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5), steelWhiteMat);
      post.position.set(px, -0.6, pz);
      cabinPivot.add(post);
    }
    const seatAnchor = new THREE.Group();
    seatAnchor.position.set(0, -1.55, 0);
    cabinPivot.add(hanger, gondolaFloor, gondolaRoof, seatAnchor);
    ferrisWheelSpinner.add(cabinPivot);
    ferrisCabins.push({ pivot: cabinPivot, seatAnchor, baseAngle });
  }

  // 4. Malha Viária Real: Avenidas, Ruas, Pontes Estaiadas Intermunicipais e Rodovias Curvas (`SCENIC_ROADS`)!
  const roadTex = createRoadTexture();
  const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTex, color: '#ffffff', roughness: 0.82 });
  const roadTexEW = createRoadTexture();
  if (roadTexEW) {
    roadTexEW.rotation = Math.PI / 2;
    roadTexEW.center.set(0.5, 0.5);
  }
  const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, color: '#ffffff', roughness: 0.82 });
  const asphaltDarkMat = new THREE.MeshStandardMaterial({ color: '#262936', roughness: 0.82 });

  for (const ax of AVENUES_X) {
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + SIDEWALK_WIDTH * 2, 0.14, 950),
      concreteMat
    );
    sidewalk.position.set(ax, 0.04, 0);
    root.add(sidewalk);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 945), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(ax, 0.125, 0);
    root.add(road);
  }

  for (const sz of STREETS_Z) {
    const hasBridge = BRIDGE_ZS.includes(sz);
    if (hasBridge) {
      const len = 335 - (-455);
      const cx = (-455 + 335) * 0.5;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, ROAD_WIDTH), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.135, sz);
      root.add(road);

      const bridgeLen = CANAL_MAX_X - CANAL_MIN_X + 16;
      const bridgeCx = (CANAL_MIN_X + CANAL_MAX_X) * 0.5;
      const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.8, ROAD_WIDTH + 6), concreteMat);
      bridgeDeck.position.set(bridgeCx, -0.18, sz);
      root.add(bridgeDeck);

      const railMat = new THREE.MeshBasicMaterial({ color: sz === 0 ? '#ff2a85' : '#00f5d4' });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 1.35, 0.6), railMat);
        rail.position.set(bridgeCx, 0.82, sz + side * (ROAD_WIDTH * 0.5 + 2.2));
        root.add(rail);
      }
    } else {
      const eastLen = 335 - (-116);
      const eastRoad = new THREE.Mesh(new THREE.PlaneGeometry(eastLen, ROAD_WIDTH), roadMatEW);
      eastRoad.rotation.x = -Math.PI / 2;
      eastRoad.position.set((-116 + 335) * 0.5, 0.13, sz);
      root.add(eastRoad);

      const westLen = -190 - (-455);
      const westRoad = new THREE.Mesh(new THREE.PlaneGeometry(westLen, ROAD_WIDTH), roadMatEW);
      westRoad.rotation.x = -Math.PI / 2;
      westRoad.position.set((-455 + -190) * 0.5, 0.13, sz);
      root.add(westRoad);
    }
  }

  // Pontes Estaiadas Monumentais ligando Vice Leonida a Palm Bay City (Norte) e Vice Keys (Sul)!
  for (const br of INTERCITY_BRIDGES) {
    const bLen = br.zMax - br.zMin + 12;
    const bCz = (br.zMin + br.zMax) * 0.5;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(br.width + 6, 0.9, bLen), concreteMat);
    deck.position.set(br.x, -0.22, bCz);
    const roadSurface = new THREE.Mesh(new THREE.PlaneGeometry(br.width, bLen), roadMatNS);
    roadSurface.rotation.x = -Math.PI / 2;
    roadSurface.position.set(br.x, 0.25, bCz);
    root.add(deck, roadSurface);

    // Torres estaiadas ("H-Pylons") e cabos luminosos!
    const pylonMat = new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.5 });
    const cableMat = new THREE.MeshBasicMaterial({ color: br.color });
    for (const zTower of [bCz - bLen * 0.24, bCz + bLen * 0.24]) {
      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 24, 2.2), pylonMat);
        tower.position.set(br.x + side * (br.width * 0.5 + 1.8), 11.5, zTower);
        root.add(tower);
      }
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(br.width + 5.5, 1.6, 2.0), cableMat);
      crossBeam.position.set(br.x, 21.5, zTower);
      root.add(crossBeam);
    }
    for (const side of [-1, 1]) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.3, bLen), cableMat);
      guard.position.set(br.x + side * (br.width * 0.5 + 2.2), 0.9, bCz);
      root.add(guard);
    }
  }

  // Estradas Curvas e Diagonais (`SCENIC_ROADS`) com faixa dupla amarela central e juntas suaves!
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#ffd166' });
  const jointGeo = new THREE.CircleGeometry(1, 14);
  jointGeo.rotateX(-Math.PI / 2);

  for (const sr of SCENIC_ROADS) {
    const pts = sr.points;
    for (let i = 0; i < pts.length; i += 1) {
      const [jx, jz] = pts[i];
      const joint = new THREE.Mesh(jointGeo, asphaltDarkMat);
      joint.scale.set(sr.width * 0.54, 1, sr.width * 0.54);
      joint.position.set(jx, 0.138, jz);
      root.add(joint);

      if (i < pts.length - 1) {
        const [x2, z2] = pts[i + 1];
        const segLen = Math.hypot(x2 - jx, z2 - jz);
        const yaw = Math.atan2(x2 - jx, z2 - jz);
        const mx = (jx + x2) * 0.5;
        const mz = (jz + z2) * 0.5;

        const segMesh = new THREE.Mesh(new THREE.PlaneGeometry(sr.width, segLen + 2), asphaltDarkMat);
        segMesh.rotation.order = 'YXZ';
        segMesh.rotation.y = yaw;
        segMesh.rotation.x = -Math.PI / 2;
        segMesh.position.set(mx, 0.14, mz);
        root.add(segMesh);

        const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, segLen), stripeMat);
        centerLine.rotation.order = 'YXZ';
        centerLine.rotation.y = yaw;
        centerLine.rotation.x = -Math.PI / 2;
        centerLine.position.set(mx, 0.15, mz);
        root.add(centerLine);
      }
    }
  }

  // Cruzamentos urbanos limpos
  const interGeo = new THREE.PlaneGeometry(ROAD_WIDTH + 0.6, ROAD_WIDTH + 0.6);
  interGeo.rotateX(-Math.PI / 2);
  const interInst = new THREE.InstancedMesh(interGeo, asphaltDarkMat, AVENUES_X.length * STREETS_Z.length);
  const dummy = new THREE.Object3D();
  let idxInter = 0;
  for (const ax of AVENUES_X) {
    for (const sz of STREETS_Z) {
      dummy.position.set(ax, 0.145, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      interInst.setMatrixAt(idxInter++, dummy.matrix);
    }
  }
  root.add(interInst);

  // 5. BANCO NACIONAL DE LEONIDA (Interior 3D real em que entramos a pé e roubamos o Cofre -> 6 Estrelas!)
  const bankGroup = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f2efe9', roughness: 0.45, metalness: 0.12 });
  const marbleFloorMat = new THREE.MeshStandardMaterial({ color: '#d8e2dc', roughness: 0.25, metalness: 0.25 });
  const goldVaultMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.22, metalness: 0.85 });
  const steelVaultMat = new THREE.MeshStandardMaterial({ color: '#495057', roughness: 0.32, metalness: 0.82 });
  const cashGreenMat = new THREE.MeshStandardMaterial({ color: '#2b9348', roughness: 0.7 });

  const bxMin = BANK_INTERIOR.centerX - BANK_INTERIOR.width * 0.5; // -296
  const bxMax = BANK_INTERIOR.centerX + BANK_INTERIOR.width * 0.5; // -252 (frente voltada para X = -240!)
  const bzMin = BANK_INTERIOR.centerZ - BANK_INTERIOR.depth * 0.5; // -81
  const bzMax = BANK_INTERIOR.centerZ + BANK_INTERIOR.depth * 0.5; // -49
  const bh = BANK_INTERIOR.height;

  // Piso de mármore e teto iluminado
  const bankFloor = new THREE.Mesh(new THREE.BoxGeometry(BANK_INTERIOR.width, 0.24, BANK_INTERIOR.depth), marbleFloorMat);
  bankFloor.position.set(BANK_INTERIOR.centerX, 0.08, BANK_INTERIOR.centerZ);
  const bankRoof = new THREE.Mesh(new THREE.BoxGeometry(BANK_INTERIOR.width + 2, 1.2, BANK_INTERIOR.depth + 2), marbleMat);
  bankRoof.position.set(BANK_INTERIOR.centerX, bh + 0.6, BANK_INTERIOR.centerZ);
  bankGroup.add(bankFloor, bankRoof);

  // Paredes externas com colisão real, deixando uma porta dupla bem larga de 9 metros aberta na fachada leste (`bxMax`)!
  const wallThick = 1.4;
  // Parede Norte (`bzMin`)
  const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(BANK_INTERIOR.width, bh, wallThick), marbleMat);
  wallNorth.position.set(BANK_INTERIOR.centerX, bh * 0.5, bzMin);
  colliders.push({ minX: bxMin, maxX: bxMax, minZ: bzMin - 0.8, maxZ: bzMin + 0.8, height: bh });
  // Parede Sul (`bzMax`)
  const wallSouth = new THREE.Mesh(new THREE.BoxGeometry(BANK_INTERIOR.width, bh, wallThick), marbleMat);
  wallSouth.position.set(BANK_INTERIOR.centerX, bh * 0.5, bzMax);
  colliders.push({ minX: bxMin, maxX: bxMax, minZ: bzMax - 0.8, maxZ: bzMax + 0.8, height: bh });
  // Parede Fundo Oeste (`bxMin`, atrás do cofre)
  const wallWest = new THREE.Mesh(new THREE.BoxGeometry(wallThick, bh, BANK_INTERIOR.depth), marbleMat);
  wallWest.position.set(bxMin, bh * 0.5, BANK_INTERIOR.centerZ);
  colliders.push({ minX: bxMin - 0.8, maxX: bxMin + 0.8, minZ: bzMin, maxZ: bzMax, height: bh });

  // Fachada Leste (`bxMax`): dois blocos laterais deixando vão central aberto de Z = -70 a Z = -60!
  const frontWingLen = (BANK_INTERIOR.depth - 10) * 0.5; // 11m cada lado
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(wallThick, bh, frontWingLen), marbleMat);
  frontLeft.position.set(bxMax, bh * 0.5, bzMin + frontWingLen * 0.5);
  colliders.push({ minX: bxMax - 0.8, maxX: bxMax + 0.8, minZ: bzMin, maxZ: bzMin + frontWingLen, height: bh });

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(wallThick, bh, frontWingLen), marbleMat);
  frontRight.position.set(bxMax, bh * 0.5, bzMax - frontWingLen * 0.5);
  colliders.push({ minX: bxMax - 0.8, maxX: bxMax + 0.8, minZ: bzMax - frontWingLen, maxZ: bzMax, height: bh });

  // Verga superior + Letreiro Dourado "BANCO NACIONAL DE LEONIDA" + 4 Colunas Clássicas na entrada!
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallThick * 1.3, 3.2, 10.6), marbleMat);
  lintel.position.set(bxMax, bh - 1.6, BANK_INTERIOR.centerZ);
  const bankSign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 18), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
  bankSign.position.set(bxMax + 0.9, bh + 0.2, BANK_INTERIOR.centerZ);
  bankGroup.add(wallNorth, wallSouth, wallWest, frontLeft, frontRight, lintel, bankSign);

  const colGeo = new THREE.CylinderGeometry(0.55, 0.65, bh, 12);
  for (const czCol of [-76, -70.8, -59.2, -54]) {
    const col = new THREE.Mesh(colGeo, marbleMat);
    col.position.set(bxMax + 1.8, bh * 0.5, czCol);
    bankGroup.add(col);
  }

  // Balcões de atendimento internos (nas laterais para deixar corredor livre até o cofre!)
  for (const zSide of [-75, -55]) {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(18, 1.25, 2.2), pierWoodMat);
    desk.position.set(BANK_INTERIOR.centerX + 4, 0.65, zSide);
    bankGroup.add(desk);
  }

  // COFRE FORTE GIGANTE nos fundos (`vaultX = -290, vaultZ = -65`) com porta circular entreaberta, barras de ouro e notas!
  const vaultRoomFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 10.5), steelVaultMat);
  vaultRoomFrame.position.set(BANK_INTERIOR.vaultX - 3.2, 3.1, BANK_INTERIOR.vaultZ);
  const vaultDoorPivot = new THREE.Group();
  vaultDoorPivot.position.set(BANK_INTERIOR.vaultX - 1.8, 2.6, BANK_INTERIOR.vaultZ - 2.3);
  const vaultDoorDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.55, 24), steelVaultMat);
  vaultDoorDisc.rotation.z = Math.PI / 2;
  vaultDoorDisc.position.set(0, 0, 2.2);
  const vaultWheel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 8, 18), goldVaultMat);
  vaultWheel.rotation.y = Math.PI / 2;
  vaultWheel.position.set(0.35, 0, 2.2);
  vaultDoorPivot.add(vaultDoorDisc, vaultWheel);
  vaultDoorPivot.rotation.y = 0.85; // Porta pesada do cofre escancarada!

  // Pilhas de barras de ouro e maços de dólares brilhando no cofre
  const lootGroup = new THREE.Group();
  lootGroup.position.set(BANK_INTERIOR.vaultX, 0.2, BANK_INTERIOR.vaultZ);
  const lootTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 4.4), steelVaultMat);
  lootTable.position.y = 0.45;
  lootGroup.add(lootTable);
  for (let gx = -0.6; gx <= 0.6; gx += 0.6) {
    for (let gz = -1.4; gz <= 1.4; gz += 0.7) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.24, 0.52),
        (Math.abs(gz) < 0.8) ? goldVaultMat : cashGreenMat
      );
      bar.position.set(gx, 1.04, gz);
      lootGroup.add(bar);
    }
  }
  const vaultGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.8, 28),
    new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide })
  );
  vaultGlowRing.rotation.x = -Math.PI / 2;
  vaultGlowRing.position.set(1.8, 0.08, 0);
  lootGroup.add(vaultGlowRing);

  bankGroup.add(vaultRoomFrame, vaultDoorPivot, lootGroup);
  root.add(bankGroup);

  // 6. CONTAINER MARÍTIMO ESPECIAL NO PORTO (guardando o Corvette Stingray exclusivo!)
  const containerGroup = new THREE.Group();
  containerGroup.position.set(CORVETTE_CONTAINER.x, 0, CORVETTE_CONTAINER.z);
  containerGroup.rotation.y = CORVETTE_CONTAINER.yaw;
  const contMat = new THREE.MeshStandardMaterial({ color: '#0f4c81', roughness: 0.52, metalness: 0.55 });
  const contNeon = new THREE.MeshBasicMaterial({ color: '#00f5d4' });
  const cw = CORVETTE_CONTAINER.width;
  const cl = CORVETTE_CONTAINER.length;
  const ch = CORVETTE_CONTAINER.height;

  const contFloor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.22, cl), steelVaultMat);
  contFloor.position.y = 0.11;
  const contRoof = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.2, 0.22, cl), contMat);
  contRoof.position.y = ch;
  const contBack = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.24), contMat);
  contBack.position.set(0, ch * 0.5, -cl * 0.5);
  const contSideL = new THREE.Mesh(new THREE.BoxGeometry(0.24, ch, cl), contMat);
  contSideL.position.set(cw * 0.5, ch * 0.5, 0);
  const contSideR = new THREE.Mesh(new THREE.BoxGeometry(0.24, ch, cl), contMat);
  contSideR.position.set(-cw * 0.5, ch * 0.5, 0);

  // Portas duplas do container abertas para fora na extremidade +Z + rampa metálica de saída!
  for (const s of [-1, 1]) {
    const openDoor = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.48, ch * 0.94, 0.16), contMat);
    openDoor.position.set(s * (cw * 0.5 + 0.85), ch * 0.48, cl * 0.5 + 0.65);
    openDoor.rotation.y = s * 1.15;
    containerGroup.add(openDoor);
  }
  const contRamp = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.94, 0.16, 3.2), steelVaultMat);
  contRamp.position.set(0, 0.06, cl * 0.5 + 1.5);
  contRamp.rotation.x = 0.05;
  const contLightStrip = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.7, 0.14, cl * 0.84), contNeon);
  contLightStrip.position.set(0, ch - 0.16, 0);

  containerGroup.add(contFloor, contRoof, contBack, contSideL, contSideR, contRamp, contLightStrip);
  root.add(containerGroup);
  // Colisores das laterais e fundo do container (deixando a boca +Z aberta para entrar e tirar o Corvette!)
  colliders.push(
    { minX: CORVETTE_CONTAINER.x - cw * 0.5 - 0.3, maxX: CORVETTE_CONTAINER.x - cw * 0.5 + 0.3, minZ: CORVETTE_CONTAINER.z - cl * 0.5, maxZ: CORVETTE_CONTAINER.z + cl * 0.5, height: ch },
    { minX: CORVETTE_CONTAINER.x + cw * 0.5 - 0.3, maxX: CORVETTE_CONTAINER.x + cw * 0.5 + 0.3, minZ: CORVETTE_CONTAINER.z - cl * 0.5, maxZ: CORVETTE_CONTAINER.z + cl * 0.5, height: ch },
    { minX: CORVETTE_CONTAINER.x - cw * 0.5, maxX: CORVETTE_CONTAINER.x + cw * 0.5, minZ: CORVETTE_CONTAINER.z - cl * 0.5 - 0.3, maxZ: CORVETTE_CONTAINER.z - cl * 0.5 + 0.3, height: ch }
  );

  // 7. Prédios Art Déco, Midtown, Arranha-céus e Casas (com cache de materiais para zero lag!)
  const neonStrips = [];
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.85 });
  const poolMat = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
  const sideMatCache = new Map();
  const crownMatCache = new Map();
  const houseRoofMatCache = new Map();
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const houseConeGeo = new THREE.ConeGeometry(1, 2.8, 4);
  const porchMat = new THREE.MeshBasicMaterial({ color: '#ffe599' });
  const buildingMeshes = [];

  for (const b of layout.buildings) {
    const matKey = `${b.wall}|${b.accent}|${b.neon}|${b.style}`;
    let sideMat = sideMatCache.get(matKey);
    if (!sideMat) {
      const facade = buildingFacadeTexture(b);
      sideMat = new THREE.MeshStandardMaterial({
        map: facade,
        roughness: b.style === 'skyscraper' ? 0.35 : 0.72,
        metalness: b.style === 'skyscraper' ? 0.35 : 0.06
      });
      sideMatCache.set(matKey, sideMat);
    }
    const materials = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(unitBoxGeo, materials);
    mesh.scale.set(b.w, b.h, b.d);
    mesh.position.set(b.x, b.h * 0.5, b.z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    root.add(mesh);
    if (b.style !== 'house' && b.style !== 'lifeguard') {
      buildingMeshes.push({ mesh, data: b });
    }

    if (b.style === 'house') {
      const roofRadius = Math.hypot(b.w, b.d) * 0.56;
      const rHex = b.roof || '#9b2226';
      let pitchedRoofMat = houseRoofMatCache.get(rHex);
      if (!pitchedRoofMat) {
        pitchedRoofMat = new THREE.MeshStandardMaterial({ color: rHex, roughness: 0.78 });
        houseRoofMatCache.set(rHex, pitchedRoofMat);
      }
      const pitchedRoof = new THREE.Mesh(houseConeGeo, pitchedRoofMat);
      pitchedRoof.scale.set(roofRadius, 1, roofRadius);
      pitchedRoof.rotation.y = Math.PI / 4;
      pitchedRoof.position.set(b.x, b.h + 1.38, b.z);
      root.add(pitchedRoof);

      const porchLight = new THREE.Mesh(unitBoxGeo, porchMat);
      porchLight.scale.set(b.w * 0.42, 0.28, 1.8);
      porchLight.position.set(b.x, 2.9, b.z + b.d * 0.5 + 0.6);
      root.add(porchLight);
      neonStrips.push(porchLight);

      if (b.hasPool) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 8.4), poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(b.x - b.w * 0.5 - 3.6, 0.08, b.z);
        root.add(pool);
      }
    } else {
      let crownMat = crownMatCache.get(b.neon);
      if (!crownMat) {
        crownMat = new THREE.MeshBasicMaterial({ color: b.neon });
        crownMatCache.set(b.neon, crownMat);
      }
      const crown = new THREE.Mesh(unitBoxGeo, crownMat);
      crown.scale.set(b.w * 0.82, 0.65, b.d * 0.82);
      crown.position.set(b.x, b.h + 0.32, b.z);
      root.add(crown);
      neonStrips.push(crown);
    }

    colliders.push({
      minX: b.x - b.w * 0.5,
      maxX: b.x + b.w * 0.5,
      minZ: b.z - b.d * 0.5,
      maxZ: b.z + b.d * 0.5,
      height: b.h
    });
  }

  // 8. Oficinas Pay & Spray (arcos neon verdes)
  for (const poi of POINTS_OF_INTEREST.filter(p => p.kind === 'garage')) {
    const bayMat = new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.6 });
    const neonGreen = new THREE.MeshBasicMaterial({ color: '#2ee59d' });
    const archGroup = new THREE.Group();
    archGroup.position.set(poi.x + 15, 0, poi.z);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 8), bayMat);
    leftPillar.position.set(-4.5, 2.6, 0);
    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 8), bayMat);
    rightPillar.position.set(4.5, 2.6, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 8.6), bayMat);
    roof.position.set(0, 5.4, 0);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 8.9), neonGreen);
    sign.position.set(0, 6.15, 0);

    const pad = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.4, 28),
      new THREE.MeshBasicMaterial({ color: '#2ee59d', side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-15, 0.18, 0);

    archGroup.add(leftPillar, rightPillar, roof, sign, pad);
    root.add(archGroup);
  }

  // 9. Palmeiras e Árvores Copadas Otimizadas (`InstancedMesh` -> apenas 4 draw calls no total!)
  //    + Upgrade automático caso o usuário tenha enviado `palm.glb`, `tree.glb` ou `building.glb`!
  const vegGroup = new THREE.Group();
  root.add(vegGroup);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7f5539', roughness: 0.9 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2d936c', roughness: 0.68, side: THREE.DoubleSide });
  const treeLeafMat = new THREE.MeshStandardMaterial({ color: '#38b000', roughness: 0.78 });

  const palmTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.20, 0.36, 7.6, 6), trunkMat, layout.palms.length);
  const palmCrowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.7, 1.55, 7), palmLeafMat, layout.palms.length);
  layout.palms.forEach((p, idx) => {
    dummy.position.set(p.x, 3.8 * p.scale, p.z);
    dummy.rotation.set(0, (idx * 1.1) % 6.28, 0.06);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x - 0.22 * p.scale, 7.65 * p.scale, p.z);
    dummy.rotation.set(0, (idx * 0.7) % 6.28, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(idx, dummy.matrix);
  });
  vegGroup.add(palmTrunks, palmCrowns);

  const treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.38, 3.4, 6), trunkMat, layout.trees.length);
  const treeCanopies = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.35, 1), treeLeafMat, layout.trees.length);
  layout.trees.forEach((t, idx) => {
    dummy.position.set(t.x, 1.7 * t.scale, t.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, 4.35 * t.scale, t.z);
    dummy.rotation.set(0.2, idx * 0.8, 0);
    dummy.scale.set(t.scale * 1.08, t.scale * 0.92, t.scale * 1.08);
    dummy.updateMatrix();
    treeCanopies.setMatrixAt(idx, dummy.matrix);
  });
  vegGroup.add(treeTrunks, treeCanopies);

  // Se o usuário enviou modelos `.glb` de palmeira, árvore ou prédio no Estúdio / Git, aplica automaticamente!
  resolveEnvironmentPropGlbs().then(async envGlbs => {
    if (envGlbs.palm) {
      const gltf = await loadGlbOnce(envGlbs.palm);
      if (gltf?.scene) {
        palmTrunks.visible = false;
        palmCrowns.visible = false;
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sz = new THREE.Vector3();
        box.getSize(sz);
        const baseScale = 8.2 / Math.max(0.5, sz.y);
        for (let i = 0; i < layout.palms.length; i += 2) {
          const p = layout.palms[i];
          const clone = gltf.scene.clone(true);
          clone.scale.setScalar(baseScale * p.scale);
          clone.position.set(p.x, -box.min.y * baseScale * p.scale, p.z);
          vegGroup.add(clone);
        }
      }
    }
    if (envGlbs.tree) {
      const gltf = await loadGlbOnce(envGlbs.tree);
      if (gltf?.scene) {
        treeTrunks.visible = false;
        treeCanopies.visible = false;
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sz = new THREE.Vector3();
        box.getSize(sz);
        const baseScale = 6.2 / Math.max(0.5, sz.y);
        for (const t of layout.trees) {
          const clone = gltf.scene.clone(true);
          clone.scale.setScalar(baseScale * t.scale);
          clone.position.set(t.x, -box.min.y * baseScale * t.scale, t.z);
          vegGroup.add(clone);
        }
      }
    }
    if (envGlbs.buildings.length > 0) {
      const gltf = await loadGlbOnce(envGlbs.buildings[0]);
      if (gltf?.scene) {
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        for (let i = 0; i < Math.min(10, buildingMeshes.length); i += 1) {
          const target = buildingMeshes[i * 3 % buildingMeshes.length];
          if (!target) continue;
          target.mesh.visible = false;
          const clone = gltf.scene.clone(true);
          const scX = target.data.w / Math.max(1, sz.x);
          const scY = target.data.h / Math.max(1, sz.y);
          const scZ = target.data.d / Math.max(1, sz.z);
          clone.scale.set(scX, scY, scZ);
          clone.position.set(target.data.x - ctr.x * scX, -box.min.y * scY, target.data.z - ctr.z * scZ);
          root.add(clone);
        }
      }
    }
  });

  // 10. POSTES DE LUZ NAS CALÇADAS (`InstancedMesh`) QUE ACENDEM À NOITE E ILUMINAM O CHÃO!
  const lampPostMetal = new THREE.MeshStandardMaterial({ color: '#2b2d42', metalness: 0.7, roughness: 0.4 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#3a3f54' });
  const lampHaloMat = new THREE.MeshBasicMaterial({
    color: '#ffd88a',
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const slCount = layout.streetlights.length;
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 6), lampPostMetal, slCount);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.10, 0.12), lampPostMetal, slCount);
  const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), lampBulbMat, slCount);
  const poolLightGeo = new THREE.CircleGeometry(5.6, 14);
  poolLightGeo.rotateX(-Math.PI / 2);
  const groundGlowInst = new THREE.InstancedMesh(poolLightGeo, lampHaloMat, slCount);

  layout.streetlights.forEach((sl, idx) => {
    dummy.position.set(sl.x, 3.1, sl.z);
    dummy.rotation.set(0, sl.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    const outX = Math.cos(sl.yaw) * 0.85;
    const outZ = -Math.sin(sl.yaw) * 0.85;
    dummy.position.set(sl.x + outX, 6.12, sl.z + outZ);
    dummy.rotation.set(0, sl.yaw, 0);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(sl.x + outX * 1.85, 5.98, sl.z + outZ * 1.85);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(sl.x + outX * 1.85, 0.16, sl.z + outZ * 1.85);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    groundGlowInst.setMatrixAt(idx, dummy.matrix);
  });
  root.add(poleInst, armInst, bulbInst, groundGlowInst);

  // Pool de 2 PointLights reais que acompanham os postes mais próximos do jogador à noite (ilumina carros e Rafael sem pesar no FPS!)
  const activeStreetPointLights = [
    new THREE.PointLight('#ffcf75', 0, 32, 1.6),
    new THREE.PointLight('#ffcf75', 0, 32, 1.6)
  ];
  for (const pl of activeStreetPointLights) scene.add(pl);

  // 11. Vida na Praia: Guarda-sóis, Cadeiras de Sol, Redes de Vôlei com Bola Animada e Altinha!
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 5);
  const poleWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8f9fa' });
  const topGeo = new THREE.ConeGeometry(2.15, 0.88, 8);
  const loungeFrameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const loungeCushionMat = new THREE.MeshStandardMaterial({ color: '#00bbf9', roughness: 0.75 });

  for (const bs of layout.beachSets) {
    const ug = new THREE.Group();
    ug.position.set(bs.x, 0, bs.z);
    const pole = new THREE.Mesh(poleGeo, poleWhiteMat);
    pole.position.y = 1.25;
    const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ color: bs.color, roughness: 0.65 }));
    top.position.y = 2.52;
    ug.add(pole, top);

    // Duas cadeiras espreguiçadeiras voltadas para o mar (+X) ao lado do guarda-sol!
    for (const zOff of [-1.45, 1.45]) {
      const chair = new THREE.Group();
      chair.position.set(0.35, 0.22, zOff);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.10, 0.68), loungeFrameMat);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.60), loungeCushionMat);
      pad.position.y = 0.06;
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.66), loungeFrameMat);
      backrest.position.set(-0.62, 0.22, 0);
      backrest.rotation.z = -0.58;
      chair.add(seat, pad, backrest);
      ug.add(chair);
    }
    root.add(ug);
  }

  // Quadras de Vôlei de Praia (postes + rede branca + linhas na areia) e Bolas Voando em Tempo Real!
  const animatedBeachBalls = [];
  const ballGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const ballVolleyMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.4 });
  const ballAltinhaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
  const netMat = new THREE.MeshBasicMaterial({ color: '#f8f9fa', wireframe: true });

  for (const court of layout.beachCourts) {
    if (court.kind === 'volleyball') {
      const cg = new THREE.Group();
      cg.position.set(court.x, 0, court.z);
      for (const zPost of [-4.2, 4.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.55, 6), steelWhiteMat);
        post.position.set(0, 1.25, zPost);
        cg.add(post);
      }
      const net = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 0.95, 14, 4), netMat);
      net.rotation.y = Math.PI / 2;
      net.position.set(0, 1.95, 0);
      cg.add(net);
      root.add(cg);

      const ball = new THREE.Mesh(ballGeo, ballVolleyMat);
      root.add(ball);
      animatedBeachBalls.push({ mesh: ball, cx: court.x, cz: court.z, kind: 'volleyball', spanX: 3.6, phase: Math.random() * 6 });
    } else {
      const ball = new THREE.Mesh(ballGeo, ballAltinhaMat);
      root.add(ball);
      animatedBeachBalls.push({ mesh: ball, cx: court.x, cz: court.z, kind: 'altinha', radius: 2.3, phase: Math.random() * 6 });
    }
  }

  // 12. SISTEMA DE PEGADAS DE PÉ NA AREIA (`InstancedMesh` circular de 180 pegadas — zero GC / zero travamento!)
  const MAX_FOOTPRINTS = 180;
  const footprintGeo = new THREE.PlaneGeometry(0.20, 0.40);
  footprintGeo.rotateX(-Math.PI / 2);
  const footprintMat = new THREE.MeshStandardMaterial({
    color: '#b89460',
    roughness: 0.95,
    transparent: true,
    opacity: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  const footprintInst = new THREE.InstancedMesh(footprintGeo, footprintMat, MAX_FOOTPRINTS);
  footprintInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  footprintInst.frustumCulled = false;

  // Inicializa todas ocultas sob o solo
  for (let i = 0; i < MAX_FOOTPRINTS; i += 1) {
    dummy.position.set(0, -10, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    footprintInst.setMatrixAt(i, dummy.matrix);
  }
  root.add(footprintInst);

  let footprintCursor = 0;
  let footprintTotalAdded = 0;

  function addSandFootprint(x, z, yaw, isLeftFoot = true) {
    const sideOffset = isLeftFoot ? 0.13 : -0.13;
    const fx = x + Math.cos(yaw) * sideOffset;
    const fz = z - Math.sin(yaw) * sideOffset;
    dummy.position.set(fx, 0.024, fz);
    dummy.rotation.set(0, yaw + (isLeftFoot ? 0.06 : -0.06), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    footprintInst.setMatrixAt(footprintCursor, dummy.matrix);
    footprintInst.instanceMatrix.needsUpdate = true;
    footprintCursor = (footprintCursor + 1) % MAX_FOOTPRINTS;
    footprintTotalAdded += 1;
  }

  // 13. Cilindro holográfico de objetivo / missão ativa
  const beaconGeo = new THREE.CylinderGeometry(3.8, 3.8, 14, 20, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#ff2a85',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const missionBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  missionBeacon.position.set(274, 7, 22);

  const ringGeo = new THREE.RingGeometry(3.2, 4.3, 28);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide });
  const missionRing = new THREE.Mesh(ringGeo, ringMat);
  missionRing.rotation.x = -Math.PI / 2;
  missionRing.position.set(274, 0.2, 22);

  root.add(missionBeacon, missionRing);
  scene.add(root);

  function setBeaconTarget(x, z, color = '#ff2a85', visible = true) {
    missionBeacon.visible = visible;
    missionRing.visible = visible;
    if (!visible) return;
    missionBeacon.position.set(x, 7, z);
    missionRing.position.set(x, 0.22, z);
    beaconMat.color.set(color);
  }

  let ferrisWheelAngle = 0;

  function tickCity(elapsed, { nightFactor = 0, focusX = 300, focusZ = 28 } = {}) {
    // 1. Movimento da textura cáustica do mar + 3 ondas quebrando na areia de Vice Beach!
    if (waterTex) {
      waterTex.offset.x = (elapsed * 0.018) % 1;
      waterTex.offset.y = Math.sin(elapsed * 0.35) * 0.04;
    }
    for (const wc of waveCrests) {
      const cycle = ((elapsed * 0.38 + wc.phaseOffset / (Math.PI * 2)) % 1);
      // A onda vem de +18m no mar até a areia molhada (-2.5m) e se dissolve em espuma branca!
      const distFromShore = 18 * (1 - cycle) - 2.5;
      const crestH = Math.sin(cycle * Math.PI) * 0.55;
      wc.group.position.x = OCEAN_WATER_X + distFromShore;
      wc.group.position.y = -0.22 + crestH * 0.45;
      wc.foam.material.opacity = Math.sin(cycle * Math.PI) * 0.85;
    }

    // 2. Rotação contínua da Roda-Gigante e nivelamento gravimétrico das 10 cabines!
    ferrisWheelAngle = (elapsed * 0.24) % (Math.PI * 2);
    ferrisWheelSpinner.rotation.z = ferrisWheelAngle;
    for (const cab of ferrisCabins) {
      cab.pivot.rotation.z = -ferrisWheelAngle;
    }

    // 3. Trajetória parabólica das bolas de vôlei de praia e de altinha!
    for (const b of animatedBeachBalls) {
      const t = elapsed * 1.65 + b.phase;
      if (b.kind === 'volleyball') {
        const pingPong = Math.sin(t);
        const arc = Math.abs(Math.cos(t));
        b.mesh.position.set(b.cx + pingPong * b.spanX, 1.35 + arc * 2.55, b.cz + Math.sin(t * 0.5) * 0.8);
      } else {
        const ang = t * 1.25;
        const arc = Math.abs(Math.sin(t * 2.2));
        b.mesh.position.set(b.cx + Math.cos(ang) * b.radius, 0.95 + arc * 1.95, b.cz + Math.sin(ang) * b.radius);
      }
    }

    // 4. Postes de Luz nas Calçadas: acendem ao anoitecer (`nightFactor > 0.25`) e iluminam os arredores!
    const lampOn = Math.max(0, Math.min(1, (nightFactor - 0.22) / 0.45));
    if (lampOn > 0.02) {
      lampBulbMat.color.setRGB(0.25 + 0.75 * lampOn, 0.25 + 0.65 * lampOn, 0.32 + 0.35 * lampOn);
      lampHaloMat.opacity = lampOn * 0.36;
      groundGlowInst.visible = true;

      // Posiciona as 2 PointLights reais nos 2 postes mais próximos do jogador!
      let best1 = null;
      let best2 = null;
      let d1 = Infinity;
      let d2 = Infinity;
      for (const sl of layout.streetlights) {
        const dSq = (sl.x - focusX) * (sl.x - focusX) + (sl.z - focusZ) * (sl.z - focusZ);
        if (dSq < d1) {
          d2 = d1; best2 = best1;
          d1 = dSq; best1 = sl;
        } else if (dSq < d2) {
          d2 = dSq; best2 = sl;
        }
      }
      const chosen = [best1, best2];
      for (let i = 0; i < 2; i += 1) {
        const sl = chosen[i];
        if (sl) {
          activeStreetPointLights[i].position.set(sl.x, 5.8, sl.z);
          activeStreetPointLights[i].intensity = lampOn * 2.6;
        } else {
          activeStreetPointLights[i].intensity = 0;
        }
      }
    } else {
      lampBulbMat.color.set('#3a3f54');
      lampHaloMat.opacity = 0;
      groundGlowInst.visible = false;
      activeStreetPointLights[0].intensity = 0;
      activeStreetPointLights[1].intensity = 0;
    }

    // 5. Brilho pulsante do cofre do banco e do marcador de missão
    vaultGlowRing.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.08);
    missionRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.08);
    beaconMat.opacity = 0.26 + Math.sin(elapsed * 3.5) * 0.1;
  }

  return {
    root,
    colliders,
    layout,
    ferrisCabins,
    lootGroup,
    addSandFootprint,
    getFootprintCount: () => footprintTotalAdded,
    setBeaconTarget,
    tickCity
  };
}
