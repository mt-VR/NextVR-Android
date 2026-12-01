// Dados puros do mundo aberto expandido de Vice Leonida, Palm Bay (Cidade Norte) e Vice Keys (Ilhas Sul):
// - Malha viária orgânica com rodovias curvas, diagonais costeiras, pontes estaiadas sobre o canal e o mar;
// - Três cidades conectadas por pontes (Vice Beach / Downtown Leonida, Palm Bay City ao Norte e Vice Keys ao Sul);
// - Banco Nacional de Leonida com interior acessível e Cofre nos fundos;
// - Container especial no Porto guardando o Corvette Stingray exclusivo;
// - Píer de Vice Beach com Roda-Gigante de $70, quadras de vôlei/altinha, cadeiras de sol e guarda-sóis;
// - Postes de luz nas calçadas que se acendem à noite!

export const MAP_HALF = 840;
export const ROAD_WIDTH = 18;
export const SIDEWALK_WIDTH = 4.5;

// Avenidas principais de Vice Leonida central (Z de -470 a +470)
export const AVENUES_X = Object.freeze([-420, -240, -90, 40, 170, 300]);
export const STREETS_Z = Object.freeze([-440, -280, -140, 0, 140, 280, 430]);

// Faixa costeira de Vice Beach (areia branca larga com rampas de acesso + mar cristalino a leste)
export const BEACH_SAND_X = 344;
export const OCEAN_WATER_X = 462;
export const CANAL_MIN_X = -180;
export const CANAL_MAX_X = -128;
export const BRIDGE_ZS = Object.freeze([-280, -140, 0, 140, 280]);

// Pontes intermunicipais (ligando Vice Leonida às outras cidades!)
// 1. Ponte Estaiada Norte -> Palm Bay City (Z de -585 a -480, em X = -240 e X = 40)
// 2. Ponte Oceânica Sul (Overseas Highway) -> Ilha de Vice Keys (Z de +480 a +585, em X = 170)
export const INTERCITY_BRIDGES = Object.freeze([
  { id: 'bridge-north-east', name: 'Ponte Estaiada Palm Bay Leste', x: 40, zMin: -590, zMax: -475, width: 20, color: '#ff4fa3' },
  { id: 'bridge-north-west', name: 'Ponte Industrial Norte', x: -240, zMin: -590, zMax: -475, width: 20, color: '#00f5d4' },
  { id: 'bridge-south-keys', name: 'Overseas Bridge · Vice Keys', x: 170, zMin: 475, zMax: 590, width: 20, color: '#ffd166' }
]);

// Rodovias curvas e diagonais reais (segmentos poligonais para estradas não ficarem só em grade quadrada!)
export const SCENIC_ROADS = Object.freeze([
  // Curva costeira norte ligando Ocean Drive (300, -440) -> Ponte Norte (40, -490) -> Palm Bay Boulevard -> Ponte Oeste (-240, -490)
  {
    id: 'palm-bay-loop',
    width: 18,
    points: [
      [300, -440], [235, -468], [135, -478], [40, -480],
      [40, -590], [95, -635], [165, -675], [120, -735],
      [15, -755], [-115, -748], [-210, -705], [-240, -635],
      [-240, -590], [-240, -440]
    ]
  },
  // Via transversal interna de Palm Bay City
  {
    id: 'palm-bay-cross',
    width: 16,
    points: [
      [-240, -665], [-105, -660], [40, -650], [155, -670]
    ]
  },
  // Rodovia sinuosa sul ligando Port Gellhorn (-420, 430) -> Ponte Vice Keys (170, 480) -> Anel da Ilha de Vice Keys!
  {
    id: 'vice-keys-highway',
    width: 18,
    points: [
      [-420, 430], [-265, 458], [-85, 464], [85, 462], [170, 476],
      [170, 590], [215, 635], [268, 678], [248, 738],
      [165, 762], [72, 742], [48, 678], [105, 622], [170, 595]
    ]
  },
  // Diagonal expressa Downtown <-> Porto
  {
    id: 'port-diagonal',
    width: 16,
    points: [
      [-240, 140], [-325, 215], [-420, 280]
    ]
  },
  // Curva costeira leste ligando Ocean Drive ao Píer e Washington Strip Sul
  {
    id: 'ocean-south-curve',
    width: 16,
    points: [
      [300, 420], [260, 452], [170, 476]
    ]
  }
]);

