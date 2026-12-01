// Radar estilo GTA VI (circular com rotação pelo olhar do jogador) + Mapa GPS completo das 3 cidades (Palm Bay, Vice Leonida e Vice Keys!)

import {
  AVENUES_X,
  STREETS_Z,
  ROAD_WIDTH,
  CANAL_MIN_X,
  CANAL_MAX_X,
  BEACH_SAND_X,
  OCEAN_WATER_X,
  BRIDGE_ZS,
  INTERCITY_BRIDGES,
  SCENIC_ROADS,
  POINTS_OF_INTEREST
} from '../data/city.js';

export function renderMinimap(ctx, {
  width = 160,
  height = 160,
  playerX = 0,
  playerZ = 0,
  playerYaw = 0,
  vehicles = [],
  cops = [],
  copFootUnits = [],
  target = null
} = {}) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const radius = Math.min(cx, cy) - 4;
  const scale = 0.52; // px por metro no mundo

  ctx.clearRect(0, 0, width, height);
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Fundo oceano
  ctx.fillStyle = '#073b5c';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(playerYaw - Math.PI);
  ctx.scale(scale, scale);
  ctx.translate(-playerX, -playerZ);

  // Terra: Leste + Oeste + Palm Bay (Norte) + Vice Keys (Sul)
  ctx.fillStyle = '#1f2d3d';
  ctx.fillRect(-128, -485, 474, 970);
  ctx.fillRect(-556, -485, 378, 970);
  ctx.fillRect(-330, -795, 565, 214);
  ctx.fillRect(25, 582, 290, 214);

  // Areia de Vice Beach e Vice Keys
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(BEACH_SAND_X, -485, OCEAN_WATER_X - BEACH_SAND_X, 970);

  // Pontes do Canal e Pontes Intermunicipais
  ctx.fillStyle = '#6c757d';
  for (const bz of BRIDGE_ZS) {
    ctx.fillRect(CANAL_MIN_X - 6, bz - ROAD_WIDTH * 0.6, CANAL_MAX_X - CANAL_MIN_X + 12, ROAD_WIDTH * 1.2);
  }
  for (const br of INTERCITY_BRIDGES) {
    ctx.fillRect(br.x - br.width * 0.6, br.zMin - 4, br.width * 1.2, br.zMax - br.zMin + 8);
  }

  // Rodovias Curvas (`SCENIC_ROADS`)
  ctx.strokeStyle = '#6c7a89';
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const sr of SCENIC_ROADS) {
    ctx.beginPath();
    sr.points.forEach(([px, pz], idx) => {
      if (idx === 0) ctx.moveTo(px, pz);
      else ctx.lineTo(px, pz);
    });
    ctx.stroke();
  }

  // Avenidas e Ruas
  ctx.fillStyle = '#5c677d';
  for (const ax of AVENUES_X) {
    ctx.fillRect(ax - ROAD_WIDTH * 0.5, -472, ROAD_WIDTH, 944);
  }
  for (const sz of STREETS_Z) {
    if (BRIDGE_ZS.includes(sz)) {
      ctx.fillRect(-455, sz - ROAD_WIDTH * 0.5, 790, ROAD_WIDTH);
    } else {
      ctx.fillRect(-116, sz - ROAD_WIDTH * 0.5, 451, ROAD_WIDTH);
      ctx.fillRect(-455, sz - ROAD_WIDTH * 0.5, 265, ROAD_WIDTH);
    }
  }

  // Pontos de interesse
  for (const poi of POINTS_OF_INTEREST) {
    ctx.fillStyle = poi.color || '#00f5d4';
    ctx.beginPath();
    ctx.arc(poi.x, poi.z, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rota GPS rosa até o objetivo ativo
  if (target) {
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(playerX, playerZ);
    ctx.lineTo(target.x, playerZ);
    ctx.lineTo(target.x, target.z);
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#11131a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(target.x, target.z, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Veículos civis próximos
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  for (const v of vehicles) {
    if (v.isPolice) continue;
    ctx.fillRect(v.x - 2.2, v.z - 2.2, 4.4, 4.4);
  }

  // Viaturas policiais + Policiais a pé piscando vermelho/azul
  const blinkRed = (Date.now() % 420) < 210;
  for (const c of cops) {
    ctx.fillStyle = blinkRed ? '#ff2a55' : '#2ea8ff';
    ctx.beginPath();
    ctx.arc(c.x, c.z, 6.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const cf of copFootUnits) {
    if (cf.dead) continue;
    ctx.fillStyle = blinkRed ? '#2ea8ff' : '#ff2a55';
    ctx.beginPath();
    ctx.arc(cf.x, cf.z, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Seta central do jogador (Rafael)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 6, cy + 7);
  ctx.lineTo(cx, cy + 4);
  ctx.lineTo(cx - 6, cy + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 42, 133, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

// Mapa GPS expandido no celular / menu de pausa (mostrando Palm Bay ao Norte, Vice Leonida e Vice Keys ao Sul!)
export function renderFullCityMap(ctx, {
  width = 520,
  height = 520,
  playerX = 0,
  playerZ = 0,
  target = null
} = {}) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#072a44';
  ctx.fillRect(0, 0, width, height);

  const worldMin = -830;
  const worldSpan = 1660;
  const toMap = (wx, wz) => [
    ((wx - worldMin) / worldSpan) * width,
    ((wz - worldMin) / worldSpan) * height
  ];

  const drawRectWorld = (x0, z0, x1, z1, color) => {
    const [px0, py0] = toMap(x0, z0);
    const [px1, py1] = toMap(x1, z1);
    ctx.fillStyle = color;
    ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
  };

  // Massas terrestres das 3 regiões
  drawRectWorld(-128, -485, 346, 485, '#223346'); // Vice Leonida Leste
  drawRectWorld(-556, -485, CANAL_MIN_X, 485, '#223346'); // Vice Leonida Oeste & Porto
  drawRectWorld(-330, -795, 235, -582, '#253b4e'); // Palm Bay City (Norte)
  drawRectWorld(25, 582, 315, 795, '#2a4448'); // Ilha de Vice Keys (Sul)
  drawRectWorld(BEACH_SAND_X, -485, OCEAN_WATER_X, 485, '#e9c46a'); // Praia de Vice Beach

  // Pontes do Canal e Pontes Estaiadas Intermunicipais
  for (const bz of BRIDGE_ZS) {
    drawRectWorld(CANAL_MIN_X - 6, bz - 10, CANAL_MAX_X + 6, bz + 10, '#adb5bd');
  }
  for (const br of INTERCITY_BRIDGES) {
    drawRectWorld(br.x - 10, br.zMin - 6, br.x + 10, br.zMax + 6, br.color);
  }

  // Estradas Curvas (`SCENIC_ROADS`)
  ctx.strokeStyle = '#a8dadc';
  ctx.lineWidth = 3;
  for (const sr of SCENIC_ROADS) {
    ctx.beginPath();
    sr.points.forEach(([wx, wz], idx) => {
      const [mx, my] = toMap(wx, wz);
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
  }

  // Vias Urbanas
  ctx.strokeStyle = '#ced4da';
  ctx.lineWidth = 2.5;
  for (const ax of AVENUES_X) {
    const [rx, ry0] = toMap(ax, -460);
    const [, ry1] = toMap(ax, 460);
    ctx.beginPath();
    ctx.moveTo(rx, ry0);
    ctx.lineTo(rx, ry1);
    ctx.stroke();
  }
  for (const sz of STREETS_Z) {
    const [rx0, ry] = toMap(-455, sz);
    const [rx1] = toMap(335, sz);
    ctx.beginPath();
    ctx.moveTo(rx0, ry);
    ctx.lineTo(rx1, ry);
    ctx.stroke();
  }

  // Nomes das Regiões
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0, 245, 212, 0.85)';
  const [nbx, nby] = toMap(-110, -760);
  ctx.fillText('PALM BAY CITY (NORTE)', nbx, nby);
  const [skx, sky] = toMap(80, 778);
  ctx.fillText('VICE KEYS ISLAND (SUL)', skx, sky);

  // Pontos de Interesse
  ctx.font = 'bold 10px system-ui, sans-serif';
  for (const poi of POINTS_OF_INTEREST) {
    const [px, py] = toMap(poi.x, poi.z);
    ctx.fillStyle = poi.color;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(poi.name.split('(')[0].trim(), px + 7, py + 3);
  }

  // Objetivo
  if (target) {
    const [tx, ty] = toMap(target.x, target.z);
    const [ux, uy] = toMap(playerX, playerZ);
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rafael
  const [ux, uy] = toMap(playerX, playerZ);
  ctx.fillStyle = '#ff2a85';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(ux, uy, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
