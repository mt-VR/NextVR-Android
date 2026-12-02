// Dados puros do mundo aberto expandido de Vice Leonida, Palm Bay City (Norte) e Vice Keys (Sul) — v0.7.0:
// - Malha viária completa com 3 larguras reais: Amplas/Boulevards (28m com canteiro central), Normais (18m) e Ruas Estreitas/Becos (9m);
// - Grandes Pontes Estaiadas Monumentais (26m a 30m de largura, 230m+ de vão livre!) interligando as 3 Cidades;
// - Arquipélago e Ilhas costeiras no horizonte leste (fim do "tudo água vazia" atrás do mar!);
// - TÚNEIS Rodoviários iluminados, TREM expresso Metrorail em movimento + 2 ESTAÇÕES DE TREM caminháveis;
// - AEROPORTO Internacional de Leonida (pista zebrada de pouso, jatos 3D, torre de controle e terminal aberto);
// - BANCO Nacional Monumental com textura neoclássica + LOJAS REAIS ENTRÁVEIS a pé (Ammu-Nation, Vice Mart 24h e Neon Moda)!

export const MAP_HALF = 920;
export const ROAD_WIDTH = 18;
export const WIDE_ROAD_WIDTH = 28;
export const NARROW_ROAD_WIDTH = 9;
export const SIDEWALK_WIDTH = 4.5;

// Avenidas Norte-Sul de Vice Leonida central (com larguras variadas: Amplas 28m vs Normais 18m!)
export const AVENUES_X = Object.freeze([-420, -240, -90, 40, 170, 300]);
export const AVENUE_WIDTHS = Object.freeze({
  '-420': 18,
  '-240': 28, // Grand Financial Boulevard (Avenida Ampla com canteiro central!)
  '-90': 16,
  '40': 26,   // Leonida Central Parkway (Avenida Ampla!)
  '170': 18,
  '300': 24   // Ocean Drive Promenade
});

export function getAvenueWidth(ax) {
  return AVENUE_WIDTHS[String(ax)] || ROAD_WIDTH;
}

// Ruas Leste-Oeste de Vice Leonida (com larguras variadas: Amplas 26m vs Normais 18m!)
export const STREETS_Z = Object.freeze([-440, -280, -140, 0, 140, 280, 430]);
export const STREET_WIDTHS = Object.freeze({
  '-440': 18,
  '-280': 16,
  '-140': 24,
  '0': 28,    // Vice Bay Causeway (Eixo Monumental Amplo!)
  '140': 18,
  '280': 22,
  '430': 18
});

export function getStreetWidth(sz) {
  return STREET_WIDTHS[String(sz)] || ROAD_WIDTH;
}

// RUAS ESTREITAS E BECOS URBANOS (9m de largura — atalhos de fuga entre quarteirões!)
export const NARROW_ROADS = Object.freeze([
  { id: 'alley-art-deco', axis: 'z', x: 236, zMin: -268, zMax: 268, width: NARROW_ROAD_WIDTH, name: 'Beco Art Déco' },
  { id: 'alley-strip-north', axis: 'x', z: -210, xMin: 52, xMax: 288, width: NARROW_ROAD_WIDTH, name: 'Travessa Babylon' },
  { id: 'alley-strip-south', axis: 'x', z: 70, xMin: -78, xMax: 158, width: NARROW_ROAD_WIDTH, name: 'Rua do Mercado' },
  { id: 'alley-downtown', axis: 'z', x: -332, zMin: -268, zMax: 128, width: NARROW_ROAD_WIDTH, name: 'Travessa Financeira' },
  { id: 'alley-palm-bay', axis: 'z', x: -95, zMin: -815, zMax: -645, width: NARROW_ROAD_WIDTH, name: 'Viela Palm Bay' }
]);

