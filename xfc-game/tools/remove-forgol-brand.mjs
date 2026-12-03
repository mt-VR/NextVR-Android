// Remove somente a palavra FORGOL da textura do uniforme Low Poly enviado.
// Mantém corte, costuras, número, escudos, pele, cabelo e demais detalhes.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const [, , input, output = input] = process.argv;
if (!input) throw new Error('uso: node tools/remove-forgol-brand.mjs entrada.glb [saida.glb]');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);
const texture = document.getRoot().listTextures()[0];
if (!texture?.getImage()) throw new Error('textura do Low Poly não encontrada');
const image = await loadImage(texture.getImage());
const canvas = createCanvas(image.width, image.height);
const context = canvas.getContext('2d');
context.drawImage(image, 0, 0);
const pixels = context.getImageData(0, 0, image.width, image.height);

// Retângulos medidos no atlas 1024: nome sob o número traseiro e nome na frente.
const patches = [
  { x: 570, y: 468, w: 178, h: 52 },
  { x: 797, y: 583, w: 216, h: 48 }
];

function isRed(r, g, b) { return r > g * 1.35 && r > b * 1.3 && r > 45; }
function paintPatch({ x, y, w, h }) {
  // Cor de tecido obtida da borda vermelha ao redor da própria inscrição.
  const samples = [];
  for (let yy = Math.max(0, y - 12); yy < Math.min(image.height, y + h + 12); yy += 2) {
    for (let xx = Math.max(0, x - 12); xx < Math.min(image.width, x + w + 12); xx += 2) {
      if (xx >= x && xx < x + w && yy >= y && yy < y + h) continue;
      const offset = (yy * image.width + xx) * 4;
      const r = pixels.data[offset], g = pixels.data[offset + 1], b = pixels.data[offset + 2];
      if (isRed(r, g, b)) samples.push([r, g, b]);
    }
  }
  samples.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  const base = samples[Math.floor(samples.length * 0.5)] || [112, 17, 23];
  // Letras são claras e têm contorno escuro. Dilatar a máscara clara remove o
  // contorno junto, sem repintar o restante do painel vermelho.
  const mask = new Uint8Array(w * h);
  for (let py = 0; py < h; py += 1) for (let px = 0; px < w; px += 1) {
    const offset = ((y + py) * image.width + x + px) * 4;
    const r = pixels.data[offset], g = pixels.data[offset + 1], b = pixels.data[offset + 2];
    if (r > 70 && (g > 45 || b > 45)) mask[py * w + px] = 1;
  }
  const expanded = mask.slice();
  const radius = 5;
  for (let py = 0; py < h; py += 1) for (let px = 0; px < w; px += 1) {
    if (!mask[py * w + px]) continue;
    for (let dy = -radius; dy <= radius; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx * dx + dy * dy > radius * radius) continue;
      const nx = px + dx, ny = py + dy;
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) expanded[ny * w + nx] = 1;
    }
  }
  for (let py = 0; py < h; py += 1) for (let px = 0; px < w; px += 1) {
    if (!expanded[py * w + px]) continue;
    const xx = x + px, yy = y + py;
    const offset = (yy * image.width + xx) * 4;
    const weave = ((xx + yy) % 5 === 0 ? 5 : 0) + ((xx - yy) % 11 === 0 ? -3 : 0);
    const fold = Math.sin((xx + yy) * 0.045) * 5 + Math.sin(xx * 0.021) * 3;
    pixels.data[offset] = Math.round(base[0] + weave + fold);
    pixels.data[offset + 1] = Math.round(base[1] + weave * .25 + fold * .16);
    pixels.data[offset + 2] = Math.round(base[2] + weave * .3 + fold * .2);
  }
}
patches.forEach(paintPatch);
context.putImageData(pixels, 0, 0);
texture.setImage(canvas.toBuffer('image/png')).setMimeType('image/png');
await io.write(output, document);
console.log(`FORGOL removido; uniforme original preservado: ${output}`);
