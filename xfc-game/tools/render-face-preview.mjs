// Pré-visualização do rosto Bomba Patch fora do navegador.
// Extrai o diffuse do atleta do footballer.glb, aplica paintBombapatchFace
// (+ recolor de tom de pele) e salva PNGs para inspeção visual.
//
//   node xfc-game/tools/render-face-preview.mjs [frame] [outdir]
//
// Requer @napi-rs/canvas (devDependency). Não é usado em runtime.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const glbPath = join(here, '../assets/players/models/footballer.glb');
const outDir = process.argv[3] || '/tmp/face-preview';
mkdirSync(outDir, { recursive: true });

const buf = readFileSync(glbPath);
let offset = 12, json = null, bin = null;
while (offset < buf.length) {
  const len = buf.readUInt32LE(offset);
  const type = buf.readUInt32LE(offset + 4);
  const chunk = buf.subarray(offset + 8, offset + 8 + len);
  if (type === 0x4E4F534A) json = JSON.parse(chunk.toString('utf8'));
  else if (type === 0x004E4942) bin = chunk;
  offset += 8 + len;
}
function imageBytes(name) {
  const i = json.images.findIndex(img => (img.name || '') === name);
  const view = json.bufferViews[json.images[i].bufferView];
  return bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
}
const bodyPng = imageBytes('young_darkskinned_male_diffuse');

// DOM mínimo para os caminhos que usam document.createElement('canvas').
globalThis.document = {
  createElement(tag) {
    if (tag !== 'canvas') throw new Error('unsupported element: ' + tag);
    return createCanvas(0, 0);
  }
};

const bodyImage = await loadImage(bodyPng);
const { paintBombapatchFace } = await import('../src/match3d/bombapatch-face.js');
const { recolorSurface } = await import('../src/match3d/player-surface.js');

const fakeMap = () => ({ image: bodyImage, uuid: 'preview-base-' + Math.random(), flipY: false });
const look = { identity: 'vinicius-junior', name: 'Vinícius Jr', beard: 'stubble', moustache: 'classic', brows: 'thick' };

for (const frame of ['A', 'B', 'C', 'D']) {
  const painted = paintBombapatchFace(fakeMap(), { ...look, frame });
  painted.image.toBuffer ? writeFileSync(join(outDir, `face-${frame}-painted.png`), painted.image.toBuffer('image/png')) : null;
  const rec = recolorSurface(painted, '#68402e');
  const image = rec.image || rec.source?.data || painted.image;
  writeFileSync(join(outDir, `face-${frame}-final.png`), image.toBuffer('image/png'));
}
console.log('prévias salvas em', outDir);