// Faixa costeira de Vice Beach + Arquipélago de Ilhas no Oceano Atlântico (fim do "só água vazia" ao fundo!)
export const BEACH_SAND_X = 344;
export const OCEAN_WATER_X = 462;
export const CANAL_MIN_X = -180;
export const CANAL_MAX_X = -128;
export const BRIDGE_ZS = Object.freeze([-280, -140, 0, 140, 280]);

// Ilhas Visíveis e Costeiras no Oceano Atlântico Leste (para horizonte oceânico rico e realista!)
export const OFFSHORE_ISLANDS = Object.freeze([
  { id: 'starfish-cay', name: 'Ilha Starfish Cay', x: 645, z: -265, rx: 78, rz: 105, hasLighthouse: true, height: 14 },
  { id: 'pelican-reef', name: 'Atol Pelican Reef', x: 690, z: 95, rx: 92, rz: 130, hasResort: true, height: 18 },
  { id: 'emerald-shoal', name: 'Ilha Esmeralda', x: 625, z: 410, rx: 68, rz: 88, hasLighthouse: false, height: 11 },
  { id: 'sunset-ridge', name: 'Serra Costeira Norte', x: 585, z: -640, rx: 95, rz: 120, hasResort: false, height: 26 }
]);

// GRANDES PONTES ESTAIADAS MONUMENTAIS INTERLIGANDO AS 3 CIDADES (26m a 30m de largura e ~190m de extensão!)
export const INTERCITY_BRIDGES = Object.freeze([
  {
    id: 'bridge-north-east',
    name: 'Golden Neon Suspension Bridge (Palm Bay Leste)',
    x: 40,
    zMin: -635,
    zMax: -468,
    width: 28,
    pylonHeight: 42,
    color: '#ff2a85'
  },
  {
    id: 'bridge-north-west',
    name: 'Ponte Estaiada Atlântica (Palm Bay Oeste)',
    x: -240,
    zMin: -635,
    zMax: -468,
    width: 28,
    pylonHeight: 40,
    color: '#00f5d4'
  },
  {
    id: 'bridge-south-keys',
    name: 'Seven Mile Overseas Skybridge (Vice Keys)',
    x: 170,
    zMin: 468,
    zMax: 635,
    width: 30,
    pylonHeight: 46,
    color: '#ffd166'
  },
  {
    id: 'bridge-airport-causeway',
    name: 'Viaduto Internacional do Aeroporto',
    x: -555,
    zMin: -165,
    zMax: -115,
    width: 26,
    pylonHeight: 28,
    isEastWest: true,
    xMin: -595,
    xMax: -515,
    z: -140,
    color: '#38d6ff'
  }
]);

// TÚNEIS RODOVIÁRIOS ILUMINADOS (com arcos de concreto, luzes âmbar internas e morro paisagístico por cima!)
export const ROAD_TUNNELS = Object.freeze([
  {
    id: 'tunnel-downtown-express',
    name: 'Túnel Expresso Downtown',
    axis: 'z',
    x: -420,
    zMin: -108,
    zMax: -22,
    width: 21,
    height: 7.4
  },
  {
    id: 'tunnel-bay-underpass',
    name: 'Túnel Costeiro Palm Bay',
    axis: 'z',
    x: 40,
    zMin: -425,
    zMax: -340,
    width: 26,
    height: 7.8
  }
]);

// AEROPORTO INTERNACIONAL DE VICE LEONIDA (Oeste de Downtown: X = -855..-585, Z = -430..160)
export const AIRPORT_DATA = Object.freeze({
  centerX: -720,
  centerZ: -135,
  landXMin: -865,
  landXMax: -582,
  landZMin: -445,
  landZMax: 175,
  runwayX: -765,
  runwayZMin: -405,
  runwayZMax: 135,
  runwayWidth: 36,
  terminalX: -632,     // Terminal de passageiros entrável a pé!
  terminalZ: -140,
  terminalW: 36,
  terminalD: 74,
  towerX: -642,
  towerZ: -45
});