// Coordenadas exatas do Banco Nacional de Leonida (interior caminhável + cofre!)
export const BANK_INTERIOR = Object.freeze({
  doorSideX: -252,    // Entrada aberta voltada para a avenida X = -240
  centerX: -274,
  centerZ: -65,
  width: 44,          // X de -296 até -252
  depth: 32,          // Z de -81 até -49
  height: 11,
  vaultX: -290,       // Cofre dourado nos fundos do banco
  vaultZ: -65,
  vaultRadius: 4.8
});

// Container especial nas docas de Port Gellhorn onde fica guardado o Corvette Stingray exclusivo!
export const CORVETTE_CONTAINER = Object.freeze({
  x: -446,
  z: 320,
  yaw: 0,             // Porta aberta para +Z (Z = 326) com rampa de saída!
  width: 4.4,
  length: 11.5,
  height: 3.8
});

// Roda-Gigante Gigante no Píer de Vice Beach ($70 para embarcar na cabine e dar a volta panorâmica real!)
export const FERRIS_WHEEL = Object.freeze({
  x: 454,
  z: -140,
  baseY: 1.1,
  wheelCenterY: 20.5,
  radius: 16.5,
  cabins: 10,
  ticketPrice: 70,
  boardX: 446,
  boardZ: -131.5
});

export const DISTRICTS = Object.freeze([
  {
    id: 'palm-bay',
    name: 'Palm Bay City (Norte)',
    subtitle: 'Nova metrópole costeira norte conectada pelas pontes estaiadas',
    bounds: { xMin: -360, xMax: 260, zMin: -820, zMax: -565 },
    color: '#00f5d4'
  },
  {
    id: 'vice-keys',
    name: 'Ilha de Vice Keys (Sul)',
    subtitle: 'Arquipélago tropical ao sul ligado pela Overseas Bridge',
    bounds: { xMin: 10, xMax: 330, zMin: 565, zMax: 820 },
    color: '#ffd166'
  },
  {
    id: 'ocean-drive',
    name: 'Ocean Drive · Vice Beach',
    subtitle: 'Hotéis Art Déco, Roda-Gigante no Píer e calçadão à beira-mar',
    bounds: { xMin: 210, xMax: 344, zMin: -495, zMax: 495 },
    color: '#ff4fa3'
  },
  {
    id: 'vice-beach-sand',
    name: 'Praia de Vice Beach',
    subtitle: 'Areia branca, ondas quebrando, cadeiras de sol, vôlei e altinha',
    bounds: { xMin: 344, xMax: 462, zMin: -495, zMax: 495 },
    color: '#ffd166'
  },
  {
    id: 'washington-strip',
    name: 'Washington Strip',
    subtitle: 'Boates, lojas 24h, palmeiras iluminadas e avenidas largas',
    bounds: { xMin: 80, xMax: 210, zMin: -495, zMax: 495 },
    color: '#ff8a3d'
  },
  {
    id: 'midtown-vice',
    name: 'Midtown Leonida',
    subtitle: 'Comércio central, oficinas Pay & Spray e praças arborizadas',
    bounds: { xMin: -128, xMax: 80, zMin: -495, zMax: 495 },
    color: '#38d6ff'
  },
  {
    id: 'biscayne-canal',
    name: 'Canal de Biscayne',
    subtitle: 'Cinco pontes iluminadas cruzando as águas turquesa da baía',
    bounds: { xMin: -185, xMax: -128, zMin: -495, zMax: 495 },
    color: '#19e3c6'
  },
  {
    id: 'downtown-leonida',
    name: 'Downtown Leonida',
    subtitle: 'Arranha-céus corporativos e o Banco Nacional de Leonida (com Cofre!)',
    bounds: { xMin: -560, xMax: -185, zMin: -495, zMax: 120 },
    color: '#9b6bff'
  },
  {
    id: 'port-gellhorn',
    name: 'Porto & Container Secreto',
    subtitle: 'Docas industriais onde repousa o container do Corvette Especial',
    bounds: { xMin: -560, xMax: -185, zMin: 120, zMax: 495 },
    color: '#ffb838'
  }
]);

