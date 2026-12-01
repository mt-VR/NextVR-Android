// Dados puros da cidade de Vice Leonida (GTA VI Mobile) — sem DOM, 100% testáveis.
//
// O mapa cobre 1400 × 1400 metros em torno da ilha de Vice Beach, com bairros,
// vias asfaltadas (avenidas norte-sul e ruas leste-oeste), ponte para Downtown,
// praia a leste, baía a oeste, garagens/lojas, delegacia, hospital, concessionária
// e pontos de missões.

export const MAP_HALF = 680;
export const ROAD_WIDTH = 18;
export const SIDEWALK_WIDTH = 4.5;

// Coordenadas das avenidas norte-sul (X fixo) e ruas leste-oeste (Z fixo)
export const AVENUES_X = Object.freeze([-420, -240, -90, 40, 170, 300]);
export const STREETS_Z = Object.freeze([-440, -280, -140, 0, 140, 280, 430]);

// Faixa costeira: x > 350 é areia de Vice Beach, x > 455 é o Oceano Atlântico.
// A oeste: entre x = -185 e x = -125 corre o canal da baía (atravessado por pontes nas ruas Z = -140, 0, 140).
export const BEACH_SAND_X = 345;
export const OCEAN_WATER_X = 455;
export const CANAL_MIN_X = -180;
export const CANAL_MAX_X = -128;
export const BRIDGE_ZS = Object.freeze([-140, 0, 140]);

export const DISTRICTS = Object.freeze([
  {
    id: 'ocean-drive',
    name: 'Ocean Drive · Vice Beach',
    subtitle: 'Hotéis Art Déco, letreiros neon e calçadão à beira-mar',
    bounds: { xMin: 210, xMax: 460, zMin: -480, zMax: 480 },
    color: '#ff4fa3'
  },
  {
    id: 'washington-strip',
    name: 'Washington Strip',
    subtitle: 'Boates, lojas 24h, palmeiras e vida noturna',
    bounds: { xMin: 80, xMax: 210, zMin: -480, zMax: 480 },
    color: '#ff8a3d'
  },
  {
    id: 'midtown-vice',
    name: 'Midtown Leonida',
    subtitle: 'Comércio central, oficinas Pay & Spray e praças',
    bounds: { xMin: -128, xMax: 80, zMin: -480, zMax: 480 },
    color: '#38d6ff'
  },
  {
    id: 'biscayne-canal',
    name: 'Canal de Biscayne',
    subtitle: 'Pontes iluminadas sobre as águas turquesa da baía',
    bounds: { xMin: -185, xMax: -128, zMin: -520, zMax: 520 },
    color: '#19e3c6'
  },
  {
    id: 'downtown-leonida',
    name: 'Downtown Leonida',
    subtitle: 'Arranha-céus corporativos, banco central e heliporto',
    bounds: { xMin: -560, xMax: -185, zMin: -480, zMax: 120 },
    color: '#9b6bff'
  },
  {
    id: 'port-gellhorn',
    name: 'Porto & Distrito Industrial',
    subtitle: 'Galpões portuários, docas de carga e corridas clandestinas',
    bounds: { xMin: -560, xMax: -185, zMin: 120, zMax: 520 },
    color: '#ffb838'
  }
]);

export function districtAt(x, z) {
  if (x >= OCEAN_WATER_X) {
    return {
      id: 'atlantic-ocean',
      name: 'Oceano Atlântico',
      subtitle: 'Águas costeiras de Vice Beach',
      color: '#00b4d8'
    };
  }
  if (x >= BEACH_SAND_X) {
    return {
      id: 'vice-beach-sand',
      name: 'Praia de Vice Beach',
      subtitle: 'Areia branca, postos salva-vidas e quiosques',
      color: '#ffd166'
    };
  }
  for (const d of DISTRICTS) {
    const b = d.bounds;
    if (x >= b.xMin && x <= b.xMax && z >= b.zMin && z <= b.zMax) return d;
  }
  return DISTRICTS[0];
}

export function isOnBridge(x, z) {
  if (x < CANAL_MIN_X - 8 || x > CANAL_MAX_X + 8) return false;
  for (const bz of BRIDGE_ZS) {
    if (Math.abs(z - bz) <= ROAD_WIDTH * 0.85) return true;
  }
  return false;
}

export function isWaterAt(x, z) {
  if (x >= OCEAN_WATER_X) return true;
  if (x >= CANAL_MIN_X && x <= CANAL_MAX_X && !isOnBridge(x, z)) return true;
  if (Math.abs(x) > MAP_HALF + 25 || Math.abs(z) > MAP_HALF + 25) return true;
  return false;
}

export function isRoadAt(x, z) {
  const half = ROAD_WIDTH * 0.52;
  for (const ax of AVENUES_X) {
    if (Math.abs(x - ax) <= half && Math.abs(z) <= 465) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(z - sz) <= half && x >= -455 && x <= 335) {
      if (x >= CANAL_MIN_X && x <= CANAL_MAX_X && !BRIDGE_ZS.includes(sz)) continue;
      return true;
    }
  }
  return false;
}