// LINHA DE TREM EXPRESSO METRORAIL + 2 ESTAÇÕES DE TREM CAMINHÁVEIS!
// O trem percorre um grande circuito elevado/superfície ao longo de X = -62 entre Palm Bay (Z = -715) e Sul (Z = +415)!
export const TRAIN_LINE = Object.freeze({
  trackX: -62,
  zMin: -720,
  zMax: 420,
  deckY: 0.32,
  stations: [
    {
      id: 'station-central',
      name: 'Estação Central Leonida Metrorail',
      x: -62,
      z: -62,
      platformLength: 46,
      platformWidth: 11
    },
    {
      id: 'station-palm-bay',
      name: 'Estação Norte Palm Bay',
      x: -62,
      z: -685,
      platformLength: 42,
      platformWidth: 11
    }
  ]
});

// LOJAS ENTRÁVEIS A PÉ (Portas abertas sem parede bloqueando, prateleiras iluminadas, balcão, atendente e compra interativa!)
export const ENTERABLE_SHOPS = Object.freeze([
  {
    id: 'shop-vice-mart',
    name: '24/7 Vice SuperMart',
    kind: 'market',
    badge: 'CONVENIÊNCIA & KIT MÉDICO',
    doorSide: 'east',   // Porta aberta voltada para a Ocean Drive (X = 284, Z = -28)
    centerX: 271,
    centerZ: -28,
    width: 24,
    depth: 20,
    height: 6.8,
    wallColor: '#fff1e6',
    neonColor: '#00f5d4',
    itemLabel: 'Comprar Kit Médico Completo (+100 Vida)',
    itemPrice: 120,
    rewardType: 'heal'
  },
  {
    id: 'shop-ammu-nation',
    name: 'Ammu-Nation Leonida',
    kind: 'weapons',
    badge: 'ARMAS & MUNIÇÃO PESADA',
    doorSide: 'west',   // Porta aberta voltada para Washington Ave (X = 186, Z = 48)
    centerX: 199,
    centerZ: 48,
    width: 24,
    depth: 22,
    height: 7.2,
    wallColor: '#2b2d42',
    neonColor: '#ff2a85',
    itemLabel: 'Pacote Tático: Fuzil M4-AR + Colete + Munição',
    itemPrice: 650,
    rewardType: 'arsenal'
  },
  {
    id: 'shop-neon-threads',
    name: 'Vice Neon Threads Boutique',
    kind: 'clothing',
    badge: 'MODA & ESTILO DE VICE',
    doorSide: 'east',   // Porta aberta voltada para Central Parkway (X = 24, Z = 62)
    centerX: 12,
    centerZ: 62,
    width: 22,
    depth: 20,
    height: 6.8,
    wallColor: '#f6eaff',
    neonColor: '#ffd166',
    itemLabel: 'Trocar Traje de Gala de Rafael + Disfarçar da Polícia',
    itemPrice: 250,
    rewardType: 'outfit'
  }
]);

// Rodovias curvas e diagonais reais (`SCENIC_ROADS`)
export const SCENIC_ROADS = Object.freeze([
  {
    id: 'palm-bay-loop',
    width: 20,
    points: [
      [300, -440], [235, -464], [135, -468], [40, -468],
      [40, -635], [105, -675], [175, -720], [125, -785],
      [15, -805], [-115, -795], [-210, -745], [-240, -675],
      [-240, -635], [-240, -440]
    ]
  },
  {
    id: 'palm-bay-cross',
    width: 18,
    points: [
      [-240, -700], [-105, -695], [40, -685], [165, -715]
    ]
  },
  {
    id: 'vice-keys-highway',
    width: 20,
    points: [
      [-420, 430], [-265, 456], [-85, 462], [85, 462], [170, 468],
      [170, 635], [215, 675], [268, 718], [248, 778],
      [165, 802], [72, 782], [48, 718], [105, 662], [170, 638]
    ]
  },
  {
    id: 'airport-access-loop',
    width: 20,
    points: [
      [-420, -140], [-595, -140], [-612, -140], [-612, -260], [-695, -295]
    ]
  },
  {
    id: 'port-diagonal',
    width: 16,
    points: [
      [-240, 140], [-325, 215], [-420, 280]
    ]
  },
  {
    id: 'ocean-south-curve',
    width: 18,
    points: [
      [300, 420], [260, 452], [170, 468]
    ]
  }
]);

