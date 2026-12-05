// Rosto estilo Bomba Patch (PES de PS2) integrado à malha do atleta.
//
// Em vez de uma "máscara" por cima da cabeça (planos/decalque soltos), o rosto
// é PINTADO diretamente no diffuse do corpo, dentro do mesmo retângulo de UV
// que a malha já usa há temporadas — nenhuma geometria nova, nenhum osso novo,
// nenhuma animação perdida. O diff fala por ele: soma a arte de rosto por
// cima do atlas envelhecido por baixo (olhos cerrados, lábios borrados), o
// deforma junto com o classicFaceGeometry e passa pela MESMA recoloração de
// tom de pele (recolorSurface), então testa/pele/lábios ficam na mesma
// família de cor.
//
// O que a arte entrega por jogador:
//   · soquetes e pálpebras superior/inferior desenhados (sem branco de olho —
//     os globos 3D do modelo continuam sendo os olhos);
//   · sobrancelhas próprias (largura do perfil de carreira: thick|normal);
//   · nariz com largura do perfil (FACE_SHAPES/NAMED_FACE_SHAPES.noseWidth);
//   · lábios com volume proporcional (cupid bow + brilho inferior);
//   · buço/barba de "stubble" salpicado por hash do nome (semeado, estável);
//   · pinta/catela opcional (seed) — detalhe que o PES clássico tinha;
//   · sombreado de maçã do rosto/têmpora, glabela e sulco nasolabial.
//
// Escopo atual: PROTÓTIPO de um único atleta (Vinícius Jr), como combinado.
// Os outros atletas seguem com o pipeline antigo até a aprovação visual.
// `bombapatchFaceEnabled` é o único portão; para generalizar, afrouxar ali.

import { THREE } from './engine.js';
import { classicFaceShape } from './classic-player.js';

const UPSCALE = 4;
/** Retângulo do rosto no diffuse 256×256 do Micah (medido na textura original). */
export const FACE_RECT = Object.freeze({ x: 200, y: 78, w: 56, h: 100 });
/** Espaço "de cabeça para cima": após girar o retângulo, o rosto fica horizontal. */
const FACE_W = 100;   // largura do frame girado
const FACE_H = 56;    // altura do frame girado
const K = UPSCALE;    // multiplicador de todas as constantes do frame girado

const faceCache = new Map();

export function bombapatchFaceEnabled(options = {}, identity) {
  if (options.bombapatchFace === false) return false;
  if (options.bombapatchFace === true) return true;
  // Portão do protótipo: só o perfil nomeado do Vinícius.
  return identity === 'vinicius-junior';
}

