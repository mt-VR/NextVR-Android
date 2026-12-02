// Construção 3D otimizada (60 FPS Mobile, InstancedMesh para zero travamento!) do Estado de Leonida — v0.7.0:
// - OCEANO REALISTA: malha subdividida com ondas vértice a vértice animadas, cáusticas e 4 ondas 3D rolando/quebrando com espuma!
// - ARQUIPÉLAGO no horizonte leste (ilhas com colinas, faróis girando, resorts, espuma na orla e veleiros balançando) — fim do "só água vazia"!
// - Três cidades conectadas por GRANDES PONTES ESTAIADAS Monumentais (torres H-frame, estais em leque, guarda-neon e iluminação);
// - Rodovias curvas e diagonais reais (`SCENIC_ROADS`) + 3 larguras de via: Avenidas AMPLAS com canteiro central, Normais e RUAS ESTREITAS/Becos!
// - TÚNEIS rodoviários iluminados com portal de concreto, luzes âmbar internas e morro paisagístico por cima!
// - TREM EXPRESSO METRORAIL em movimento com 2 ESTAÇÕES de trem caminháveis (plataformas, cobertura, bancos e letreiro)!
// - AEROPORTO Internacional de Leonida (pista zebrada, jatos 3D, torre com radar girando, terminal entrável e avião voando no circuito!);
// - LOJAS ENTRÁVEIS A PÉ (24/7 Vice Mart, Ammu-Nation, Neon Threads) com interior completo e balcão de compra!
// - BANCO NACIONAL MONUMENTAL: pedra neoclássica texturizada, colunas, frontão, torre espelhada de vidro dourada e COFRE nos fundos!
// - Píer de Vice Beach com Roda-Gigante 3D ($70), Container secreto do Corvette, Postes de luz noturnos e Pegadas na areia!

import {
  THREE,
  buildingFacadeTexture,
  createRoadTexture,
  createSandTexture,
  createOceanWaterTexture,
  createBankStoneTexture,
  createMarbleFloorTexture,
  createRunwayTexture,
  makeCanvasTexture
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
  NARROW_ROADS,
  OFFSHORE_ISLANDS,
  ROAD_TUNNELS,
  AIRPORT_DATA,
  TRAIN_LINE,
  ENTERABLE_SHOPS,
  BANK_INTERIOR,
  CORVETTE_CONTAINER,
  FERRIS_WHEEL,
  POINTS_OF_INTEREST,
  generateCityLayout,
  getAvenueWidth,
  getStreetWidth
} from '../data/city.js';

// Placa de texto em canvas para letreiros neon e placas de estação/aeroporto!
function makeSignTexture(text, { w = 512, h = 128, bg = '#070b14', fg = '#00f5d4', font = '900 64px Arial Black, sans-serif' } = {}) {
  return makeCanvasTexture(w, h, (ctx, cw, ch) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, cw - 16, ch - 16);
    ctx.shadowColor = fg;
    ctx.shadowBlur = 26;
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw * 0.5, ch * 0.54);
    ctx.shadowBlur = 0;
    ctx.fillText(text, cw * 0.5, ch * 0.54);
  });
}