export function districtAt(x, z) {
  for (const d of DISTRICTS) {
    const b = d.bounds;
    if (x >= b.xMin && x <= b.xMax && z >= b.zMin && z <= b.zMax) return d;
  }
  if (x >= OCEAN_WATER_X && z >= -500 && z <= 500) {
    return {
      id: 'atlantic-ocean',
      name: 'Oceano Atlântico',
      subtitle: 'Águas cristalinas e ondas de Vice Beach',
      color: '#00b4d8'
    };
  }
  if (x >= BEACH_SAND_X && x < OCEAN_WATER_X && z >= -495 && z <= 495) {
    return {
      id: 'vice-beach-sand',
      name: 'Areia de Vice Beach',
      subtitle: 'Guarda-sóis, cadeiras de praia, vôlei, altinha e ondas quebrando',
      color: '#ffd166'
    };
  }
  return DISTRICTS[2];
}

function distToSegmentSq(px, pz, x1, z1, x2, z2) {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const wx = px - x1;
  const wz = pz - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = x1 + t * vx;
  const cz = z1 + t * vz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

export function isOnBridge(x, z) {
  // Pontes Leste-Oeste sobre o Canal de Biscayne
  if (x >= CANAL_MIN_X - 8 && x <= CANAL_MAX_X + 8) {
    for (const bz of BRIDGE_ZS) {
      if (Math.abs(z - bz) <= ROAD_WIDTH * 0.85) return true;
    }
  }
  // Pontes Norte-Sul para Palm Bay City e Vice Keys!
  for (const br of INTERCITY_BRIDGES) {
    if (z >= br.zMin - 6 && z <= br.zMax + 6 && Math.abs(x - br.x) <= br.width * 0.72) {
      return true;
    }
  }
  // Píer da Roda-Gigante em Vice Beach (caminhável sobre o mar!)
  if (x >= 342 && x <= 515 && Math.abs(z - (-140)) <= 15) {
    return true;
  }
  return false;
}

export function isLandMassAt(x, z) {
  // 1. Ilha Norte: Palm Bay City
  if (x >= -330 && x <= 235 && z >= -795 && z <= -582) return true;
  // 2. Ilha Sul: Vice Keys
  if (x >= 25 && x <= 315 && z >= 582 && z <= 795) return true;
  // 3. Continente Principal Oeste (Downtown + Porto)
  if (x >= -555 && x < CANAL_MIN_X && z >= -492 && z <= 485) return true;
  // 4. Ilha Principal Leste (Midtown + Strip + Ocean Drive + Areia da Praia até a linha d'água!)
  if (x > CANAL_MAX_X && x < OCEAN_WATER_X + 2.5 && z >= -492 && z <= 485) return true;
  return false;
}

export function isWaterAt(x, z) {
  if (isOnBridge(x, z)) return false;
  if (isLandMassAt(x, z)) return false;
  return true;
}

export function isBeachSandAt(x, z) {
  // Areia de Vice Beach + orla arenosa de Vice Keys!
  if (x >= BEACH_SAND_X && x <= OCEAN_WATER_X + 2 && z >= -485 && z <= 480) {
    // Exclui o tablado de madeira do Píer em Z = -140
    if (x >= 345 && Math.abs(z - (-140)) <= 13) return false;
    return true;
  }
  if (x >= 245 && x <= 315 && z >= 600 && z <= 785) return true;
  return false;
}

export function isScenicRoadAt(x, z, extraMargin = 0) {
  for (const sr of SCENIC_ROADS) {
    const half = sr.width * 0.54 + extraMargin;
    const halfSq = half * half;
    const pts = sr.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      if (distToSegmentSq(x, z, x1, z1, x2, z2) <= halfSq) return true;
    }
  }
  return false;
}