// Coordenadas exatas do EDIFÍCIO DO BANCO NACIONAL DE LEONIDA (Neoclássico monumental com colunas, frontão, torre de vidro e Cofre!)
export const BANK_INTERIOR = Object.freeze({
  doorSideX: -254,    // Entrada aberta voltada para o Grand Boulevard X = -240
  centerX: -276,
  centerZ: -65,
  width: 44,          // X de -298 até -254
  depth: 34,          // Z de -82 até -48
  height: 14,
  towerHeight: 42,    // Torre corporativa espelhada do Banco erguendo-se acima do pódio de granito!
  vaultX: -292,       // Cofre dourado nos fundos do banco
  vaultZ: -65,
  vaultRadius: 4.8
});

// Container especial nas docas de Port Gellhorn onde fica guardado o Corvette Stingray exclusivo!
export const CORVETTE_CONTAINER = Object.freeze({
  x: -446,
  z: 320,
  yaw: 0,
  width: 4.4,
  length: 11.5,
  height: 3.8
});

// Roda-Gigante no Píer de Vice Beach ($70 para embarcar na cabine e dar a volta panorâmica real!)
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
    subtitle: 'Metrópole norte conectada pelas Grandes Pontes Estaiadas e Metrorail',
    bounds: { xMin: -360, xMax: 260, zMin: -860, zMax: -620 },
    color: '#00f5d4'
  },
  {
    id: 'vice-keys',
    name: 'Ilha de Vice Keys (Sul)',
    subtitle: 'Arquipélago tropical ao sul ligado pela Overseas Skybridge',
    bounds: { xMin: 10, xMax: 330, zMin: 620, zMax: 860 },
    color: '#ffd166'
  },
  {
    id: 'leonida-airport',
    name: 'Aeroporto Internacional VIA',
    subtitle: 'Pista de pouso, jatos executivos, torre de controle e terminal aberto',
    bounds: { xMin: -880, xMax: -575, zMin: -455, zMax: 185 },
    color: '#38d6ff'
  },
  {
    id: 'ocean-drive',
    name: 'Ocean Drive · Vice Beach',
    subtitle: 'Hotéis Art Déco, loja Vice Mart 24h, Roda-Gigante e calçadão',
    bounds: { xMin: 210, xMax: 344, zMin: -495, zMax: 495 },
    color: '#ff4fa3'
  },
  {
    id: 'vice-beach-sand',
    name: 'Praia de Vice Beach',
    subtitle: 'Areia branca, ondas reais quebrando, vôlei, altinha e ilhas ao fundo',
    bounds: { xMin: 344, xMax: 462, zMin: -495, zMax: 495 },
    color: '#ffd166'
  },
  {
    id: 'washington-strip',
    name: 'Washington Strip',
    subtitle: 'Ammu-Nation entrável, boates, becos estreitos e comércio neon',
    bounds: { xMin: 80, xMax: 210, zMin: -495, zMax: 495 },
    color: '#ff8a3d'
  },
  {
    id: 'midtown-vice',
    name: 'Midtown & Estação Central',
    subtitle: 'Estação de Trem Metrorail, Boutique Neon Threads e Oficina Customs',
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
    name: 'Downtown Financial District',
    subtitle: 'Edifício do Banco Nacional de Leonida, Túnel Expresso e arranha-céus',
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
  if (x >= OCEAN_WATER_X && z >= -550 && z <= 550) {
    return {
      id: 'atlantic-ocean',
      name: 'Oceano Atlântico & Arquipélago',
      subtitle: 'Ondas oceânicas e ilhas costeiras de Vice Leonida',
      color: '#00b4d8'
    };
  }
  return DISTRICTS[3];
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
      if (Math.abs(z - bz) <= getStreetWidth(bz) * 0.8) return true;
    }
  }
  // Grandes Pontes Intermunicipais (Norte, Sul e Viaduto do Aeroporto!)
  for (const br of INTERCITY_BRIDGES) {
    if (br.isEastWest) {
      if (x >= br.xMin - 8 && x <= br.xMax + 8 && Math.abs(z - br.z) <= br.width * 0.72) return true;
    } else if (z >= br.zMin - 8 && z <= br.zMax + 8 && Math.abs(x - br.x) <= br.width * 0.72) {
      return true;
    }
  }
  // Ponte Ferroviária do Trem Metrorail ao norte (X = -62, Z = -638..-475)
  if (Math.abs(x - TRAIN_LINE.trackX) <= 6.5 && z >= -640 && z <= -475) {
    return true;
  }
  // Píer da Roda-Gigante em Vice Beach
  if (x >= 342 && x <= 515 && Math.abs(z - (-140)) <= 15) {
    return true;
  }
  return false;
}