export const POINTS_OF_INTEREST = Object.freeze([
  { id: 'hotel-colony', name: 'Hotel Ocean Star (Safehouse)', kind: 'safehouse', x: 274, z: 36, color: '#ff4fa3', icon: 'H' },
  { id: 'pay-spray-mid', name: 'Oficina Neon Customs (Pintura & Reparo)', kind: 'garage', x: 40, z: -68, color: '#2ee59d', icon: '🔧' },
  { id: 'pay-spray-west', name: 'Westside Customs', kind: 'garage', x: -240, z: 70, color: '#2ee59d', icon: '🔧' },
  { id: 'vice-pd', name: 'Delegacia VCPD', kind: 'police', x: -90, z: -210, color: '#4da3ff', icon: '★' },
  { id: 'hospital-leonida', name: 'Hospital Central de Leonida', kind: 'hospital', x: 40, z: 210, color: '#ff5c77', icon: '+' },
  { id: 'club-malibu', name: 'Boate Babylon Club', kind: 'club', x: 170, z: -205, color: '#d06bff', icon: '♪' },
  { id: 'bank-leonida', name: 'Banco Nacional de Leonida', kind: 'bank', x: -240, z: -65, color: '#ffd166', icon: '$' },
  { id: 'marina-docks', name: 'Píer & Marina Vice Beach', kind: 'pier', x: 385, z: -140, color: '#19e3c6', icon: '⚓' },
  { id: 'sunshine-autos', name: 'Concessionária Vice Motors', kind: 'dealership', x: -420, z: 210, color: '#ff9f1c', icon: '🚗' }
]);

// Gera de forma determinística os quarteirões e prédios da cidade (usado tanto na cena 3D quanto na colisão/minimapa).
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

export function generateCityLayout() {
  if (cachedCityLayout) return cachedCityLayout;
  const rand = seeded(6022026);
  const buildings = [];
  const houses = [];
  const palms = [];
  const props = [];

  // Intervalos de X entre avenidas para posicionar prédios e casas sem invadir as ruas
  const xBands = [
    { xMin: -515, xMax: -442, zone: 'downtown' },
    { xMin: -398, xMax: -262, zone: 'downtown' },
    { xMin: -218, xMax: -188, zone: 'canal-west' },
    { xMin: -120, xMax: -104, zone: 'canal-villas' },
    { xMin: -68, xMax: 18, zone: 'midtown' },
    { xMin: 62, xMax: 148, zone: 'strip' },
    { xMin: 192, xMax: 278, zone: 'ocean-west' },
    { xMin: 320, xMax: 342, zone: 'beachfront' }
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
        // Mansões à beira do Canal de Biscayne com telhado colonial, piscina e varanda
        const houseRows = 3;
        const rowStep = spanZ / houseRows;
        for (let r = 0; r < houseRows; r += 1) {
          const cz = zb.zMin + rowStep * (r + 0.5);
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
        // Postos salva-vidas / quiosques baixos na orla
        if (rand() < 0.72) {
          const cz = (zb.zMin + zb.zMax) * 0.5;
          const pal = ART_DECO_PALETTE[Math.floor(rand() * ART_DECO_PALETTE.length)];
          buildings.push({
            id: `b-${bId++}`,
            x: 332,
            z: cz,
            w: 12,
            d: 14,
            h: 5.5,
            style: 'lifeguard',
            wall: pal.wall,
            accent: pal.accent,
            neon: pal.neon
          });
        }
        continue;
      }

      // Nos quarteirões residenciais sul/norte (z > 140 ou z < -280 em strip/midtown/ocean-west), mistura casas e sobrados!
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
            const hp = HOUSE_PALETTE[Math.floor(rand() * HOUSE_PALETTE.length)];
            const house = {
              id: `h-${hId++}`,
              x: Number(cx.toFixed(1)),
              z: Number(cz.toFixed(1)),
              w: Number(Math.min(22, cW * 0.64).toFixed(1)),
              d: Number(Math.min(22, cD * 0.62).toFixed(1)),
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

      const cols = spanX > 70 ? 2 : 2;
      const rows = spanZ > 95 ? 3 : 2;
      const cellW = spanX / cols;
      const cellD = spanZ / rows;

      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          const cx = xb.xMin + cellW * (c + 0.5);
          const cz = zb.zMin + cellD * (r + 0.5);

          // Reserva espaço livre perto da oficina central para o jogador entrar fácil
          if (Math.hypot(cx - 40, cz - (-68)) < 26) continue;

          const w = Math.max(16, Math.min(46, cellW * (0.68 + rand() * 0.16)));
          const d = Math.max(16, Math.min(48, cellD * (0.66 + rand() * 0.18)));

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
          } else if (xb.zone === 'downtown' || xb.zone === 'canal-west') {
            const industrial = cz > 150;
            h = industrial ? (12 + Math.floor(rand() * 14)) : (42 + Math.floor(rand() * 68));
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
            neon: pal.neon,
            hasHelipad: style === 'skyscraper' && h >= 82
          });
        }
      }
    }
  }

  // Palmeiras ao longo da Ocean Drive (X=300), Washington (X=170) e calçadão da praia
  for (let z = -450; z <= 450; z += 30) {
    if (STREETS_Z.some(sz => Math.abs(z - sz) < 15)) continue;
    palms.push({ x: 313, z, scale: 0.95 + rand() * 0.3 });
    palms.push({ x: 287, z: z + 8, scale: 0.9 + rand() * 0.25 });
    palms.push({ x: 356, z: z - 6, scale: 1.0 + rand() * 0.35 });
    if (Math.abs(z) % 60 === 0) {
      palms.push({ x: 183, z, scale: 0.9 + rand() * 0.25 });
      palms.push({ x: -116, z, scale: 0.92 + rand() * 0.25 });
    }
  }

  // Guarda-sóis na praia de Vice Beach
  const umbrellaColors = ['#ff4fa3', '#00e5ff', '#ffd166', '#06d6a0', '#ff6b6b', '#9b6bff'];
  for (let z = -380; z <= 380; z += 38) {
    props.push({
      kind: 'umbrella',
      x: 392 + (rand() - 0.5) * 26,
      z: z + (rand() - 0.5) * 14,
      color: umbrellaColors[Math.floor(rand() * umbrellaColors.length)]
    });
  }

  cachedCityLayout = { buildings, houses, palms, props };
  return cachedCityLayout;
}
