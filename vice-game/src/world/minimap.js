// Radar estilo GTA VI (circular com rotação pelo olhar do jogador) + Mapa GPS completo (Palm Bay, Vice Leonida e Vice Keys!)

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
  NARROW_ROADS,
  OFFSHORE_ISLANDS,
  ROAD_TUNNELS,
  AIRPORT_DATA,
  TRAIN_LINE,
  POINTS_OF_INTEREST,
  getAvenueWidth,
  getStreetWidth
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

  // Avenidas e Ruas (com larguras reais do mundo!)
  ctx.fillStyle = '#5c677d';
  for (const ax of AVENUES_X) {
    const w = getAvenueWidth(ax);
    ctx.fillRect(ax - w * 0.5, -472, w, 944);
  }
  for (const sz of STREETS_Z) {
    const w = getStreetWidth(sz);
    if (BRIDGE_ZS.includes(sz)) {
      ctx.fillRect(-455, sz - w * 0.5, 790, w);
    } else {
      ctx.fillRect(-116, sz - w * 0.5, 451, w);
      ctx.fillRect(-455, sz - w * 0.5, 265, w);
    }
  }
  // Becos e ruas estreitas
  ctx.fillStyle = '#49536a';
  for (const nr of NARROW_ROADS) {
    if (nr.axis === 'z') ctx.fillRect(nr.x - nr.width * 0.5, nr.zMin, nr.width, nr.zMax - nr.zMin);
    else ctx.fillRect(nr.xMin, nr.z - nr.width * 0.5, nr.xMax - nr.xMin, nr.width);
  }
  // Linha do Metrorail + estações
  ctx.strokeStyle = '#e9ecef';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(TRAIN_LINE.trackX, TRAIN_LINE.zMin);
  ctx.lineTo(TRAIN_LINE.trackX, TRAIN_LINE.zMax);
  ctx.stroke();
  ctx.fillStyle = '#00f5d4';
  for (const st of TRAIN_LINE.stations) {
    ctx.beginPath();
    ctx.arc(st.x, st.z, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pista do aeroporto VIA
  ctx.fillStyle = '#8f96a3';
  ctx.fillRect(AIRPORT_DATA.runwayX - 9, AIRPORT_DATA.runwayZMin, 18, AIRPORT_DATA.runwayZMax - AIRPORT_DATA.runwayZMin);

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

// ============================================================================
// MAPA GPS EXPANDIDO DE LEONIDA — renderização vetorial HiDPI nível GTA V/VI:
// oceano com gradiente profundo + contornos batimétricos, terra em tons
// modernos, hierarquia viária (avenidas amplas âmbar / normais / becos),
// pontes com torres, túneis tracejados, metrorail com estações, pista do
// aeroporto, ilhas do arquipélago, rosa dos ventos, escala e moldura premium!
// O canvas é renderizado em devicePixelRatio (nítido em telas Retina/AMOLED).
// ============================================================================
export function renderFullCityMap(ctx, {
  width = 640,
  height = 640,
  playerX = 0,
  playerZ = 0,
  target = null
} = {}) {
  const u = width / 640; // unidade de escala global (HiDPI-aware)
  const px = v => v * u;

  // ---------- Ocean: deep gradient + bathymetry contour lines ----------
  const oceanGrad = ctx.createRadialGradient(width * 0.62, height * 0.45, width * 0.1, width * 0.5, height * 0.5, width * 0.78);
  oceanGrad.addColorStop(0, '#0e3a55');
  oceanGrad.addColorStop(0.45, '#0a2c44');
  oceanGrad.addColorStop(1, '#051d2f');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  const worldMin = -880;
  const worldSpan = 1760;
  const toMap = (wx, wz) => [
    ((wx - worldMin) / worldSpan) * width,
    ((wz - worldMin) / worldSpan) * height
  ];
  const wScale = width / worldSpan; // px por metro
  const rectW = (x0, z0, x1, z1, color) => {
    const [ax, ay] = toMap(x0, z0);
    const [bx, by] = toMap(x1, z1);
    ctx.fillStyle = color;
    ctx.fillRect(ax, ay, bx - ax, by - ay);
  };

  // Contornos batimétricos suaves (curvas de profundidade)
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 200, 235, 0.10)';
  ctx.lineWidth = px(1.4);
  for (let r = 0.16; r <= 0.72; r += 0.11) {
    ctx.beginPath();
    ctx.ellipse(width * 0.88, height * 0.45, width * r, height * r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // ---------- Landmasses with modern satellite-vector tones ----------
  // Ilhas do arquipélago atlântico (com anel de areia por baixo)
  for (const isl of OFFSHORE_ISLANDS) {
    const [ix, iy] = toMap(isl.x, isl.z);
    ctx.fillStyle = '#d9b26a';
    ctx.beginPath();
    ctx.ellipse(ix, iy, isl.rx * wScale, isl.rz * wScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#234936';
    ctx.beginPath();
    ctx.ellipse(ix, iy, isl.rx * wScale * 0.78, isl.rz * wScale * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Montanhas do horizonte
  ctx.fillStyle = '#1a2f42';
  const horizonMountains = [[1420, -760], [1550, -180], [1380, 330], [1520, 830]];
  for (const [mx, mz] of horizonMountains) {
    const [px2, py2] = toMap(mx, mz);
    ctx.beginPath();
    ctx.moveTo(px2, py2);
    ctx.lineTo(px2 + px(46), py2);
    ctx.lineTo(px2 + px(23), py2 - px(34));
    ctx.closePath();
    ctx.fill();
  }

  // Vice Leonida (Leste)
  rectW(-128, -492, 346, 492, '#1d2c3d');
  // Downtown + Porto (Oeste)
  rectW(-556, -492, CANAL_MIN_X, 492, '#1b2836');
  // Distritos levemente mais claros para hierarquia visual
  rectW(-90, -492, 210, 492, '#202f42'); // Strip + Midtown
  rectW(-420, -240, -185, 120, '#232f44'); // Downtown Financial
  // Palm Bay City (Norte)
  rectW(-330, -845, 245, -628, '#1f3040');
  // Vice Keys (Sul)
  rectW(25, 628, 315, 845, '#20313a');
  // Península do aeroporto
  rectW(AIRPORT_DATA.landXMin, AIRPORT_DATA.landZMin, AIRPORT_DATA.landXMax, AIRPORT_DATA.landZMax, '#1c2a39');
  // Areia de Vice Beach e Vice Keys
  rectW(BEACH_SAND_X, -492, OCEAN_WATER_X, 492, '#cdb277');
  rectW(58, 640, 302, 838, '#cdb277');

  // Grade sutil de coordenadas (graticule)
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.055)';
  ctx.lineWidth = px(1);
  for (let gx = -800; gx <= 800; gx += 200) {
    const [x0] = toMap(gx, 0);
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, height);
    ctx.stroke();
  }
  for (let gz = -800; gz <= 800; gz += 200) {
    const [, y0] = toMap(0, gz);
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(width, y0);
    ctx.stroke();
  }
  ctx.restore();

  // Canal de Biscayne (água turquesa entre os continentes)
  rectW(CANAL_MIN_X, -492, CANAL_MAX_X, 492, '#0c3850');

  // ---------- Roads: hierarchy (wide amber / normal light / alleys thin) ----------
  const roadLine = (x0, z0, x1, z1, widthM, color, glow = 0) => {
    const [ax, ay] = toMap(x0, z0);
    const [bx, by] = toMap(x1, z1);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(px(1.6), widthM * wScale * 0.92);
    ctx.lineCap = 'round';
    if (glow > 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = px(glow);
    }
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.shadowBlur = 0;
  };

  // Becos estreitos (finos, discretos)
  for (const nr of NARROW_ROADS) {
    if (nr.axis === 'z') roadLine(nr.x, nr.zMin, nr.x, nr.zMax, nr.width, '#3d4a5f');
    else roadLine(nr.xMin, nr.z, nr.xMax, nr.z, nr.width, '#3d4a5f');
  }
  // Rodovias cênicas/curvas (slate médio)
  ctx.save();
  ctx.strokeStyle = '#54637c';
  ctx.lineWidth = px(3.4);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const sr of SCENIC_ROADS) {
    ctx.beginPath();
    sr.points.forEach(([wx, wz], idx) => {
      const [mx, my] = toMap(wx, wz);
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
  }
  ctx.restore();
  // Ruas Leste-Oeste (normais = claro, amplas = âmbar)
  for (const sz of STREETS_Z) {
    const w = getStreetWidth(sz);
    const wide = w >= 22;
    const col = wide ? '#ffcf5c' : '#c3cbd8';
    if (BRIDGE_ZS.includes(sz)) {
      roadLine(-455, sz, 335, sz, w, col, wide ? 6 : 0);
    } else {
      roadLine(-455, sz, CANAL_MIN_X, sz, w, col, wide ? 6 : 0);
      roadLine(CANAL_MAX_X, sz, 335, sz, w, col, wide ? 6 : 0);
    }
  }
  // Avenidas Norte-Sul (amplas = âmbar com glow, normais = claro)
  for (const ax of AVENUES_X) {
    const w = getAvenueWidth(ax);
    const wide = w >= 24;
    roadLine(ax, -475, ax, 465, w, wide ? '#ffcf5c' : '#c3cbd8', wide ? 6 : 0);
  }

  // ---------- Metrorail (linha férrea com dormentes) ----------
  const [railTopX, railTopY] = toMap(TRAIN_LINE.trackX, TRAIN_LINE.zMin);
  const [railBotX, railBotY] = toMap(TRAIN_LINE.trackX, TRAIN_LINE.zMax);
  ctx.save();
  ctx.strokeStyle = '#101820';
  ctx.lineWidth = px(4.2);
  ctx.beginPath();
  ctx.moveTo(railTopX, railTopY);
  ctx.lineTo(railBotX, railBotY);
  ctx.stroke();
  ctx.strokeStyle = '#e8ecf2';
  ctx.lineWidth = px(1.6);
  ctx.setLineDash([px(5), px(5)]);
  ctx.beginPath();
  ctx.moveTo(railTopX, railTopY);
  ctx.lineTo(railBotX, railBotY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Estações de trem
  for (const st of TRAIN_LINE.stations) {
    const [sx, sy] = toMap(st.x, st.z);
    ctx.fillStyle = '#00f5d4';
    ctx.strokeStyle = '#04141a';
    ctx.lineWidth = px(1.6);
    const rx = sx - px(5.5);
    const ry = sy - px(4);
    const rw = px(11);
    const rh = px(8);
    const rr = Math.min(px(2), rh * 0.5);
    ctx.beginPath();
    ctx.moveTo(rx + rr, ry);
    ctx.lineTo(rx + rw - rr, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
    ctx.lineTo(rx + rw, ry + rh - rr);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
    ctx.lineTo(rx + rr, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
    ctx.lineTo(rx, ry + rr);
    ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ---------- Pontes (tabuleiro colorido + torres) ----------
  for (const bz of BRIDGE_ZS) {
    const [bx0, by0] = toMap(CANAL_MIN_X - 5, bz);
    const [bx1, by1] = toMap(CANAL_MAX_X + 5, bz);
    ctx.strokeStyle = '#8d99a8';
    ctx.lineWidth = px(3.4);
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(bx1, by1);
    ctx.stroke();
  }
  for (const br of INTERCITY_BRIDGES) {
    ctx.save();
    ctx.strokeStyle = br.color;
    ctx.shadowColor = br.color;
    ctx.shadowBlur = px(8);
    ctx.lineWidth = Math.max(px(3.4), br.width * wScale * 0.55);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (br.isEastWest) {
      const [ax, ay] = toMap(br.xMin, br.z);
      const [bx, by] = toMap(br.xMax, br.z);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    } else {
      const [ax, ay] = toMap(br.x, br.zMin);
      const [bx, by] = toMap(br.x, br.zMax);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
    // Torres da ponte (tick marks perpendiculares)
    const towerPts = br.isEastWest
      ? [[(br.xMin + br.xMax) / 2 - (br.xMax - br.xMin) * 0.24, br.z, 'x'], [(br.xMin + br.xMax) / 2 + (br.xMax - br.xMin) * 0.24, br.z, 'x']]
      : [[br.x, (br.zMin + br.zMax) / 2 - (br.zMax - br.zMin) * 0.24, 'z'], [br.x, (br.zMin + br.zMax) / 2 + (br.zMax - br.zMin) * 0.24, 'z']];
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = px(2.1);
    for (const [tx2, tz2, axis] of towerPts) {
      const [txx, tyy] = toMap(tx2, tz2);
      ctx.beginPath();
      if (axis === 'z') {
        ctx.moveTo(txx - px(6), tyy);
        ctx.lineTo(txx + px(6), tyy);
      } else {
        ctx.moveTo(txx, tyy - px(6));
        ctx.lineTo(txx, tyy + px(6));
      }
      ctx.stroke();
    }
  }

  // ---------- Túneis (tracejado violeta por baixo da cidade) ----------
  ctx.save();
  ctx.strokeStyle = '#c77dff';
  ctx.lineWidth = px(3.2);
  ctx.setLineDash([px(7), px(6)]);
  for (const tn of ROAD_TUNNELS) {
    const [ax, ay] = toMap(tn.x, tn.zMin);
    const [bx, by] = toMap(tn.x, tn.zMax);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // ---------- Aeroporto VIA (pista listrada + símbolo de avião) ----------
  const [rwX0, rwY0] = toMap(AIRPORT_DATA.runwayX, AIRPORT_DATA.runwayZMin);
  const [rwX1, rwY1] = toMap(AIRPORT_DATA.runwayX, AIRPORT_DATA.runwayZMax);
  ctx.save();
  ctx.strokeStyle = '#9aa5b4';
  ctx.lineWidth = px(6.5);
  ctx.beginPath();
  ctx.moveTo(rwX0, rwY0);
  ctx.lineTo(rwX1, rwY1);
  ctx.stroke();
  ctx.strokeStyle = '#f1f8ff';
  ctx.lineWidth = px(1.4);
  ctx.setLineDash([px(6), px(8)]);
  ctx.beginPath();
  ctx.moveTo(rwX0, rwY0);
  ctx.lineTo(rwX1, rwY1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // ---------- Labels (typography moderna com halo) ----------
  const label = (text, wx, wz, { size = 13, color = 'rgba(240,248,255,0.92)', align = 'center', spacing = 2 } = {}) => {
    const [lx, ly] = toMap(wx, wz);
    ctx.save();
    ctx.font = `800 ${px(size)}px 'Arial Black', Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    try { ctx.letterSpacing = `${px(spacing)}px`; } catch { /* older engines */ }
    ctx.lineWidth = px(3.6);
    ctx.strokeStyle = 'rgba(4, 14, 22, 0.85)';
    ctx.strokeText(text, lx, ly);
    ctx.fillStyle = color;
    ctx.fillText(text, lx, ly);
    ctx.restore();
  };
  label('PALM BAY CITY', -45, -742, { size: 15, color: '#7ff2dd', spacing: 3 });
  label('VICE KEYS', 170, 800, { size: 13, color: '#ffe08a', spacing: 3 });
  label('DOWNTOWN', -345, -176, { size: 10, color: '#cdb4ff', spacing: 2 });
  label('VICE BEACH', 402, 205, { size: 10, color: '#ffd166', spacing: 2 });
  label('PORTO', -352, 305, { size: 9, color: '#fcbf7f', spacing: 2 });
  label('AEROPORTO VIA', -722, -278, { size: 10, color: '#8ce3ff', spacing: 2 });
  label('O C E A N O   A T L Â N T I C O', 620, 540, { size: 11, color: 'rgba(126, 200, 230, 0.5)', spacing: 2 });
  label('ESTAÇÃO CENTRAL', -62, -96, { size: 8, color: '#5eead4', spacing: 1 });

  // ---------- POIs (dots + icon labels) ----------
  ctx.save();
  ctx.font = `${px(10.5)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
  for (const poi of POINTS_OF_INTEREST) {
    const [poiX, poiY] = toMap(poi.x, poi.z);
    ctx.save();
    ctx.shadowColor = poi.color;
    ctx.shadowBlur = px(6);
    ctx.fillStyle = poi.color;
    ctx.beginPath();
    ctx.arc(poiX, poiY, px(4.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = px(1.1);
    ctx.beginPath();
    ctx.arc(poiX, poiY, px(4.6), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // ---------- Route to active objective ----------
  if (target) {
    const [tx, ty] = toMap(target.x, target.z);
    const [ux, uy] = toMap(playerX, playerZ);
    ctx.save();
    ctx.strokeStyle = '#ff2a85';
    ctx.shadowColor = '#ff2a85';
    ctx.shadowBlur = px(7);
    ctx.lineWidth = px(3.1);
    ctx.setLineDash([px(9), px(7)]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#241a02';
    ctx.lineWidth = px(2);
    ctx.beginPath();
    ctx.arc(tx, ty, px(6.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // ---------- Player marker ----------
  const [ux, uy] = toMap(playerX, playerZ);
  ctx.save();
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = px(10);
  ctx.fillStyle = '#ff2a85';
  ctx.beginPath();
  ctx.arc(ux, uy, px(6.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = px(2.1);
  ctx.beginPath();
  ctx.arc(ux, uy, px(6.2), 0, Math.PI * 2);
  ctx.stroke();

  // ---------- Compass rose + title block + scale bar + frame ----------
  const compassX = width - px(46);
  const compassY = px(52);
  ctx.save();
  ctx.strokeStyle = 'rgba(240,248,255,0.75)';
  ctx.lineWidth = px(1.6);
  ctx.beginPath();
  ctx.arc(compassX, compassY, px(17), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ff2a85';
  ctx.beginPath();
  ctx.moveTo(compassX, compassY - px(14));
  ctx.lineTo(compassX - px(5), compassY + px(3));
  ctx.lineTo(compassX + px(5), compassY + px(3));
  ctx.closePath();
  ctx.fill();
  ctx.font = `800 ${px(9)}px Arial, sans-serif`;
  ctx.fillStyle = '#f0f8ff';
  ctx.textAlign = 'center';
  ctx.fillText('N', compassX, compassY - px(21));
  ctx.restore();

  // Título
  ctx.save();
  ctx.font = `900 ${px(15)}px 'Arial Black', Arial, sans-serif`;
  try { ctx.letterSpacing = `${px(2.5)}px`; } catch { /* noop */ }
  ctx.fillStyle = 'rgba(240,248,255,0.95)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LEONIDA', px(18), px(30));
  ctx.font = `700 ${px(8)}px Arial, sans-serif`;
  ctx.fillStyle = 'rgba(94, 234, 212, 0.9)';
  ctx.fillText('GPS · VICE CITY & REDLINE', px(18), px(44));
  ctx.restore();

  // Escala (500 m)
  const scaleM = 500;
  const scalePx = scaleM * wScale;
  const scaleX = px(18);
  const scaleY = height - px(24);
  ctx.save();
  ctx.strokeStyle = 'rgba(240,248,255,0.85)';
  ctx.lineWidth = px(2);
  ctx.beginPath();
  ctx.moveTo(scaleX, scaleY);
  ctx.lineTo(scaleX + scalePx, scaleY);
  ctx.moveTo(scaleX, scaleY - px(4));
  ctx.lineTo(scaleX, scaleY + px(4));
  ctx.moveTo(scaleX + scalePx, scaleY - px(4));
  ctx.lineTo(scaleX + scalePx, scaleY + px(4));
  ctx.stroke();
  ctx.font = `700 ${px(8.5)}px Arial, sans-serif`;
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('500 m', scaleX + scalePx + px(6), scaleY + px(3));
  ctx.restore();

  // Moldura premium
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
  ctx.lineWidth = px(2.2);
  ctx.strokeRect(px(3), px(3), width - px(6), height - px(6));
  ctx.restore();
}