export function isLandMassAt(x, z) {
  // 1. Cidade Norte: Palm Bay City
  if (x >= -335 && x <= 245 && z >= -845 && z <= -628) return true;
  // 2. Ilha Sul: Vice Keys
  if (x >= 25 && x <= 315 && z >= 628 && z <= 845) return true;
  // 3. Península do Aeroporto Internacional (Oeste)
  if (x >= AIRPORT_DATA.landXMin && x <= AIRPORT_DATA.landXMax && z >= AIRPORT_DATA.landZMin && z <= AIRPORT_DATA.landZMax) return true;
  // 4. Continente Oeste (Downtown + Porto)
  if (x >= -555 && x < CANAL_MIN_X && z >= -492 && z <= 485) return true;
  // 5. Continente Leste (Midtown + Strip + Ocean Drive + Areia da Praia)
  if (x > CANAL_MAX_X && x < OCEAN_WATER_X + 2.5 && z >= -492 && z <= 485) return true;
  // 6. Ilhas do Arquipélago Atlântico a Leste!
  for (const isl of OFFSHORE_ISLANDS) {
    const nx = (x - isl.x) / isl.rx;
    const nz = (z - isl.z) / isl.rz;
    if (nx * nx + nz * nz <= 1.0) return true;
  }
  return false;
}

export function isWaterAt(x, z) {
  if (isOnBridge(x, z)) return false;
  if (isLandMassAt(x, z)) return false;
  return true;
}

export function isBeachSandAt(x, z) {
  if (x >= BEACH_SAND_X && x <= OCEAN_WATER_X + 2 && z >= -485 && z <= 480) {
    if (x >= 345 && Math.abs(z - (-140)) <= 13) return false;
    return true;
  }
  if (x >= 245 && x <= 315 && z >= 640 && z <= 835) return true;
  return false;
}

export function isNarrowRoadAt(x, z, extra = 0) {
  for (const nr of NARROW_ROADS) {
    const half = nr.width * 0.54 + extra;
    if (nr.axis === 'z') {
      if (Math.abs(x - nr.x) <= half && z >= nr.zMin - extra && z <= nr.zMax + extra) return true;
    } else if (Math.abs(z - nr.z) <= half && x >= nr.xMin - extra && x <= nr.xMax + extra) {
      return true;
    }
  }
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
  for (const ax of AVENUES_X) {
    if (Math.abs(x - ax) <= getAvenueWidth(ax) * 0.52 && z >= -475 && z <= 465) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(z - sz) <= getStreetWidth(sz) * 0.52 && x >= -465 && x <= 335) {
      if (x >= CANAL_MIN_X && x <= CANAL_MAX_X && !BRIDGE_ZS.includes(sz)) continue;
      return true;
    }
  }
  for (const br of INTERCITY_BRIDGES) {
    if (br.isEastWest) {
      if (x >= br.xMin && x <= br.xMax && Math.abs(z - br.z) <= br.width * 0.55) return true;
    } else if (z >= br.zMin && z <= br.zMax && Math.abs(x - br.x) <= br.width * 0.55) {
      return true;
    }
  }
  if (isNarrowRoadAt(x, z, 0)) return true;
  if (isScenicRoadAt(x, z, 0)) return true;
  return false;
}

