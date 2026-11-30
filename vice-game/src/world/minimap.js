// Minimapa circular/retangular estilo GTA VI no canto inferior esquerdo (acima do analógico)
// e mapa completo interativo de Vice Leonida com GPS até o objetivo da missão.

import {
  AVENUES_X,
  STREETS_Z,
  BEACH_SAND_X,
  OCEAN_WATER_X,
  CANAL_MIN_X,
  CANAL_MAX_X,
  BRIDGE_ZS,
  POINTS_OF_INTEREST,
  generateCityLayout
} from '../data/city.js';

export function drawRadarMinimap(canvas, {
  playerX = 0,
  playerZ = 0,
  playerYaw = 0,
  vehicles = [],
  cops = [],
  target = null,
  wanted = 0
} = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 0.52; // 1 metro = 0.52 px no radar

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Fundo escuro da terra/água
  ctx.fillStyle = '#14213d';
  ctx.fillRect(0, 0, w, h);

  // Rotaciona o mapa de acordo com a orientação do jogador (frente sempre aponta para o topo)
  ctx.translate(cx, cy);
  ctx.rotate(playerYaw - Math.PI);

  const toScreen = (wx, wz) => [
    (wx - playerX) * scale,
    (wz - playerZ) * scale
  ];

  // Areia e Oceano a Leste
  const [sandSx] = toScreen(BEACH_SAND_X, playerZ);
  const [oceanSx] = toScreen(OCEAN_WATER_X, playerZ);
  ctx.fillStyle = '#244b3c';
  ctx.fillRect(-600, -600, 1200, 1200);

  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(sandSx, -600, oceanSx - sandSx, 1200);

  ctx.fillStyle = '#0077b6';
  ctx.fillRect(oceanSx, -600, 900, 1200);

  // Canal de Biscayne
  const [cMinX] = toScreen(CANAL_MIN_X, playerZ);
  const [cMaxX] = toScreen(CANAL_MAX_X, playerZ);
  ctx.fillStyle = '#0096c7';
  ctx.fillRect(cMinX, -600, cMaxX - cMinX, 1200);

  // Avenidas e Ruas
  ctx.fillStyle = '#5c677d';
  for (const ax of AVENUES_X) {
    const [rx, rz] = toScreen(ax, 0);
    ctx.fillRect(rx - 5, rz - 480 * scale, 10, 960 * scale);
  }
  for (const sz of STREETS_Z) {
    const [, rz] = toScreen(0, sz);
    const [x0] = toScreen(-455, sz);
    const [x1] = toScreen(335, sz);
    ctx.fillRect(x0, rz - 5, x1 - x0, 10);
  }

  // Prédios próximos
  const { buildings } = generateCityLayout();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  for (const b of buildings) {
    if (Math.abs(b.x - playerX) > 220 || Math.abs(b.z - playerZ) > 220) continue;
    const [bx, bz] = toScreen(b.x - b.w * 0.5, b.z - b.d * 0.5);
    ctx.fillRect(bx, bz, b.w * scale, b.d * scale);
  }

  // Linha de rota GPS estilo GTA até o objetivo ativo
  if (target) {
    const [tx, tz] = toScreen(target.x, target.z);
    ctx.strokeStyle = target.color || '#ff2a85';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, tz);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ponto do objetivo (limitado à borda se estiver longe)
    const dist = Math.hypot(tx, tz);
    const maxR = Math.min(cx, cy) - 10;
    const px = dist > maxR ? (tx / dist) * maxR : tx;
    const pz = dist > maxR ? (tz / dist) * maxR : tz;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px, pz, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Ícones de Oficinas Customs próximas
  for (const poi of POINTS_OF_INTEREST) {
    if (poi.kind !== 'garage') continue;
    const [gx, gz] = toScreen(poi.x, poi.z);
    if (Math.hypot(gx, gz) < w * 0.46) {
      ctx.fillStyle = '#2ee59d';
      ctx.fillRect(gx - 3.5, gz - 3.5, 7, 7);
    }
  }

  // Veículos civis próximos
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (const v of vehicles) {
    if (v.isPlayerDriving) continue;
    const [vx, vz] = toScreen(v.x, v.z);
    if (Math.hypot(vx, vz) < w * 0.45) {
      ctx.fillRect(vx - 2, vz - 2, 4, 4);
    }
  }

  // Viaturas / policiais perseguindo (piscam vermelho/azul)
  const flashBlue = Math.floor(Date.now() / 180) % 2 === 0;
  for (const cop of cops) {
    const [px, pz] = toScreen(cop.x, cop.z);
    if (Math.hypot(px, pz) < w * 0.47) {
      ctx.fillStyle = flashBlue ? '#00bbf9' : '#ff1e56';
      ctx.beginPath();
      ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Seta central do jogador
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3.2);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Moldura piscante policial quando há estrelas de procurado
  if (wanted > 0) {
    ctx.strokeStyle = flashBlue ? 'rgba(0,187,249,0.85)' : 'rgba(255,30,86,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  }
}

export function drawFullCityMap(canvas, { playerX = 0, playerZ = 0, target = null } = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Mundo de -560..+520 mapeado no canvas
  const mapSpan = 1120;
  const toMap = (wx, wz) => [
    ((wx + 560) / mapSpan) * w,
    ((wz + 560) / mapSpan) * h
  ];

  ctx.fillStyle = '#073b4c';
  ctx.fillRect(0, 0, w, h);

  // Terra Oeste & Leste
  const [w0, zTop] = toMap(-540, -510);
  const [w1, zBot] = toMap(CANAL_MIN_X, 510);
  ctx.fillStyle = '#264653';
  ctx.fillRect(w0, zTop, w1 - w0, zBot - zTop);

  const [e0] = toMap(CANAL_MAX_X, -510);
  const [e1] = toMap(BEACH_SAND_X, 510);
  ctx.fillStyle = '#2a6f57';
  ctx.fillRect(e0, zTop, e1 - e0, zBot - zTop);

  const [s1] = toMap(OCEAN_WATER_X, 510);
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(e1, zTop, s1 - e1, zBot - zTop);

  // Pontes
  ctx.fillStyle = '#adb5bd';
  for (const bz of BRIDGE_ZS) {
    const [bx0, by] = toMap(CANAL_MIN_X - 6, bz - 10);
    const [bx1, by1] = toMap(CANAL_MAX_X + 6, bz + 10);
    ctx.fillRect(bx0, by, bx1 - bx0, by1 - by);
  }

  // Vias
  ctx.strokeStyle = '#ced4da';
  ctx.lineWidth = 4;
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

  // Pontos de Interesse
  ctx.font = 'bold 11px system-ui, sans-serif';
  for (const poi of POINTS_OF_INTEREST) {
    const [px, py] = toMap(poi.x, poi.z);
    ctx.fillStyle = poi.color;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(poi.name.split('(')[0].trim(), px + 9, py + 4);
  }

  // Objetivo
  if (target) {
    const [tx, ty] = toMap(target.x, target.z);
    const [ux, uy] = toMap(playerX, playerZ);
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(tx, ty, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jogador
  const [ux, uy] = toMap(playerX, playerZ);
  ctx.fillStyle = '#ff2a85';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ux, uy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