export function isRoadAt(x, z) {
  const half = ROAD_WIDTH * 0.52;
  for (const ax of AVENUES_X) {
    if (Math.abs(x - ax) <= half && z >= -475 && z <= 465) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(z - sz) <= half && x >= -465 && x <= 335) {
      if (x >= CANAL_MIN_X && x <= CANAL_MAX_X && !BRIDGE_ZS.includes(sz)) continue;
      return true;
    }
  }
  for (const br of INTERCITY_BRIDGES) {
    if (z >= br.zMin && z <= br.zMax && Math.abs(x - br.x) <= br.width * 0.55) return true;
  }
  if (isScenicRoadAt(x, z, 0)) return true;
  return false;
}

export const POINTS_OF_INTEREST = Object.freeze([
  { id: 'hotel-colony', name: 'Hotel Ocean Star (Safehouse)', kind: 'safehouse', x: 274, z: 36, color: '#ff4fa3', icon: 'H' },
  { id: 'bank-leonida', name: 'Banco Nacional de Leonida (Entrar & Roubar Cofre!)', kind: 'bank', x: -252, z: -65, color: '#ffd166', icon: '🏦' },
  { id: 'corvette-container', name: 'Container Especial do Corvette (Porto)', kind: 'container', x: -446, z: 320, color: '#00f5d4', icon: '📦' },
  { id: 'ferris-pier', name: 'Roda-Gigante Vice Pier ($70)', kind: 'ferris', x: 454, z: -140, color: '#ff2a85', icon: '🎡' },
  { id: 'pay-spray-mid', name: 'Oficina Neon Customs (Pintura & Limpar Polícia)', kind: 'garage', x: 40, z: -68, color: '#2ee59d', icon: '🔧' },
  { id: 'pay-spray-west', name: 'Westside Customs', kind: 'garage', x: -240, z: 70, color: '#2ee59d', icon: '🔧' },
  { id: 'palm-bay-plaza', name: 'Centro de Palm Bay City (Cidade Norte)', kind: 'city', x: 40, z: -650, color: '#00f5d4', icon: '🏙' },
  { id: 'vice-keys-lighthouse', name: 'Farol & Resort de Vice Keys (Ilha Sul)', kind: 'city', x: 245, z: 690, color: '#ffd166', icon: '🏝' },
  { id: 'vice-pd', name: 'Delegacia Central VCPD', kind: 'police', x: -90, z: -210, color: '#4da3ff', icon: '★' },
  { id: 'hospital-leonida', name: 'Hospital Central de Leonida', kind: 'hospital', x: 40, z: 210, color: '#ff5c77', icon: '+' },
  { id: 'club-malibu', name: 'Boate Babylon Club', kind: 'club', x: 170, z: -205, color: '#d06bff', icon: '♪' }
]);

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ART_DECO_PALETTE = [
  { wall: '#fff1e6', accent: '#ff4fa3', neon: '#ff2a85' },
  { wall: '#e8fbff', accent: '#00e5ff', neon: '#00f5d4' },
  { wall: '#fff6db', accent: '#ff9e00', neon: '#ffb703' },
  { wall: '#f6eaff', accent: '#b5179e', neon: '#f72585' },
  { wall: '#e6fff5', accent: '#06d6a0', neon: '#19e3c6' }
];

const DOWNTOWN_PALETTE = [
  { wall: '#243046', accent: '#56cfe1', neon: '#48bfe3' },
  { wall: '#2b2d42', accent: '#ff5d8f', neon: '#ff4fa3' },
  { wall: '#1f2a38', accent: '#ffd166', neon: '#ffb703' },
  { wall: '#293241', accent: '#9b6bff', neon: '#c77dff' }
];