export const POINTS_OF_INTEREST = Object.freeze([
  { id: 'hotel-colony', name: 'Hotel Ocean Star (Safehouse)', kind: 'safehouse', x: 274, z: 36, color: '#ff4fa3', icon: 'H' },
  { id: 'bank-leonida', name: 'Edifício Banco Nacional (Cofre 6★)', kind: 'bank', x: -254, z: -65, color: '#ffd166', icon: '🏦' },
  { id: 'airport-via', name: 'Aeroporto Internacional Leonida', kind: 'airport', x: -632, z: -140, color: '#38d6ff', icon: '✈️' },
  { id: 'train-central', name: 'Estação Central de Trem Metrorail', kind: 'station', x: -62, z: -62, color: '#00f5d4', icon: '🚆' },
  { id: 'shop-vice-mart-poi', name: 'Loja 24/7 Vice Mart (Entrável)', kind: 'shop', x: 284, z: -28, color: '#06d6a0', icon: '🛒' },
  { id: 'shop-ammu-poi', name: 'Loja Ammu-Nation (Entrável)', kind: 'shop', x: 186, z: 48, color: '#ff2a85', icon: '🔫' },
  { id: 'shop-boutique-poi', name: 'Loja Neon Threads (Entrável)', kind: 'shop', x: 24, z: 62, color: '#ffd166', icon: '👕' },
  { id: 'corvette-container', name: 'Container do Corvette (Porto)', kind: 'container', x: -446, z: 320, color: '#00f5d4', icon: '📦' },
  { id: 'ferris-pier', name: 'Roda-Gigante Vice Pier ($70)', kind: 'ferris', x: 454, z: -140, color: '#ff2a85', icon: '🎡' },
  { id: 'pay-spray-mid', name: 'Oficina Neon Customs', kind: 'garage', x: 40, z: -102, color: '#2ee59d', icon: '🔧' },
  { id: 'palm-bay-plaza', name: 'Palm Bay City & Estação Norte', kind: 'city', x: 40, z: -690, color: '#00f5d4', icon: '🏙' },
  { id: 'vice-keys-lighthouse', name: 'Ilha de Vice Keys (Sul)', kind: 'city', x: 245, z: 730, color: '#ffd166', icon: '🏝' },
  { id: 'vice-pd', name: 'Delegacia Central VCPD', kind: 'police', x: -90, z: -210, color: '#4da3ff', icon: '★' },
  { id: 'hospital-leonida', name: 'Hospital Central de Leonida', kind: 'hospital', x: 40, z: 210, color: '#ff5c77', icon: '+' }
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
  const rx = w * 0.5 + 4.5;
  const rz = d * 0.5 + 4.5;
  for (const ax of AVENUES_X) {
    if (Math.abs(cx - ax) < getAvenueWidth(ax) * 0.5 + rx && Math.abs(cz) < 485) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(cz - sz) < getStreetWidth(sz) * 0.5 + rz && cx > -485 && cx < 345) return true;
  }
  if (isNarrowRoadAt(cx, cz, Math.max(rx, rz))) return true;
  if (isScenicRoadAt(cx, cz, Math.max(rx, rz))) return true;
  // Linha de Trem Metrorail (X = -62) + Estações
  if (Math.abs(cx - TRAIN_LINE.trackX) < 8 + rx && cz >= TRAIN_LINE.zMin - 15 && cz <= TRAIN_LINE.zMax + 15) return true;
  // Reserva espaço livre para o Banco Nacional, Lojas Entráveis, Túneis, Oficina e Container!
  if (Math.abs(cx - BANK_INTERIOR.centerX) < 36 && Math.abs(cz - BANK_INTERIOR.centerZ) < 30) return true;
  for (const sh of ENTERABLE_SHOPS) {
    if (Math.abs(cx - sh.centerX) < sh.width * 0.5 + rx + 4 && Math.abs(cz - sh.centerZ) < sh.depth * 0.5 + rz + 4) return true;
  }
  for (const tn of ROAD_TUNNELS) {
    if (Math.abs(cx - tn.x) < tn.width + rx + 8 && cz >= tn.zMin - 14 && cz <= tn.zMax + 14) return true;
  }
  if (Math.hypot(cx - 40, cz - (-102)) < 26) return true;
  if (Math.hypot(cx - CORVETTE_CONTAINER.x, cz - CORVETTE_CONTAINER.z) < 26) return true;
  return false;
}