export function buildCityScene(scene, { shadows = false } = {}) {
  const root = new THREE.Group();
  root.name = 'vice-leonida-city';

  const layout = generateCityLayout();
  const colliders = []; // Caixas { minX, maxX, minZ, maxZ } para colisão rápida

  // 1. OCEANO ATLÂNTICO REALISTA: malha densa com ondas vértice a vértice + cáusticas + reflexo especular intenso!
  const waterTex = createOceanWaterTexture();
  const waterGeo = new THREE.PlaneGeometry(3600, 3600, 80, 80);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex || null,
    color: '#0a8db8',
    roughness: 0.055,
    metalness: 0.62,
    envMapIntensity: 2.1,
    transparent: true,
    opacity: 0.97
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.62; // manter abaixo do topo do solo (y=0) mesmo na crista máxima!
  root.add(water);
  // Guarda a posição original dos vértices para deslocar as ondas a cada frame!
  const waterBasePositions = Float32Array.from(waterGeo.attributes.position.array);

  // Mar de ALCANCE TOTAL até o horizonte (malha plana enorme por baixo das ondas próximas):
  // do Deck da praia, o olhar encontra água até onde o céu começa — igual praia real!
  const farWaterTex = createOceanWaterTexture();
  if (farWaterTex) {
    farWaterTex.repeat.set(160, 160);
  }
  const farWater = new THREE.Mesh(
    new THREE.PlaneGeometry(15000, 15000),
    new THREE.MeshStandardMaterial({
      map: farWaterTex || null,
      color: '#0a7fa8', // quase o tom do mar próximo (#0a8db8) — transição invisível a ~1.8km de distância!
      roughness: 0.09,
      metalness: 0.5,
      envMapIntensity: 1.6
    })
  );
  farWater.rotation.x = -Math.PI / 2;
  // Bem abaixo do fundo máximo das ondas (-0.62 - 0.6 = -1.22) — sem z-fighting nem flutuação no cavado das ondas!
  farWater.position.y = -1.28;
  root.add(farWater);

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

  // PENÍNSULA DO AEROPORTO INTERNACIONAL DE LEONIDA (aterro a oeste de Downtown!)
  const airportLandW = AIRPORT_DATA.landXMax - AIRPORT_DATA.landXMin;
  const airportLandD = AIRPORT_DATA.landZMax - AIRPORT_DATA.landZMin;
  const airportLand = new THREE.Mesh(new THREE.BoxGeometry(airportLandW, 0.8, airportLandD), grassMat);
  airportLand.position.set((AIRPORT_DATA.landXMin + AIRPORT_DATA.landXMax) * 0.5, -0.4, (AIRPORT_DATA.landZMin + AIRPORT_DATA.landZMax) * 0.5);
  root.add(airportLand);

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

  // 2.5 ARQUIPÉLAGO OCEÂNICO NO HORIZONTE — adeus, "água atrás de água"!
  const islandGrassMat = new THREE.MeshStandardMaterial({ color: '#2e6b4f', roughness: 0.88 });
  const islandHillMat = new THREE.MeshStandardMaterial({ color: '#24503a', roughness: 0.92 });
  const islandSandMat = new THREE.MeshStandardMaterial({ map: sandTex || null, color: '#efd9a4', roughness: 0.85 });
  const foamRingMat = new THREE.MeshBasicMaterial({ color: '#eefcff', transparent: true, opacity: 0.6, depthWrite: false });
  const lighthouseWhite = new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.55 });
  const lighthouseRed = new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.55 });
  const lighthouseGlass = new THREE.MeshBasicMaterial({ color: '#ffe066' });
  const resortMat = new THREE.MeshStandardMaterial({ color: '#fdf6ec', roughness: 0.5 });
  const resortRoofMat = new THREE.MeshStandardMaterial({ color: '#e07a5f', roughness: 0.6 });
  const poolGlowMat = new THREE.MeshBasicMaterial({ color: '#19e3c6' });
  const lighthouseBeams = [];
  const sailboats = [];

  for (const isl of OFFSHORE_ISLANDS) {
    const isleGroup = new THREE.Group();
    isleGroup.position.set(isl.x, 0, isl.z);

    // Orla de areia elíptica + espuma quebrando ao redor da ilha!
    const sandDisc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.14, 2.1, 26), islandSandMat);
    sandDisc.scale.set(isl.rx, 1, isl.rz);
    sandDisc.position.y = -0.55;
    isleGroup.add(sandDisc);
    const foamRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.13, 36), foamRingMat);
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.scale.set(isl.rx, isl.rz, 1);
    foamRing.position.y = 0.09;
    isleGroup.add(foamRing);

    // Domo/colina verde da ilha (quanto maior a altura declarada, mais monumental a colina!)
    const domeH = Math.max(2.6, isl.height * 0.62);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), islandGrassMat);
    dome.scale.set(isl.rx * 0.82, domeH, isl.rz * 0.82);
    dome.position.y = 0.55;
    isleGroup.add(dome);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 9), islandHillMat);
    hill.scale.set(isl.rx * 0.42, isl.height, isl.rz * 0.42);
    hill.position.set(isl.rx * 0.08, isl.height * 0.5 + 0.4, -isl.rz * 0.06);
    isleGroup.add(hill);

    // FAROIL com feixe de luz giratório (visto de Vice Beach à noite!)
    if (isl.hasLighthouse) {
      const lh = new THREE.Group();
      const lhBaseY = isl.height + 0.4;
      const towerH = 11.5;
      const segH = towerH / 5;
      for (let s = 0; s < 5; s += 1) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - s * 0.14, 1.66 - s * 0.14, segH + 0.08, 12), s % 2 === 0 ? lighthouseRed : lighthouseWhite);
        seg.position.y = lhBaseY + segH * (s + 0.5);
        lh.add(seg);
      }
      const lhCap = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 1.15, 12), new THREE.MeshStandardMaterial({ color: '#1b1e27', roughness: 0.6 }));
      lhCap.position.y = lhBaseY + towerH + 0.55;
      const lhLamp = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), lighthouseGlass);
      lhLamp.position.y = lhBaseY + towerH + 1.45;
      const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.6, 12), new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.5 }));
      lhRoof.position.y = lhBaseY + towerH + 2.6;
      // Feixe de luz rotativo (dois cones opostos translúcidos)
      const beamGroup = new THREE.Group();
      beamGroup.position.y = lhBaseY + towerH + 1.45;
      const beamMat = new THREE.MeshBasicMaterial({ color: '#fff7ae', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
      for (const side of [1, -1]) {
        const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 34, 10, 1, true), beamMat);
        beam.rotation.z = side * (Math.PI / 2 + 0.06);
        beam.position.x = side * 17;
        beamGroup.add(beam);
      }
      lh.add(lhCap, lhLamp, lhRoof, beamGroup);
      lh.position.set(-isl.rx * 0.28, 0, isl.rz * 0.22);
      isleGroup.add(lh);
      lighthouseBeams.push(beamGroup);
    }

    // RESORT TROPICAL com piscina turquesa de borda infinita!
    if (isl.hasResort) {
      const resort = new THREE.Group();
      const resortHeights = [9, 14, 6.5];
      const resortOffsets = [[-16, -8], [2, 6], [17, -14]];
      for (let rIdx = 0; rIdx < 3; rIdx += 1) {
        const rh = resortHeights[rIdx];
        const tower = new THREE.Mesh(new THREE.BoxGeometry(9.5, rh, 8), resortMat);
        tower.position.set(resortOffsets[rIdx][0], rh * 0.5 + domeH * 0.32, resortOffsets[rIdx][1]);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.7, 8.7), resortRoofMat);
        roof.position.set(resortOffsets[rIdx][0], rh + domeH * 0.32 + 0.35, resortOffsets[rIdx][1]);
        resort.add(tower, roof);
      }
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 6.5), poolGlowMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, domeH * 0.34 + 0.06, -1);
      resort.add(pool);
      isleGroup.add(resort);
    }
    root.add(isleGroup);

    // Veleiros balançando perto da ilha (casco + mastro + vela triangular!)
    for (let b = 0; b < 2; b += 1) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.42, 4.6, 8, 1), new THREE.MeshStandardMaterial({ color: b === 0 ? '#8d6346' : '#f8f9fa', roughness: 0.6 }));
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1, 1, 0.55);
      hull.position.y = 0.16;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6), new THREE.MeshStandardMaterial({ color: '#5a4632' }));
      mast.position.y = 2.4;
      const sailShape = new THREE.Shape();
      sailShape.moveTo(0, 0);
      sailShape.lineTo(0, 3.9);
      sailShape.lineTo(2.35, 0.25);
      sailShape.closePath();
      const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
      sail.position.set(0.12, 0.55, 0);
      boat.add(hull, mast, sail);
      const ang = (b * 2.4 + isl.z * 0.01) % (Math.PI * 2);
      boat.position.set(isl.x + Math.cos(ang) * (isl.rx + 16 + b * 9), 0, isl.z + Math.sin(ang) * (isl.rz + 13 + b * 7));
      boat.rotation.y = ang + 1.2;
      root.add(boat);
      sailboats.push({ group: boat, phase: ang * 3, baseYaw: boat.rotation.y });
    }
  }

  // 2.6 SERRAS COSTEIRAS NO HORIZONTE DISTANTE (silhuetas azuis esmaecidas ao longe!)
  const mountainMat = new THREE.MeshStandardMaterial({ color: '#1a2f42', roughness: 0.95, flatShading: true });
  const mountainSpots = [
    [1420, -760, 210, 260], [1550, -180, 260, 320], [1380, 330, 180, 240], [1520, 830, 230, 290], [1250, 1080, 200, 250]
  ];
  for (const [mx, mz, mRadius, mHeight] of mountainSpots) {
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), mountainMat);
    mountain.scale.set(mRadius, mHeight, mRadius * 0.8);
    mountain.position.set(mx, mHeight * 0.5 - 6, mz);
    root.add(mountain);
  }

  // 4 Faixas de Ondas 3D rolantes/quebrando com espuma branca volumétrica + contrafluxo na beira d'água!
  const waveCrests = [];
  const waveBodyMat = new THREE.MeshStandardMaterial({
    color: '#0aa4cc',
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.9,
    emissive: '#013b52',
    emissiveIntensity: 0.35
  });
  const waveFaceMat = new THREE.MeshStandardMaterial({
    color: '#5fd4e8',
    roughness: 0.05,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
    emissive: '#0b4b63',
    emissiveIntensity: 0.6
  });
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#f4feff',
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  for (let wIdx = 0; wIdx < 4; wIdx += 1) {
    const wg = new THREE.Group();
    // Corpo principal da onda: tubo cilíndrico achatado e alongado (cristas oceânicas!)
    const waveTube = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.78, 975, 12, 1), waveBodyMat);
    waveTube.rotation.x = Math.PI / 2;
    waveTube.scale.set(2.1, 1, 0.58);
    // Face côncava vítrea voltada para a praia (reflexo turquesa-esmeralda!)
    const waveFace = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 975, 12, 1, true, Math.PI * 1.15, Math.PI * 0.7), waveFaceMat);
    waveFace.rotation.x = Math.PI / 2;
    waveFace.scale.set(1.9, 1, 0.55);
    waveFace.position.set(0.55, 0.12, 0);
    // Espuma quebrando na crista
    const foamStrip = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 975), foamMat.clone());
    foamStrip.rotation.x = -Math.PI / 2;
    foamStrip.position.set(-2.1, 0.1, 0);
    // Borrifo branco acima da crista
    const sprayStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 975), foamMat.clone());
    sprayStrip.rotation.x = -Math.PI / 2;
    sprayStrip.position.set(0.35, 0.34, 0);
    wg.add(waveTube, waveFace, foamStrip, sprayStrip);
    wg.position.set(OCEAN_WATER_X + 14 + wIdx * 10.5, -0.02, 0);
    root.add(wg);
    waveCrests.push({ group: wg, foam: foamStrip, spray: sprayStrip, phaseOffset: (wIdx / 4) * Math.PI * 2 });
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

  // 4. MALHA VIÁRIA COM 3 LARGURAS: Avenidas AMPLAS (28m, canteiro central), NORMAIS (18m) e RUAS ESTREITAS (9m)!
  const medianMat = new THREE.MeshStandardMaterial({ color: '#3b6e52', roughness: 0.9 });
  const medianCurbMat = new THREE.MeshStandardMaterial({ color: '#ced4da', roughness: 0.7 });
  const medianStripeMat = new THREE.MeshBasicMaterial({ color: '#ffd166' });

  for (const ax of AVENUES_X) {
    const axWidth = getAvenueWidth(ax);
    const isWide = axWidth >= 24;
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(axWidth + SIDEWALK_WIDTH * 2, 0.14, 950),
      concreteMat
    );
    sidewalk.position.set(ax, 0.04, 0);
    root.add(sidewalk);

    if (isWide) {
      // Avenida AMPLA: duas pistas separadas por CANTEIRO CENTRAL ajardinado com meio-fio e faixas amarelas!
      const laneW = (axWidth - 3.6) * 0.5;
      for (const side of [-1, 1]) {
        const lane = new THREE.Mesh(new THREE.PlaneGeometry(laneW, 945), roadMatNS);
        lane.rotation.x = -Math.PI / 2;
        lane.position.set(ax + side * (3.6 * 0.5 + laneW * 0.5), 0.125, 0);
        root.add(lane);
      }
      const median = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 945), medianMat);
      median.position.set(ax, 0.15, 0);
      root.add(median);
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 945), medianCurbMat);
        curb.position.set(ax + side * 1.85, 0.16, 0);
        const yellowLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 945), medianStripeMat);
        yellowLine.rotation.x = -Math.PI / 2;
        yellowLine.position.set(ax + side * 2.35, 0.132, 0);
        root.add(curb, yellowLine);
      }
    } else {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(axWidth, 945), roadMatNS);
      road.rotation.x = -Math.PI / 2;
      road.position.set(ax, 0.125, 0);
      root.add(road);
    }
  }

  for (const sz of STREETS_Z) {
    const szWidth = getStreetWidth(sz);
    const hasBridge = BRIDGE_ZS.includes(sz);
    if (hasBridge) {
      const len = 335 - (-455);
      const cx = (-455 + 335) * 0.5;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, szWidth), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.135, sz);
      root.add(road);

      const bridgeLen = CANAL_MAX_X - CANAL_MIN_X + 16;
      const bridgeCx = (CANAL_MIN_X + CANAL_MAX_X) * 0.5;
      const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.8, szWidth + 6), concreteMat);
      bridgeDeck.position.set(bridgeCx, -0.18, sz);
      root.add(bridgeDeck);

      const railMat = new THREE.MeshBasicMaterial({ color: sz === 0 ? '#ff2a85' : '#00f5d4' });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 1.35, 0.6), railMat);
        rail.position.set(bridgeCx, 0.82, sz + side * (szWidth * 0.5 + 2.2));
        root.add(rail);
      }
    } else if (szWidth >= 24) {
      // Rua Leste-Oeste AMPLA (eixo monumental): canteiro central ajardinado também!
      const eastLen = 335 - (-116);
      const westLen = -190 - (-455);
      const laneW = (szWidth - 3.6) * 0.5;
      for (const seg of [[-116, 335], [-455, -190]]) {
        const segLen = seg[1] - seg[0];
        const segCx = (seg[0] + seg[1]) * 0.5;
        for (const side of [-1, 1]) {
          const lane = new THREE.Mesh(new THREE.PlaneGeometry(segLen, laneW), roadMatEW);
          lane.rotation.x = -Math.PI / 2;
          lane.position.set(segCx, 0.128, sz + side * (3.6 * 0.5 + laneW * 0.5));
          root.add(lane);
        }
        const medianEW = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.28, 3.6), medianMat);
        medianEW.position.set(segCx, 0.155, sz);
        root.add(medianEW);
        for (const side of [-1, 1]) {
          const guardLine = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 0.26), medianStripeMat);
          guardLine.rotation.x = -Math.PI / 2;
          guardLine.position.set(segCx, 0.135, sz + side * 2.32);
          root.add(guardLine);
        }
      }
    } else {
      const eastLen = 335 - (-116);
      const eastRoad = new THREE.Mesh(new THREE.PlaneGeometry(eastLen, szWidth), roadMatEW);
      eastRoad.rotation.x = -Math.PI / 2;
      eastRoad.position.set((-116 + 335) * 0.5, 0.13, sz);
      root.add(eastRoad);

      const westLen = -190 - (-455);
      const westRoad = new THREE.Mesh(new THREE.PlaneGeometry(westLen, szWidth), roadMatEW);
      westRoad.rotation.x = -Math.PI / 2;
      westRoad.position.set((-455 + -190) * 0.5, 0.13, sz);
      root.add(westRoad);
    }
  }

  // RUAS ESTREITAS E BECOS URBANOS (9m — asfalto escuro sem calçada, atalhos de fuga!)
  const narrowRoadMat = new THREE.MeshStandardMaterial({ color: '#1e212b', roughness: 0.88 });
  const narrowLineMat = new THREE.MeshBasicMaterial({ color: '#e9ecef' });
  for (const nr of NARROW_ROADS) {
    if (nr.axis === 'z') {
      const len = nr.zMax - nr.zMin;
      const alley = new THREE.Mesh(new THREE.PlaneGeometry(nr.width, len), narrowRoadMat);
      alley.rotation.x = -Math.PI / 2;
      alley.position.set(nr.x, 0.118, (nr.zMin + nr.zMax) * 0.5);
      root.add(alley);
      const dashCount = Math.floor(len / 9);
      for (let d = 0; d < dashCount; d += 1) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.6), narrowLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(nr.x, 0.126, nr.zMin + 6 + d * 9);
        root.add(dash);
      }
    } else {
      const len = nr.xMax - nr.xMin;
      const alley = new THREE.Mesh(new THREE.PlaneGeometry(len, nr.width), narrowRoadMat);
      alley.rotation.x = -Math.PI / 2;
      alley.position.set((nr.xMin + nr.xMax) * 0.5, 0.118, nr.z);
      root.add(alley);
      const dashCount = Math.floor(len / 9);
      for (let d = 0; d < dashCount; d += 1) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.24), narrowLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(nr.xMin + 6 + d * 9, 0.126, nr.z);
        root.add(dash);
      }
    }
  }

  // GRANDES PONTES ESTAIADAS MONUMENTAIS INTERLIGANDO AS 3 CIDADES
  // Torres H-frame altíssimas + estais em leque, vigas de concreto, guarda-neon e iluminação de ponte!
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#eef1f5', roughness: 0.42, metalness: 0.22 });
  const trussMat = new THREE.MeshStandardMaterial({ color: '#495057', roughness: 0.5, metalness: 0.6 });

  for (const br of INTERCITY_BRIDGES) {
    const horiz = !!br.isEastWest; // Ponte Leste-Oeste (Viaduto do Aeroporto)
    const bLen = horiz ? (br.xMax - br.xMin + 14) : (br.zMax - br.zMin + 14);
    const bCz = horiz ? br.z : (br.zMin + br.zMax) * 0.5;
    const bCx = horiz ? (br.xMin + br.xMax) * 0.5 : br.x;
    const pylonH = br.pylonHeight || 42;
    const cableMat = new THREE.MeshBasicMaterial({ color: br.color });
    const acrossSigns = [-1, 1];

    // Tabuleiro + pista + longarinas laterais metálicas
    const deckGeo = horiz ? new THREE.BoxGeometry(bLen, 1.15, br.width + 6) : new THREE.BoxGeometry(br.width + 6, 1.15, bLen);
    const deck = new THREE.Mesh(deckGeo, concreteMat);
    deck.position.set(bCx, -0.18, bCz);
    const roadSurface = new THREE.Mesh(
      horiz ? new THREE.PlaneGeometry(bLen, br.width) : new THREE.PlaneGeometry(br.width, bLen),
      horiz ? roadMatEW : roadMatNS
    );
    roadSurface.rotation.x = -Math.PI / 2;
    roadSurface.position.set(bCx, 0.43, bCz);
    root.add(deck, roadSurface);

    // Longarinas + guarda-corpos em neon cor da ponte
    for (const side of acrossSigns) {
      const truss = new THREE.Mesh(
        horiz ? new THREE.BoxGeometry(bLen, 1.5, 0.55) : new THREE.BoxGeometry(0.55, 1.5, bLen),
        trussMat
      );
      truss.position.set(
        horiz ? bCx : bCx + side * (br.width * 0.5 + 0.4),
        1.05,
        horiz ? bCz + side * (br.width * 0.5 + 0.4) : bCz
      );
      const guard = new THREE.Mesh(
        horiz ? new THREE.BoxGeometry(bLen, 0.5, 0.42) : new THREE.BoxGeometry(0.42, 0.5, bLen),
        cableMat
      );
      guard.position.set(
        horiz ? bCx : bCx + side * (br.width * 0.5 + 2.6),
        1.95,
        horiz ? bCz + side * (br.width * 0.5 + 2.6) : bCz
      );
      const guardNeon = new THREE.Mesh(
        horiz ? new THREE.BoxGeometry(bLen, 0.16, 0.2) : new THREE.BoxGeometry(0.2, 0.16, bLen),
        cableMat
      );
      guardNeon.position.set(
        horiz ? bCx : bCx + side * (br.width * 0.5 + 2.6),
        2.28,
        horiz ? bCz + side * (br.width * 0.5 + 2.6) : bCz
      );
      root.add(truss, guard, guardNeon);
    }

    // Duas TORRES H-FRAME gigantes com vigas de contraventamento e neon no topo!
    const towerOffsets = [-bLen * 0.24, bLen * 0.24];
    const stays = []; // {ax,ay,az, bx,by,bz} para InstancedMesh
    for (const towerAlong of towerOffsets) {
      const tAlong = towerAlong; // relativo ao centro do vão
      const tWorld = (off, across) => horiz
        ? [bCx + tAlong + off, across] : [bCx + across, bCz + tAlong + off];

      for (const side of acrossSigns) {
        const acrossOff = side * (br.width * 0.5 + 2.45);
        const [colX, colZ] = tWorld(0, acrossOff);
        const column = new THREE.Mesh(new THREE.BoxGeometry(2.5, pylonH, 3.1), pylonMat);
        column.position.set(colX, pylonH * 0.5 + 0.4, colZ);
        root.add(column);
        // Capitel neon no topo da coluna
        const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 3.6), cableMat);
        cap.position.set(colX, pylonH + 0.75, colZ);
        root.add(cap);
        // Colisor da coluna para Rafael não atravessar
        colliders.push(horiz
          ? { minX: colX - 1.4, maxX: colX + 1.4, minZ: colZ - 1.7, maxZ: colZ + 1.7, height: pylonH }
          : { minX: colX - 1.4, maxX: colX + 1.4, minZ: colZ - 1.7, maxZ: colZ + 1.7, height: pylonH });
      }
      // Vigas de contraventamento (H-frame): uma acima do tabuleiro, uma no topo!
      const [midBeamX, midBeamZ] = tWorld(0, 0);
      const midBeam = new THREE.Mesh(
        horiz ? new THREE.BoxGeometry(3.1, 2.1, br.width + 9.4) : new THREE.BoxGeometry(br.width + 9.4, 2.1, 3.1),
        pylonMat
      );
      midBeam.position.set(midBeamX, pylonH * 0.52, midBeamZ);
      const topBeam = new THREE.Mesh(
        horiz ? new THREE.BoxGeometry(2.6, 2.6, br.width + 10.2) : new THREE.BoxGeometry(br.width + 10.2, 2.6, 2.6),
        cableMat
      );
      topBeam.position.set(midBeamX, pylonH * 0.88, midBeamZ);
      root.add(midBeam, topBeam);

      // ESTAIS EM LEQUE: do topo da torre até o tabuleiro dos dois lados (cada lado do vão!)
      for (const side of acrossSigns) {
        const acrossOff = side * (br.width * 0.5 + 2.45);
        const [topX, topZ] = tWorld(0, acrossOff);
        const topY = pylonH - 0.4;
        const fanStep = (bLen * 0.5 - 5) / 5;
        for (const dir of [-1, 1]) {
          for (let k = 1; k <= 5; k += 1) {
            const attach = 4 + k * fanStep;
            const [ax2, az2] = tWorld(dir * attach, acrossOff * 0.62);
            stays.push({ ax: topX, ay: topY, az: topZ, bx: ax2, by: 1.35, bz: az2 });
          }
        }
      }
    }

    // Estalhos como InstancedMesh (uma única draw call por ponte!)
    const stayGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 5);
    const stayInst = new THREE.InstancedMesh(stayGeo, cableMat, stays.length);
    const dummyStay = new THREE.Object3D();
    const upVec = new THREE.Vector3(0, 1, 0);
    const stayA = new THREE.Vector3();
    const stayB = new THREE.Vector3();
    stays.forEach((s, i) => {
      stayA.set(s.ax, s.ay, s.az);
      stayB.set(s.bx, s.by, s.bz);
      const dirVec = new THREE.Vector3().subVectors(stayB, stayA);
      const len = dirVec.length();
      dummyStay.position.copy(stayA).addScaledVector(dirVec, 0.5);
      dummyStay.quaternion.setFromUnitVectors(upVec, dirVec.normalize());
      dummyStay.scale.set(1, len, 1);
      dummyStay.updateMatrix();
      stayInst.setMatrixAt(i, dummyStay.matrix);
    });
    root.add(stayInst);

    // Luzes de iluminação do tabuleiro (bico de luz a cada 12m nos dois lados)
    const lightEvery = 12;
    const lightCount = Math.floor(bLen / lightEvery) * 2;
    const lampGeo = new THREE.SphereGeometry(0.32, 6, 5);
    const lampInst = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: '#fff3c4' }), lightCount);
    let lampIdx = 0;
    for (let li = 0; li < Math.floor(bLen / lightEvery); li += 1) {
      const alongPos = -bLen * 0.5 + 6 + li * lightEvery;
      for (const side of acrossSigns) {
        const acrossOff = side * (br.width * 0.5 + 0.4);
        if (horiz) dummyStay.position.set(bCx + alongPos, 1.9, bCz + acrossOff);
        else dummyStay.position.set(bCx + acrossOff, 1.9, bCz + alongPos);
        dummyStay.rotation.set(0, 0, 0);
        dummyStay.scale.set(1, 1, 1);
        dummyStay.updateMatrix();
        lampInst.setMatrixAt(lampIdx, dummyStay.matrix);
        lampIdx += 1;
      }
    }
    root.add(lampInst);

    // Faróis vermelhos de aviação no topo das torres
    for (const towerAlong of towerOffsets) {
      const [topX, topZ] = horiz ? [bCx + towerAlong, bCz] : [bCx, bCz + towerAlong];
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
      beacon.position.set(topX, pylonH + 1.6, topZ);
      root.add(beacon);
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

  // Cruzamentos com placas de logradouro VERDE-FLORIDA (padrão Miami: avenidas N–S × ruas enumeradas E–O)
  const AVENUE_NAMES = Object.freeze({
    '-420': 'DIXIE HWY',
    '-240': 'BISCAYNE BLVD',
    '-90': 'ALTON RD',
    '40': 'WASHINGTON AVE',
    '170': 'COLLINS AVE',
    '300': 'OCEAN DR'
  });
  const STREET_NAMES = Object.freeze({
    '-440': '15TH ST',
    '-280': '13TH ST',
    '-140': '11TH ST',
    '0': '9TH ST',
    '140': '7TH ST',
    '280': '5TH ST',
    '430': '1ST ST'
  });
  const signMatCache = new Map();
  const signMaterial = text => {
    let mat = signMatCache.get(text);
    if (!mat) {
      const tex = makeCanvasTexture(512, 72, (ctx, cw, ch) => {
        ctx.fillStyle = '#0d5c3f'; // verde institucional Florida DOT
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = '#f2f6f2';
        ctx.lineWidth = 4;
        ctx.strokeRect(6, 6, cw - 12, ch - 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 37px "Arial Black", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cw * 0.5, ch * 0.54);
      });
      mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
      signMatCache.set(text, mat);
    }
    return mat;
  };
  const signBladeGeo = new THREE.PlaneGeometry(3.15, 0.44);
  const signPoleGeo = new THREE.CylinderGeometry(0.07, 0.09, 3.5, 6);
  const signPoleMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.45, metalness: 0.7 });
  const signSlots = [];
  for (const ax of AVENUES_X) {
    for (const sz of STREETS_Z) {
      signSlots.push({
        x: ax + getAvenueWidth(ax) * 0.5 + 1.15,
        z: sz + getStreetWidth(sz) * 0.5 + 1.15,
        avenue: AVENUE_NAMES[String(ax)] || 'VICE AVE',
        street: STREET_NAMES[String(sz)] || 'VICE ST'
      });
    }
  }
  const signPoleInst = new THREE.InstancedMesh(signPoleGeo, signPoleMat, signSlots.length);
  signSlots.forEach((slot, i) => {
    dummy.position.set(slot.x, 1.75, slot.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signPoleInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(signPoleInst);
  // Lâminas: 1 InstancedMesh por texto único (13 desenhos no total — zero desperdício)
  const bladeMatrix = (slot, y, faceStreet) => {
    dummy.position.set(slot.x, y, slot.z);
    dummy.rotation.set(0, faceStreet ? Math.PI / 2 : 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };
  const avenueGroups = new Map();
  const streetGroups = new Map();
  for (const slot of signSlots) {
    if (!avenueGroups.has(slot.avenue)) avenueGroups.set(slot.avenue, []);
    avenueGroups.get(slot.avenue).push(bladeMatrix(slot, 3.12, false));
    if (!streetGroups.has(slot.street)) streetGroups.set(slot.street, []);
    streetGroups.get(slot.street).push(bladeMatrix(slot, 2.62, true));
  }
  const addBladeSet = groups => {
    for (const [text, matrices] of groups) {
      const inst = new THREE.InstancedMesh(signBladeGeo, signMaterial(text), matrices.length);
      matrices.forEach((m, i) => inst.setMatrixAt(i, m));
      root.add(inst);
    }
  };
  addBladeSet(avenueGroups);
  addBladeSet(streetGroups);

  // 5. BANCO NACIONAL DE LEONIDA MONUMENTAL (pedra neoclássica texturizada, colunas, frontão e TORRE de vidro espelhada!)
  const bankGroup = new THREE.Group();
  const bankStoneTex = createBankStoneTexture();
  const marbleFloorTex = createMarbleFloorTexture();
  const marbleMat = new THREE.MeshStandardMaterial({ map: bankStoneTex || null, color: '#ffffff', roughness: 0.5, metalness: 0.14 });
  const marbleFloorMat = new THREE.MeshStandardMaterial({ map: marbleFloorTex || null, color: '#ffffff', roughness: 0.18, metalness: 0.42, envMapIntensity: 1.4 });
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

  // Verga superior + FRIEZE DOURADO "BANCO NACIONAL DE LEONIDA" + escadaria e tapete vermelho!
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallThick * 1.3, 3.2, 10.6), marbleMat);
  lintel.position.set(bxMax, bh - 1.6, BANK_INTERIOR.centerZ);
  const friezeTex = makeSignTexture('BANCO NACIONAL DE LEONIDA', { w: 1024, h: 96, fg: '#ffd166', bg: '#141109', font: '900 52px Georgia, serif' });
  const frieze = friezeTex
    ? new THREE.Mesh(new THREE.PlaneGeometry(24, 2.3), new THREE.MeshBasicMaterial({ map: friezeTex }))
    : new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 18), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
  frieze.position.set(bxMax + 0.95, bh - 1.55, BANK_INTERIOR.centerZ);
  if (friezeTex) frieze.rotation.y = Math.PI / 2;
  bankGroup.add(wallNorth, wallSouth, wallWest, frontLeft, frontRight, lintel, frieze);

  // Escadaria monumental na frente + tapete vermelho até a porta!
  const stairSteps = [
    { offset: 1.1, width: 16, height: 0.42 },
    { offset: 2.5, width: 13, height: 0.26 },
    { offset: 3.8, width: 10, height: 0.13 }
  ];
  for (const step of stairSteps) {
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, step.height, step.width), marbleMat);
    stepMesh.position.set(bxMax + step.offset, step.height * 0.5, BANK_INTERIOR.centerZ);
    bankGroup.add(stepMesh);
  }
  const redCarpet = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 5.4), new THREE.MeshStandardMaterial({ color: '#8d0801', roughness: 0.85 }));
  redCarpet.rotation.x = -Math.PI / 2;
  redCarpet.position.set(bxMax + 8.1, 0.02, BANK_INTERIOR.centerZ);
  bankGroup.add(redCarpet);

  // 6 COLUNAS CORÍNTIAS colossais (fuste estriado + capitel duplo + base) flanqueando a porta!
  const colGeo = new THREE.CylinderGeometry(0.6, 0.74, bh * 0.9, 14);
  const capGeo = new THREE.BoxGeometry(1.75, 0.62, 1.75);
  const baseGeo = new THREE.BoxGeometry(1.7, 0.5, 1.7);
  for (const czCol of [-77.6, -72.4, -57.6, -52.4]) {
    const col = new THREE.Mesh(colGeo, marbleMat);
    col.position.set(bxMax + 2.1, bh * 0.45, czCol);
    const capital = new THREE.Mesh(capGeo, marbleMat);
    capital.position.set(bxMax + 2.1, bh * 0.9 + 0.3, czCol);
    const colBase = new THREE.Mesh(baseGeo, marbleMat);
    colBase.position.set(bxMax + 2.1, 0.25, czCol);
    bankGroup.add(col, capital, colBase);
  }

  // FRONTÃO TRIANGULAR clássico acima da entrada (extrusão do triângulo neoclássico)!
  const pedimentShape = new THREE.Shape();
  pedimentShape.moveTo(-19, 0);
  pedimentShape.lineTo(19, 0);
  pedimentShape.lineTo(0, 5.6);
  pedimentShape.closePath();
  const pedimentGeo = new THREE.ExtrudeGeometry(pedimentShape, { depth: 2.3, bevelEnabled: false });
  pedimentGeo.rotateY(Math.PI / 2);
  const pediment = new THREE.Mesh(pedimentGeo, marbleMat);
  pediment.position.set(bxMax + 1.05, bh + 1.15, BANK_INTERIOR.centerZ);
  bankGroup.add(pediment);
  // Disco solar dourado no centro do frontão
  const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.35, 18), goldVaultMat);
  sunDisc.rotation.z = Math.PI / 2;
  sunDisc.position.set(bxMax + 2.35, bh + 2.6, BANK_INTERIOR.centerZ);
  bankGroup.add(sunDisc);

  // TORRE CORPORATIVA DE VIDRO ESPELHADO erguendo-se acima do pódio de granito (skyline de Leônida!)
  const towerHeight = BANK_INTERIOR.towerHeight || 42;
  const bankTowerTex = buildingFacadeTexture({ wall: '#121c2e', accent: '#24344f', neon: '#ffd166', style: 'skyscraper' });
  const bankTowerMat = new THREE.MeshStandardMaterial({ map: bankTowerTex || null, color: '#9db8d6', roughness: 0.16, metalness: 0.78, envMapIntensity: 1.7 });
  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(30, towerHeight, 22), bankTowerMat);
  towerBody.position.set(BANK_INTERIOR.centerX, bh + 1.2 + towerHeight * 0.5, BANK_INTERIOR.centerZ);
  bankGroup.add(towerBody);
  const towerSetback = new THREE.Mesh(new THREE.BoxGeometry(21, 9, 15), bankTowerMat);
  towerSetback.position.set(BANK_INTERIOR.centerX, bh + 1.2 + towerHeight + 4.5, BANK_INTERIOR.centerZ);
  bankGroup.add(towerSetback);
  // Antena dourada + farol de aviação no topo (blink na tickCity!)
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 10.5, 8), goldVaultMat);
  antenna.position.set(BANK_INTERIOR.centerX, bh + 1.2 + towerHeight + 9 + 4.5, BANK_INTERIOR.centerZ);
  const bankBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
  bankBeacon.position.set(BANK_INTERIOR.centerX, bh + 1.2 + towerHeight + 9 + 9.9, BANK_INTERIOR.centerZ);
  bankGroup.add(antenna, bankBeacon);

  // Lustres de cristal no saguão do banco (brilho quente sobre o mármore!)
  const chandelierMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd166', emissiveIntensity: 1.6, roughness: 0.3 });
  for (const chandZ of [BANK_INTERIOR.centerZ - 9, BANK_INTERIOR.centerZ + 9]) {
    const chandelier = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), chandelierMat);
    chandelier.position.set(BANK_INTERIOR.centerX, bh - 1.5, chandZ);
    bankGroup.add(chandelier);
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

  // 6.5 TÚNEIS RODOVIÁRIOS ILUMINADOS (portal de concreto + arco, luzes âmbar e morro paisagístico por cima!)
  const tunnelConcrete = new THREE.MeshStandardMaterial({ color: '#8f96a3', roughness: 0.72 });
  const tunnelDarkMat = new THREE.MeshStandardMaterial({ color: '#20242e', roughness: 0.95, side: THREE.BackSide });
  const tunnelLightMat = new THREE.MeshBasicMaterial({ color: '#ffc46b' });
  const tunnelHillMat = new THREE.MeshStandardMaterial({ color: '#3b6e52', roughness: 0.9 });
  const tunnelTreeMat = new THREE.MeshStandardMaterial({ color: '#2d936c', roughness: 0.75 });

  for (const tn of ROAD_TUNNELS) {
    const tLen = tn.zMax - tn.zMin;
    const tCz = (tn.zMin + tn.zMax) * 0.5;
    const tTop = tn.height;

    // Interior escuro do túnel (box aberto dos dois lados)
    const inner = new THREE.Mesh(new THREE.BoxGeometry(tn.width, tTop, tLen), tunnelDarkMat);
    inner.position.set(tn.x, tTop * 0.5, tCz);
    root.add(inner);

    // Luzes âmbar do teto a cada 8 metros + fitas laterais guia!
    const lightCount = Math.floor(tLen / 8);
    for (let li = 0; li < lightCount; li += 1) {
      const lz = tn.zMin + 4 + li * 8;
      const ceilLight = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.15), tunnelLightMat);
      ceilLight.position.set(tn.x, tTop - 0.32, lz);
      root.add(ceilLight);
      for (const side of [-1, 1]) {
        const wallStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 5.4), tunnelLightMat);
        wallStrip.position.set(tn.x + side * (tn.width * 0.5 - 0.35), 1.15, lz);
        root.add(wallStrip);
      }
    }

    // Portais monumentais de concreto nas duas bocas + semicírculo do arco
    for (const [portalZ, facing] of [[tn.zMin, -1], [tn.zMax, 1]]) {
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.5, tTop + 3.6, 2.1), tunnelConcrete);
        pillar.position.set(tn.x + side * (tn.width * 0.5 + 1.25), (tTop + 3.6) * 0.5, portalZ);
        root.add(pillar);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(tn.width + 7.2, 2.5, 2.3), tunnelConcrete);
      lintel.position.set(tn.x, tTop + 1.25, portalZ);
      root.add(lintel);
      // Faixa neon âmbar sob a verga (iluminação de bocal do túnel!)
      const archGlow = new THREE.Mesh(new THREE.BoxGeometry(tn.width + 2.4, 0.42, 0.34), tunnelLightMat);
      archGlow.position.set(tn.x, tTop - 0.28, portalZ + facing * 0.9);
      root.add(archGlow);
      // Placa luminosa do túnel acima do portal (voltada para fora!)
      const signTex = makeSignTexture(tn.name.toUpperCase(), { w: 640, h: 96, fg: '#ffc46b', bg: '#120d04', font: '900 46px Arial Black, sans-serif' });
      if (signTex) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(tn.width * 0.88, 1.35), new THREE.MeshBasicMaterial({ map: signTex }));
        sign.position.set(tn.x, tTop + 1.32, portalZ + facing * 1.22);
        if (facing < 0) sign.rotation.y = Math.PI;
        root.add(sign);
      }
    }

    // MORRO PAISAGÍSTICO por cima do túnel (gramado + coqueiros e pinheiros!)
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), tunnelHillMat);
    mound.scale.set(tn.width * 0.92, tTop * 1.05, tLen * 0.6);
    mound.position.set(tn.x, 0, tCz);
    root.add(mound);
    for (let k = 0; k < 6; k += 1) {
      const ang = (k / 6) * Math.PI * 2 + 0.4;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.6, 6), tunnelTreeMat);
      tree.position.set(tn.x + Math.cos(ang) * tn.width * 0.55, tTop + 0.9 + (k % 2) * 0.8, tCz + Math.sin(ang) * tLen * 0.3);
      root.add(tree);
    }

    // Colisores das paredes laterais (as bocas continuam abertas para carros e o Rafael!)
    colliders.push(
      { minX: tn.x - tn.width * 0.5 - 0.6, maxX: tn.x - tn.width * 0.5 + 0.7, minZ: tn.zMin, maxZ: tn.zMax, height: tTop },
      { minX: tn.x + tn.width * 0.5 - 0.7, maxX: tn.x + tn.width * 0.5 + 0.6, minZ: tn.zMin, maxZ: tn.zMax, height: tTop }
    );
  }

  // 6.6 LINHA DE TREM EXPRESSO METRORAIL + 2 ESTAÇÕES CAMINHÁVEIS!
  const trackLen = TRAIN_LINE.zMax - TRAIN_LINE.zMin;
  const trackCz = (TRAIN_LINE.zMin + TRAIN_LINE.zMax) * 0.5;
  const trackX = TRAIN_LINE.trackX;

  // Lastro + dormentes (InstancedMesh) + trilhos de aço gêmeos
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.26, trackLen), new THREE.MeshStandardMaterial({ color: '#343a45', roughness: 0.95 }));
  ballast.position.set(trackX, 0.13, trackCz);
  root.add(ballast);
  const sleeperGeo = new THREE.BoxGeometry(2.7, 0.14, 0.62);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4a3b2a', roughness: 0.9 });
  const sleeperCount = Math.floor(trackLen / 2.4);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummySleeper = new THREE.Object3D();
  for (let sIdx = 0; sIdx < sleeperCount; sIdx += 1) {
    dummySleeper.position.set(trackX, 0.3, TRAIN_LINE.zMin + 1.2 + sIdx * 2.4);
    dummySleeper.rotation.set(0, 0, 0);
    dummySleeper.scale.set(1, 1, 1);
    dummySleeper.updateMatrix();
    sleeperInst.setMatrixAt(sIdx, dummySleeper.matrix);
  }
  root.add(sleeperInst);
  const railMat2 = new THREE.MeshStandardMaterial({ color: '#d5dae2', roughness: 0.25, metalness: 0.92 });
  for (const railOff of [-1.06, 1.06]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, trackLen), railMat2);
    rail.position.set(trackX + railOff, 0.42, trackCz);
    root.add(rail);
  }
  // Postes catenária a cada 26m
  const catenaryMat = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.6, metalness: 0.5 });
  const poleCount = Math.floor(trackLen / 26);
  const catenaryInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.18, 6.4, 6), catenaryMat, poleCount);
  for (let pIdx = 0; pIdx < poleCount; pIdx += 1) {
    dummySleeper.position.set(trackX + 4.6, 3.2, TRAIN_LINE.zMin + 13 + pIdx * 26);
    dummySleeper.rotation.set(0, 0, 0);
    dummySleeper.scale.set(1, 1, 1);
    dummySleeper.updateMatrix();
    catenaryInst.setMatrixAt(pIdx, dummySleeper.matrix);
  }
  root.add(catenaryInst);

  // ESTAÇÕES: plataformas duplas, cobertura com neon, bancos, letreiro luminoso e escadas!
  const platformMat = new THREE.MeshStandardMaterial({ color: '#aeb4bf', roughness: 0.6 });
  const platformEdgeMat = new THREE.MeshBasicMaterial({ color: '#ffd166' });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#f2f4f8', roughness: 0.38, metalness: 0.35 });
  const canopyNeonMat = new THREE.MeshBasicMaterial({ color: '#00f5d4' });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 0.8 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.5 });

  for (const st of TRAIN_LINE.stations) {
    const stationGroup = new THREE.Group();
    const halfLen = st.platformLength * 0.5;
    for (const side of [-1, 1]) {
      const platX = trackX + side * (2.5 + st.platformWidth * 0.5);
      const platform = new THREE.Mesh(new THREE.BoxGeometry(st.platformWidth, 0.44, st.platformLength), platformMat);
      platform.position.set(platX, 0.22, st.z);
      stationGroup.add(platform);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, st.platformLength), platformEdgeMat);
      edge.position.set(trackX + side * 2.5, 0.455, st.z);
      stationGroup.add(edge);

      // Cobertura (canopy) sobre a plataforma com fileira de pilares e friso neon!
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(st.platformWidth + 1.6, 0.24, st.platformLength * 0.66), canopyMat);
      canopy.position.set(platX, 4.35, st.z);
      stationGroup.add(canopy);
      const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(st.platformWidth + 1.9, 0.18, st.platformLength * 0.66), canopyNeonMat);
      neonTrim.position.set(platX, 4.18, st.z);
      stationGroup.add(neonTrim);
      for (const pillarAlong of [-halfLen * 0.55, 0, halfLen * 0.55]) {
        for (const pillarAcross of [-st.platformWidth * 0.32, st.platformWidth * 0.32]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.25, 8), pillarMat);
          pillar.position.set(platX + pillarAcross, 2.12, st.z + pillarAlong);
          stationGroup.add(pillar);
        }
      }
      // Bancos de espera
      for (const benchAlong of [-halfLen * 0.3, halfLen * 0.3]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 3.4), benchMat);
        bench.position.set(platX + side * st.platformWidth * 0.28, 0.65, st.z + benchAlong);
        stationGroup.add(bench);
      }
    }
    // Letreiro luminoso da estação (dos dois lados, voltado para os trilhos)
    const stationTex = makeSignTexture(st.name.toUpperCase(), { w: 900, h: 110, fg: '#00f5d4', bg: '#04141a', font: '900 44px Arial Black, sans-serif' });
    if (stationTex) {
      for (const side of [-1, 1]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.15), new THREE.MeshBasicMaterial({ map: stationTex, side: THREE.DoubleSide }));
        sign.position.set(trackX + side * 4.4, 3.15, st.z);
        sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        stationGroup.add(sign);
      }
    }
    // Escada/rampa de acesso nas duas pontas da plataforma
    for (const rampEnd of [-1, 1]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(st.platformWidth * 2 + 5.5, 0.3, 5), platformMat);
      ramp.position.set(trackX, 0.16, st.z + rampEnd * (halfLen + 2.4));
      stationGroup.add(ramp);
    }
    root.add(stationGroup);
  }

  // O TREM: locomotiva + 3 carros de passageiros com janelas quentes acesas!
  const trainGroup = new THREE.Group();
  const trainBodyMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.32, metalness: 0.55 });
  const trainStripeMat = new THREE.MeshBasicMaterial({ color: '#00f5d4' });
  const trainGlassMat = new THREE.MeshStandardMaterial({ color: '#141a26', roughness: 0.12, metalness: 0.8, emissive: '#ffd88a', emissiveIntensity: 0.85 });
  const trainDarkMat = new THREE.MeshStandardMaterial({ color: '#1b1e27', roughness: 0.7 });
  const trainNoseMat = new THREE.MeshStandardMaterial({ color: '#00b4d8', roughness: 0.35, metalness: 0.4 });

  function buildTrainCar(carLen, isLocomotive) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.55, carLen), trainBodyMat);
    body.position.y = 1.95;
    car.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.42, carLen * 0.96), trainStripeMat);
    stripe.position.y = 1.52;
    car.add(stripe);
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.72, carLen * 0.78), trainGlassMat);
    windowBand.position.y = 2.35;
    car.add(windowBand);
    const roofBox = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, carLen * 0.55), trainDarkMat);
    roofBox.position.y = 3.4;
    car.add(roofBox);
    if (isLocomotive) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 2.6), trainNoseMat);
      nose.position.set(0, 1.75, carLen * 0.5 + 1.05);
      car.add(nose);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.2), trainGlassMat);
      windshield.position.set(0, 2.35, carLen * 0.5 + 1.62);
      car.add(windshield);
      // Faróis do metrô acesos
      for (const side of [-1, 1]) {
        const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#fffbe0' }));
        headlight.position.set(side * 1.05, 1.15, carLen * 0.5 + 2.36);
        car.add(headlight);
      }
    }
    // Bogies escuros
    for (const bogieAlong of [-carLen * 0.32, carLen * 0.32]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 2.4), trainDarkMat);
      bogie.position.set(0, 0.62, bogieAlong);
      car.add(bogie);
    }
    return car;
  }

  const locomotive = buildTrainCar(15.5, true);
  trainGroup.add(locomotive);
  const carOffsets = [-17.6, -33.2, -48.8];
  for (const carOff of carOffsets) {
    const car = buildTrainCar(13.5, false);
    car.position.z = carOff;
    trainGroup.add(car);
  }
  trainGroup.position.set(trackX, 0, TRAIN_LINE.zMin + 60);
  root.add(trainGroup);
  const trainState = {
    z: TRAIN_LINE.zMin + 60,
    dir: 1,
    speed: 0,
    dwell: 0,
    halfLength: 33,
    lastStopId: null,
    hornCooldown: 0,
    hornNeeded: false
  };

  // 6.7 AEROPORTO INTERNACIONAL DE VICE LEONIDA (pista zebrada, jatos, torre e terminal entrável!)
  const airportGroup = new THREE.Group();
  const runwayLen = AIRPORT_DATA.runwayZMax - AIRPORT_DATA.runwayZMin;
  const runwayCz = (AIRPORT_DATA.runwayZMin + AIRPORT_DATA.runwayZMax) * 0.5;
  const apronMat = new THREE.MeshStandardMaterial({ color: '#434a56', roughness: 0.82 });
  const taxiwayMat = new THREE.MeshStandardMaterial({ color: '#2b2e38', roughness: 0.85 });

  // Pista de pouso listrada com textura zebrada (repeat longitudinal)
  const runwayTex = createRunwayTexture();
  if (runwayTex) {
    runwayTex.repeat.set(1, 7);
  }
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(AIRPORT_DATA.runwayWidth, runwayLen),
    new THREE.MeshStandardMaterial({ map: runwayTex || null, color: '#ffffff', roughness: 0.78 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(AIRPORT_DATA.runwayX, 0.135, runwayCz);
  airportGroup.add(runway);

  // Taxiway ligando a pista ao pátio do terminal + pátio de aeronaves
  const taxiway = new THREE.Mesh(new THREE.PlaneGeometry(96, 17), taxiwayMat);
  taxiway.rotation.x = -Math.PI / 2;
  taxiway.position.set(-714, 0.13, -140);
  airportGroup.add(taxiway);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(150, 0.14, 170), apronMat);
  apron.position.set(-664, 0.07, -138);
  airportGroup.add(apron);

  // Luzes de borda da pista (brancas) + luzes de aproximação vermelhas nas cabeceiras!
  const edgeLightGeo = new THREE.SphereGeometry(0.3, 6, 5);
  const edgeLightMat = new THREE.MeshBasicMaterial({ color: '#f1f8ff' });
  const edgeLightCount = Math.floor(runwayLen / 13) * 2;
  const edgeLightInst = new THREE.InstancedMesh(edgeLightGeo, edgeLightMat, edgeLightCount);
  let edgeIdx = 0;
  for (let li = 0; li < Math.floor(runwayLen / 13); li += 1) {
    const lz = AIRPORT_DATA.runwayZMin + 7 + li * 13;
    for (const side of [-1, 1]) {
      dummySleeper.position.set(AIRPORT_DATA.runwayX + side * (AIRPORT_DATA.runwayWidth * 0.5 + 1.6), 0.42, lz);
      dummySleeper.rotation.set(0, 0, 0);
      dummySleeper.scale.set(1, 1, 1);
      dummySleeper.updateMatrix();
      edgeLightInst.setMatrixAt(edgeIdx, dummySleeper.matrix);
      edgeIdx += 1;
    }
  }
  airportGroup.add(edgeLightInst);
  const approachMat = new THREE.MeshBasicMaterial({ color: '#ff4d4d' });
  for (const endZ of [AIRPORT_DATA.runwayZMin - 3, AIRPORT_DATA.runwayZMax + 3]) {
    for (let k = -2; k <= 2; k += 1) {
      const appLight = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), approachMat);
      appLight.position.set(AIRPORT_DATA.runwayX + k * 4.2, 0.5, endZ);
      airportGroup.add(appLight);
    }
  }

  // TORRE DE CONTROLE (fuste de concreto texturizado + cabine de vidro + radar giratório!)
  const towerX = AIRPORT_DATA.towerX;
  const towerZ = AIRPORT_DATA.towerZ;
  const towerStoneTex = createBankStoneTexture();
  const towerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 3.4, 30, 12),
    new THREE.MeshStandardMaterial({ map: towerStoneTex || null, color: '#dcd6c8', roughness: 0.65 })
  );
  towerShaft.position.set(towerX, 15, towerZ);
  airportGroup.add(towerShaft);
  const towerCab = new THREE.Mesh(
    new THREE.CylinderGeometry(4.3, 3.1, 3.6, 12),
    new THREE.MeshStandardMaterial({ color: '#bfe9ff', roughness: 0.12, metalness: 0.55, emissive: '#59c2ff', emissiveIntensity: 0.75 })
  );
  towerCab.position.set(towerX, 31.8, towerZ);
  airportGroup.add(towerCab);
  const towerRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4.35, 1.7, 12), new THREE.MeshStandardMaterial({ color: '#1b1e27', roughness: 0.55 }));
  towerRoof.position.set(towerX, 34.4, towerZ);
  airportGroup.add(towerRoof);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.38, 0.66), new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.4 }));
  radarBar.position.set(towerX, 35.6, towerZ);
  airportGroup.add(radarBar);
  const towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
  towerBeacon.position.set(towerX, 37.1, towerZ);
  airportGroup.add(towerBeacon);
  colliders.push({ minX: towerX - 3.2, maxX: towerX + 3.2, minZ: towerZ - 3.2, maxZ: towerZ + 3.2, height: 30 });

  // FABRICANTE DE JATOS 3D (fuselagem, asas, estabilizador, motores, janelas quentes e trem de pouso)!
  function buildJet(scale, livery, tailColor) {
    const jet = new THREE.Group();
    const fusMat = new THREE.MeshStandardMaterial({ color: livery, roughness: 0.28, metalness: 0.62 });
    const tailMat = new THREE.MeshStandardMaterial({ color: tailColor, roughness: 0.34, metalness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#10141c', roughness: 0.15, metalness: 0.8 });
    const hotWindowMat = new THREE.MeshStandardMaterial({ color: '#141a26', emissive: '#ffd88a', emissiveIntensity: 0.7, roughness: 0.2 });

    const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.55 * scale, 1.85 * scale, 13.5 * scale, 14), fusMat);
    fus.rotation.x = Math.PI / 2;
    fus.position.y = 2.6 * scale;
    jet.add(fus);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.55 * scale, 14, 10), fusMat);
    nose.scale.set(1, 0.94, 1.45);
    nose.position.set(0, 2.6 * scale, 6.4 * scale);
    jet.add(nose);
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.5 * scale, 0.62 * scale, 1.15 * scale), darkMat);
    cockpit.position.set(0, 3.35 * scale, 5.6 * scale);
    jet.add(cockpit);
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(3.16 * scale, 0.34 * scale, 8.6 * scale), hotWindowMat);
    windowStrip.position.set(0, 3.05 * scale, -0.6 * scale);
    jet.add(windowStrip);
    // Asas principais enflechadas
    const wing = new THREE.Mesh(new THREE.BoxGeometry(16.2 * scale, 0.3 * scale, 3.4 * scale), fusMat);
    wing.position.set(0, 2.35 * scale, 0.4 * scale);
    wing.rotation.y = 0.06;
    jet.add(wing);
    // Estabilizadores horizontais + deriva vertical com a cor da cia!
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(6.2 * scale, 0.24 * scale, 1.7 * scale), fusMat);
    hStab.position.set(0, 3.15 * scale, -6.1 * scale);
    jet.add(hStab);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.34 * scale, 3.4 * scale, 2.5 * scale), tailMat);
    vStab.position.set(0, 4.7 * scale, -6.0 * scale);
    jet.add(vStab);
    // Motores turbofan sob as asas
    for (const side of [-1, 1]) {
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * scale, 0.66 * scale, 2.4 * scale, 10), tailMat);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(side * 4.6 * scale, 1.62 * scale, 1.1 * scale);
      jet.add(engine);
    }
    // Trem de pouso simples
    const gearMat = new THREE.MeshStandardMaterial({ color: '#21252d', roughness: 0.5, metalness: 0.6 });
    for (const [gx, gz] of [[0, 4.6], [-2.2, -1.2], [2.2, -1.2]]) {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 1.5 * scale, 6), gearMat);
      gear.position.set(gx * scale, 0.75 * scale, gz * scale);
      jet.add(gear);
    }
    return jet;
  }

  const parkedJet1 = buildJet(1.0, '#f4f7fb', '#ff2a85');   // Jato comercial rosa/white
  parkedJet1.position.set(-700, 0, -196);
  parkedJet1.rotation.y = 0.42;
  airportGroup.add(parkedJet1);
  const parkedJet2 = buildJet(0.92, '#f4f7fb', '#00b4d8');  // Jato comercial ciano/white
  parkedJet2.position.set(-688, 0, -82);
  parkedJet2.rotation.y = -0.35;
  airportGroup.add(parkedJet2);
  const privateJet = buildJet(0.58, '#fff3d6', '#9b5de5');  // Jato executivo dourado/roxo
  privateJet.position.set(-652, 0, -158);
  privateJet.rotation.y = 1.05;
  airportGroup.add(privateJet);
  colliders.push(
    { minX: -710, maxX: -690, minZ: -212, maxZ: -180, height: 6 },
    { minX: -698, maxX: -678, minZ: -98, maxZ: -66, height: 6 },
    { minX: -660, maxX: -644, minZ: -167, maxZ: -149, height: 4 }
  );

  // AVIÃO VOANDO O CIRCUITO DE TRÁFEGO (decola e some no horizonte em loop!)
  const flyingPlane = buildJet(0.85, '#f4f7fb', '#ffd166');
  airportGroup.add(flyingPlane);

  // Caminhão de combustível + contêineres de carga no pátio
  const fuelTruck = new THREE.Group();
  const truckBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 4.6), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.5 }));
  truckBody.position.y = 1.35;
  const truckCab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 1.5), new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.5 }));
  truckCab.position.set(0, 1.05, 3.05);
  fuelTruck.add(truckBody, truckCab);
  fuelTruck.position.set(-668, 0, -118);
  fuelTruck.rotation.y = 0.9;
  airportGroup.add(fuelTruck);
  const cargoColors = ['#0f4c81', '#2b9348', '#d62828'];
  cargoColors.forEach((cc, cIdx) => {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 6.1), new THREE.MeshStandardMaterial({ color: cc, roughness: 0.6, metalness: 0.35 }));
    cargo.position.set(-626 - (cIdx % 2) * 3.1, 1.25 + cIdx * 0.02, -188 + cIdx * 7.2);
    airportGroup.add(cargo);
  });
  root.add(airportGroup);

  // 6.7.1 TERMINAL DE PASSAGEIROS ENTRÁVEL A PÉ (balcões de check-in, assentos e letreiro VIA!)
  const terminalGroup = new THREE.Group();
  const tx = AIRPORT_DATA.terminalX;
  const tz = AIRPORT_DATA.terminalZ;
  const tW = AIRPORT_DATA.terminalW;   // 36 (X)
  const tD = AIRPORT_DATA.terminalD;   // 74 (Z)
  const tH = 9.2;
  const termWallMat = new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.55, metalness: 0.12 });
  const termFloorMat = new THREE.MeshStandardMaterial({ color: '#cdd3dd', roughness: 0.18, metalness: 0.4 });
  const termRoofMat = new THREE.MeshStandardMaterial({ color: '#2b2e38', roughness: 0.6 });

  const termFloor = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.24, tD), termFloorMat);
  termFloor.position.set(tx, 0.1, tz);
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(tW + 2, 0.4, tD + 2), termRoofMat);
  termRoof.position.set(tx, tH + 0.2, tz);
  terminalGroup.add(termFloor, termRoof);

  // Parede oeste completa + norte/sul completas
  const tWest = new THREE.Mesh(new THREE.BoxGeometry(0.7, tH, tD), termWallMat);
  tWest.position.set(tx - tW * 0.5, tH * 0.5, tz);
  const tNorth = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, 0.7), termWallMat);
  tNorth.position.set(tx, tH * 0.5, tz - tD * 0.5);
  const tSouth = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, 0.7), termWallMat);
  tSouth.position.set(tx, tH * 0.5, tz + tD * 0.5);
  terminalGroup.add(tWest, tNorth, tSouth);
  colliders.push(
    { minX: tx - tW * 0.5 - 0.6, maxX: tx - tW * 0.5 + 0.6, minZ: tz - tD * 0.5, maxZ: tz + tD * 0.5, height: tH },
    { minX: tx - tW * 0.5, maxX: tx + tW * 0.5, minZ: tz - tD * 0.5 - 0.6, maxZ: tz - tD * 0.5 + 0.6, height: tH },
    { minX: tx - tW * 0.5, maxX: tx + tW * 0.5, minZ: tz + tD * 0.5 - 0.6, maxZ: tz + tD * 0.5 + 0.6, height: tH }
  );
  // Fachada leste COM PORTAL ABERTO de 7m no centro (entrada do terminal!)
  const tDoorGap = 7;
  const tWingLen = (tD - tDoorGap) * 0.5;
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.7, tH, tWingLen), termWallMat);
    const wingZ = tz + side * (tDoorGap * 0.5 + tWingLen * 0.5);
    wing.position.set(tx + tW * 0.5, tH * 0.5, wingZ);
    terminalGroup.add(wing);
    colliders.push({ minX: tx + tW * 0.5 - 0.6, maxX: tx + tW * 0.5 + 0.6, minZ: wingZ - tWingLen * 0.5, maxZ: wingZ + tWingLen * 0.5, height: tH });
  }
  const tLintel = new THREE.Mesh(new THREE.BoxGeometry(0.9, tH - 5.4, tDoorGap + 0.8), termWallMat);
  tLintel.position.set(tx + tW * 0.5, 5.4 + (tH - 5.4) * 0.5, tz);
  terminalGroup.add(tLintel);

  // Letreiro VIA acima do portal + faixa de vidro azul-turquesa na fachada
  const viaTex = makeSignTexture('VIA · AEROPORTO', { w: 720, h: 110, fg: '#38d6ff', bg: '#04141c', font: '900 52px Arial Black, sans-serif' });
  if (viaTex) {
    const viaSign = new THREE.Mesh(new THREE.PlaneGeometry(tDoorGap + 3, 1.7), new THREE.MeshBasicMaterial({ map: viaTex }));
    viaSign.position.set(tx + tW * 0.5 + 0.42, tH - 1.15, tz);
    viaSign.rotation.y = Math.PI / 2;
    terminalGroup.add(viaSign);
  }
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, tD * 0.9), new THREE.MeshStandardMaterial({ color: '#7fd7ff', roughness: 0.08, metalness: 0.65, emissive: '#1c6a8a', emissiveIntensity: 0.5 }));
  glassBand.position.set(tx + tW * 0.5 + 0.06, 3.6, tz);
  terminalGroup.add(glassBand);

  // Interior: balcões de check-in em fileira, assentos, painéis de partida acesos!
  const counterMat = new THREE.MeshStandardMaterial({ color: '#33415c', roughness: 0.4, metalness: 0.4 });
  for (let cIdx = 0; cIdx < 5; cIdx += 1) {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.12, 3.6), counterMat);
    counter.position.set(tx - tW * 0.22, 0.56, tz - 22 + cIdx * 11);
    terminalGroup.add(counter);
  }
  const seatMat = new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.5 });
  for (let sRow = 0; sRow < 3; sRow += 1) {
    for (let sCol = 0; sCol < 6; sCol += 1) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.85), seatMat);
      seat.position.set(tx + 4 + sCol * 2.1, 0.32, tz - 16 + sRow * 15);
      terminalGroup.add(seat);
    }
  }
  const departureTex = makeCanvasTexture(512, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#04141a';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#38d6ff';
    ctx.font = '900 40px monospace';
    ctx.fillText('PARTIDAS · DEPARTURES', 18, 52);
    ctx.font = '700 30px monospace';
    ctx.fillStyle = '#a9f0ff';
    ctx.fillText('VLC → SÃO PAULO   10:25', 18, 112);
    ctx.fillText('VLC → MIAMI       11:40', 18, 158);
    ctx.fillText('VLC → TÓQUIO      13:15', 18, 204);
  });
  if (departureTex) {
    const departure = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.8), new THREE.MeshBasicMaterial({ map: departureTex }));
    departure.position.set(tx - tW * 0.5 + 0.42, 5.6, tz);
    departure.rotation.y = Math.PI / 2;
    terminalGroup.add(departure);
  }
  root.add(terminalGroup);

  // 6.8 LOJAS ENTRÁVEIS A PÉ (portais abertos, interiores completos e balcão de compra!)
  const shopCounterMat = new THREE.MeshStandardMaterial({ color: '#3a3f4d', roughness: 0.35, metalness: 0.5 });
  const clerkSkinMat = new THREE.MeshStandardMaterial({ color: '#c98d64', roughness: 0.7 });
  const clerkDarkMat = new THREE.MeshStandardMaterial({ color: '#22252e', roughness: 0.7 });

  const buildEnterableShop = (shop) => {
    const sW = shop.width;
    const sD = shop.depth;
    const sH = shop.height;
    const cx = shop.centerX;
    const cz = shop.centerZ;
    const doorEast = shop.doorSide === 'east';
    const shopGroup = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: shop.wallColor, roughness: 0.68, metalness: 0.08 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#23262f', roughness: 0.6 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#2f3542', roughness: 0.22, metalness: 0.35 });
    const neonMat = new THREE.MeshBasicMaterial({ color: shop.neonColor });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(sW, 0.22, sD), floorMat);
    floor.position.set(cx, 0.09, cz);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(sW + 1.2, 0.32, sD + 1.2), roofMat);
    roof.position.set(cx, sH + 0.16, cz);
    shopGroup.add(floor, roof);

    // Parede oposta à porta (completa)
    const backWall = new THREE.Mesh(
      doorEast ? new THREE.BoxGeometry(0.7, sH, sD) : new THREE.BoxGeometry(0.7, sH, sD),
      wallMat
    );
    backWall.position.set(doorEast ? cx - sW * 0.5 : cx + sW * 0.5, sH * 0.5, cz);
    shopGroup.add(backWall);
    colliders.push({
      minX: backWall.position.x - 0.5, maxX: backWall.position.x + 0.5,
      minZ: cz - sD * 0.5, maxZ: cz + sD * 0.5, height: sH
    });

    // Paredes laterais (completas)
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(sW, sH, 0.7), wallMat);
      const sideZ = cz + side * (sD * 0.5);
      sideWall.position.set(cx, sH * 0.5, sideZ);
      shopGroup.add(sideWall);
      colliders.push({ minX: cx - sW * 0.5, maxX: cx + sW * 0.5, minZ: sideZ - 0.5, maxZ: sideZ + 0.5, height: sH });
    }

    // Parede da porta: dois blocos laterais deixando vão aberto de 4.6m + verga superior!
    const doorGap = 4.6;
    const doorWingLen = (sD - doorGap) * 0.5;
    const doorWallX = doorEast ? cx + sW * 0.5 : cx - sW * 0.5;
    for (const side of [-1, 1]) {
      const wingZ = cz + side * (doorGap * 0.5 + doorWingLen * 0.5);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.7, sH, doorWingLen), wallMat);
      wing.position.set(doorWallX, sH * 0.5, wingZ);
      shopGroup.add(wing);
      colliders.push({ minX: doorWallX - 0.5, maxX: doorWallX + 0.5, minZ: wingZ - doorWingLen * 0.5, maxZ: wingZ + doorWingLen * 0.5, height: sH });
    }
    const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.8, sH - 4.0, doorGap + 0.7), wallMat);
    doorLintel.position.set(doorWallX, 4.0 + (sH - 4.0) * 0.5, cz);
    shopGroup.add(doorLintel);
    // Moldura neon em volta da porta aberta
    for (const side of [-1, 1]) {
      const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.1, 0.3), neonMat);
      doorTrim.position.set(doorWallX + (doorEast ? 0.42 : -0.42), 2.05, cz + side * (doorGap * 0.5 + 0.1));
      shopGroup.add(doorTrim);
    }
    const doorTrimTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, doorGap + 0.6), neonMat);
    doorTrimTop.position.set(doorWallX + (doorEast ? 0.42 : -0.42), 4.15, cz);
    shopGroup.add(doorTrimTop);

    // Letreiro neon luminoso com o nome da loja acima da porta!
    const signTex = makeSignTexture(shop.name.toUpperCase(), { w: 720, h: 120, fg: shop.neonColor, bg: '#05070d', font: '900 44px Arial Black, sans-serif' });
    if (signTex) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sD * 0.82, 1.9), new THREE.MeshBasicMaterial({ map: signTex }));
      sign.position.set(doorWallX + (doorEast ? 0.44 : -0.44), sH - 1.15, cz);
      sign.rotation.y = doorEast ? Math.PI / 2 : -Math.PI / 2;
      shopGroup.add(sign);
    }

    // Painéis de luz do teto (interior aceso e convidativo!)
    for (const panelZ of [-sD * 0.28, 0, sD * 0.28]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(sW * 0.42, 1.35), new THREE.MeshBasicMaterial({ color: '#fffbe8' }));
      panel.rotation.x = Math.PI / 2;
      panel.position.set(cx, sH - 0.12, cz + panelZ);
      shopGroup.add(panel);
    }

    // BALCÃO DE ATENDIMENTO + REGISTRADOR + ATENDENTE (Clérigo de camisa neon!)
    const counterX = doorEast ? cx - sW * 0.26 : cx + sW * 0.26;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.12, 5.2), shopCounterMat);
    counter.position.set(counterX, 0.66, cz);
    shopGroup.add(counter);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.7), clerkDarkMat);
    register.position.set(counterX, 1.5, cz - 1.2);
    shopGroup.add(register);
    // Atendente (corpo cápsula + cabeça) atrás do balcão
    const clerkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 1.28, 8), new THREE.MeshStandardMaterial({ color: shop.neonColor, roughness: 0.62 }));
    clerkBody.position.set(counterX + (doorEast ? -1.15 : 1.15), 1.28, cz + 0.6);
    const clerkHead = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 8), clerkSkinMat);
    clerkHead.position.set(counterX + (doorEast ? -1.15 : 1.15), 2.2, cz + 0.6);
    const clerkCap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.16, 10), clerkDarkMat);
    clerkCap.position.set(counterX + (doorEast ? -1.15 : 1.15), 2.47, cz + 0.6);
    shopGroup.add(clerkBody, clerkHead, clerkCap);

    // INTERIOR POR TIPO DE LOJA
    if (shop.kind === 'market') {
      // 3 corredores com prateleiras e produtos COLORIDOS (supermercado real!)
      const productColors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff9ff3', '#f368e0', '#48dbfb', '#ff9f43'];
      for (let aisle = -1; aisle <= 1; aisle += 1) {
        const aisleZ = cz + aisle * (sD * 0.3);
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(sW * 0.42, 2.0, 1.15), new THREE.MeshStandardMaterial({ color: '#dee3ea', roughness: 0.5 }));
        shelf.position.set(cx + (doorEast ? 2.2 : -2.2), 1.1, aisleZ);
        shopGroup.add(shelf);
        for (let p = 0; p < 8; p += 1) {
          const prod = new THREE.Mesh(
            new THREE.BoxGeometry(0.52, 0.46, 0.4),
            new THREE.MeshStandardMaterial({ color: productColors[(aisle * 8 + p + 4) % productColors.length], roughness: 0.55 })
          );
          prod.position.set(cx + (doorEast ? 2.2 : -2.2) - sW * 0.19 + (p % 4) * (sW * 0.125), 1.05 + Math.floor(p / 4) * 0.82, aisleZ + (p % 2 === 0 ? 0.62 : -0.62));
          shopGroup.add(prod);
        }
      }
      // Parede de geladeiras/freezers com frente luminosa no fundo
      const fridgeMat = new THREE.MeshStandardMaterial({ color: '#dfe9f3', roughness: 0.25, metalness: 0.55, emissive: '#bfefff', emissiveIntensity: 0.4 });
      for (let fIdx = 0; fIdx < 3; fIdx += 1) {
        const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.6, 2.5), fridgeMat);
        fridge.position.set(doorEast ? cx - sW * 0.5 + 0.65 : cx + sW * 0.5 - 0.65, 1.3, cz - 6 + fIdx * 6);
        shopGroup.add(fridge);
      }
    } else if (shop.kind === 'weapons') {
      // Painéis de rifles na parede do fundo (silhuetas de armas!)
      const rackMat = new THREE.MeshStandardMaterial({ color: '#151a24', roughness: 0.55 });
      const gunMat = new THREE.MeshStandardMaterial({ color: '#5c677d', roughness: 0.3, metalness: 0.85 });
      for (let rIdx = 0; rIdx < 3; rIdx += 1) {
        const rackZ = cz - 6.4 + rIdx * 6.4;
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.5, 4.6), rackMat);
        rack.position.set(doorEast ? cx - sW * 0.5 + 0.34 : cx + sW * 0.5 - 0.34, 1.6, rackZ);
        shopGroup.add(rack);
        for (let g = 0; g < 4; g += 1) {
          const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 1.55), gunMat);
          rifle.position.set(doorEast ? cx - sW * 0.5 + 0.56 : cx + sW * 0.5 - 0.56, 1.05 + g * 0.44, rackZ - 1.5 + (g % 2) * 3);
          rifle.rotation.x = (g % 2 === 0 ? 1 : -1) * 0.16;
          shopGroup.add(rifle);
        }
      }
      // 2 balcões de vidro com armas curtas em exposição
      const glassMat = new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.38 });
      for (const caseZ of [-2.2, 2.2]) {
        const display = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.05, 3.1), glassMat);
        display.position.set(cx + (doorEast ? 1.6 : -1.6), 1.05, cz + caseZ);
        shopGroup.add(display);
        for (let pIdx = 0; pIdx < 3; pIdx += 1) {
          const pistol = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.62), gunMat);
          pistol.position.set(cx + (doorEast ? 1.6 : -1.6), 1.62, cz + caseZ - 1 + pIdx);
          shopGroup.add(pistol);
        }
      }
      // Caixas de munição militares empilhadas
      const ammoMat = new THREE.MeshStandardMaterial({ color: '#3a4031', roughness: 0.7 });
      for (const [ax2, az2] of [[-3.1, -3.4], [-2.2, -4.6], [-3.4, 3.6]]) {
        const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.72), ammoMat);
        ammoBox.position.set(cx + ax2 * (doorEast ? 1 : -1), 0.56, cz + az2);
        shopGroup.add(ammoBox);
      }
      const ammoSignTex = makeSignTexture('MUNIÇÃO & ARMAS', { w: 560, h: 80, fg: '#ff2a85', bg: '#14040c', font: '900 42px Arial Black, sans-serif' });
      if (ammoSignTex) {
        const ammoSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.68), new THREE.MeshBasicMaterial({ map: ammoSignTex }));
        ammoSign.position.set(doorEast ? cx - sW * 0.5 + 0.42 : cx + sW * 0.5 - 0.42, 3.4, cz);
        ammoSign.rotation.y = doorEast ? Math.PI / 2 : -Math.PI / 2;
        shopGroup.add(ammoSign);
      }
    } else if (shop.kind === 'clothing') {
      // Araras com roupas de neon penduradas (boutique!)
      const clothColors = ['#ff2a85', '#00f5d4', '#ffd166', '#9b5de5', '#00bbf9', '#f72585'];
      for (const rackZ of [-sD * 0.22, sD * 0.18]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, sW * 0.4, 8), new THREE.MeshStandardMaterial({ color: '#e9ecef', metalness: 0.8, roughness: 0.3 }));
        rail.rotation.z = Math.PI / 2;
        rail.position.set(cx + (doorEast ? 1.9 : -1.9), 1.62, cz + rackZ);
        shopGroup.add(rail);
        for (const postOff of [-sW * 0.19, sW * 0.19]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), new THREE.MeshStandardMaterial({ color: '#e9ecef', metalness: 0.8, roughness: 0.3 }));
          post.position.set(cx + (doorEast ? 1.9 : -1.9) + postOff, 0.85, cz + rackZ);
          shopGroup.add(post);
        }
        for (let cIdx = 0; cIdx < 6; cIdx += 1) {
          const garment = new THREE.Mesh(
            new THREE.ConeGeometry(0.34, 1.15, 7),
            new THREE.MeshStandardMaterial({ color: clothColors[(cIdx * 2 + (rackZ > 0 ? 3 : 0)) % clothColors.length], roughness: 0.62 })
          );
          garment.position.set(cx + (doorEast ? 1.9 : -1.9) - sW * 0.17 + cIdx * (sW * 0.068), 1.02, cz + rackZ);
          shopGroup.add(garment);
        }
      }
      // Manequins de vitrine + espelhos dourados
      for (const manZ of [-1.6, 0, 1.6]) {
        const mannequin = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.14, 10), clerkDarkMat);
        base.position.y = 0.07;
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.25, 10), new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.35 }));
        torso.position.y = 0.85;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6), new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.35 }));
        head.position.y = 1.62;
        mannequin.add(base, torso, head);
        mannequin.position.set(doorEast ? cx + sW * 0.5 - 1.6 : cx - sW * 0.5 + 1.6, 0, cz + manZ + (sD * 0.32));
        shopGroup.add(mannequin);
      }
      const mirrorMat = new THREE.MeshBasicMaterial({ color: '#fdf3d8' });
      for (const mirZ of [-3.4, 3.4]) {
        const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.4), mirrorMat);
        mirror.position.set(doorEast ? cx - sW * 0.5 + 0.42 : cx + sW * 0.5 - 0.42, 1.9, cz + mirZ);
        mirror.rotation.y = doorEast ? Math.PI / 2 : -Math.PI / 2;
        shopGroup.add(mirror);
      }
    }
    root.add(shopGroup);
  };
  for (const shop of ENTERABLE_SHOPS) {
    buildEnterableShop(shop);
  }

  // 7. Prédios Art Déco, Midtown, Arranha-céus e Casas (com cache de materiais para zero lag!)
  const neonStrips = [];
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.85 });
  const poolMat = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
  const sideMatCache = new Map();
  const crownMatCache = new Map();
  const houseRoofMatCache = new Map();
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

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
      // ESTILOS DE CASA DA FLORIDA (pesquisado: Miami Beach + Florida Keys):
      // 'mediterranean' — Revival Mediterrâneo 1920s (stucco creme, telhado de barril terracota,
      //                    arcos, ferro e ladrilhos) — maioria dos chalés e vilas;
      // 'streamline'    — Streamline Moderne / MiMo (plano, pastel, marquee horizontal e louvers);
      // 'conch'         — Casas Conch de Key West (elevadas em palafita, frontão íngreme e varanda).
      const houseHash = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      const houseStyle = houseHash < 0.42 ? 'mediterranean' : houseHash < 0.74 ? 'streamline' : 'conch';

      const archDarkMat = new THREE.MeshStandardMaterial({ color: '#241a12', roughness: 0.9 });
      const ironMat = new THREE.MeshStandardMaterial({ color: '#1f2430', roughness: 0.4, metalness: 0.72 });
      const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#f8f6ef', roughness: 0.6 });

      if (houseStyle === 'mediterranean') {
        // Telhado de barril terracota: cone de 4 águas com crista + frisos de cupim
        const rHex = ['#c1440e', '#a63a12', '#b5501e'][Math.floor(houseHash * 97) % 3];
        let tileMat = houseRoofMatCache.get(rHex);
        if (!tileMat) {
          tileMat = new THREE.MeshStandardMaterial({ color: rHex, roughness: 0.72 });
          houseRoofMatCache.set(rHex, tileMat);
        }
        const roofRadius = Math.hypot(b.w, b.d) * 0.60;
        const pitchedRoof = new THREE.Mesh(new THREE.ConeGeometry(1, 2.55, 4), tileMat);
        pitchedRoof.scale.set(roofRadius, 1, roofRadius);
        pitchedRoof.rotation.y = Math.PI / 4;
        pitchedRoof.position.set(b.x, b.h + 1.26, b.z);
        // Beiral de telha (eave) branco
        const eave = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.6, 0.3, b.d + 1.6), whiteTrimMat);
        eave.position.set(b.x, b.h + 0.14, b.z);
        // Porta em ARCO (escuro) na fachada sul/norte + varanda de ferro
        const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.5, 12, 1, false, 0, Math.PI), archDarkMat);
        arch.rotation.z = Math.PI / 2;
        arch.rotation.y = Math.PI / 2;
        arch.position.set(b.x, 1.5, b.z + b.d * 0.5 + 0.06);
        const doorLower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.34), archDarkMat);
        doorLower.position.set(b.x, 0.78, b.z + b.d * 0.5 + 0.02);
        const railY = 1.05;
        for (const railOff of [-b.w * 0.32, 0, b.w * 0.32]) {
          const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.82, 5), ironMat);
          baluster.position.set(b.x + railOff, railY, b.z + b.d * 0.5 + 1.15);
          root.add(baluster);
        }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.82, 0.07, 0.07), ironMat);
        rail.position.set(b.x, railY + 0.44, b.z + b.d * 0.5 + 1.15);
        // Ladrilho/plaqueta cerâmica azul acima do arco
        const tile = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 0.1), new THREE.MeshBasicMaterial({ color: '#2a6fdb' }));
        tile.position.set(b.x, 2.75, b.z + b.d * 0.5 + 0.12);
        root.add(pitchedRoof, eave, arch, doorLower, rail, tile);
      } else if (houseStyle === 'streamline') {
        // Streamline Moderne: laje plana com marquee/olho-de-sobrado e friso neon
        const pastel = b.wall || '#f6eaff';
        const slabMat = houseRoofMatCache.get(`${pastel}-slab`) || new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.6 });
        if (!houseRoofMatCache.get(`${pastel}-slab`)) houseRoofMatCache.set(`${pastel}-slab`, slabMat);
        const overhang = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2.1, 0.34, b.d + 2.1), whiteTrimMat);
        overhang.position.set(b.x, b.h + 0.16, b.z);
        // "Eyebrow" — friso de sombra sobre a janela central (marca registrada Moderne)
        const eyebrow = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.62, 0.34, 0.3), whiteTrimMat);
        eyebrow.position.set(b.x, b.h * 0.62, b.z + b.d * 0.5 + 0.16);
        const glassBand = new THREE.Mesh(
          new THREE.BoxGeometry(b.w * 0.52, 0.2, 0.1),
          new THREE.MeshStandardMaterial({ color: '#141a26', emissive: '#ffd88a', emissiveIntensity: 0.9, roughness: 0.2 })
        );
        glassBand.position.set(b.x, b.h * 0.62 - 0.26, b.z + b.d * 0.5 + 0.18);
        // Friso neon horizontal de canto (dot lit)
        let neonCornerMat = crownMatCache.get(b.neon);
        if (!neonCornerMat) {
          neonCornerMat = new THREE.MeshBasicMaterial({ color: b.neon });
          crownMatCache.set(b.neon, neonCornerMat);
        }
        const neonCorner = new THREE.Mesh(new THREE.BoxGeometry(0.22, b.h * 0.72, 0.22), neonCornerMat);
        neonCorner.position.set(b.x + b.w * 0.5 + 0.06, b.h * 0.4, b.z + b.d * 0.5 + 0.06);
        neonStrips.push(neonCorner);
        root.add(overhang, eyebrow, glassBand, neonCorner);
      } else {
        // Casa Conch de Key West: CORPO ELEVADO em palafita, frontão íngreme e varanda frontal!
        mesh.position.y = b.h * 0.5 + 1.35;
        const stiltMat = new THREE.MeshStandardMaterial({ color: '#4a3b2a', roughness: 0.85 });
        for (const [sx2, sz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.35, 6), stiltMat);
          stilt.position.set(b.x + sx2 * (b.w * 0.36), 0.67, b.z + sz2 * (b.d * 0.36));
          root.add(stilt);
        }
        const conchRoofKey = b.roof || '#9b2226';
        let conchPitchedRoofMat = houseRoofMatCache.get(conchRoofKey);
        if (!conchPitchedRoofMat) {
          conchPitchedRoofMat = new THREE.MeshStandardMaterial({ color: conchRoofKey, roughness: 0.8 });
          houseRoofMatCache.set(conchRoofKey, conchPitchedRoofMat);
        }
        const steepRoof = new THREE.Mesh(new THREE.ConeGeometry(1, 3.6, 4), conchPitchedRoofMat);
        const steepRadius = Math.hypot(b.w, b.d) * 0.62;
        steepRoof.scale.set(steepRadius, 1, steepRadius);
        steepRoof.rotation.y = Math.PI / 4;
        steepRoof.position.set(b.x, b.h + 1.35 + 1.72, b.z);
        // Varanda com telhadinho + 2 colunas brancas
        const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.16, 2.5), whiteTrimMat);
        porchRoof.position.set(b.x, 2.62, b.z + b.d * 0.5 + 1.15);
        for (const colOff of [-b.w * 0.3, b.w * 0.3]) {
          const porchCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 6), whiteTrimMat);
          porchCol.position.set(b.x + colOff, 1.35, b.z + b.d * 0.5 + 2.1);
          root.add(porchCol);
        }
        root.add(steepRoof, porchRoof);
      }

      const porchLight = new THREE.Mesh(unitBoxGeo, porchMat);
      porchLight.scale.set(b.w * 0.42, 0.28, 1.8);
      porchLight.position.set(b.x, 2.9, b.z + b.d * 0.5 + 0.6);
      root.add(porchLight);
      neonStrips.push(porchLight);

      if (b.hasPool) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 8.4), poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(b.x - b.w * 0.5 - 3.6, 0.08, b.z);
        // Borda de concreto da piscina (MiMo kidney-ish para as MiMo)!
        const poolRim = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 9.5), new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.7 }));
        poolRim.rotation.x = -Math.PI / 2;
        poolRim.position.set(b.x - b.w * 0.5 - 3.6, 0.055, b.z);
        root.add(poolRim, pool);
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

  let lastTickElapsed = 0;

  function tickCity(elapsed, { nightFactor = 0, focusX = 300, focusZ = 28 } = {}) {
    const tickDt = Math.min(0.05, Math.max(0.001, elapsed - lastTickElapsed));
    lastTickElapsed = elapsed;

    // 0. ONDAS OCEÂNICAS VÉRTICE A VÉRTICE (maré viva com swell longo + ondulação cruzada!)
    const wPos = waterGeo.attributes.position;
    const wArr = wPos.array;
    const wTime = elapsed * 1.32;
    for (let i = 0; i < wPos.count; i += 1) {
      const bx = waterBasePositions[i * 3];
      const by = waterBasePositions[i * 3 + 1];
      wArr[i * 3 + 2] =
        Math.sin(bx * 0.016 + wTime * 1.18) * 0.19
        + Math.sin(by * 0.023 - wTime * 0.9) * 0.15
        + Math.sin((bx + by) * 0.011 + wTime * 0.66) * 0.17
        + Math.sin(Math.hypot(bx * 0.8, by) * 0.019 - wTime * 1.55) * 0.09;
    }
    wPos.needsUpdate = true;
    waterGeo.computeVertexNormals();

    // 1. Movimento da textura cáustica do mar + ondas quebrando na areia de Vice Beach!
    if (waterTex) {
      waterTex.offset.x = (elapsed * 0.018) % 1;
      waterTex.offset.y = Math.sin(elapsed * 0.35) * 0.04;
    }
    if (farWaterTex) {
      farWaterTex.offset.x = (elapsed * 0.006) % 1;
      farWaterTex.offset.y = (elapsed * 0.0025) % 1;
    }
    for (const wc of waveCrests) {
      const cycle = ((elapsed * 0.34 + wc.phaseOffset / (Math.PI * 2)) % 1);
      // A onda nasce lá fora (+26m), ganha altura ao se aproximar e arrebenta na arrebentação (-3m)!
      const distFromShore = 26 * (1 - cycle) - 3;
      const shoaling = Math.pow(cycle, 1.35); // steepening antes de quebrar!
      const crestH = Math.sin(Math.min(1, cycle * 1.06) * Math.PI) * (0.42 + shoaling * 0.5);
      wc.group.position.x = OCEAN_WATER_X + distFromShore;
      wc.group.position.y = -0.18 + crestH * 0.5;
      // Inclinação frontal progressiva da face da onda
      wc.group.rotation.z = -shoaling * 0.24;
      const foamPeak = Math.sin(cycle * Math.PI);
      wc.foam.material.opacity = Math.pow(foamPeak, 1.6) * 0.95;
      wc.spray.material.opacity = Math.pow(foamPeak, 2.6) * 0.8;
      wc.spray.scale.y = 1;
      wc.spray.position.y = 0.34 + foamPeak * 0.22;
    }

    // 1.5 ARQUIPÉLAGO: faróis girando + veleiros balançando suavemente nas ondas!
    for (const beam of lighthouseBeams) {
      beam.rotation.y = elapsed * 0.85;
    }
    for (const boat of sailboats) {
      boat.group.position.y = Math.sin(elapsed * 1.6 + boat.phase) * 0.16 - 0.05;
      boat.group.rotation.x = Math.sin(elapsed * 1.35 + boat.phase * 1.7) * 0.055;
      boat.group.rotation.z = Math.cos(elapsed * 1.1 + boat.phase) * 0.07;
      boat.group.rotation.y = boat.baseYaw + Math.sin(elapsed * 0.4 + boat.phase) * 0.14;
    }

    // 1.6 TREM EXPRESSO METRORAIL em movimento com paradas nas estações!
    const T = trainState;
    if (T.hornCooldown > 0) T.hornCooldown = Math.max(0, T.hornCooldown - tickDt);
    if (T.dwell > 0) {
      T.dwell -= tickDt;
      T.speed = 0;
    } else {
      // Desacelera ao se aproximar da próxima estação ou do fim da linha
      let targetSpeed = 23;
      let distToStop = Infinity;
      let stopStation = null;
      for (const st of TRAIN_LINE.stations) {
        const ahead = (st.z - T.z) * T.dir;
        if (ahead > 0 && ahead < distToStop) {
          distToStop = ahead;
          stopStation = st;
        }
      }
      const endZ = T.dir > 0 ? TRAIN_LINE.zMax : TRAIN_LINE.zMin;
      const distToEnd = (endZ - T.z) * T.dir;
      if (stopStation && distToStop < 110) {
        targetSpeed = Math.max(0, (distToStop - 2.5) * 0.30);
      }
      if (distToEnd < 80) {
        targetSpeed = Math.min(targetSpeed, Math.max(0, distToEnd * 0.35));
      }
      const accel = targetSpeed >= T.speed ? 9.5 : 17;
      T.speed += Math.sign(targetSpeed - T.speed) * Math.min(Math.abs(targetSpeed - T.speed), accel * tickDt);
      T.z += T.dir * T.speed * tickDt;

      // Chegou na estação: para 3.4s (embarque/desembarque!)
      if (stopStation && distToStop <= 3.2 && T.speed < 1.6 && T.lastStopId !== stopStation.id) {
        T.dwell = 3.4;
        T.speed = 0;
        T.lastStopId = stopStation.id;
      }
      // Fim da linha: inverte a direção com uma paradinha
      if (distToEnd <= 2.5) {
        T.dir *= -1;
        T.dwell = 2.4;
        T.lastStopId = null;
      }
      // Apita ao cruzar perto do jogador!
      const distToPlayer = Math.hypot(focusX - trackX, focusZ - T.z);
      if (distToPlayer < 42 && T.hornCooldown <= 0 && T.speed > 4) {
        T.hornNeeded = true;
        T.hornCooldown = 6.5;
      }
    }
    trainGroup.position.z = T.z;
    trainGroup.rotation.y = T.dir > 0 ? 0 : Math.PI;

    // 1.7 Radar do aeroporto girando + faróis de aviação piscando!
    radarBar.rotation.y = elapsed * 1.5;
    const beaconBlink = (elapsed % 1.15) < 0.62;
    towerBeacon.visible = beaconBlink;
    bankBeacon.visible = beaconBlink;

    // 1.8 Avião comercial no circuito de tráfego (decola, sobe e arrodeia a cidade!)
    const planeAngle = elapsed * 0.085 + 2.1;
    const planeRadius = 430 + Math.sin(elapsed * 0.05) * 90;
    const planeAlt = 120 + Math.sin(elapsed * 0.11 + 1.3) * 42;
    flyingPlane.position.set(Math.cos(planeAngle) * planeRadius, planeAlt, Math.sin(planeAngle) * planeRadius * 1.25 - 60);
    flyingPlane.rotation.y = -planeAngle - Math.PI / 2 + Math.PI;
    flyingPlane.rotation.z = 0.16;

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
    train: {
      trackX: TRAIN_LINE.trackX,
      zMin: TRAIN_LINE.zMin,
      zMax: TRAIN_LINE.zMax,
      halfLength: trainState.halfLength,
      stations: TRAIN_LINE.stations,
      getZ: () => trainState.z,
      getSpeed: () => trainState.speed,
      consumeHorn: () => {
        if (trainState.hornNeeded) {
          trainState.hornNeeded = false;
          return true;
        }
        return false;
      }
    },
    tickCity
  };
}