function hashSeed(text) {
  let h = 2166136261;
  for (const c of String(text || 'xfc')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}
/** PRNG determinístico (mulberry32) — estável entre sessões e máquinas. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Orientação do frame "rosto para cima" dentro do retângulo de UV. */
const FRAMES = {
  A: [0, -K, K, 0, FACE_RECT.x * K, (FACE_RECT.y + FACE_RECT.h - 1) * K],
  B: [0, K, -K, 0, (FACE_RECT.x + FACE_RECT.w) * K, FACE_RECT.y * K],
  C: [0, K, -K, 0, (FACE_RECT.x + FACE_RECT.w - 1) * K, (FACE_RECT.y + FACE_RECT.h) * K],
  D: [K, 0, 0, K, FACE_RECT.x * K, FACE_RECT.y * K]
};

function frameTransform(ctx, frame) {
  ctx.setTransform(...(FRAMES[frame] || FRAMES.A));
}

function ellipse(ctx, x, y, rx, ry, rotation, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation || 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function softEllipse(ctx, x, y, rx, ry, rgba) {
  // Borda suave sem shadowBlur (caro e irregular em WebViews antigas).
  const g = ctx.createRadialGradient(x, y, Math.min(rx, ry) * 0.35, x, y, Math.max(rx, ry));
  g.addColorStop(0, rgba);
  g.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function stroke(ctx, points, width, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.restore();
}

/**
 * Desenha o rosto no diffuse e devolve uma textura nova. `map` não é mutado.
 * `look`: { identity, name, beard, moustache, brows, frame }
 */
export function paintBombapatchFace(map, look = {}) {
  if (!map?.image || typeof document === 'undefined') return map;
  const identity = look.identity;
  const frame = look.frame || 'A';
  const key = [map.uuid || map.image.src || 'face', identity, look.name, look.beard, look.moustache, look.brows, frame].join('|');
  if (faceCache.has(key)) return faceCache.get(key);

  const shape = classicFaceShape(identity);
  const noseWidth = shape.noseWidth ?? 1;
  const cheek = shape.cheek ?? 1;
  const jaw = shape.jaw ?? 1;
  const seed = hashSeed(look.name || identity || 'xfc');
  const rand = mulberry32(seed);

  const size = 256 * UPSCALE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(map.image, 0, 0, size, size);

  ctx.save();
  frameTransform(ctx, frame);
  const lw = FACE_W, lh = FACE_H;
  const cx = lw / 2;

  // ---------------- pele base: cobertura LOCAL dos fantasmas do diffuse -----
  // O diffuse do Micah tem olhos/lábios/nariz borrados. Em vez de apagar o
  // rosto inteiro (o que lia como máscara), cobrimos só os retângulos dos
  // traços, com a cor média da pele local e bordas muito suaves.
  const skinPatch = (x, y, rx, ry, alpha) => {
    softEllipse(ctx, x, y, rx * 1.45, ry * 1.6, `rgba(126,88,63,${alpha * 0.45})`);
    softEllipse(ctx, x, y, rx, ry, `rgba(130,91,66,${alpha})`);
  };
  for (const side of [-1, 1]) skinPatch(cx + side * 15.0, 24.2, 9.7, 4.7, 0.94);   // olhos/soquetes
  skinPatch(cx, 25.5, 5.6, 9.0 * (noseWidth > 1 ? 1.08 : 1), 0.9);                 // dorso do nariz
  skinPatch(cx, 41.0, 11.6, 3.1, 0.92);                                           // lábios
  skinPatch(cx, 16.9, 13.5, 2.8, 0.28);                                         // sobrancelhas antigas

  // ---------------- testa/têmporas/glabela --------------------------------
  softEllipse(ctx, 26, 13, 7.5, 6.0, 'rgba(60,38,26,0.34)');
  softEllipse(ctx, 74, 13, 7.5, 6.0, 'rgba(60,38,26,0.34)');
  softEllipse(ctx, cx, 19.5, 12.5, 2.3, 'rgba(255,226,192,0.12)');   // arco da testa
  softEllipse(ctx, cx, 17.3, 3.4, 1.7, 'rgba(58,36,25,0.18)');      // glabela

  // ---------------- soquetes e pálpebras ----------------------------------
  for (const side of [-1, 1]) {
    const ex = cx + side * 15.3;
    softEllipse(ctx, ex, 23.2, 7.6 * (side ? 1 : 1), 3.6, 'rgba(52,32,23,0.42)');   // soquete
    // Pálpebra superior: linha de sombra logo acima da borda do globo.
    stroke(ctx, [[ex - 6.1, 22.5], [ex - 1.8, 20.2], [ex + 2.2, 20.1], [ex + 6.1, 22.1]], 1.45, '#241511', 0.75);
    stroke(ctx, [[ex - 5.4, 26.0], [ex, 27.1], [ex + 5.5, 25.5]], 0.7, '#3c261c', 0.4);     // pálpebra inferior
    softEllipse(ctx, ex + side * 1.2, 22.0, 3.1, 1.15, 'rgba(255,228,196,0.16)');          // brilho do osso
  }

  // ---------------- sobrancelhas -------------------------------------------
  const thick = look.brows === 'thick';
  for (const side of [-1, 1]) {
    const ex = cx + side * 15.3;
    const w = thick ? 2.35 : 1.6;
    ctx.save();
    ctx.globalAlpha = thick ? 0.95 : 0.8;
    ctx.strokeStyle = '#1f110c';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Horizontal quase reta com leve queda externa — o traço do retrato.
    ctx.beginPath();
    ctx.moveTo(ex - side * 7.6, 18.0);
    ctx.quadraticCurveTo(ex - side * 1.2, 16.4, ex + side * 7.4, 17.5);
    ctx.stroke();
    // Textura de fios na cauda, bem sutil.
    ctx.globalAlpha = thick ? 0.6 : 0.45;
    ctx.lineWidth = w * 0.62;
    ctx.beginPath();
    ctx.moveTo(ex - side * 5.4, 19.15);
    ctx.quadraticCurveTo(ex - side * 1.0, 17.7, ex + side * 5.6, 18.4);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------- nariz ---------------------------------------------------
  const nw = noseWidth;
  stroke(ctx, [[46.6, 17.8], [45.5, 23.5], [44.6, 28.9]], 1.5, '#33201a', 0.27);  // dorso esq.
  stroke(ctx, [[53.4, 17.8], [54.5, 23.5], [55.4, 28.9]], 1.5, '#33201a', 0.27);  // dorso dir.
  softEllipse(ctx, cx, 30.4, 3.0 * nw, 1.5, 'rgba(255,222,188,0.14)');             // ponta
  softEllipse(ctx, cx - 4.6 * nw, 31.6, 1.7 * nw, 1.35, 'rgba(66,40,27,0.4)');     // asa esq.
  softEllipse(ctx, cx + 4.6 * nw, 31.6, 1.7 * nw, 1.35, 'rgba(66,40,27,0.4)');     // asa dir.
  ellipse(ctx, cx - 2.55 * nw, 32.6, 0.92 * nw, 0.62, 0, 'rgba(30,17,11,0.88)');   // narina esq.
  ellipse(ctx, cx + 2.55 * nw, 32.6, 0.92 * nw, 0.62, 0, 'rgba(30,17,11,0.88)');   // narina dir.

  // ---------------- sulco nasogeniano + filtro ------------------------------
  stroke(ctx, [[cx, 35.0], [cx, 38.6]], 0.8, '#412a1f', 0.26);                               // filtro

  // ---------------- boca ----------------------------------------------------
  const cupid = 1.35;      // altura do cupido (lábio superior)
  const cornerY = 41.6, lipTop = 39.4, lipMid = 40.7, lipBot = 43.6;
  ctx.fillStyle = 'rgba(88,50,43,0.72)';   // lábio superior (dessaturado)
  ctx.beginPath();
  ctx.moveTo(41.8, cornerY);
  ctx.quadraticCurveTo(44.8, lipTop - 0.5, 47.7, lipMid - cupid * 0.35);
  ctx.quadraticCurveTo(50, lipMid - cupid, 52.3, lipMid - cupid * 0.35);
  ctx.quadraticCurveTo(55.2, lipTop - 0.5, 58.2, cornerY);
  ctx.quadraticCurveTo(50, lipMid + 0.45, 41.8, cornerY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(76,43,37,0.66)';   // lábio inferior
  ctx.beginPath();
  ctx.moveTo(42.4, lipMid + 0.7);
  ctx.quadraticCurveTo(50, lipMid + 1.15, 57.6, lipMid + 0.7);
  ctx.quadraticCurveTo(50, lipBot + 1.9, 42.4, lipMid + 0.7);
  ctx.closePath(); ctx.fill();
  stroke(ctx, [[41.5, cornerY], [46, lipMid], [50, lipMid + 0.35], [54, lipMid], [58.5, cornerY]], 0.75, '#201010', 0.6); // linha da boca
  softEllipse(ctx, cx, 43.2, 4.4, 1.0, 'rgba(255,215,190,0.28)'); // brilho do lábio inferior
  softEllipse(ctx, 41.6, cornerY + 0.5, 0.9, 0.75, 'rgba(56,33,24,0.4)');
  softEllipse(ctx, 58.4, cornerY + 0.5, 0.9, 0.75, 'rgba(56,33,24,0.4)');

  // ---------------- contorno do rosto (jóias, PES style) -------------------
  // Sombra lateral do rosto: maçã → mandíbula → queixo, mais forte com jaw>1.
  const jawGain = Math.max(0, (jaw - 1) * 3.2);
  stroke(ctx, [[31.0, 34.0], [31.2, 42.5], [34.5, 49.5], [cx - 7, 53.0]], 2.1 + jawGain, '#3a241a', 0.15 + jawGain * 0.15);
  stroke(ctx, [[69.0, 34.0], [68.8, 42.5], [65.5, 49.5], [cx + 7, 53.0]], 2.1 + jawGain, '#3a241a', 0.15 + jawGain * 0.15);
  softEllipse(ctx, cx, 47.5, 6.4, 2.4, 'rgba(58,36,26,0.3)');    // sob o lábio
  softEllipse(ctx, cx, 53.2, 4.6, 1.6, 'rgba(255,222,188,0.14)'); // ponta do queixo

  // ---------------- barba salpicada (stubble) ------------------------------
  const density = look.beard === 'full' ? 1 : look.beard === 'stubble' ? 0.62 : look.beard === 'goatee' ? 0.64 : look.beard === 'circle' ? 0.78 : 0;
  const jawPath = () => {
    ctx.beginPath();
    ctx.moveTo(31.5, 33.0);
    ctx.quadraticCurveTo(30.2, 42.5, 36.5, 49.0);
    ctx.quadraticCurveTo(43.0, 54.6, 50, 54.8);
    ctx.quadraticCurveTo(57.0, 54.6, 63.5, 49.0);
    ctx.quadraticCurveTo(69.8, 42.5, 68.5, 33.0);
    ctx.quadraticCurveTo(63.5, 41.0, 50, 41.6);
    ctx.quadraticCurveTo(36.5, 41.0, 31.5, 33.0);
    ctx.closePath();
  };
  if (density > 0) {
    ctx.save();
    if (look.beard === 'goatee') {
      // Cavanhaque: ilha central sob o lábio, sem ocupar as bochechas.
      ctx.beginPath();ctx.moveTo(44.5,40);ctx.quadraticCurveTo(43.5,49,47,54.5);ctx.lineTo(53,54.5);ctx.quadraticCurveTo(56.5,49,55.5,40);ctx.closePath();
    } else if (look.beard === 'circle') {
      // Barba circular: queixo central mais duas ligações estreitas até o
      // bigode; permanece visualmente diferente da barba cheia.
      ctx.beginPath();ctx.moveTo(43,39);ctx.lineTo(47,39);ctx.lineTo(47,43);ctx.quadraticCurveTo(45,49,47,54.5);ctx.lineTo(53,54.5);ctx.quadraticCurveTo(55,49,53,43);ctx.lineTo(53,39);ctx.lineTo(57,39);ctx.lineTo(56,48);ctx.quadraticCurveTo(54,55,50,55);ctx.quadraticCurveTo(46,55,44,48);ctx.closePath();
    } else jawPath();
    ctx.clip();
    const n = Math.round(215 * density);
    for (let i = 0; i < n; i += 1) {
      const x = 30 + rand() * 40, y = 33 + rand() * 22;
      const edge = Math.min(x - 30, 70 - x, y - 33, 55 - y);
      ctx.globalAlpha = Math.min(0.72, (0.2 + rand() * 0.3) * Math.min(1, edge / 2.6 + 0.25));
      ctx.fillStyle = '#1d110c';
      ctx.fillRect(x, y, 0.34 + rand() * 0.3, 0.34 + rand() * 0.3);
    }
    ctx.restore();
    // Buço mais denso, separado da boca.
    ctx.save();
    ctx.fillStyle = '#1d110c';
    for (let i = 0; i < Math.round(60 * density) + (look.moustache === 'classic' || look.beard === 'circle' ? 34 : 0); i += 1) {
      const x = cx + (rand() - 0.5) * 12.2, y = 37.9 + rand() * 1.5;
      ctx.globalAlpha = 0.36 + rand() * 0.27;
      ctx.fillRect(x, y, 0.34 + rand() * 0.28, 0.34 + rand() * 0.28);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ---------------- pinta (seed estável, como no PES) ----------------------
  const mole = identity === 'vinicius-junior' ? [57.6, 35.6] : (rand() < 0.38 ? [cx + (rand() - 0.5) * 16, 31 + rand() * 10] : null);
  if (mole) {
    ellipse(ctx, mole[0], mole[1], 0.44, 0.44, 0, 'rgba(28,15,10,0.72)');
    ellipse(ctx, mole[0] - 0.14, mole[1] - 0.16, 0.14, 0.14, 0, 'rgba(255,235,215,0.5)');
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;               // convenção de UV do glTF do atleta
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.userData.shared = false;     // dona do próprio canvas; não compartilhar
  faceCache.set(key, texture);
  return texture;
}