const MIDTOWN_PALETTE = [
  { wall: '#e9e2d8', accent: '#ff6b6b', neon: '#ff4fa3' },
  { wall: '#dfe7fd', accent: '#4cc9f0', neon: '#00e5ff' },
  { wall: '#faedcd', accent: '#f4a261', neon: '#ffb703' },
  { wall: '#e2ece9', accent: '#2ec4b6', neon: '#19e3c6' }
];

const HOUSE_PALETTE = [
  { wall: '#fff8f0', accent: '#bc4749', roof: '#9b2226', neon: '#ffd166' },
  { wall: '#fefae0', accent: '#d4a373', roof: '#9c6644', neon: '#ff9f1c' },
  { wall: '#e8f8f5', accent: '#2a9d8f', roof: '#264653', neon: '#00f5d4' },
  { wall: '#fde2e4', accent: '#e07a5f', roof: '#81b29a', neon: '#ff4fa3' },
  { wall: '#edf2fb', accent: '#457b9d', roof: '#1d3557', neon: '#48bfe3' }
];

let cachedCityLayout = null;

function overlapsAnyRoadOrSpecial(cx, cz, w, d) {
  const rx = w * 0.5 + 4;
  const rz = d * 0.5 + 4;
  for (const ax of AVENUES_X) {
    if (Math.abs(cx - ax) < ROAD_WIDTH * 0.5 + rx && Math.abs(cz) < 485) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(cz - sz) < ROAD_WIDTH * 0.5 + rz && cx > -475 && cx < 345) return true;
  }
  if (isScenicRoadAt(cx, cz, Math.max(rx, rz))) return true;
  // Reserva área livre para o Banco Nacional (-274, -65), Oficina (40, -68) e Pátio do Container (-446, 320)!
  if (Math.abs(cx - BANK_INTERIOR.centerX) < 34 && Math.abs(cz - BANK_INTERIOR.centerZ) < 28) return true;
  if (Math.hypot(cx - 40, cz - (-68)) < 26) return true;
  if (Math.hypot(cx - CORVETTE_CONTAINER.x, cz - CORVETTE_CONTAINER.z) < 26) return true;
  return false;
}