export function generateCityLayout() {
  if (cachedCityLayout) return cachedCityLayout;
  const rand = seeded(6072026);
  const buildings = [];
  const houses = [];
  const palms = [];
  const trees = [];
  const streetlights = [];
  const beachSets = [];
  const beachCourts = [];
  const beachAccesses = [];

  const xBands = [
    { xMin: -515, xMax: -442, zone: 'downtown' },
    { xMin: -398, xMax: -264, zone: 'downtown' },
    { xMin: -218, xMax: -188, zone: 'canal-west' },
    { xMin: -120, xMax: -104, zone: 'canal-villas' },
    { xMin: -46, xMax: 18, zone: 'midtown' },
    { xMin: 64, xMax: 148, zone: 'strip' },
    { xMin: 192, xMax: 278, zone: 'ocean-west' },
    { xMin: 322, xMax: 340, zone: 'beachfront' }
  ];

  const zBands = [];
  for (let i = 0; i < STREETS_Z.length - 1; i += 1) {
    zBands.push({
      zMin: STREETS_Z[i] + getStreetWidth(STREETS_Z[i]) * 0.5 + 8,
      zMax: STREETS_Z[i + 1] - getStreetWidth(STREETS_Z[i + 1]) * 0.5 - 8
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
            const hw = Math.min(20, cW * 0.60);
            const hd = Math.min(20, cD * 0.58);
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
          const w = Math.max(15, Math.min(40, cellW * (0.64 + rand() * 0.14)));
          const d = Math.max(15, Math.min(42, cellD * (0.62 + rand() * 0.14)));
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

  // Prédios e casas da Cidade Norte (PALM BAY CITY — fora dos eixos das avenidas!)
  const palmBaySpots = [
    [-292, -665, 32, 30, 52, 'skyscraper'], [-292, -745, 28, 28, 38, 'midtown'],
    [-165, -655, 30, 26, 46, 'skyscraper'], [-152, -748, 26, 26, 32, 'art-deco'],
    [-18, -748, 28, 26, 36, 'art-deco'], [96, -652, 26, 24, 30, 'art-deco'],
    [206, -675, 22, 22, 24, 'art-deco'], [82, -745, 20, 20, 8, 'house'],
    [204, -772, 20, 20, 7.5, 'house']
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

  // Resorts e bangalôs tropicais da Ilha Sul (VICE KEYS — fora dos eixos das avenidas!)
  const viceKeysSpots = [
    [132, 708, 22, 20, 14, 'art-deco'], [206, 722, 24, 22, 16, 'art-deco'],
    [125, 752, 18, 18, 7.2, 'house'], [208, 762, 18, 18, 7.4, 'house'],
    [95, 735, 16, 16, 6.8, 'house'], [282, 735, 14, 14, 24, 'art-deco']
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

  // Palmeiras costeiras + Árvores copadas nos boulevards amplos, parques e ilhas oceânicas!
  let palmStep = 0;
  for (let z = -440; z <= 440; z += 34) {
    if (STREETS_Z.some(sz => Math.abs(z - sz) < 18)) continue;
    palmStep += 1;
    palms.push({ x: 315, z, scale: 0.95 + rand() * 0.3 });
    palms.push({ x: 285, z: z + 8, scale: 0.9 + rand() * 0.25 });
    palms.push({ x: 350, z: z - 6, scale: 1.0 + rand() * 0.35 });
    // Canteiros centrais arborizados das Avenidas Amplas (-240 e +40)!
    if (z < -120 || z > -10) palms.push({ x: -240, z, scale: 0.92 + rand() * 0.2 });
    if (z < -435 || z > -330) trees.push({ x: 40, z, scale: 0.92 + rand() * 0.25 });

    if (palmStep % 2 === 0) {
      trees.push({ x: 183, z: z + 6, scale: 0.95 + rand() * 0.35 });
      trees.push({ x: -103, z, scale: 0.9 + rand() * 0.3 });
    }
  }
  for (let i = 0; i < 24; i += 1) {
    palms.push({ x: 80 + (i % 6) * 28, z: 650 + Math.floor(i / 6) * 44, scale: 1.0 + rand() * 0.3 });
    trees.push({ x: -260 + (i % 6) * 72, z: -645 - Math.floor(i / 6) * 42, scale: 1.0 + rand() * 0.3 });
  }
  // Palmeiras nas Ilhas Costeiras do Atlântico (para dar silhueta tropical linda vista da praia!)
  for (const isl of OFFSHORE_ISLANDS) {
    for (let k = 0; k < 10; k += 1) {
      const ang = (k / 10) * Math.PI * 2;
      palms.push({
        x: isl.x + Math.cos(ang) * isl.rx * 0.45,
        z: isl.z + Math.sin(ang) * isl.rz * 0.45,
        scale: 1.35 + rand() * 0.35
      });
    }
  }

  // Postes de luz nas calçadas das avenidas, ruas estreitas, pontes monumentais e aeroporto!
  for (const ax of AVENUES_X) {
    const hw = getAvenueWidth(ax) * 0.5 + 1.6;
    for (let z = -420; z <= 420; z += 56) {
      if (STREETS_Z.some(sz => Math.abs(z - sz) < 18)) continue;
      streetlights.push({ x: ax + hw, z, yaw: -Math.PI * 0.5 });
      streetlights.push({ x: ax - hw, z: z + 28, yaw: Math.PI * 0.5 });
    }
  }
  for (let z = -420; z <= 420; z += 64) {
    streetlights.push({ x: 342, z, yaw: 0 });
  }
  for (const br of INTERCITY_BRIDGES) {
    if (!br.isEastWest) {
      for (let z = br.zMin + 16; z <= br.zMax - 16; z += 34) {
        streetlights.push({ x: br.x + br.width * 0.5 + 1.2, z, yaw: -Math.PI * 0.5 });
        streetlights.push({ x: br.x - br.width * 0.5 - 1.2, z, yaw: Math.PI * 0.5 });
      }
    }
  }

  for (const az of [-280, -60, 32, 140, 280]) {
    beachAccesses.push({ x: 344, z: az, width: 8.5, length: 24 });
  }

  const umbrellaColors = ['#ff4fa3', '#00e5ff', '#ffd166', '#06d6a0', '#ff6b6b', '#9b6bff'];
  for (let z = -390; z <= 390; z += 34) {
    if (Math.abs(z - (-140)) < 26) continue;
    beachSets.push({
      x: 398 + (rand() - 0.5) * 28,
      z: z + (rand() - 0.5) * 10,
      color: umbrellaColors[Math.floor(rand() * umbrellaColors.length)],
      hasSunbather: rand() < 0.68
    });
  }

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
