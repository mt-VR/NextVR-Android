// Construção 3D da cidade de Vice Leonida: ruas, avenidas, calçadão, praia de Vice Beach,
// Canal de Biscayne com pontes iluminadas, prédios Art Déco e arranha-céus, palmeiras,
// guarda-sóis, oficinas Customs e marcos luminosos de missão.

import { THREE, buildingFacadeTexture, createRoadTexture } from './engine.js';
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
  POINTS_OF_INTEREST,
  generateCityLayout
} from '../data/city.js';

export function buildCityScene(scene, { shadows = true } = {}) {
  const root = new THREE.Group();
  root.name = 'vice-leonida-city';

  const layout = generateCityLayout();
  const colliders = []; // Caixas { minX, maxX, minZ, maxZ } para colisão rápida

  // 1. Oceano infinito ao redor da ilha + Canal de Biscayne
  const waterGeo = new THREE.PlaneGeometry(2600, 2600);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#0096c7',
    roughness: 0.22,
    metalness: 0.35
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.35;
  root.add(water);

  // 2. Solo gramado/urbano de Vice Beach (leste do canal) e Downtown (oeste do canal)
  const grassMat = new THREE.MeshStandardMaterial({ color: '#3b6e52', roughness: 0.92 });
  const sandMat = new THREE.MeshStandardMaterial({ color: '#f6dfaa', roughness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b8b8c4', roughness: 0.85 });

  // Massa Leste (Midtown + Washington + Ocean Drive)
  const eastLand = new THREE.Mesh(new THREE.BoxGeometry(474, 0.8, 1080), grassMat);
  eastLand.position.set((-128 + 346) * 0.5, -0.4, 0);
  eastLand.receiveShadow = shadows;
  root.add(eastLand);

  // Faixa de Areia de Vice Beach
  const sandWidth = OCEAN_WATER_X - BEACH_SAND_X;
  const beachMesh = new THREE.Mesh(new THREE.BoxGeometry(sandWidth, 0.72, 1080), sandMat);
  beachMesh.position.set(BEACH_SAND_X + sandWidth * 0.5, -0.42, 0);
  beachMesh.receiveShadow = shadows;
  root.add(beachMesh);

  // Espuma das ondas na beira do mar
  const foamMat = new THREE.MeshBasicMaterial({ color: '#caf0f8', transparent: true, opacity: 0.72 });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1080), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(OCEAN_WATER_X - 1.5, 0.02, 0);
  root.add(foam);

  // Calçadão rosa/pastel estilo Ocean Drive entre X=312 e X=345
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: '#e6ccb2', roughness: 0.8 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.12, 980), boardwalkMat);
  boardwalk.position.set(328, 0.05, 0);
  boardwalk.receiveShadow = shadows;
  root.add(boardwalk);

  // Píer de Vice Beach avançando sobre o Atlântico em Z = -140
  const pierWoodMat = new THREE.MeshStandardMaterial({ color: '#8d6346', roughness: 0.85 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(92, 0.6, 22), pierWoodMat);
  pier.position.set(478, 0.45, -140);
  pier.castShadow = shadows;
  pier.receiveShadow = shadows;
  root.add(pier);

  // Massa Oeste (Downtown Leonida & Porto)
  const westLand = new THREE.Mesh(new THREE.BoxGeometry(390, 0.8, 1080), grassMat);
  westLand.position.set((-570 + CANAL_MIN_X) * 0.5, -0.4, 0);
  westLand.receiveShadow = shadows;
  root.add(westLand);

  // 3. Malha Viária: Avenidas Norte-Sul e Ruas Leste-Oeste
  const roadTex = createRoadTexture();
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: '#ffffff',
    roughness: 0.82
  });

  const roadTexEW = createRoadTexture();
  if (roadTexEW) {
    roadTexEW.rotation = Math.PI / 2;
    roadTexEW.center.set(0.5, 0.5);
  }
  const roadMatEW = new THREE.MeshStandardMaterial({
    map: roadTexEW,
    color: '#ffffff',
    roughness: 0.82
  });

  for (const ax of AVENUES_X) {
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + SIDEWALK_WIDTH * 2, 0.14, 950),
      concreteMat
    );
    sidewalk.position.set(ax, 0.04, 0);
    sidewalk.receiveShadow = shadows;
    root.add(sidewalk);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 945), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(ax, 0.125, 0);
    road.receiveShadow = shadows;
    root.add(road);
  }

  for (const sz of STREETS_Z) {
    const hasBridge = BRIDGE_ZS.includes(sz);
    if (hasBridge) {
      // Rua inteira de -455 até +335 cruzando o canal com ponte iluminada
      const len = 335 - (-455);
      const cx = (-455 + 335) * 0.5;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, ROAD_WIDTH), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.135, sz);
      road.receiveShadow = shadows;
      root.add(road);

      // Estrutura da ponte sobre o Canal de Biscayne
      const bridgeLen = CANAL_MAX_X - CANAL_MIN_X + 14;
      const bridgeCx = (CANAL_MIN_X + CANAL_MAX_X) * 0.5;
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeLen, 0.7, ROAD_WIDTH + 6),
        concreteMat
      );
      bridgeDeck.position.set(bridgeCx, -0.2, sz);
      root.add(bridgeDeck);

      // Arcos neon ciano/magenta nas laterais da ponte
      const railMat = new THREE.MeshBasicMaterial({ color: sz === 0 ? '#ff2a85' : '#00f5d4' });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 1.3, 0.6), railMat);
        rail.position.set(bridgeCx, 0.8, sz + side * (ROAD_WIDTH * 0.5 + 2.2));
        root.add(rail);
      }
    } else {
      // Dois trechos separados pelo canal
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

  // 4. Cruzamentos asfaltados limpos
  const interMat = new THREE.MeshStandardMaterial({ color: '#272a36', roughness: 0.82 });
  const interGeo = new THREE.PlaneGeometry(ROAD_WIDTH + 0.6, ROAD_WIDTH + 0.6);
  for (const ax of AVENUES_X) {
    for (const sz of STREETS_Z) {
      const patch = new THREE.Mesh(interGeo, interMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(ax, 0.14, sz);
      root.add(patch);
    }
  }

  // 5. Prédios Art Déco, Midtown, Arranha-céus de Downtown e Casas/Mansões Residenciais!
  const neonStrips = [];
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.85 });
  const poolMat = new THREE.MeshBasicMaterial({ color: '#00e5ff' });

  for (const b of layout.buildings) {
    const facade = buildingFacadeTexture(b);
    const sideMat = new THREE.MeshStandardMaterial({
      map: facade,
      roughness: b.style === 'skyscraper' ? 0.35 : 0.72,
      metalness: b.style === 'skyscraper' ? 0.35 : 0.06
    });
    const materials = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), materials);
    mesh.position.set(b.x, b.h * 0.5, b.z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    root.add(mesh);

    if (b.style === 'house') {
      // Telhado inclinado 4 águas (piramidal colonial) + alpendre/varanda + piscina turquesa iluminada
      const roofRadius = Math.hypot(b.w, b.d) * 0.56;
      const pitchedRoofMat = new THREE.MeshStandardMaterial({
        color: b.roof || '#9b2226',
        roughness: 0.78
      });
      const pitchedRoof = new THREE.Mesh(
        new THREE.ConeGeometry(roofRadius, 2.8, 4),
        pitchedRoofMat
      );
      pitchedRoof.rotation.y = Math.PI / 4;
      pitchedRoof.position.set(b.x, b.h + 1.38, b.z);
      pitchedRoof.castShadow = shadows;
      root.add(pitchedRoof);

      // Alpendre frontal com luz quente residencial
      const porchLight = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.42, 0.28, 1.8),
        new THREE.MeshBasicMaterial({ color: '#ffe599' })
      );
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
      // Topo escalonado Art Déco / corporativo + tubo neon que brilha forte à noite
      const crownMat = new THREE.MeshBasicMaterial({ color: b.neon });
      const crown = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.82, 0.65, b.d * 0.82), crownMat);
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

  // 6. Oficinas Pay & Spray (arcos neon verdes nos pontos 'garage')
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

    // Anel luminoso no chão indicando reparo + perda de estrelas
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.4, 28),
      new THREE.MeshBasicMaterial({ color: '#2ee59d', side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-15, 0.18, 0); // direto na faixa lateral da rua para entrar fácil de carro

    archGroup.add(leftPillar, rightPillar, roof, sign, pad);
    root.add(archGroup);
  }

  // 7. Palmeiras tropicais de Leonida (InstancedMesh ou grupos leves)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7f5539', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2d936c', roughness: 0.72, side: THREE.DoubleSide });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 7.5, 6);
  const frondGeo = new THREE.ConeGeometry(2.6, 1.5, 6);

  for (const p of layout.palms) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.scale.setScalar(p.scale);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 3.75;
    trunk.rotation.z = 0.06;
    g.add(trunk);

    const canopy = new THREE.Mesh(frondGeo, leafMat);
    canopy.position.set(-0.22, 7.6, 0);
    g.add(canopy);
    root.add(g);
  }

  // 8. Guarda-sóis coloridos em Vice Beach
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#f8f9fa' });
  const topGeo = new THREE.ConeGeometry(2.1, 0.85, 8);
  for (const u of layout.props) {
    if (u.kind !== 'umbrella') continue;
    const ug = new THREE.Group();
    ug.position.set(u.x, 0, u.z);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 1.2;
    const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ color: u.color, roughness: 0.65 }));
    top.position.y = 2.45;
    ug.add(pole, top);
    root.add(ug);
  }

  // 9. Cilindro holográfico de objetivo / missão ativa
  const beaconGeo = new THREE.CylinderGeometry(3.8, 3.8, 14, 24, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#ff2a85',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const missionBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  missionBeacon.position.set(274, 7, 22);

  const ringGeo = new THREE.RingGeometry(3.2, 4.3, 32);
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

  function tickCity(elapsed) {
    foam.position.x = OCEAN_WATER_X - 1.5 + Math.sin(elapsed * 1.8) * 1.3;
    missionRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.08);
    beaconMat.opacity = 0.26 + Math.sin(elapsed * 3.5) * 0.1;
  }

  return {
    root,
    colliders,
    layout,
    setBeaconTarget,
    tickCity
  };
}