export function generateCityLayout() {
  if (cachedCityLayout) return cachedCityLayout;
  const rand = seeded(6022026);
  const buildings = [];
  const houses = [];
  const palms = [];
  const trees = [];
  const streetlights = [];
  const beachSets = [];     // { x, z, color, chairYaw } -> guarda-sol + 2 cadeiras de sol
  const beachCourts = [];   // { x, z, kind: 'volleyball' | 'altinha' }
  const beachAccesses = []; // Rampas / passarelas de madeira do calçadão até a areia!

  const xBands = [
    { xMin: -515, xMax: -442, zone: 'downtown' },
    { xMin: -398, xMax: -262, zone: 'downtown' },
    { xMin: -218, xMax: -188, zone: 'canal-west' },
    { xMin: -120, xMax: -104, zone: 'canal-villas' },
    { xMin: -68, xMax: 18, zone: 'midtown' },
    { xMin: 62, xMax: 148, zone: 'strip' },
    { xMin: 192, xMax: 278, zone: 'ocean-west' },
    { xMin: 320, xMax: 340, zone: 'beachfront' }
  ];

  const zBands = [];
  for (let i = 0; i < STREETS_Z.length - 1; i += 1) {
    zBands.push({
      zMin: STREETS_Z[i] + ROAD_WIDTH * 0.5 + 8,
      zMax: STREETS_Z[i + 1] - ROAD_WIDTH * 0.5 - 8
    });
  }

  let bId = 1;
  let hId = 1;
  for (const xb of xBands) {
    for (const zb of zBands) {
      const spanX = xb.xMax - xb.xMin;
      const spanZ = zb.zMax - zb.zMin;
      if (spanX < 14 || spanZ < 24) continue;

      if (xb.zone === 'canal-villas') {
        const houseRows = 3;
        const rowStep = spanZ / houseRows;
        for (let r = 0; r < houseRows; r += 1) {
          const cz = zb.zMin + rowStep * (r + 0.5);
          if (overlapsAnyRoadOrSpecial(-112, cz, 13.5, 18)) continue;
          const hp = HOUSE_PALETTE[Math.floor(rand() * HOUSE_PALETTE.length)];
          const house = {
            id: `h-${hId++}`,
            x: -112,
            z: Number(cz.toFixed(1)),
            w: 13.5,
            d: 18,
            h: 6.8 + Number((rand() * 2.4).toFixed(1)),
            style: 'house',
            wall: hp.wall,
            accent: hp.accent,
            roof: hp.roof,
            neon: hp.neon,
            hasPool: rand() > 0.35
          };
          houses.push(house);
          buildings.push(house);
        }
        continue;
      }

      if (xb.zone === 'beachfront') {
        // Deixa corredores livres para acesso aberto à praia e coloca postos salva-vidas espaçados
        const cz = (zb.zMin + zb.zMax) * 0.5;
        if (Math.abs(cz - (-140)) > 30 && rand() < 0.55) {
          const pal = ART_DECO_PALETTE[Math.floor(rand() * ART_DECO_PALETTE.length)];
          buildings.push({
            id: `b-${bId++}`,
            x: 332,
            z: cz,
            w: 10,
            d: 12,
            h: 5.2,
            style: 'lifeguard',
            wall: pal.wall,
            accent: pal.accent,
            neon: pal.neon
          });
        }
        continue;
      }

      const isResidentialBlock =
        (xb.zone === 'ocean-west' && (zb.zMin > 145 || zb.zMax < -285)) ||
        (xb.zone === 'strip' && zb.zMin > 285) ||
        (xb.zone === 'midtown' && zb.zMax < -285);

      if (isResidentialBlock) {
        const hCols = 2;
        const hRows = 3;
        const cW = spanX / hCols;
        const cD = spanZ / hRows;
        for (let c = 0; c < hCols; c += 1) {
          for (let r = 0; r < hRows; r += 1) {
            const cx = xb.xMin + cW * (c + 0.5);
            const cz = zb.zMin + cD * (r + 0.5);
            const hw = Math.min(21, cW * 0.62);
            const hd = Math.min(21, cD * 0.60);
            if (overlapsAnyRoadOrSpecial(cx, cz, hw, hd)) continue;
            const hp = HOUSE_PALETTE[Math.floor(rand() * HOUSE_PALETTE.length)];
            const house = {
              id: `h-${hId++}`,
              x: Number(cx.toFixed(1)),
              z: Number(cz.toFixed(1)),
              w: Number(hw.toFixed(1)),
              d: Number(hd.toFixed(1)),
              h: Number((5.8 + rand() * 3.6).toFixed(1)),
              style: 'house',
              wall: hp.wall,
              accent: hp.accent,
              roof: hp.roof,
              neon: hp.neon,
              hasPool: c === 0 && rand() > 0.45
            };
            houses.push(house);
            buildings.push(house);
          }
        }
        continue;
      }

      const cols = 2;
      const rows = spanZ > 95 ? 3 : 2;
      const cellW = spanX / cols;
      const cellD = spanZ / rows;

      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          const cx = xb.xMin + cellW * (c + 0.5);
          const cz = zb.zMin + cellD * (r + 0.5);
          const w = Math.max(16, Math.min(44, cellW * (0.66 + rand() * 0.14)));
          const d = Math.max(16, Math.min(46, cellD * (0.64 + rand() * 0.16)));
          if (overlapsAnyRoadOrSpecial(cx, cz, w, d)) continue;

          let h = 18;
          let palette = MIDTOWN_PALETTE;
          let style = 'midtown';

          if (xb.zone === 'ocean-west') {
            h = 16 + Math.floor(rand() * 18);
            palette = ART_DECO_PALETTE;
            style = 'art-deco';
          } else if (xb.zone === 'strip') {
            h = 18 + Math.floor(rand() * 26);
            palette = ART_DECO_PALETTE;
            style = 'strip';
          } else if (xb.zone === 'midtown') {
            h = 22 + Math.floor(rand() * 34);
            palette = MIDTOWN_PALETTE;
            style = 'midtown';
          } else {
            const industrial = cz > 150;
            h = industrial ? (12 + Math.floor(rand() * 14)) : (42 + Math.floor(rand() * 64));
            palette = industrial ? MIDTOWN_PALETTE : DOWNTOWN_PALETTE;
            style = industrial ? 'industrial' : 'skyscraper';
          }

          const pal = palette[Math.floor(rand() * palette.length)];
          buildings.push({
            id: `b-${bId++}`,
            x: Number(cx.toFixed(1)),
            z: Number(cz.toFixed(1)),
            w: Number(w.toFixed(1)),
            d: Number(d.toFixed(1)),
            h,
            style,
            wall: pal.wall,
            accent: pal.accent,
            neon: pal.neon
          });
        }
      }
    }
  }

  // Prédios e casas da Cidade Norte (PALM BAY CITY)
  const palmBaySpots = [
    [-290, -630, 32, 30, 48, 'skyscraper'], [-290, -700, 28, 28, 38, 'midtown'],
    [-165, -615, 30, 26, 44, 'skyscraper'], [-55, -612, 32, 28, 54, 'skyscraper'],
    [-150, -705, 26, 26, 30, 'art-deco'], [-35, -705, 28, 26, 34, 'art-deco'],
    [92, -608, 26, 24, 28, 'art-deco'], [205, -635, 22, 22, 22, 'art-deco'],
    [72, -702, 20, 20, 8, 'house'], [202, -730, 20, 20, 7.5, 'house']
  ];
  for (const [bx, bz, bw, bd, bh, st] of palmBaySpots) {
    if (isScenicRoadAt(bx, bz, Math.max(bw, bd) * 0.55)) continue;
    const pal = st === 'house'
      ? HOUSE_PALETTE[Math.floor(rand() * HOUSE_PALETTE.length)]
      : (st === 'skyscraper' ? DOWNTOWN_PALETTE : ART_DECO_PALETTE)[Math.floor(rand() * 4)];
    const obj = {
      id: st === 'house' ? `h-${hId++}` : `b-${bId++}`,
      x: bx, z: bz, w: bw, d: bd, h: bh, style: st,
      wall: pal.wall, accent: pal.accent, roof: pal.roof || '#2b2d42', neon: pal.neon
    };
    if (st === 'house') houses.push(obj);
    buildings.push(obj);
  }

  // Resorts e bangalôs tropicais da Ilha Sul (VICE KEYS)
  const viceKeysSpots = [
    [132, 668, 22, 20, 14, 'art-deco'], [192, 682, 24, 22, 16, 'art-deco'],
    [125, 712, 18, 18, 7.2, 'house'], [198, 722, 18, 18, 7.4, 'house'],
    [95, 695, 16, 16, 6.8, 'house'], [282, 695, 14, 14, 24, 'art-deco'] // Farol / Torre Costeira!
  ];
  for (const [bx, bz, bw, bd, bh, st] of viceKeysSpots) {
    if (isScenicRoadAt(bx, bz, Math.max(bw, bd) * 0.55)) continue;
    const pal = st === 'house'
      ? HOUSE_PALETTE[Math.floor(rand() * HOUSE_PALETTE.length)]
      : ART_DECO_PALETTE[Math.floor(rand() * ART_DECO_PALETTE.length)];
    const obj = {
      id: st === 'house' ? `h-${hId++}` : `b-${bId++}`,
      x: bx, z: bz, w: bw, d: bd, h: bh, style: st,
      wall: pal.wall, accent: pal.accent, roof: pal.roof || '#9b2226', neon: pal.neon
    };
    if (st === 'house') houses.push(obj);
    buildings.push(obj);
  }

  // Palmeiras costeiras + Árvores copadas urbanas nos parques, calçadas e nas outras cidades!
  let palmStep = 0;
  for (let z = -440; z <= 440; z += 34) {
    if (STREETS_Z.some(sz => Math.abs(z - sz) < 15)) continue;
    palmStep += 1;
    palms.push({ x: 313, z, scale: 0.95 + rand() * 0.3 });
    palms.push({ x: 287, z: z + 8, scale: 0.9 + rand() * 0.25 });
    palms.push({ x: 350, z: z - 6, scale: 1.0 + rand() * 0.35 });
    if (palmStep % 2 === 0) {
      trees.push({ x: 183, z: z + 6, scale: 0.95 + rand() * 0.35 });
      trees.push({ x: 53, z: z - 6, scale: 1.0 + rand() * 0.3 });
      trees.push({ x: -103, z, scale: 0.9 + rand() * 0.3 });
    }
  }
  // Palmeiras e árvores em Palm Bay e Vice Keys
  for (let i = 0; i < 24; i += 1) {
    palms.push({ x: 80 + (i % 6) * 28, z: 610 + Math.floor(i / 6) * 44, scale: 1.0 + rand() * 0.3 });
    trees.push({ x: -260 + (i % 6) * 72, z: -600 - Math.floor(i / 6) * 42, scale: 1.0 + rand() * 0.3 });
  }

  // Postes de luz nas calçadas (iluminam a calçada e o asfalto à noite!)
  for (const ax of AVENUES_X) {
    for (let z = -420; z <= 420; z += 56) {
      if (STREETS_Z.some(sz => Math.abs(z - sz) < 14)) continue;
      streetlights.push({ x: ax + ROAD_WIDTH * 0.5 + 1.6, z, yaw: -Math.PI * 0.5 });
      streetlights.push({ x: ax - ROAD_WIDTH * 0.5 - 1.6, z: z + 28, yaw: Math.PI * 0.5 });
    }
  }
  // Postes nas pontes e no calçadão da praia
  for (let z = -420; z <= 420; z += 64) {
    streetlights.push({ x: 342, z, yaw: 0 });
  }
  for (const br of INTERCITY_BRIDGES) {
    for (let z = br.zMin + 15; z <= br.zMax - 15; z += 36) {
      streetlights.push({ x: br.x + br.width * 0.5 + 1.2, z, yaw: -Math.PI * 0.5 });
    }
  }

  // Passarelas de madeira de acesso direto da Ocean Drive para a Areia de Vice Beach!
  for (const az of [-280, -60, 32, 140, 280]) {
    beachAccesses.push({ x: 344, z: az, width: 8.5, length: 24 });
  }

  // Conjuntos de Praia em Vice Beach: Guarda-sol colorido + 2 Cadeiras Espreguiçadeiras voltadas para o mar!
  const umbrellaColors = ['#ff4fa3', '#00e5ff', '#ffd166', '#06d6a0', '#ff6b6b', '#9b6bff'];
  for (let z = -390; z <= 390; z += 34) {
    if (Math.abs(z - (-140)) < 26) continue; // corredor livre do Píer da Roda-Gigante
    beachSets.push({
      x: 398 + (rand() - 0.5) * 28,
      z: z + (rand() - 0.5) * 10,
      color: umbrellaColors[Math.floor(rand() * umbrellaColors.length)],
      hasSunbather: rand() < 0.68
    });
  }

  // Quadras de Vôlei de Praia e Rodas de Altinha na areia!
  beachCourts.push(
    { x: 378, z: 18, kind: 'volleyball' },
    { x: 382, z: -72, kind: 'altinha' },
    { x: 378, z: 112, kind: 'volleyball' },
    { x: 384, z: -215, kind: 'altinha' }
  );

  const props = beachSets.map(bs => ({ kind: 'umbrella', x: bs.x, z: bs.z, color: bs.color }));

  cachedCityLayout = {
    buildings,
    houses,
    palms,
    trees,
    streetlights,
    beachSets,
    beachCourts,
    beachAccesses,
    props
  };
  return cachedCityLayout;
}
